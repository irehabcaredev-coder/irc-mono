import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import asyncHandler from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST, FORBIDDEN, NOT_FOUND } from '../utils/httpStatusCodes';
import validate from '../middlewares/validateResource';
import { messageLimiter } from '../middlewares/rateLimit';
import { authenticateJWT, AuthenticatedRequest } from '../middlewares/auth.middleware';
import { threadParamsSchema } from '../message-service/message.schema';
import type { Party } from '../message-service/message.service';
import * as fileService from './file.service';
import { readLocalFromLink } from './storage';
import { z } from 'zod';

const router = Router();

const party = (req: AuthenticatedRequest): Party => {
    if (req.user?.type !== 'patient' && req.user?.type !== 'doctor') throw new AppError('Forbidden', FORBIDDEN);
    return { type: req.user.type, id: req.user.id };
};

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: fileService.MAX_FILE_BYTES, files: 1 } });
const oneFile = (req: Request, res: Response, next: NextFunction) =>
    upload.single('file')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
            return next(new AppError(err.code === 'LIMIT_FILE_SIZE' ? 'The file is too large. The limit is 30 MB.' : 'Could not read the file', BAD_REQUEST));
        }
        next(err as Error | undefined);
    });
const needFile = (req: Request) => {
    if (!req.file) throw new AppError('Choose a file to upload', BAD_REQUEST);
    return { originalname: req.file.originalname, buffer: req.file.buffer };
};

const tokenParams = z.object({ params: z.object({ token: z.string().min(20).max(100) }) });
const apiBase = (req: Request) => `${req.protocol}://${req.get('host')}`;

// ---- Files in a thread. :id is the doctor's id for a patient, and the patient's id for a doctor ----

const maybeAppointment = (v: unknown) => (typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v) ? v : undefined);

router.get('/with/:id', authenticateJWT, validate(threadParamsSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, data: await fileService.listFiles(party(req), req.params.id as string, maybeAppointment(req.query.appointmentId)) });
}));

router.post('/with/:id', authenticateJWT, messageLimiter, oneFile, validate(threadParamsSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.status(201).json({ success: true, data: await fileService.uploadFile(party(req), req.params.id as string, needFile(req), maybeAppointment(req.body?.appointmentId)) });
}));

// ---- Uploading from another device ----

router.post('/with/:id/session', authenticateJWT, messageLimiter, validate(threadParamsSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.status(201).json({ success: true, data: await fileService.createSession(party(req), req.params.id as string, maybeAppointment(req.body?.appointmentId)) });
}));

router.get('/session/:token', authenticateJWT, validate(tokenParams), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, data: await fileService.getSession(party(req), req.params.token as string) });
}));

router.post('/session/:token', authenticateJWT, messageLimiter, oneFile, validate(tokenParams), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.status(201).json({ success: true, data: await fileService.uploadViaSession(party(req), req.params.token as string, needFile(req)) });
}));

router.delete('/session/:token', authenticateJWT, validate(tokenParams), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    await fileService.closeSession(party(req), req.params.token as string);
    res.json({ success: true });
}));

// ---- One file ----

const fileParams = z.object({ params: z.object({ fileId: z.string().uuid() }) });

router.get('/:fileId/link', authenticateJWT, validate(fileParams), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, data: { url: await fileService.getDownloadLink(party(req), req.params.fileId as string, apiBase(req)) } });
}));

router.delete('/:fileId', authenticateJWT, validate(fileParams), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    await fileService.removeFile(party(req), req.params.fileId as string);
    res.json({ success: true });
}));

// Local testing only: serves a file for a link made by the local storage driver (the link itself proves access, for a minute)
router.get('/local/:link', asyncHandler(async (req: Request, res: Response) => {
    const found = await readLocalFromLink(req.params.link as string);
    if (!found) throw new AppError('Link expired', NOT_FOUND);
    res.setHeader('Content-Type', found.contentType);
    res.setHeader('Content-Disposition', `inline; filename="${found.filename.replace(/["\\\r\n]/g, '_')}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(found.body);
}));

export default router;
