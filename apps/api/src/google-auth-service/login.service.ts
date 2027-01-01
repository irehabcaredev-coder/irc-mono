import { randomUUID } from 'crypto';
import bcrypt from 'bcrypt';
import { Doctor, Patient } from '@prisma/client';
import prisma from '../config/prisma';
import { AppError } from '../utils/AppError';
import { UNAUTHORIZED } from '../utils/httpStatusCodes';
import { generateToken } from './auth.service';
import { startComplianceGraceIfNeeded } from '../doctor-service/rci.service';

export type Role = 'patient' | 'doctor';

// Compared with when there is no password to compare with
const NO_PASSWORD = bcrypt.hash(randomUUID(), 10);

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

    // Always two comparisons, so an email without an account (or without a password) takes as long to refuse as a real one
    const [patientOk, doctorOk] = await Promise.all([patient, doctor].map(async (a) => bcrypt.compare(password, a?.password ?? (await NO_PASSWORD))));
    const matches: Role[] = [];
    if (patient?.password && patientOk) matches.push('patient');
    if (doctor?.password && doctorOk) matches.push('doctor');

    // The same words for everyone. Saying "this email signs in with Google" would confirm that the email has an account.
    if (matches.length === 0) throw new AppError('Wrong email or password. If you signed up with Google, choose "Continue with Google".', UNAUTHORIZED);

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
