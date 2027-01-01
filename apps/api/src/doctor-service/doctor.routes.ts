
import { Router } from 'express';
import { getOptionalUser } from '../middlewares/optionalAuth';
import multer from 'multer';
import asyncHandler from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST, FORBIDDEN, NOT_FOUND } from '../utils/httpStatusCodes';
import validate from '../middlewares/validateResource';
import { onboardingPersonalInfoSchema, onboardingProfessionalInfoSchema, onboardingAvailabilitySchema, countrySchema, concernsSchema, profileUpdateSchema, CERTIFICATION_NUMBER } from './doctor.schema';
import { COUNTRY_CONFIG } from '../country-service/country.config';
import { feeProblem, toMinorUnits } from './fees';
import { timezoneAllowed, suggestTimezone } from '../country-service/timezones';
import * as bankService from './bank.service';
import { readAvatar, removeAvatar, replaceAvatar, uploadAvatarMiddleware } from '../file-service/avatar.service';
import { unlockSchema, saveBankSchema } from './bank.schema';
import { normalizeConcerns } from './concerns';
import * as doctorService from './doctor.service';
import { loginAnyRole, loginResponse } from '../google-auth-service/login.service';
import * as recovery from '../google-auth-service/recovery.service';
import * as dashboardService from './dashboard.service';
import * as patientsService from './patients.service';
import * as rciService from './rci.service';
import { presentDoctor } from './doctorPrivacy';
import { assertAgreementAccepted, hasAcceptedCurrent } from '../agreements/agreement.service';
import { rciVerifySchema } from './doctor.schema';
import * as leadService from '../lead-service/lead.service'; // For lead compatibility
import { doctorSignupSchema, loginSchema, verifyOtpSchema, forgotPasswordSchema, resetPasswordSchema } from '../google-auth-service/auth.schema';
import { NextFunction, Request, Response } from 'express';
import { authenticateJWT, AuthenticatedRequest } from '../middlewares/auth.middleware'; // Import Auth Middleware
import { authLimiter, otpLimiter, requestLimiter, browseLimiter } from '../middlewares/rateLimit';
import { appointmentRequestSchema } from '../lead-service/lead.schema';

const router = Router();

// The card is held in memory just long enough to validate and store it
const cardUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: rciService.MAX_CARD_BYTES, files: 1 } });
const uploadCard = (req: Request, res: Response, next: NextFunction) =>
    cardUpload.single('card')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
            return next(new AppError(err.code === 'LIMIT_FILE_SIZE' ? 'The file is too large. The limit is 5 MB.' : err.message, 400));
        }
        next(err);
    });

// Profile writes always target the signed-in doctor; an id in the request body is never trusted
const onboardingDoctorId = (req: AuthenticatedRequest): string => {
    if (req.user?.type !== 'doctor') throw new AppError('Forbidden', FORBIDDEN);
    return req.user.doctorId;
};

// Auth Routes for Doctor
router.post('/onboarding/auth', authLimiter, validate(doctorSignupSchema), asyncHandler(async (req: Request, res: Response) => {
    await doctorService.createDoctor(req.body);
    // The same answer whether or not the email already has an account, so nothing in it may come from the account
    res.status(201).json({ success: true, message: 'Check your email.', data: {} });
}));

router.post('/login', authLimiter, validate(loginSchema), asyncHandler(async (req: Request, res: Response) => {
    // A patient who used this page is signed in as a patient; the response says which (see loginAnyRole)
    const result = await loginAnyRole(req.body.email, req.body.password, 'doctor');
    res.json({ success: true, message: 'Login successful', data: loginResponse(result) });
}));

router.post('/onboarding/verify-otp', otpLimiter, validate(verifyOtpSchema), asyncHandler(async (req: Request, res: Response) => {
    const { email, otp } = req.body;
    const { doctor, token } = await doctorService.verifyOtp(email, otp);
    res.json({ 
        success: true, 
        message: 'Email verified successfully. You can now proceed with onboarding.',
        data: {
            doctorId: doctor.id,
            token,
            onboardingStep: doctor.onboardingStep
        }
    });
}));


router.post('/onboarding/rci-verify', authenticateJWT, validate(rciVerifySchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (req.user?.type !== 'doctor') throw new AppError('Forbidden', FORBIDDEN);
    const result = await rciService.verifyRegistration(req.user.doctorId, req.body.registrationNo);
    res.json({ success: true, data: result });
}));

