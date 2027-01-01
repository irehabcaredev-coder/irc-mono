import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { Request } from 'express';

const message = { success: false, status: 'fail', message: 'Too many attempts. Please try again later.' };
const base = { standardHeaders: 'draft-7' as const, legacyHeaders: false, message };

/** Sign-up, login and "forgot password" requests, per IP. */
export const authLimiter = rateLimit({ ...base, windowMs: 15 * 60_000, limit: 20 });

/** Browsing the specialist list and profiles: fine for a person, too slow for a script copying every record. */
export const browseLimiter = rateLimit({ ...base, windowMs: 60_000, limit: 90 });

/** A patient asking doctors for appointments: generous for real use, tight enough to stop mass-mailing doctors. */
export const requestLimiter = rateLimit({ ...base, windowMs: 60 * 60_000, limit: 20 });

/** Follow-up notes: plenty for a real conversation, far too few for spam. */
export const messageLimiter = rateLimit({ ...base, windowMs: 60 * 60_000, limit: 30 });

/**
 * OTP checks and password resets: a limit per email and IP on WRONG tries, so one machine cannot sweep the 6-digit codes.
 * Right answers are not counted, so someone who mistyped a few times can still finish. The stricter cap is per account:
 * five wrong tries cancel a code whatever IP they come from (see recovery.service.ts).
 */
export const otpLimiter = rateLimit({
    ...base,
    windowMs: 10 * 60_000,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req: Request) => `${ipKeyGenerator(req.ip ?? '')}:${String(req.body?.email ?? '').toLowerCase()}`,
});
