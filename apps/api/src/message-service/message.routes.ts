import { Router, Response } from 'express';
import asyncHandler from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { FORBIDDEN } from '../utils/httpStatusCodes';
import validate from '../middlewares/validateResource';
import { messageLimiter } from '../middlewares/rateLimit';
import { authenticateJWT, AuthenticatedRequest } from '../middlewares/auth.middleware';
import { sendMessageSchema, threadParamsSchema } from './message.schema';
import * as messageService from './message.service';

const router = Router();

// The caller is whoever the token says they are; the other side of the thread is the :id in the path
const party = (req: AuthenticatedRequest): messageService.Party => {
    if (req.user?.type !== 'patient' && req.user?.type !== 'doctor') throw new AppError('Forbidden', FORBIDDEN);
    return { type: req.user.type, id: req.user.id };
};

router.get('/unread', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, data: await messageService.unreadSummary(party(req)) });
}));

// :id is the doctor's id when a patient calls, and the patient's id when a doctor calls
router.get('/with/:id', authenticateJWT, validate(threadParamsSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, data: await messageService.getThread(party(req), req.params.id as string) });
}));

router.post('/with/:id', authenticateJWT, messageLimiter, validate(sendMessageSchema), asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    res.status(201).json({ success: true, data: await messageService.sendMessage(party(req), req.params.id as string, req.body.body) });
}));

export default router;
