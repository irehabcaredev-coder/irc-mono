import prisma from '../config/prisma';
import { issuedBeforePasswordChange } from './tokenAge';

/**
 * A login token outlives the account it was issued for, so every request checks the account still exists, was not
 * deleted, and that the token was issued after the last password reset (`issuedAt` is the token's `iat`). Admin tokens are
 * checked by the admin routes themselves.
 */
export type SessionState = 'active' | 'gone' | 'signed_out';

/**
 * Why a login token is or is not accepted: 'gone' (the account was deleted or never existed), 'signed_out' (the password was
 * reset after this login, so the person just has to log in again) or 'active'.
 */
export const sessionState = async (type: unknown, id: unknown, issuedAt?: unknown): Promise<SessionState> => {
    if (typeof id !== 'string') return 'gone';
    if (type === 'doctor' || type === 'patient') {
        const select = { deletedAt: true, passwordChangedAt: true };
        const row = type === 'doctor' ? await prisma.doctor.findUnique({ where: { id }, select }) : await prisma.patient.findUnique({ where: { id }, select });
        if (!row || row.deletedAt) return 'gone';
        return issuedBeforePasswordChange(issuedAt, row.passwordChangedAt) ? 'signed_out' : 'active';
    }
    return 'active';
};

export const isAccountActive = async (type: unknown, id: unknown, issuedAt?: unknown): Promise<boolean> => (await sessionState(type, id, issuedAt)) === 'active';
