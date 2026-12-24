import express, { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import asyncHandler from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST, FORBIDDEN } from '../utils/httpStatusCodes';
import { AuthRequest, authenticateJWT } from '../middlewares/auth.middleware';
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

const jsonProxy = (targetPath: string) =>
    asyncHandler(async (req: Request, res: Response) => {
        const result = await postJsonToIrcAi(targetPath, req.body);
        res.json(result);
    });

router.use(aiLimiter);

// --- Doctor-only clinical endpoints ---
router.post('/clinical/soap-notes', authenticateJWT, requireRole('doctor'), jsonProxy('/v1/clinical/soap-notes'));
router.post('/clinical/patient-summary', authenticateJWT, requireRole('doctor'), jsonProxy('/v1/clinical/patient-summary'));
router.post('/clinical/follow-ups', authenticateJWT, requireRole('doctor'), jsonProxy('/v1/clinical/follow-ups'));
router.post('/clinical/care-plan', authenticateJWT, requireRole('doctor'), jsonProxy('/v1/clinical/care-plan'));
router.post('/intake/pre-visit-brief', authenticateJWT, requireRole('doctor'), jsonProxy('/v1/intake/pre-visit-brief'));
router.post('/leads/qualify', authenticateJWT, requireRole('doctor'), jsonProxy('/v1/leads/qualify'));
router.post('/messaging/assist', authenticateJWT, requireRole('doctor'), jsonProxy('/v1/messaging/assist'));

router.post(
    '/reports/progress-pdf',
    authenticateJWT,
    requireRole('doctor'),
    asyncHandler(async (req: Request, res: Response) => {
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
    express.urlencoded({ extended: true }),
    parseOptionalUpload,
    asyncHandler(async (req: AuthRequest, res: Response) => {
        const defaultAudience = req.user?.type === 'patient' ? 'patient' : 'both';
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
router.post('/care/practice-assistant', authenticateJWT, requireRole('patient'), jsonProxy('/v1/care/practice-assistant'));

// --- Public or signed-in patient discovery & self-check ---
router.post('/intake/chat', jsonProxy('/v1/intake/chat'));
router.post('/screening/evaluate', jsonProxy('/v1/screening/evaluate'));

export default router;
