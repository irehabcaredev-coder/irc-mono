import bcrypt from 'bcrypt';
import prisma from '../config/prisma';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST } from '../utils/httpStatusCodes';
import { generateOTP, hashOtp, otpMatches } from '../utils/otp';
import * as emailService from '../email-service/email.service';

/**
 * Password recovery works on the email address, not on the page the person used. The one proof is "you can read this
 * mailbox", and that is the same for a patient account and a doctor account on the same email. So one code is sent, and a
 * successful reset sets the new password on every account that email has.
 */

export const MAX_OTP_ATTEMPTS = 5; // wrong tries at one code before it is cancelled
const OTP_MINUTES = 10;
export const NEUTRAL_REPLY = 'If this email is registered, a code has been sent.';

type Kind = 'patient' | 'doctor';
type Account = { kind: Kind; id: string; otp: string | null; otpExpiry: Date | null; otpAttempts: number };

const table = (kind: Kind): any => (kind === 'patient' ? prisma.patient : prisma.doctor);

// Deleted accounts do not count. Only the fields recovery needs are read.
const accountsFor = async (email: string): Promise<Account[]> => {
    const select = { id: true, otp: true, otpExpiry: true, otpAttempts: true };
    const [patient, doctor] = await Promise.all([
        prisma.patient.findFirst({ where: { email, deletedAt: null }, select }),
        prisma.doctor.findFirst({ where: { email, deletedAt: null }, select }),
    ]);
    return [patient && { kind: 'patient' as const, ...patient }, doctor && { kind: 'doctor' as const, ...doctor }].filter(Boolean) as Account[];
};

// Sent without waiting for the mail server: a real account and an unknown email take the same time to answer, so the
// reply cannot be used to find out who is registered.
const sendInBackground = (to: string, subject: string, html: string) => {
    emailService.sendEmail(to, subject, html).catch((e: any) => console.error('Recovery email failed:', e?.message));
};

export const requestReset = async (email: string) => {
    const accounts = await accountsFor(email);
    if (accounts.length === 0) return { message: NEUTRAL_REPLY };

    const code = generateOTP();
    const otp = hashOtp(code);
    const otpExpiry = new Date(Date.now() + OTP_MINUTES * 60 * 1000);
    for (const a of accounts) await table(a.kind).update({ where: { id: a.id }, data: { otp, otpExpiry, otpAttempts: 0 } });

    sendInBackground(
        email,
        'Your iRehabCare password reset code',
        `<p>Your iRehabCare password reset code is <strong>${code}</strong>.</p><p>It works for ${OTP_MINUTES} minutes. If you did not ask for it, you can ignore this email: your password has not changed.</p>`,
    );
    return { message: NEUTRAL_REPLY };
};

/**
 * Checks a code and returns the accounts it opens. Every try is counted before the code is compared, with one atomic
 * step per account, so many guesses sent at the same moment still add up to five. A right code gives its try back.
 * Five wrong tries cancel the code: a new one has to be requested.
 */
export const checkCodeFor = async (accounts: Account[], code: string): Promise<Account[]> => {
    const now = new Date();
    const live = accounts.filter((a) => a.otp && a.otpExpiry && a.otpExpiry > now);
    // One answer for a wrong code, a cancelled code and an email without an account. A separate "too many tries" answer
    // could only come from a real account, so it would show who has one.
    const invalid = () => new AppError('That code did not work. Check it and try again. After five wrong tries a code is cancelled and you need to ask for a new one.', BAD_REQUEST, 'INVALID_OTP');

    const matched: Account[] = [];
    const used: Array<{ account: Account; attempts: number }> = [];
    for (const a of live) {
        if (a.otpAttempts >= MAX_OTP_ATTEMPTS) continue;
        const { otpAttempts } = await table(a.kind).update({ where: { id: a.id }, data: { otpAttempts: { increment: 1 } }, select: { otpAttempts: true } });
        if (otpAttempts > MAX_OTP_ATTEMPTS) continue; // another request used the last try first
        used.push({ account: a, attempts: otpAttempts });
        if (otpMatches(a.otp, code)) matched.push(a);
    }

    if (matched.length > 0) {
        for (const a of matched) await table(a.kind).update({ where: { id: a.id }, data: { otpAttempts: { decrement: 1 } } });
        return matched;
    }

    for (const { account, attempts } of used) {
        if (attempts >= MAX_OTP_ATTEMPTS) {
            await table(account.kind).update({ where: { id: account.id }, data: { otp: null, otpExpiry: null, otpAttempts: 0 } });
        }
    }
    throw invalid();
};

const checkCode = async (email: string, code: string) => checkCodeFor(await accountsFor(email), code);

export const verifyResetCode = async (email: string, code: string) => {
    await checkCode(email, code);
    return { success: true };
};

export const resetPassword = async (email: string, code: string, newPassword: string) => {
    const accounts = await checkCode(email, code);
    const password = await bcrypt.hash(newPassword, 10);
    const passwordChangedAt = new Date();
    for (const a of accounts) {
        await table(a.kind).update({ where: { id: a.id }, data: { password, otp: null, otpExpiry: null, otpAttempts: 0, passwordChangedAt } });
    }
    sendInBackground(
        email,
        'Your iRehabCare password was changed',
        `<p>The password for your iRehabCare account was just changed.</p><p>If this was you, there is nothing more to do. If it was not, reset your password again right away and write to hello@irehabcare.com.</p>`,
    );
    return { success: true, message: 'Password reset successfully' };
};
