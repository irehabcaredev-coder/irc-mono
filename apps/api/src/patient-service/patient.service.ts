
import { PrismaClient, Patient, PatientOnboardingStep, Gender } from '@prisma/client';
import prisma from '../config/prisma';
import * as fileService from '../file-service/file.service';
import { avatarUrlFor, removeAvatar } from '../file-service/avatar.service';
import { presentDoctor } from '../doctor-service/doctorPrivacy';
import { identityRemover } from './anonymize';
import bcrypt from 'bcrypt';
import { AppError } from '../utils/AppError';
import { checkSignupCode, sendAlreadyRegistered, sendSignupCode } from '../google-auth-service/signup.guard';
import { releaseDeletedAccounts } from '../google-auth-service/account-release';
import { NOT_FOUND, UNAUTHORIZED, CONFLICT, INTERNAL_SERVER_ERROR } from '../utils/httpStatusCodes';
import { PRIVACY_POLICY_VERSION } from '../config/retention';
import { generateToken } from '../google-auth-service/auth.service';
import { generateOTP, hashOtp } from '../utils/otp';

/**
 * Starts a sign-up. The caller learns nothing about whether the email already has an account (see signup.guard.ts), and
 * the same work is done either way, so the time it takes does not show it either.
 */
export const createPatient = async (data: { email: string; password: string }) => {
    try {
        const { email } = data;
        await releaseDeletedAccounts(email);
        const password = await bcrypt.hash(data.password, 10);
        const existing = await prisma.patient.findUnique({ where: { email }, select: { password: true, onboardingStep: true } });

        // Only an account still waiting for its email code can be signed up again (new password, new code). Once the email
        // is verified the account is theirs: changing its password or progress here would let anyone who knows the email wipe it.
        if (existing && existing.onboardingStep !== PatientOnboardingStep.EMAIL_VERIFIED) {
            await sendAlreadyRegistered(email, 'patient', !!existing.password);
            return;
        }

        const code = generateOTP();
        const fields = {
            password,
            otp: hashOtp(code),
            otpExpiry: new Date(Date.now() + 10 * 60 * 1000),
            otpAttempts: 0,
            onboardingStep: PatientOnboardingStep.EMAIL_VERIFIED,
            privacyConsentAt: new Date(),
            privacyConsentVersion: PRIVACY_POLICY_VERSION,
        };
        await prisma.patient.upsert({ where: { email }, update: fields, create: { email, ...fields } });
        await sendSignupCode(email, 'patient', code);
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError('Error creating patient: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const verifyOtp = async (email: string, otp: string) => {
    try {
        await checkSignupCode(email, 'patient', otp);
        const patient = await prisma.patient.update({
            where: { email },
            data: { otp: null, otpExpiry: null, otpAttempts: 0, onboardingStep: PatientOnboardingStep.PERSONAL_INFO_COMPLETE }
        });
        return { patient, token: generateToken(patient.id, patient.email, 'patient') };
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError('Error verifying OTP: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const loginPatient = async (data: any) => {
    try {
        const { email, password } = data;
        const patient = await prisma.patient.findUnique({ where: { email } });
        if (!patient || !patient.password) throw new AppError('Invalid credentials', UNAUTHORIZED);

        const isValid = await bcrypt.compare(password, patient.password);
        if (!isValid) throw new AppError('Invalid credentials', UNAUTHORIZED);

        const token = generateToken(patient.id, patient.email, 'patient');
        return { patient, token };
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError('Error logging in: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};


export const updatePatientProfile = async (id: string, data: any) => {
    try {
        return await prisma.patient.update({
            where: { id },
            data
        });
    } catch (error: any) {
        throw new AppError('Error updating patient profile: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

// What a patient may see of their own record: never the password hash, OTP state or Google id
export const presentPatient = <T extends Record<string, any>>(patient: T) => {
    const { password, otp, otpExpiry, otpAttempts, passwordChangedAt, googleId, profileImageKey, ...safe } = patient;
    return {
        ...safe,
        profileImageUrl: patient.id ? avatarUrlFor('patient', patient.id, profileImageKey) : null,
    };
};

export const findPatientByEmail = async (email: string) => {
    try {
        return await prisma.patient.findUnique({ where: { email } });
    } catch (error: any) {
        throw new AppError('Error finding patient by email: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const findPatientById = async (id: string) => {
    try {
        return await prisma.patient.findUnique({ where: { id } });
    } catch (error: any) {
        throw new AppError('Error finding patient by ID: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const saveDoctor = async (patientId: string, doctorId: string) => {
    try {
        const patient = await prisma.patient.findUnique({ where: { id: patientId } });
        const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
        
        if (!patient || !doctor) throw new AppError('Patient or Doctor not found', NOT_FOUND);

        return await prisma.patient.update({
            where: { id: patientId },
            data: {
                savedDoctors: {
                    connect: { id: doctorId }
                }
            }
        });
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError('Error saving doctor: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const unsaveDoctor = async (patientId: string, doctorId: string) => {
    try {
        return await prisma.patient.update({
            where: { id: patientId },
            data: {
                savedDoctors: {
                    disconnect: { id: doctorId }
                }
            }
        });
    } catch (error: any) {
        throw new AppError('Error unsaving doctor: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const getSavedDoctors = async (patientId: string) => {
    try {
        const patient = await prisma.patient.findUnique({
            where: { id: patientId },
            include: {
                savedDoctors: true 
            }
        });
        
        if (!patient) throw new AppError('Patient not found', NOT_FOUND);
        return patient.savedDoctors.map((d) => presentDoctor(d, null, { contact: true }));
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError('Error fetching saved doctors: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

/**
 * Erases a patient's personal data now. Appointments and payments stay, tied to an anonymous row, for the
 * financial retention period (PAYMENT_RETENTION_YEARS). The specialist's notes of past visits stay with them, with the
 * patient's name, phone and email taken out (see anonymize.ts). Everything else is removed immediately, which is inside
 * the OTHER_DATA_RETENTION_DAYS window.
 */
export const deletePatientAccount = async (patientId: string) => {
    const patient = await prisma.patient.findUnique({ where: { id: patientId }, select: { id: true, name: true, email: true, phone: true, profileImageKey: true } });
    if (!patient) throw new AppError('Patient not found', NOT_FOUND);

    const upcoming = await prisma.appointment.count({
        where: { patientId, status: { in: ['PENDING', 'CONFIRMED'] }, scheduledEnd: { gt: new Date() } },
    });
    if (upcoming > 0) throw new AppError('You have upcoming appointments. Cancel them before deleting your account.', CONFLICT);

    await fileService.deleteFilesFor({ patientId });
    await removeAvatar(patient.profileImageKey);

    const withoutIdentity = identityRemover(patient);
    const visits = await prisma.appointment.findMany({ where: { patientId }, select: { id: true, meetingName: true, summary: true, prescription: true, medicines: true } });

    await prisma.$transaction([
        ...visits.map((v) =>
            prisma.appointment.update({
                where: { id: v.id },
                data: {
                    meetingName: withoutIdentity(v.meetingName),
                    summary: withoutIdentity(v.summary),
                    prescription: withoutIdentity(v.prescription),
                    medicines: withoutIdentity(v.medicines),
                    changeRequestNote: null, // the patient's own words to the specialist, not part of the medical record
                },
            }),
        ),
        prisma.lead.deleteMany({ where: { patientId } }),
        prisma.aiChat.deleteMany({ where: { userType: 'patient', userId: patientId } }),
        prisma.aiSession.deleteMany({ where: { userType: 'patient', userId: patientId } }),
        prisma.patient.update({
            where: { id: patientId },
            data: {
                email: `deleted-${patientId}@deleted.invalid`,
                password: null,
                googleId: null,
                name: null,
                profileImageKey: null,
                phone: null,
                gender: null,
                age: null,
                city: null,
                state: null,
                issues: [],
                otp: null,
                otpExpiry: null,
                privacyConsentAt: null,
                privacyConsentVersion: null,
                shareContactWithDoctors: null,
                shareContactAt: null,
                deletedAt: new Date(),
                savedDoctors: { set: [] },
            },
        }),
    ]);
};

/** The doctors this patient asked for an appointment, newest first, so the dashboard can show who they are waiting to hear from. */
export const getMyRequests = async (patientId: string) => {
    const leads = await prisma.lead.findMany({
        where: { patientId, requestedAt: { not: null }, doctor: { deletedAt: null } },
        orderBy: { requestedAt: 'desc' },
        take: 20,
        select: {
            id: true,
            requestedAt: true,
            requestNote: true,
            doctor: {
                select: {
                    id: true, name: true, profileImageKey: true, specialty: true, city: true, locality: true, country: true,
                    contactNumber: true, whatsappNumber: true, rciRegistrationId: true, rciCardVerifiedAt: true,
                },
            },
        },
    });
    return leads.map((l) => ({ id: l.id, requestedAt: l.requestedAt, note: l.requestNote, doctor: presentDoctor(l.doctor, null, { contact: true }) }));
};
