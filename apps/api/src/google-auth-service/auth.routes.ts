
import { Router } from 'express';
import passport from 'passport';
import { authLimiter, otpLimiter } from '../middlewares/rateLimit';
import validate from '../middlewares/validateResource';
import asyncHandler from '../utils/asyncHandler';
import { forgotPasswordSchema, verifyOtpSchema, resetPasswordSchema } from './auth.schema';
import * as recovery from './recovery.service';
import { issueAuthCode, redeemAuthCode } from './authCode';

const router = Router();
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
// Doctors live on their own domain; fall back to the main site until DOCTORS_FRONTEND_URL is set
const DOCTORS_FRONTEND_URL = process.env.DOCTORS_FRONTEND_URL || FRONTEND_URL;

// Google OAuth Routes. The account type (and a patient's consent) lives in the server session, and passport's
// `state: true` ties the callback to the browser that started it, so a forged callback is rejected.
declare module 'express-session' {
    interface SessionData { oauth?: { type: 'doctor' | 'patient'; consent: boolean } }
}

const startGoogle = (type: 'doctor' | 'patient') => (req: any, res: any, next: any) => {
    req.session.oauth = { type, consent: req.query.consent === 'true' };
    passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, next);
};
router.get('/google/doctor', startGoogle('doctor'));
router.get('/google/patient', startGoogle('patient'));

// Callback
router.get('/google/callback', 
    passport.authenticate('google', { session: false, failureRedirect: `${FRONTEND_URL}/login?auth_error=google_failed` }),
    (req: any, res) => {
        const oauthType = req.session.oauth?.type;
        delete req.session.oauth;
        const result = req.user;
        if (result && result.success) {
            const { token, redirectTo, user } = result;
            // The button the person pressed decides it. A doctor who has not finished onboarding has no specialty yet.
            const userType = result.switchedTo ?? oauthType ?? (user.specialty ? 'doctor' : 'patient');
            // The site normally gets a one-time code. While an older build of the site is still live (it only understands
            // ?token=), set OAUTH_LEGACY_TOKEN_REDIRECT=true. Turn it off again once the site is updated: a token in the
            // address ends up in browser history and logs.
            const credential = process.env.OAUTH_LEGACY_TOKEN_REDIRECT === 'true' ? `token=${token}` : `code=${issueAuthCode(token)}`;
            
              const redirectUrl = `${userType === 'doctor' ? DOCTORS_FRONTEND_URL : FRONTEND_URL}${redirectTo}?${credential}&userType=${userType}&isNewUser=${result.isNewUser}&isReturningIncompleteUser=${result.isReturningIncompleteUser || false}${result.switchedTo ? '&switched=1' : ''}`;
            
            res.redirect(redirectUrl);
        } else {
            const reason = result?.reason || 'google_failed';
            // A new patient who has not ticked the Privacy Policy goes to the sign-up form, which asks them to tick it
            const patientPage = reason === 'consent_required' ? '/login?mode=register&' : '/login?';
            res.redirect(oauthType === 'doctor' ? `${DOCTORS_FRONTEND_URL}/auth?auth_error=${reason}` : `${FRONTEND_URL}${patientPage}auth_error=${reason}`);
        }
    }
);

// The page swaps the one-time code from the redirect for the login token
router.post('/exchange', authLimiter, (req, res) => {
    const token = redeemAuthCode(req.body?.code);
    if (!token) return res.status(400).json({ success: false, message: 'This sign-in link has expired. Please sign in again.' });
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: { token } });
});

// Password recovery. The same three steps work from the patient page and the doctor page (see recovery.service.ts).
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), asyncHandler(async (req, res) => {
    res.json(await recovery.requestReset(req.body.email));
}));

router.post('/verify-reset-otp', otpLimiter, validate(verifyOtpSchema), asyncHandler(async (req, res) => {
    res.json({ success: true, data: await recovery.verifyResetCode(req.body.email, req.body.otp) });
}));

router.post('/reset-password', otpLimiter, validate(resetPasswordSchema), asyncHandler(async (req, res) => {
    res.json(await recovery.resetPassword(req.body.email, req.body.otp, req.body.newPassword));
}));

export default router;
