import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import prisma from '../config/prisma';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST, FORBIDDEN, NOT_FOUND, UNAUTHORIZED } from '../utils/httpStatusCodes';
import { jwtSecret } from '../config/secrets';
import { decryptField, encryptField } from '../utils/rciCrypto';
import { generateOTP, hashOtp, otpMatches } from '../utils/otp';
import * as emailService from '../email-service/email.service';
import { indiaBankSchema, usaBankSchema } from './bank.schema';

/**
 * A doctor's payout account. Optional: nothing about registration depends on it. The account number is encrypted, only its
 * last four digits are ever sent back, and changing anything needs the doctor to prove who they are again (their
 * password, or a code by email for accounts that signed in with Google).
 */
const UNLOCK_MINUTES = 10;

const summaryOf = (b: { country: string; holderName: string; accountLast4: string; bankCode: string; accountType: string | null; updatedAt: Date }) => ({
    country: b.country,
    holderName: b.holderName,
    accountLast4: b.accountLast4,
    bankCode: b.bankCode,
    accountType: b.accountType,
    updatedAt: b.updatedAt,
});

/** Older doctors may still have bank details in the old plain columns: move them into the encrypted record the first time they are looked at. */
const ensureMigrated = async (doctorId: string) => {
    const existing = await prisma.doctorBankAccount.findUnique({ where: { doctorId } });
    if (existing) return existing;
    const d = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { country: true, bankAccountNumber: true, bankIfsc: true, bankBeneficiaryName: true } });
    if (!d?.bankAccountNumber || !d.bankIfsc || !d.bankBeneficiaryName) return null;
    const [, created] = await prisma.$transaction([
        prisma.doctor.update({ where: { id: doctorId }, data: { bankAccountNumber: null, bankIfsc: null, bankBeneficiaryName: null } }),
        prisma.doctorBankAccount.create({
            data: { doctorId, country: d.country, holderName: d.bankBeneficiaryName, accountEnc: encryptField(d.bankAccountNumber), accountLast4: d.bankAccountNumber.slice(-4), bankCode: d.bankIfsc },
        }),
    ]);
    return created;
};

export const getBank = async (doctorId: string) => {
    const doctor = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { country: true, password: true } });
    if (!doctor) throw new AppError('Doctor not found', NOT_FOUND);
    const bank = await ensureMigrated(doctorId);
    return {
        country: doctor.country,
        configured: !!bank,
        account: bank ? summaryOf(bank) : null,
        // How this doctor proves who they are before changing it
        unlockWith: doctor.password ? 'password' : 'code',
    };
};

/** Google sign-in accounts have no password: they get a one-time code by email instead. */
export const sendUnlockCode = async (doctorId: string) => {
    const doctor = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { email: true, password: true } });
    if (!doctor) throw new AppError('Doctor not found', NOT_FOUND);
    if (doctor.password) throw new AppError('Use your password to continue', BAD_REQUEST);
    const code = generateOTP();
    await prisma.doctor.update({ where: { id: doctorId }, data: { otp: hashOtp(code), otpExpiry: new Date(Date.now() + 10 * 60_000) } });
    await emailService.sendEmail(doctor.email, 'Your code to change bank details', `<p>Your code is <b>${code}</b>. It works for 10 minutes. If you did not ask for it, ignore this email and consider changing your password.</p>`);
    return { sent: true };
};

export const unlock = async (doctorId: string, input: { password?: string; code?: string }) => {
    const doctor = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { password: true, otp: true, otpExpiry: true } });
    if (!doctor) throw new AppError('Doctor not found', NOT_FOUND);

    let ok = false;
    if (doctor.password) {
        ok = !!input.password && (await bcrypt.compare(input.password, doctor.password));
    } else {
        ok = !!input.code && !!doctor.otpExpiry && doctor.otpExpiry > new Date() && otpMatches(doctor.otp, input.code);
        if (ok) await prisma.doctor.update({ where: { id: doctorId }, data: { otp: null, otpExpiry: null } });
    }
    if (!ok) throw new AppError(doctor.password ? 'That password is not right' : 'That code is not right or has expired', UNAUTHORIZED);
    return { token: jwt.sign({ sub: doctorId, purpose: 'bank-edit' }, jwtSecret(), { expiresIn: `${UNLOCK_MINUTES}m` }), expiresInMinutes: UNLOCK_MINUTES };
};

const requireUnlock = (doctorId: string, token: string | undefined) => {
    try {
        const p = jwt.verify(token || '', jwtSecret()) as { sub?: string; purpose?: string };
        if (p.sub === doctorId && p.purpose === 'bank-edit') return;
    } catch {
        // falls through to the same answer as a wrong token
    }
    throw new AppError('Enter your password again to change bank details', FORBIDDEN);
};

export const saveBank = async (doctorId: string, token: string | undefined, input: Record<string, string | undefined>) => {
    requireUnlock(doctorId, token);
    const doctor = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { email: true, name: true, contactNumber: true, country: true } });
    if (!doctor) throw new AppError('Doctor not found', NOT_FOUND);

    // The shape depends on the doctor's country, never on what the request claims
    const parsed = doctor.country === 'USA' ? usaBankSchema.safeParse(input) : indiaBankSchema.safeParse(input);
    if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message || 'Check the bank details', BAD_REQUEST);
    const d = parsed.data as { holderName: string; accountNumber: string; bankCode: string; accountType?: string };

    // India: set up the payout account with the payment provider first, so nothing is saved that cannot be paid
    let razorpayAccountId: string | null | undefined;
    if (doctor.country === 'IND') {
        const { createLinkedAccount } = require('../payment-service/razorpay.service');
        const account = await createLinkedAccount({ email: doctor.email, name: doctor.name || d.holderName, phone: doctor.contactNumber || '', bankAccountNumber: d.accountNumber, bankIfsc: d.bankCode, bankBeneficiaryName: d.holderName });
        razorpayAccountId = account?.id ?? undefined;
    }

    const data = { country: doctor.country, holderName: d.holderName, accountEnc: encryptField(d.accountNumber), accountLast4: d.accountNumber.slice(-4), bankCode: d.bankCode, accountType: d.accountType ?? null };
    const saved = await prisma.doctorBankAccount.upsert({ where: { doctorId }, create: { doctorId, ...data }, update: data });
    if (razorpayAccountId) await prisma.doctor.update({ where: { id: doctorId }, data: { razorpayAccountId } });
    return summaryOf(saved);
};

export const removeBank = async (doctorId: string, token: string | undefined) => {
    requireUnlock(doctorId, token);
    await prisma.doctorBankAccount.deleteMany({ where: { doctorId } });
    await prisma.doctor.update({ where: { id: doctorId }, data: { razorpayAccountId: null } });
};

/** Used when payouts are set up: the full account number, never sent to a browser. */
export const readAccountNumber = async (doctorId: string) => {
    const bank = await prisma.doctorBankAccount.findUnique({ where: { doctorId } });
    return bank ? decryptField(bank.accountEnc) : null;
};
