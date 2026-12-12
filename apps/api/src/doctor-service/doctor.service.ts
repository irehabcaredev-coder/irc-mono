
import { PrismaClient, Doctor, OnboardingStep, DayOfWeek, Gender } from '@prisma/client';
import prisma from '../config/prisma';
import { CONCERNS_FOR_FILTER } from './concerns';
import * as fileService from '../file-service/file.service';
import { removeAvatar } from '../file-service/avatar.service';
import bcrypt from 'bcrypt';
import { AppError } from '../utils/AppError';
import { accountExistsError, warnIfOtherRoleExists } from '../google-auth-service/signup.guard';
import { releaseDeletedAccounts } from '../google-auth-service/account-release';
import { BAD_REQUEST, NOT_FOUND, UNAUTHORIZED, CONFLICT, INTERNAL_SERVER_ERROR } from '../utils/httpStatusCodes';
import * as emailService from '../email-service/email.service';
import { generateToken } from '../google-auth-service/auth.service';
import { PRIVACY_POLICY_VERSION } from '../config/retention';
import { generateOTP, hashOtp, otpMatches } from '../utils/otp';
import { startComplianceGraceIfNeeded } from './rci.service';
import { presentDoctor } from './doctorPrivacy';
import { RCI_REQUIRED } from './rci.service';

