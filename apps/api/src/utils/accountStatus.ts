import prisma from '../config/prisma';
import { issuedBeforePasswordChange } from './tokenAge';

/**
 * A login token outlives the account it was issued for, so every request checks the account still exists, was not
 * deleted, and that the token was issued after the last password reset (`issuedAt` is the token's `iat`). Admin tokens are
 * checked by the admin routes themselves.
 */
export const isAccountActive = async (type: unknown, id: unknown, issuedAt?: unknown): Promise<boolean> => {
    if (typeof id !== 'string') return false;
    if (type === 'doctor') {
        const row = await prisma.doctor.findUnique({ where: { id }, select: { deletedAt: true, passwordChangedAt: true } });
        return !!row && !row.deletedAt && !issuedBeforePasswordChange(issuedAt, row.passwordChangedAt);
    }
    if (type === 'patient') {
        const row = await prisma.patient.findUnique({ where: { id }, select: { deletedAt: true, passwordChangedAt: true } });
        return !!row && !row.deletedAt && !issuedBeforePasswordChange(issuedAt, row.passwordChangedAt);
    }
    return true;
};
