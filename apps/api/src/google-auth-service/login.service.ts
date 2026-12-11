import bcrypt from 'bcrypt';
import { Doctor, Patient } from '@prisma/client';
import prisma from '../config/prisma';
import { AppError } from '../utils/AppError';
import { UNAUTHORIZED } from '../utils/httpStatusCodes';
import { generateToken } from './auth.service';
import { startComplianceGraceIfNeeded } from '../doctor-service/rci.service';

export type Role = 'patient' | 'doctor';

export type LoginResult =
    | { role: 'patient'; patient: Patient; token: string }
    | { role: 'doctor'; doctor: Doctor; token: string };

/**
 * Signs someone in from either login page. People pick the wrong page (a doctor on the patient page, or the reverse),
 * so the account that the password belongs to decides the role, and the page only breaks a tie when the same password
 * opens both. The role is only revealed after the password is right, so a wrong password stays a generic error and the
 * page cannot be used to find out who has an account.
 */
export const loginAnyRole = async (email: string, password: string, page: Role): Promise<LoginResult> => {
    const [patient, doctor] = await Promise.all([
        prisma.patient.findFirst({ where: { email, deletedAt: null } }),
        prisma.doctor.findFirst({ where: { email, deletedAt: null } }),
    ]);

    const matches: Role[] = [];
    if (patient?.password && (await bcrypt.compare(password, patient.password))) matches.push('patient');
    if (doctor?.password && (await bcrypt.compare(password, doctor.password))) matches.push('doctor');

    if (matches.length === 0) {
        // Every account on this email was made with Google and has no password: say so instead of "invalid"
        const accounts = [patient, doctor].filter(Boolean) as Array<Patient | Doctor>;
        if (accounts.length > 0 && accounts.every((a) => !a.password)) {
            throw new AppError(
                'This email signs in with Google. Please choose "Continue with Google" instead of a password.',
                UNAUTHORIZED,
                'GOOGLE_ACCOUNT',
            );
        }
        throw new AppError('Invalid credentials', UNAUTHORIZED);
    }

    const role = matches.includes(page) ? page : matches[0];
    if (role === 'doctor') {
        await startComplianceGraceIfNeeded(doctor!);
        return { role, doctor: doctor!, token: generateToken(doctor!.id, doctor!.email, 'doctor') };
    }
    return { role, patient: patient!, token: generateToken(patient!.id, patient!.email, 'patient') };
};

/** The JSON both login routes send back. `role` tells the page which kind of account actually signed in. */
export const loginResponse = (result: LoginResult) => {
    if (result.role === 'doctor') {
        const { doctor, token } = result;
        return { role: 'doctor' as const, doctorId: doctor.id, token, email: doctor.email, name: doctor.name, onboardingStep: doctor.onboardingStep };
    }
    const { patient, token } = result;
    return { role: 'patient' as const, patientId: patient.id, token, email: patient.email, name: patient.name, onboardingStep: patient.onboardingStep };
};