export const createDoctor = async (data: any) => {
    try {
        const { email, password } = data;
        const consent = { privacyConsentAt: new Date(), privacyConsentVersion: PRIVACY_POLICY_VERSION };
        await releaseDeletedAccounts(email);
        const existingDoctor = await prisma.doctor.findUnique({ where: { email } });
        await warnIfOtherRoleExists(email, 'doctor', existingDoctor, data.confirmOtherRole);
        
        if (existingDoctor) {
            // Only an account still waiting for its email code can be signed up again (new password, new code). Once the
            // email is verified the account is theirs: changing its password or progress here would let anyone who knows
            // the email wipe it, so they are told to log in instead.
            if (existingDoctor.onboardingStep === OnboardingStep.EMAIL_VERIFIED) {
                 const otp = generateOTP();
                 const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
                 const hashedPassword = await bcrypt.hash(password, 10);
                 const updated = await prisma.doctor.update({
                    where: { email },
                    data: { password: hashedPassword, otp: hashOtp(otp), otpExpiry, onboardingStep: OnboardingStep.EMAIL_VERIFIED, ...consent }
                });
                await emailService.sendEmail(email, 'Your Verification Code', `<p>Your OTP is ${otp}</p>`);
                return { doctor: updated, otp };
            }
            throw accountExistsError(existingDoctor);
        }

        const otp = generateOTP();
        const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
        const hashedPassword = await bcrypt.hash(password, 10);

        const doctor = await prisma.doctor.create({
            data: {
                email,
                password: hashedPassword,
                otp: hashOtp(otp),
                otpExpiry,
                onboardingStep: OnboardingStep.EMAIL_VERIFIED,
                ...consent
            }
        });

        await emailService.sendEmail(email, 'Your Verification Code', `<p>Your OTP is ${otp}</p>`);

        return { doctor, otp };
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError('Error creating doctor: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const verifyOtp = async (email: string, otp: string) => {
    try {
        const doctor = await prisma.doctor.findUnique({ where: { email } });
        if (!doctor) throw new AppError('Invalid OTP', BAD_REQUEST);
        if (!otpMatches(doctor.otp, otp)) throw new AppError('Invalid OTP', BAD_REQUEST);
        if (doctor.otpExpiry && new Date() > doctor.otpExpiry) throw new AppError('OTP Expired', BAD_REQUEST);

        const updated = await prisma.doctor.update({
            where: { email },
            data: { otp: null, otpExpiry: null, onboardingStep: OnboardingStep.PERSONAL_INFO_COMPLETE }
        });

        const token = generateToken(doctor.id, doctor.email, 'doctor');
        return { doctor: updated, token };
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError('Error verifying OTP: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const loginDoctor = async (data: any) => {
    try {
        const { email, password } = data;
        const doctor = await prisma.doctor.findUnique({ where: { email } });
        if (!doctor || !doctor.password) throw new AppError('Invalid credentials', UNAUTHORIZED);

        const isValid = await bcrypt.compare(password, doctor.password);
        if (!isValid) throw new AppError('Invalid credentials', UNAUTHORIZED);

        await startComplianceGraceIfNeeded(doctor);
        const token = generateToken(doctor.id, doctor.email, 'doctor');
        return { doctor, token };
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError('Error logging in: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const findDoctorByEmail = async (email: string) => {
    try {
        return await prisma.doctor.findUnique({ where: { email } });
    } catch (error: any) {
        throw new AppError('Error finding doctor by email: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const findDoctorById = async (id: string) => {
    try {
        return await prisma.doctor.findUnique({ where: { id } });
    } catch (error: any) {
        throw new AppError('Error finding doctor by ID: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const updateDoctorProfile = async (id: string, data: any) => {
    try {
        return await prisma.doctor.update({
            where: { id },
            data
        });
    } catch (error: any) {
        throw new AppError('Error updating doctor profile: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

const DOCTOR_SORT_OPTIONS = ['experience_desc', 'experience_asc'] as const;
export type DoctorSortOption = typeof DOCTOR_SORT_OPTIONS[number];

const buildDoctorOrderBy = (sortBy?: string) => {
    switch (sortBy) {
        case 'experience_desc':
            return [{ yearsOfExperience: { sort: 'desc' as const, nulls: 'last' as const } }, { createdAt: 'desc' as const }];
        case 'experience_asc':
            return [{ yearsOfExperience: { sort: 'asc' as const, nulls: 'last' as const } }, { createdAt: 'desc' as const }];
        default:
            // Patients are told the order: the most experienced first (newest sign-up breaks a tie)
            return [{ yearsOfExperience: { sort: 'desc' as const, nulls: 'last' as const } }, { createdAt: 'desc' as const }];
    }
};

// Every word of the query must match somewhere on the doctor (city, locality, state, address, specialty, or name),
// so "mumbai" or "speech therapist pune" narrow the list instead of being ignored.
// A name only matches for RCI-verified doctors: unverified names are hidden from the public.
const buildSearchFilter = (search: string) => {
    const terms = search.split(/[\s,]+/).map((t) => t.trim()).filter(Boolean).slice(0, 6);
    return terms.map((term) => {
        const contains = { contains: term, mode: 'insensitive' as const };
        return {
            OR: [
                { city: contains },
                { locality: contains },
                { state: contains },
                { address: contains },
                { specialty: contains },
                RCI_REQUIRED
                    ? { AND: [{ name: contains }, { OR: [{ rciRegistrationId: { not: null } }, { rciCardVerifiedAt: { not: null } }, { certificationVerifiedAt: { not: null } }] }] }
                    : { name: contains },
            ],
        };
    });
};

// The patient page filters by tab key (AUDIOLOGIST, CHILD_SPEECH, ...); doctors store AUDIOLOGIST, SPEECH_THERAPIST or BOTH,
// and BOTH covers either side. Child/adult speech and hearing test are not stored separately.
const specialtiesForFilter = (specialty: string): string[] | null => {
    const key = specialty.trim().toUpperCase().replace(/[\s-]+/g, '_');
    if (key === 'AUDIOLOGIST' || key === 'HEARING_TEST') return ['AUDIOLOGIST', 'BOTH'];
    if (['SPEECH_THERAPIST', 'CHILD_SPEECH', 'ADULT_SPEECH'].includes(key)) return ['SPEECH_THERAPIST', 'BOTH'];
    if (key === 'BOTH') return ['BOTH'];
    return null;
};

// Doctors' specialties are stored as typed by the sign-up form ("Audiologist", "Speech Therapist", "Both"), so
// matching has to ignore case and treat a space and an underscore alike. (It used to compare capitals exactly, and
// every concern filter returned nothing.)
const SPECIALTY_SPELLINGS: Record<string, string[]> = {
    AUDIOLOGIST: ['audiologist'],
    SPEECH_THERAPIST: ['speech therapist', 'speech_therapist'],
    BOTH: ['both'],
};
const specialtyIn = (keys: string[]) => ({
    OR: keys.flatMap((k) => SPECIALTY_SPELLINGS[k] ?? []).map((v) => ({ specialty: { equals: v, mode: 'insensitive' as const } })),
});

/** Exactly this kind of doctor: only audiologists, only speech therapists, or only those who are both. */
const doctorTypeFilter = (type: string) => {
    const key = type.trim().toUpperCase().replace(/[\s-]+/g, '_');
    return SPECIALTY_SPELLINGS[key] ? specialtyIn([key]) : null;
};

export type DoctorListFilters = {
    language?: string;
    doctorType?: string; // AUDIOLOGIST | SPEECH_THERAPIST | BOTH
    verifiedOnly?: boolean; // only doctors whose registration was verified
    savedOnly?: boolean;
    patientId?: string | null; // viewer, used by savedOnly
};

// A doctor is verified once their registration matched the RCI register or an admin approved their card
const VERIFIED = { OR: [{ rciRegistrationId: { not: null } }, { rciCardVerifiedAt: { not: null } }, { certificationVerifiedAt: { not: null } }] };
const NOT_VERIFIED = { AND: [{ rciRegistrationId: null }, { rciCardVerifiedAt: null }, { certificationVerifiedAt: null }] };

const LIST_SELECT = {
    id: true,
    name: true,
    profileImageKey: true,
    specialty: true,
    city: true,
    locality: true,
    country: true,
    address: true,
    latestQualification: true,
    yearsOfExperience: true,
    languages: true,
    contactNumber: true,
    whatsappNumber: true,
    availableDays: true,
    availableTiming: true,
    state: true,
    timezone: true,
    viewCount: true,
    rciRegistrationId: true,
    rciCardVerifiedAt: true,
    certificationVerifiedAt: true,
} as const;

export const getAllDoctors = async (page: number = 1, limit: number = 10, specialty?: string, sortBy?: string, search?: string, verifiedOnly?: boolean, filters: DoctorListFilters = {}) => {
    try {
        const skip = (page - 1) * limit;
        // Only doctors who finished onboarding are listed
        const where: any = { onboardingStep: OnboardingStep.COMPLETE };
        const and: any[] = [];

        if (search && search.trim()) {
            and.push(...buildSearchFilter(search));
        }

        if (verifiedOnly && RCI_REQUIRED) {
            where.OR = [{ rciRegistrationId: { not: null } }, { rciCardVerifiedAt: { not: null } }, { certificationVerifiedAt: { not: null } }];
        }

        if (specialty) {
            const allowed = specialtiesForFilter(specialty);
            const wanted = CONCERNS_FOR_FILTER[specialty.trim().toUpperCase().replace(/[\s-]+/g, '_')];
            if (allowed && wanted) {
                // Doctors who ticked a matching concern, plus doctors who have not ticked any yet and fit by specialty
                and.push({ OR: [{ concerns: { hasSome: wanted } }, { AND: [{ concerns: { isEmpty: true } }, specialtyIn(allowed)] }] });
            } else {
                and.push(allowed ? specialtyIn(allowed) : { specialty: { contains: specialty, mode: 'insensitive' } });
            }
        }

        if (filters.doctorType) {
            const typeFilter = doctorTypeFilter(filters.doctorType);
            if (typeFilter) and.push(typeFilter);
        }

        if (filters.verifiedOnly) and.push(VERIFIED);

        if (and.length) where.AND = and;

        if (filters.language) {
            where.languages = { has: filters.language };
        }

        if (filters.savedOnly) {
            // No signed-in patient means nothing is saved
            where.savedByPatients = { some: { id: filters.patientId ?? '' } };
        }

        // Verified doctors always come first, then everyone else, each group in the order the patient chose.
        // The two groups are paged as one list: the first page is filled from the verified group, and once it runs
        // out the page carries on into the rest, so no doctor is skipped or repeated from one page to the next.
        const orderBy: any = buildDoctorOrderBy(sortBy);
        const find = (extra: any, from: number, count: number) =>
            prisma.doctor.findMany({ where: { AND: [where, extra] }, skip: from, take: count, orderBy, select: LIST_SELECT });

        const [total, verifiedTotal] = await Promise.all([
            prisma.doctor.count({ where }),
            prisma.doctor.count({ where: { AND: [where, VERIFIED] } }),
        ]);

        const doctors: any[] = [];
        if (skip < verifiedTotal) doctors.push(...(await find(VERIFIED, skip, Math.min(limit, verifiedTotal - skip))));
        if (doctors.length < limit && skip + doctors.length < total) {
            doctors.push(...(await find(NOT_VERIFIED, Math.max(0, skip - verifiedTotal), limit - doctors.length)));
        }

        return {
            data: doctors.map((d) => presentDoctor(d)),
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit)
            }
        };
    } catch (error: any) {
        throw new AppError('Error fetching doctors: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const forgotPassword = async (email: string) => {
    try {
        const doctor = await prisma.doctor.findUnique({ where: { email } });
        // Same answer whether or not the account exists, so this can't be used to find out who is registered
        if (!doctor) return { message: 'If this email is registered, an OTP has been sent.' };

        const otp = generateOTP();
        const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

        await prisma.doctor.update({
            where: { email },
            data: { otp: hashOtp(otp), otpExpiry }
        });

        await emailService.sendEmail(email, 'Reset Password OTP', `<p>Your OTP for password reset is ${otp}</p>`);
        
        return { message: 'If this email is registered, an OTP has been sent.' };
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError('Error initiating password reset: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const verifyResetOtp = async (email: string, otp: string) => {
    try {
        const doctor = await prisma.doctor.findUnique({ where: { email } });
        if (!doctor) throw new AppError('Invalid OTP', BAD_REQUEST);
        if (!otpMatches(doctor.otp, otp)) throw new AppError('Invalid OTP', BAD_REQUEST);
        if (doctor.otpExpiry && new Date() > doctor.otpExpiry) throw new AppError('OTP Expired', BAD_REQUEST);

        return { success: true };
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError('Error verifying reset OTP: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const resetPassword = async (email: string, otp: string, newPassword: string) => {
    try {
        const doctor = await prisma.doctor.findUnique({ where: { email } });
        if (!doctor) throw new AppError('Invalid OTP', BAD_REQUEST);
        if (!otpMatches(doctor.otp, otp)) throw new AppError('Invalid OTP', BAD_REQUEST);
        if (doctor.otpExpiry && new Date() > doctor.otpExpiry) throw new AppError('OTP Expired', BAD_REQUEST);

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        
        await prisma.doctor.update({
            where: { email },
            data: { password: hashedPassword, otp: null, otpExpiry: null }
        });

        return { success: true, message: 'Password reset successfully' };
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError('Error resetting password: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

/**
 * Erases a doctor's personal and payout data now and takes the profile off the listing. Appointment and payment
 * rows stay, tied to the anonymous record, for the financial retention period (PAYMENT_RETENTION_YEARS).
 * The signed provider agreement receipts are kept as the contract record.
 */
export const deleteDoctorAccount = async (doctorId: string) => {
    const doctor = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { id: true, profileImageKey: true } });
    if (!doctor) throw new AppError('Doctor not found', NOT_FOUND);

    const upcoming = await prisma.appointment.count({
        where: { doctorId, status: { in: ['PENDING', 'CONFIRMED'] }, scheduledEnd: { gt: new Date() } },
    });
    if (upcoming > 0) throw new AppError('You have upcoming appointments. Complete or cancel them before deleting your account.', CONFLICT);

    await fileService.deleteFilesFor({ doctorId });
    await removeAvatar(doctor.profileImageKey);

    await prisma.$transaction([
        prisma.lead.deleteMany({ where: { doctorId } }),
        prisma.rciCardSubmission.deleteMany({ where: { doctorId } }),
        prisma.doctorBankAccount.deleteMany({ where: { doctorId } }),
        prisma.aiChat.deleteMany({ where: { userType: 'doctor', userId: doctorId } }),
        prisma.aiSession.deleteMany({ where: { userType: 'doctor', userId: doctorId } }),
        prisma.doctor.update({
            where: { id: doctorId },
            data: {
                email: `deleted-${doctorId}@deleted.invalid`,
                password: null,
                googleId: null,
                name: null,
                profileImageKey: null,
                age: null,
                gender: null,
                languages: [],
                contactNumber: null,
                whatsappNumber: null,
                specialty: null,
                yearsOfExperience: null,
                latestQualification: null,
                address: null,
                city: null,
                locality: null,
                state: null,
                availableDays: [],
                availableTiming: null,
                consultationFee: null,
                razorpayAccountId: null,
                bankAccountNumber: null,
                bankIfsc: null,
                bankBeneficiaryName: null,
                otp: null,
                otpExpiry: null,
                rciRegistrationId: null,
                rciCardVerifiedAt: null,
                certificationNumber: null,
                certificationVerifiedAt: null,
                stateLicenseNumber: null,
                postalCode: null,
                complianceDeadline: null,
                contactConsentAt: null,
                deletedAt: new Date(),
                onboardingStep: OnboardingStep.EMAIL_VERIFIED, // not COMPLETE, so it never appears in the listing
                savedByPatients: { set: [] },
            },
        }),
    ]);
};

/** One finished, live doctor for their public page (the same fields the public list shows). */
export const getPublicDoctor = async (id: string) =>
    prisma.doctor.findFirst({ where: { id, deletedAt: null, onboardingStep: 'COMPLETE' }, select: LIST_SELECT });