router.post('/onboarding/rci-card', authenticateJWT, uploadCard, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (req.user?.type !== 'doctor') throw new AppError('Forbidden', FORBIDDEN);
    const registrationNo = typeof req.body?.registrationNo === 'string' ? req.body.registrationNo : undefined;
    const submission = await rciService.submitCard(req.user.doctorId, req.file, registrationNo);
    res.status(201).json({ success: true, data: submission });
}));

router.get('/onboarding/rci-card', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (req.user?.type !== 'doctor') throw new AppError('Forbidden', FORBIDDEN);
    res.json({ success: true, data: await rciService.getCardStatus(req.user.doctorId) });
}));

// Step one of registration: the country decides the fields, the credential and the clock that follow
router.post('/onboarding/country', authenticateJWT, validate(countrySchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const doctorId = onboardingDoctorId(req);
    const doctor = await doctorService.findDoctorById(doctorId);
    if (!doctor) throw new AppError('Doctor not found', NOT_FOUND);
    if (doctor.onboardingStep === 'COMPLETE') throw new AppError('Your country cannot be changed after registration. Contact support.', BAD_REQUEST);
    const country = req.body.country as keyof typeof COUNTRY_CONFIG;
    await doctorService.updateDoctorProfile(doctorId, { country, countrySelectedAt: new Date(), timezone: suggestTimezone(country) });
    res.json({ success: true, data: { country } });
}));

// United States: the ASHA certificate, as an upload an admin reviews (the number is typed in the professional step)
router.post('/onboarding/credential', authenticateJWT, uploadCard, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const doctorId = onboardingDoctorId(req);
    const doctor = await doctorService.findDoctorById(doctorId);
    if (doctor?.country !== 'USA') throw new AppError('A certificate upload is for clinicians in the United States', BAD_REQUEST);
    res.status(201).json({ success: true, data: await rciService.submitCard(doctorId, req.file, undefined, 'ASHA_CERT') });
}));

router.get('/onboarding/credential', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, data: await rciService.getCardStatus(onboardingDoctorId(req), 'ASHA_CERT') });
}));

router.post('/onboarding/personal-info', authenticateJWT, validate(onboardingPersonalInfoSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const doctorId = onboardingDoctorId(req);
    const { doctorId: _ignored, contactConsent: _consent, ...data } = req.body;
    const current = await doctorService.findDoctorById(doctorId);
    if (!current?.countrySelectedAt) throw new AppError('Choose your country first', BAD_REQUEST);
    await rciService.assertRciVerified(doctorId);
    const updated = await doctorService.updateDoctorProfile(doctorId, { ...data, contactConsentAt: new Date(), onboardingStep: 'PROFESSIONAL_INFO_COMPLETE' }); 
    res.json({ success: true, data: presentDoctor(updated, doctorId) });
}));

router.post('/onboarding/professional-info', authenticateJWT, validate(onboardingProfessionalInfoSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const doctorId = onboardingDoctorId(req);
    const { doctorId: _ignored, ...data } = req.body;
    await rciService.assertRciVerified(doctorId);
    await assertAgreementAccepted(doctorId);
    // Only concerns that fit the specialty are kept, and at least one must remain
    const concerns = normalizeConcerns(data.specialty, data.concerns);
    if (concerns.length === 0) throw new AppError('Choose at least one thing you treat that fits your specialty', BAD_REQUEST);
    // United States: the certification number, or an uploaded certificate, or both. At least one.
    const { certificationType: typed, certificationNumber: number, stateLicenseNumber, ...professional } = data;
    const doctor = await doctorService.findDoctorById(doctorId);
    let credential: Record<string, any> = {};
    if (doctor?.country === 'USA') {
        const certNumber = (number ?? doctor.certificationNumber ?? '').trim().toUpperCase();
        const upload = await rciService.getCardStatus(doctorId, 'ASHA_CERT');
        if (!certNumber && !(upload && upload.status !== 'REJECTED')) {
            throw new AppError('Enter your CCC-SLP or CCC-A certification number, or upload your certificate', BAD_REQUEST);
        }
        // CCC-SLP for speech-language pathologists, CCC-A for audiologists; someone who is both says which
        const fromSpecialty = professional.specialty === 'Audiologist' ? 'CCC_A' : professional.specialty === 'Speech Therapist' ? 'CCC_SLP' : null;
        const certificationType = fromSpecialty ?? typed ?? doctor.certificationType ?? null;
        if (certNumber && !certificationType) throw new AppError('Choose whether the number is a CCC-SLP or a CCC-A', BAD_REQUEST);
        credential = { certificationType, certificationNumber: certNumber || null, stateLicenseNumber: stateLicenseNumber?.trim() || null };
    }
    const updated = await doctorService.updateDoctorProfile(doctorId, { ...professional, ...credential, concerns, ...(professional.ageGroups ? { ageGroups: [...new Set(professional.ageGroups)] } : {}), onboardingStep: 'AVAILABILITY_COMPLETE' }); 
    res.json({ success: true, data: presentDoctor(updated, doctorId) });
}));

