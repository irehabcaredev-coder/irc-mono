
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { OnboardingStep, PatientOnboardingStep } from '@prisma/client';
import { releaseDeletedAccounts } from './account-release';
import prisma from '../config/prisma';
import { errorForLog } from '../utils/logSafe';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST, INTERNAL_SERVER_ERROR } from '../utils/httpStatusCodes';
import { PRIVACY_POLICY_VERSION } from '../config/retention';
import { startComplianceGraceIfNeeded } from '../doctor-service/rci.service';
import { jwtSecret } from '../config/secrets';
import { generateOTP } from '../utils/otp';

export { generateOTP };

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export const hashPassword = async (password: string) => {
    return await bcrypt.hash(password, 10);
};

export const comparePassword = async (password: string, hash: string) => {
    return await bcrypt.compare(password, hash);
};

export const generateToken = (id: string, email: string, type: 'doctor' | 'patient') => {
    const payload: any = { id, email, type };
    if (type === 'doctor') payload.doctorId = id;
    if (type === 'patient') payload.patientId = id;
    
    return jwt.sign(payload, jwtSecret(), { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions);
};

const googleAuthForRole = async (googleId: string, email: string, name: string, userType: 'doctor' | 'patient', opts: { consent?: boolean } = {}) => {
    try {
        if (userType === 'doctor') {
            let doctor = await prisma.doctor.findUnique({
                where: { googleId } as any
            });

            if (doctor) {
                const isOnboardingComplete = doctor.onboardingStep === OnboardingStep.COMPLETE;
                await startComplianceGraceIfNeeded(doctor);
                const token = generateToken(doctor.id, doctor.email, 'doctor');
                
                return {
                    success: true,
                    isNewUser: false,
                    isReturningIncompleteUser: !isOnboardingComplete,
                    user: doctor,
                    token,
                    redirectTo: isOnboardingComplete ? '/dashboard' : '/onboarding'
                };
            }

            doctor = await prisma.doctor.findUnique({
                where: { email }
            });

            if (doctor) {
                if (doctor.onboardingStep !== OnboardingStep.COMPLETE) {
                    // Keep the doctor's progress and the name they typed. Google proves the email, so an account still
                    // waiting for its email code moves on to the first sign-up step; any later step stays where it is.
                    const unverified = doctor.onboardingStep === OnboardingStep.EMAIL_VERIFIED;
                    const updatedDoctor = await prisma.doctor.update({
                        where: { email },
                        data: {
                            googleId,
                            name: doctor.name || name,
                            ...(unverified ? { onboardingStep: OnboardingStep.PERSONAL_INFO_COMPLETE, otp: null, otpExpiry: null } : {})
                        } as any
                    });

                    const token = generateToken(updatedDoctor.id, updatedDoctor.email, 'doctor');
                    return {
                        success: true,
                        isNewUser: false,
                        isReturningIncompleteUser: true,
                        user: updatedDoctor,
                        token,
                        redirectTo: '/onboarding'
                    };
                } else {
                    const updatedDoctor = await prisma.doctor.update({
                        where: { email },
                        data: { googleId } as any
                    });

                    await startComplianceGraceIfNeeded(updatedDoctor);
                    const token = generateToken(updatedDoctor.id, updatedDoctor.email, 'doctor');
                    return {
                        success: true,
                        isNewUser: false,
                        isReturningIncompleteUser: false,
                        user: updatedDoctor,
                        token,
                        redirectTo: '/dashboard'
                    };
                }
            }

            // A new doctor account needs the privacy notice accepted first, as for patients
            if (!opts.consent) throw new AppError('Please accept the Privacy Policy to create an account', BAD_REQUEST);
            const newDoctor = await prisma.doctor.create({
                data: {
                    email,
                    googleId,
                    name,
                    onboardingStep: OnboardingStep.PERSONAL_INFO_COMPLETE,
                    privacyConsentAt: new Date(),
                    privacyConsentVersion: PRIVACY_POLICY_VERSION
                } as any
            });

            const token = generateToken(newDoctor.id, newDoctor.email, 'doctor');
            return {
                success: true,
                isNewUser: true,
                isReturningIncompleteUser: false,
                user: newDoctor,
                token,
                redirectTo: '/onboarding'
            };

        } else {
            let patient = await prisma.patient.findUnique({
                where: { googleId } as any
            });

            if (patient) {
                const token = generateToken(patient.id, patient.email, 'patient');
                return {
                    success: true,
                    isNewUser: false,
                    isReturningIncompleteUser: false,
                    user: patient,
                    token,
                    redirectTo: patient.name ? '/patients' : '/patients' 
                };
            }

            patient = await prisma.patient.findUnique({
                where: { email }
            });

            if (patient) {
                const isIncomplete = !patient.name || !patient.phone || !patient.city;
                
                if (isIncomplete) {
                    const updatedPatient = await prisma.patient.update({
                        where: { email },
                        data: { 
                            googleId,
                            name: patient.name || name,
                            onboardingStep: PatientOnboardingStep.PERSONAL_INFO_COMPLETE
                        } as any
                    });

                    const token = generateToken(updatedPatient.id, updatedPatient.email, 'patient');
                    return {
                        success: true,
                        isNewUser: false,
                        isReturningIncompleteUser: true,
                        user: updatedPatient,
                        token,
                        redirectTo: '/patients'
                    };
                } else {
                    const updatedPatient = await prisma.patient.update({
                        where: { email },
                        data: { googleId } as any
                    });

                    const token = generateToken(updatedPatient.id, updatedPatient.email, 'patient');
                    return {
                        success: true,
                        isNewUser: false,
                        isReturningIncompleteUser: false,
                        user: updatedPatient,
                        token,
                        redirectTo: '/patients'
                    };
                }
            }

            // A new patient account needs the privacy notice accepted first; the sign-in page sends that along
            if (!opts.consent) throw new AppError('Please accept the Privacy Policy to create an account', BAD_REQUEST);
            const newPatient = await prisma.patient.create({
                data: {
                    email,
                    googleId,
                    name,
                    onboardingStep: PatientOnboardingStep.PERSONAL_INFO_COMPLETE,
                    privacyConsentAt: new Date(),
                    privacyConsentVersion: PRIVACY_POLICY_VERSION
                } as any
            });

            const token = generateToken(newPatient.id, newPatient.email, 'patient');
            return {
                success: true,
                isNewUser: true,
                isReturningIncompleteUser: false,
                user: newPatient,
                token,
                redirectTo: '/patients'
            };
        }
    } catch (error: any) {
        console.error('Google auth handler error:', errorForLog(error));
        if (error instanceof AppError) throw error;
        throw new AppError('Google authentication failed: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

const hasAccount = async (role: 'doctor' | 'patient', googleId: string, email: string) => {
    const where = { OR: [{ googleId }, { email }] } as any;
    const found = role === 'doctor' ? await prisma.doctor.findFirst({ where, select: { id: true } }) : await prisma.patient.findFirst({ where, select: { id: true } });
    return !!found;
};

/**
 * People press the wrong Google button (a doctor on the patient page, or the reverse). Google proves the email is theirs, so
 * if there is no account of the kind they asked for but there is one of the other kind, sign them in to that one instead of
 * creating a second account or showing a confusing error. `switchedTo` tells the caller which site to send them to.
 */
export const handleGoogleAuth = async (googleId: string, email: string, name: string, userType: 'doctor' | 'patient', opts: { consent?: boolean } = {}) => {
    email = email.trim().toLowerCase();
    // A deleted account must not be reused or block a new sign-up with the same email or Google account
    await releaseDeletedAccounts(email, googleId);
    const other = userType === 'doctor' ? 'patient' : 'doctor';
    if (!(await hasAccount(userType, googleId, email)) && (await hasAccount(other, googleId, email))) {
        const result = await googleAuthForRole(googleId, email, name, other, opts);
        return { ...result, switchedTo: other };
    }
    return googleAuthForRole(googleId, email, name, userType, opts);
};
