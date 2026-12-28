import prisma from '../config/prisma';
import { AppError } from '../utils/AppError';
import { CONFLICT } from '../utils/httpStatusCodes';
import type { Role } from './login.service';

type Existing = { password: string | null; onboardingStep: string } | null;

/** Message for an email that already has a finished account of the kind being created */
export const accountExistsError = (existing: { password: string | null }) =>
    existing.password
        ? new AppError('This email already has an account. Please log in, or choose "Forgot password" if you do not remember it.', CONFLICT, 'ACCOUNT_EXISTS')
        : new AppError('This email already has an account that signs in with Google. Please choose "Continue with Google".', CONFLICT, 'GOOGLE_ACCOUNT');

/**
 * A doctor who tries to sign up as a patient (or the reverse) has almost always picked the wrong page. Tell them once,
 * and let them go on if they really want a second account. `confirmed` is true on the repeat request.
 */
export const warnIfOtherRoleExists = async (email: string, creating: Role, existingOwn: Existing, confirmed?: boolean) => {
    if (existingOwn || confirmed) return;
    const other = creating === 'patient' ? await prisma.doctor.findUnique({ where: { email }, select: { id: true } }) : await prisma.patient.findUnique({ where: { email }, select: { id: true } });
    if (!other) return;
    // People see "specialist", the role is still called doctor in the code
    const has = creating === 'patient' ? 'specialist' : 'patient';
    const making = creating === 'doctor' ? 'specialist' : creating;
    throw new AppError(
        `This email already has a ${has} account. Log in as a ${has}, or continue to create a separate ${making} account.`,
        CONFLICT,
        'OTHER_ROLE_EXISTS',
    );
};