router.post('/onboarding/availability', authenticateJWT, validate(onboardingAvailabilitySchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const doctorId = onboardingDoctorId(req);
    const { doctorId: _ignored, consultationFee, timezone, postalCode, ...data } = req.body;
    await rciService.assertRciVerified(doctorId);
    await assertAgreementAccepted(doctorId);
    const doctor = await doctorService.findDoctorById(doctorId);
    if (!doctor?.countrySelectedAt) throw new AppError('Choose your country first', BAD_REQUEST);

    // The country is the one chosen in step one; the rest of the fields must fit it
    const country = doctor.country as keyof typeof COUNTRY_CONFIG;
    const cfg = COUNTRY_CONFIG[country];
    if (cfg.stateRequired && !data.state?.trim()) throw new AppError('Choose a city so we know your state', BAD_REQUEST);
    if (cfg.postalCodeRequired && !postalCode) throw new AppError('Enter your ZIP code', BAD_REQUEST);
    // The doctor may pick any real zone; without a choice it comes from their city
    const clock = timezone ?? suggestTimezone(country, data.state, data.city);
    if (!timezoneAllowed(country, clock)) throw new AppError('Choose the time zone your hours are in', BAD_REQUEST);
    const feeError = feeProblem(country, consultationFee);
    if (feeError) throw new AppError(feeError, BAD_REQUEST);

    // Registration is complete here. Bank details are added later from the profile, and only needed before payouts.
    const updated = await doctorService.updateDoctorProfile(doctorId, {
        ...data,
        postalCode: cfg.postalCodeRequired ? postalCode : null,
        timezone: clock,
        consultationFee: toMinorUnits(consultationFee),
        onboardingStep: 'COMPLETE',
    });
    res.json({ success: true, data: presentDoctor(updated, doctorId) });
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

const VALID_DOCTOR_SORT_OPTIONS = ['experience_desc', 'experience_asc'];

router.get('/', browseLimiter, asyncHandler(async (req: Request, res: Response) => {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 10));
    const specialty = req.query.specialty as string | undefined;
    const sortByParam = req.query.sortBy as string | undefined;
    const sortBy = VALID_DOCTOR_SORT_OPTIONS.includes(sortByParam || '') ? sortByParam : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const language = typeof req.query.lang === 'string' && req.query.lang.trim() ? req.query.lang.trim() : undefined;
    const viewer = await getOptionalUser(req);
    const result = await doctorService.getAllDoctors(page, limit, specialty, sortBy, search, req.query.verified === 'true', {
        language,
        doctorType: typeof req.query.type === 'string' ? req.query.type : undefined,
        verifiedOnly: req.query.verifiedOnly === 'true',
        savedOnly: req.query.saved === 'true',
        patientId: viewer?.type === 'patient' ? viewer.id : null,
        age: typeof req.query.age === 'string' ? req.query.age : undefined,
        country: typeof req.query.country === 'string' ? req.query.country : undefined,
    });
    res.json({ success: true, ...result });
}));
// Edit the profile after registration. Only the fields in profileUpdateSchema can change.
router.patch('/me/profile', authenticateJWT, validate(profileUpdateSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const doctorId = onboardingDoctorId(req);
    const doctor = await doctorService.findDoctorById(doctorId);
    if (!doctor) throw new AppError('Doctor not found', NOT_FOUND);
    const data: Record<string, any> = { ...req.body };

    // The name was checked against the RCI register, so it is not editable once verified
    const verified = !!doctor.rciRegistrationId || !!doctor.rciCardVerifiedAt || !!doctor.certificationVerifiedAt;
    if (data.name !== undefined && verified && data.name.trim() !== (doctor.name || '').trim()) {
        throw new AppError('Your name is verified. Contact support if it needs to change.', BAD_REQUEST);
    }
    if (data.availableTiming) {
        const [from, to] = data.availableTiming.split('-');
        if (from >= to) throw new AppError('The closing time must be after the opening time', BAD_REQUEST);
    }
    // Country-specific fields are checked against the doctor's own country, which cannot be changed from here
    const country = doctor.country as keyof typeof COUNTRY_CONFIG;
    if (data.timezone !== undefined && !timezoneAllowed(country, data.timezone)) throw new AppError('Choose a valid time zone', BAD_REQUEST);
    if (country !== 'USA' && (data.postalCode || data.certificationType || data.certificationNumber || data.stateLicenseNumber)) {
        throw new AppError('Those details are for clinicians in the United States', BAD_REQUEST);
    }
    if (data.consultationFee !== undefined) {
        const feeError = feeProblem(country, data.consultationFee);
        if (feeError) throw new AppError(feeError, BAD_REQUEST);
        data.consultationFee = toMinorUnits(data.consultationFee);
    }
    if (data.certificationNumber) data.certificationNumber = String(data.certificationNumber).toUpperCase();
    if (data.stateLicenseNumber !== undefined) data.stateLicenseNumber = data.stateLicenseNumber ? String(data.stateLicenseNumber).trim() : null;
    // A new specialty can make some of what they treat invalid; keep only what still fits
    if (data.specialty) data.concerns = normalizeConcerns(data.specialty, doctor.concerns || []);

    const updated = await doctorService.updateDoctorProfile(doctorId, data);
    res.json({ success: true, data: presentDoctor(updated, doctorId) });
}));

