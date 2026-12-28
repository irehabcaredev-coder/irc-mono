import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import asyncHandler from '../utils/asyncHandler';
import { getUsdInr } from './rates.service';

const router = Router();
const ratesLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, status: 'fail', message: 'Too many requests. Please try again shortly.' } });

// Public: the dollar-to-rupee rate patients use to see a fee in the other currency
router.get('/usd-inr', ratesLimiter, asyncHandler(async (_req: Request, res: Response) => {
    const rate = await getUsdInr();
    if (!rate) return res.status(503).json({ success: false, status: 'fail', message: 'Exchange rate is not available right now.' });
    res.set('Cache-Control', 'public, max-age=900');
    res.json({ success: true, data: rate });
}));

export default router;
