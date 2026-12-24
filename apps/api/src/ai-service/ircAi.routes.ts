import express, { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import asyncHandler from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST, FORBIDDEN } from '../utils/httpStatusCodes';
import { AuthRequest, authenticateJWT } from '../middlewares/auth.middleware';
import { limits } from './ai.config';
import { postBinaryToIrcAi, postJsonToIrcAi, postMultipartToIrcAi } from './ircAi.client';

const router = express.Router();

const aiLimiter = rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { status: 'fail', message: 'Too many AI requests, please slow down.' },
});

const ALLOWED_REPORT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

// The same limit as the AI service (MAX_FILE_BYTES there), so a file is never accepted here and refused there
const MAX_REPORT_MB = 5;

const reportUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_REPORT_MB * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) =>
        ALLOWED_REPORT_TYPES.includes(file.mimetype)
            ? cb(null, true)
            : cb(new AppError('Only PDF, JPG, PNG, or WEBP files are supported.', BAD_REQUEST)),
});

const parseOptionalUpload = (req: Request, res: Response, next: NextFunction) => {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.includes('multipart/form-data')) {
        return next();
    }
    return reportUpload.single('file')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
            return next(
                new AppError(
                    err.code === 'LIMIT_FILE_SIZE' ? `File is too large (max ${MAX_REPORT_MB} MB).` : err.message,
                    err.code === 'LIMIT_FILE_SIZE' ? 413 : BAD_REQUEST
                )
            );
        }
        next(err);
    });
};

const requireRole = (role: 'doctor' | 'patient') => (req: AuthRequest, _res: Response, next: NextFunction) => {
    if (req.user?.type !== role) {
        return next(new AppError(`Only ${role} accounts can use this AI tool.`, FORBIDDEN));
    }
    next();
};

/**
 * How many answers one person can get in a day. Every answer costs money and accounts are free to make, so there is a cap
 * per account on top of the per-minute one above. Failed requests are not counted. (Kept in memory: a restart resets it.)
 */
const dailyLimiter = rateLimit({
    windowMs: 24 * 60 * 60_000,
    limit: (req: Request) => (req as AuthRequest).user?.type === 'doctor' ? limits().toolsPerDoctorPerDay : limits().toolsPerPatientPerDay,
    keyGenerator: (req: Request) => `${(req as AuthRequest).user?.type}:${(req as AuthRequest).user?.id}`,
    skipFailedRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { status: 'fail', message: 'You have used the AI tools a lot today. Please try again tomorrow.' },
});

// Plenty for long notes and many sessions. /ai as a whole takes far bigger bodies, because the chat can carry a picture
const MAX_JSON_CHARS = 250_000;
const assertReasonableSize = (body: unknown) => {
    if (JSON.stringify(body ?? {}).length > MAX_JSON_CHARS) throw new AppError('That is too much text at once. Please shorten it.', 413);
};

const signedIn = (role: 'doctor' | 'patient') => [authenticateJWT, requireRole(role), dailyLimiter];

const jsonProxy = (targetPath: string) =>
    asyncHandler(async (req: Request, res: Response) => {
        assertReasonableSize(req.body);
        const result = await postJsonToIrcAi(targetPath, req.body);
        res.json(result);
    });

router.use(aiLimiter);

// --- Doctor-only clinical endpoints ---
router.post('/clinical/soap-notes', ...signedIn('doctor'), jsonProxy('/v1/clinical/soap-notes'));
router.post('/clinical/patient-summary', ...signedIn('doctor'), jsonProxy('/v1/clinical/patient-summary'));
router.post('/clinical/follow-ups', ...signedIn('doctor'), jsonProxy('/v1/clinical/follow-ups'));
router.post('/clinical/care-plan', ...signedIn('doctor'), jsonProxy('/v1/clinical/care-plan'));
router.post('/intake/pre-visit-brief', ...signedIn('doctor'), jsonProxy('/v1/intake/pre-visit-brief'));
router.post('/leads/qualify', ...signedIn('doctor'), jsonProxy('/v1/leads/qualify'));
router.post('/messaging/assist', ...signedIn('doctor'), jsonProxy('/v1/messaging/assist'));

router.post(
    '/reports/progress-pdf',
    ...signedIn('doctor'),
    asyncHandler(async (req: Request, res: Response) => {
        assertReasonableSize(req.body);
        const format = req.query.format === 'json' ? 'json' : 'pdf';
        if (format === 'json') {
            const result = await postJsonToIrcAi('/v1/reports/progress-pdf?format=json', req.body);
            return res.json(result);
        }

        const { buffer, contentType, contentDisposition } = await postBinaryToIrcAi(
            '/v1/reports/progress-pdf?format=pdf',
            req.body
        );
        res.setHeader('Content-Type', contentType);
        if (contentDisposition) {
            res.setHeader('Content-Disposition', contentDisposition);
        }
        res.send(buffer);
    })
);

// --- Shared authenticated report explainer (doctor or patient) ---
router.post(
    '/reports/explain',
    authenticateJWT,
    dailyLimiter,
    express.urlencoded({ extended: true }),
    parseOptionalUpload,
    asyncHandler(async (req: AuthRequest, res: Response) => {
        const defaultAudience = req.user?.type === 'patient' ? 'patient' : 'both';
        assertReasonableSize(req.body);
        const body = req.body || {};
        const fields: Record<string, string | undefined> = {
            audience: typeof body.audience === 'string' && body.audience ? body.audience : defaultAudience,
            report_text: typeof body.report_text === 'string' ? body.report_text : undefined,
            patient_age: body.patient_age !== undefined && body.patient_age !== '' ? String(body.patient_age) : undefined,
            preferred_language: typeof body.preferred_language === 'string' ? body.preferred_language : 'English',
            notes: typeof body.notes === 'string' ? body.notes : undefined,
        };

        if (!req.file && !fields.report_text?.trim()) {
            throw new AppError('Upload a report file or provide report text to explain.', BAD_REQUEST);
        }

        const fileArg = req.file
            ? {
                  buffer: req.file.buffer,
                  originalname: req.file.originalname,
                  mimetype: req.file.mimetype,
              }
            : undefined;

        const result = await postMultipartToIrcAi('/v1/reports/explain', fields, fileArg);
        res.json(result);
    })
);

// --- Patient-authenticated home practice assistant ---
router.post('/care/practice-assistant', ...signedIn('patient'), jsonProxy('/v1/care/practice-assistant'));

// --- Patient discovery & self-check. Signed in only: anyone could run up the bill otherwise, and the site offers them only to patients ---
router.post('/intake/chat', ...signedIn('patient'), jsonProxy('/v1/intake/chat'));
router.post('/screening/evaluate', ...signedIn('patient'), jsonProxy('/v1/screening/evaluate'));

export default router;