// ---- Bank details: optional, added or changed from the profile, and only needed before payouts ----
router.get('/me/bank', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, data: await bankService.getBank(onboardingDoctorId(req)) });
}));
router.post('/me/bank/code', otpLimiter, authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, data: await bankService.sendUnlockCode(onboardingDoctorId(req)) });
}));
router.post('/me/bank/unlock', otpLimiter, authenticateJWT, validate(unlockSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, data: await bankService.unlock(onboardingDoctorId(req), req.body) });
}));
router.put('/me/bank', authenticateJWT, validate(saveBankSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, data: await bankService.saveBank(onboardingDoctorId(req), req.header('x-bank-unlock') || undefined, req.body) });
}));
router.delete('/me/bank', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    await bankService.removeBank(onboardingDoctorId(req), req.header('x-bank-unlock') || undefined);
    res.json({ success: true });
}));

// What the doctor treats. Older doctors fill this in from their dashboard; it can be changed any time.
router.put('/me/concerns', authenticateJWT, validate(concernsSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const doctorId = onboardingDoctorId(req);
    const doctor = await doctorService.findDoctorById(doctorId);
    const concerns = normalizeConcerns(doctor?.specialty, req.body.concerns);
    if (concerns.length === 0) throw new AppError('Choose at least one thing you treat that fits your specialty', BAD_REQUEST);
    const updated = await doctorService.updateDoctorProfile(doctorId, { concerns });
    res.json({ success: true, data: { concerns: updated.concerns } });
}));

// Older doctors accept from their dashboard that their contact numbers are shown publicly
router.post('/me/contact-consent', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const updated = await doctorService.updateDoctorProfile(onboardingDoctorId(req), { contactConsentAt: new Date() });
    res.json({ success: true, data: { contactConsentAt: updated.contactConsentAt } });
}));

// Account deletion: personal data is erased now; payment records are kept for the legal retention period
router.delete('/me', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    await doctorService.deleteDoctorAccount(onboardingDoctorId(req));
    res.json({ success: true, message: 'Your account and personal data have been deleted.' });
}));

router.get('/:id/leads', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
     if (req.user?.type !== 'doctor' || req.user.doctorId !== req.params.id) throw new AppError('Forbidden', FORBIDDEN);
     await rciService.assertCompliant(req.user.doctorId);
     const page = parseInt(req.query.page as string) || 1;
     const limit = parseInt(req.query.limit as string) || 10;
     const result = await leadService.getLeadsForDoctor(req.params.id as string, page, limit);
     res.json({ success: true, ...result });
}));

// The dashboard's attention list, progress for a period and profile views. Always the signed-in doctor's own.
router.get('/me/dashboard', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const doctorId = onboardingDoctorId(req);
    const range = (['week', 'month', 'quarter', 'all'] as const).find((r) => r === req.query.range) ?? 'month';
    const tz = Number(req.query.tz);
    const tzOffsetMin = Number.isFinite(tz) && Math.abs(tz) <= 14 * 60 ? tz : 0;
    res.json({ success: true, data: await dashboardService.getDashboard(doctorId, range, tzOffsetMin) });
}));

