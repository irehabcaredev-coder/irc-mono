
import { Router, Request, Response } from 'express';
import asyncHandler from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import validate from '../middlewares/validateResource';
import { patientPersonalInfoSchema, patientPreferencesSchema } from './patient.schema';
import { loginAnyRole, loginResponse } from '../google-auth-service/login.service';
import * as recovery from '../google-auth-service/recovery.service';
import * as patientService from './patient.service';
import { patientSignupSchema, loginSchema, verifyOtpSchema, forgotPasswordSchema, resetPasswordSchema } from '../google-auth-service/auth.schema';
import { authenticateJWT, AuthenticatedRequest } from '../middlewares/auth.middleware';
import { authLimiter, otpLimiter } from '../middlewares/rateLimit';
import { BAD_REQUEST, FORBIDDEN, NOT_FOUND } from '../utils/httpStatusCodes';
import { patientLinkValid, readAvatar, removeAvatar, replaceAvatar, uploadAvatarMiddleware } from '../file-service/avatar.service';

const router = Router();

router.post('/onboarding/auth', authLimiter, validate(patientSignupSchema), asyncHandler(async (req: Request, res: Response) => {
    await patientService.createPatient(req.body);
    // The same answer whether or not the email already has an account, so nothing in it may come from the account
    res.status(201).json({ success: true, message: 'Check your email.', data: {} });
}));

router.post('/login', authLimiter, validate(loginSchema), asyncHandler(async (req: Request, res: Response) => {
    // A doctor who used this page is signed in as a doctor; the response says which (see loginAnyRole)
    const result = await loginAnyRole(req.body.email, req.body.password, 'patient');
    res.json({ success: true, message: 'Login successful', data: loginResponse(result) });
}));

router.post('/onboarding/verify-otp', otpLimiter, validate(verifyOtpSchema), asyncHandler(async (req: Request, res: Response) => {
    const { email, otp } = req.body;
    const { patient, token } = await patientService.verifyOtp(email, otp);
    res.json({ 
        success: true, 
        message: 'Email verified successfully. You can now proceed with onboarding.',
        data: {
            patientId: patient.id,
            token,
            onboardingStep: patient.onboardingStep
        }
    });
}));


// Profile writes always target the signed-in patient; an id in the request body is never trusted
const requirePatient = (req: AuthenticatedRequest): string => {
    if (req.user?.type !== 'patient') throw new AppError('Forbidden', FORBIDDEN);
    return req.user.id;
};

router.post('/onboarding/personal-info', authenticateJWT, validate(patientPersonalInfoSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const patientId = requirePatient(req);
    const { patientId: _ignored, ...data } = req.body;
    const updated = await patientService.updatePatientProfile(patientId, {
        ...data,
        ...(typeof data.shareContactWithDoctors === 'boolean' ? { shareContactAt: new Date() } : {}),
        onboardingStep: 'PERSONAL_INFO_COMPLETE',
    });
    res.json({ success: true, data: patientService.presentPatient(updated) });
}));

// Auth Routes - Password Reset
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), asyncHandler(async (req: Request, res: Response) => {
    const result = await recovery.requestReset(req.body.email);
    res.json({ ...result });
}));

router.post('/verify-reset-otp', otpLimiter, validate(verifyOtpSchema), asyncHandler(async (req: Request, res: Response) => {
    const { email, otp } = req.body;
    const result = await recovery.verifyResetCode(email, otp);
    res.json({ success: true, data: result });
}));

router.post('/reset-password', otpLimiter, validate(resetPasswordSchema), asyncHandler(async (req: Request, res: Response) => {
    const { email, otp, newPassword } = req.body;
    const result = await recovery.resetPassword(email, otp, newPassword);
    res.json({ ...result });
}));

// The patient's own choice about what doctors may see; can be changed at any time
router.patch('/me/preferences', authenticateJWT, validate(patientPreferencesSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const updated = await patientService.updatePatientProfile(requirePatient(req), {
        shareContactWithDoctors: req.body.shareContactWithDoctors,
        shareContactAt: new Date(),
    });
    res.json({ success: true, data: patientService.presentPatient(updated) });
}));

// Account deletion: personal data is erased now; payment records are kept for the legal retention period
router.delete('/me', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    await patientService.deletePatientAccount(requirePatient(req));
    res.json({ success: true, message: 'Your account and personal data have been deleted.' });
}));

// Saved Doctors
router.post('/saved-doctors', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const result = await patientService.saveDoctor(requirePatient(req), req.body.doctorId);
    res.json({ success: true, data: patientService.presentPatient(result) });
}));

router.delete('/saved-doctors', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const result = await patientService.unsaveDoctor(requirePatient(req), req.body.doctorId);
    res.json({ success: true, data: patientService.presentPatient(result) });
}));

router.get('/:patientId/saved-doctors', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (requirePatient(req) !== req.params.patientId) throw new AppError('Forbidden', FORBIDDEN);
    const result = await patientService.getSavedDoctors(req.params.patientId as string);
    res.json({ success: true, data: result });
}));

// The doctors this patient has asked for an appointment
router.get('/me/requests', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, data: await patientService.getMyRequests(requirePatient(req)) });
}));

// Profile photo upload / remove for the signed-in patient
router.put('/me/avatar', authenticateJWT, uploadAvatarMiddleware, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const patientId = requirePatient(req);
    if (!req.file) throw new AppError('Please choose a photo to upload.', BAD_REQUEST);
    const current = await patientService.findPatientById(patientId);
    if (!current) throw new AppError('Patient not found', NOT_FOUND);
    const { url } = await replaceAvatar('patient', patientId, req.file.buffer, current.profileImageKey,
        (key) => patientService.updatePatientProfile(patientId, { profileImageKey: key }));
    res.json({ success: true, data: { profileImageUrl: url } });
}));

router.delete('/me/avatar', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const patientId = requirePatient(req);
    const current = await patientService.findPatientById(patientId);
    if (!current) throw new AppError('Patient not found', NOT_FOUND);
    await patientService.updatePatientProfile(patientId, { profileImageKey: null });
    await removeAvatar(current.profileImageKey);
    res.json({ success: true, data: { profileImageUrl: null } });
}));

// Serve a patient's profile photo only with a signed, unexpired link
router.get('/:id/avatar', asyncHandler(async (req: Request, res: Response) => {
    const patient = await patientService.findPatientById(req.params.id as string);
    if (!patient || patient.deletedAt || !patient.profileImageKey) throw new AppError('Avatar not found', NOT_FOUND);
    // The link is signed and expires after an hour or two, and only authenticated responses contain one
    if (!patientLinkValid(patient.id, patient.profileImageKey, req.query)) throw new AppError('Avatar not found', NOT_FOUND);
    const img = await readAvatar(patient.profileImageKey);
    if (!img) throw new AppError('Avatar not found', NOT_FOUND);
    res.setHeader('Content-Type', img.contentType);
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.send(img.body);
}));

// A patient can read only their own record
router.get('/:id', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (requirePatient(req) !== req.params.id) throw new AppError('Forbidden', FORBIDDEN);
    const patient = await patientService.findPatientById(req.params.id as string);
    if (!patient) throw new AppError('Patient not found', NOT_FOUND);
    res.json({ success: true, data: patientService.presentPatient(patient) });
}));

export default router;