// The doctor's patients: everyone who asked for an appointment or has one, and one patient's history
router.get('/me/patients', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, data: await patientsService.listPatients(onboardingDoctorId(req)) });
}));
router.get('/me/patients/:patientId', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, data: await patientsService.getPatient(onboardingDoctorId(req), req.params.patientId as string) });
}));

// Profile photo upload / remove for the signed-in doctor
router.put('/me/avatar', authenticateJWT, uploadAvatarMiddleware, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const doctorId = onboardingDoctorId(req);
    if (!req.file) throw new AppError('Please choose a photo to upload.', BAD_REQUEST);
    const current = await doctorService.findDoctorById(doctorId);
    if (!current) throw new AppError('Doctor not found', NOT_FOUND);
    const { url } = await replaceAvatar('doctor', doctorId, req.file.buffer, current.profileImageKey,
        (key) => doctorService.updateDoctorProfile(doctorId, { profileImageKey: key }));
    res.json({ success: true, data: { profileImageUrl: url } });
}));

router.delete('/me/avatar', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const doctorId = onboardingDoctorId(req);
    const current = await doctorService.findDoctorById(doctorId);
    if (!current) throw new AppError('Doctor not found', NOT_FOUND);
    await doctorService.updateDoctorProfile(doctorId, { profileImageKey: null });
    await removeAvatar(current.profileImageKey);
    res.json({ success: true, data: { profileImageUrl: null } });
}));

// Serve a doctor's profile photo, only with the ?v=<file name> from the doctor's own link
router.get('/:id/avatar', asyncHandler(async (req: Request, res: Response) => {
    const doctor = await doctorService.findDoctorById(req.params.id as string);
    if (!doctor || doctor.deletedAt || !doctor.profileImageKey) throw new AppError('Avatar not found', NOT_FOUND);
    // The file name in the link is the key to the photo: it is only handed out for doctors who may be shown
    const version = typeof req.query.v === 'string' ? req.query.v : '';
    const img = await readAvatar(doctor.profileImageKey, version);
    if (!img) throw new AppError('Avatar not found', NOT_FOUND);
    res.setHeader('Content-Type', img.contentType);
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(img.body);
}));

// One doctor's public page, for the link a doctor shares. No sign-in: it shows what the public doctor list already shows.
router.get('/public/:id', browseLimiter, asyncHandler(async (req: Request, res: Response) => {
    const doctor = await doctorService.getPublicDoctor(req.params.id as string);
    if (!doctor) throw new AppError('Doctor not found', NOT_FOUND);
    const viewer = await getOptionalUser(req);
    res.json({ success: true, data: presentDoctor(doctor, null, { contact: viewer?.type === 'patient' }) });
}));

router.get('/:id',authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const doctor = await doctorService.findDoctorById(req.params.id as string);
    if (!doctor) throw new AppError('Doctor not found', NOT_FOUND);
    const viewerDoctorId = req.user?.type === 'doctor' ? req.user.doctorId : null;
    // A deleted profile is only readable by its owner
    if (doctor.deletedAt && viewerDoctorId !== doctor.id) throw new AppError('Doctor not found', NOT_FOUND);
    if (viewerDoctorId === doctor.id) await rciService.startComplianceGraceIfNeeded(doctor);
    const current = viewerDoctorId === doctor.id ? (await doctorService.findDoctorById(doctor.id)) || doctor : doctor;
    const data: Record<string, any> = presentDoctor(current, viewerDoctorId, { contact: req.user?.type === 'patient' });
    if (viewerDoctorId === doctor.id) data.agreementAccepted = await hasAcceptedCurrent(doctor.id);
    res.json({ success: true, data });
}));

// A patient asks this doctor for an appointment; asking shares their name, phone number and note with this doctor
router.post('/:id/appointment-request', authenticateJWT, requestLimiter, validate(appointmentRequestSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (req.user?.type !== 'patient') throw new AppError('Only patients can request an appointment', FORBIDDEN);
    const result = await leadService.requestAppointment(req.params.id as string, req.user.id, req.body.note);
    res.status(result.alreadyRequested ? 200 : 201).json({ success: true, data: result });
}));

router.post('/:id/view', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // The viewer is whoever the token says: a patient id from the body is never trusted
    if (req.user?.type === 'patient') {
        await leadService.registerProfileView(req.params.id as string, req.user.id);
    }
    res.json({ success: true, message: 'View registered' });
}));

export default router;
