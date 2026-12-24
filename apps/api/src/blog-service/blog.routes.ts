import { Router, Request, Response } from 'express';
import asyncHandler from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { NOT_FOUND } from '../utils/httpStatusCodes';
import { getObject } from '../file-service/storage';
import { isValidSlug } from './blog.slug';
import * as blog from './blog.service';

const router = Router();

// Blog images live under blog/ with an unguessable name; nothing else in storage can be reached from here
const IMAGE_KEY = /^blog\/[a-z0-9-]{8,80}\.(webp|jpg|png)$/;
const TYPES: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };

const cached = (res: Response, seconds = 300) => res.set('Cache-Control', `public, max-age=60, s-maxage=${seconds}, stale-while-revalidate=600`);

router.get('/', asyncHandler(async (req: Request, res: Response) => {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(24, Math.max(1, parseInt(req.query.limit as string) || 12));
    const category = typeof req.query.category === 'string' && req.query.category.length <= 80 ? req.query.category : undefined;
    cached(res).json({ success: true, data: await blog.listPublic(page, limit, category) });
}));

router.get('/categories', asyncHandler(async (_req: Request, res: Response) => {
    cached(res).json({ success: true, data: await blog.categories() });
}));

router.get('/sitemap', asyncHandler(async (_req: Request, res: Response) => {
    cached(res, 900).json({ success: true, data: await blog.listForSitemap() });
}));

router.get('/author', asyncHandler(async (_req: Request, res: Response) => {
    cached(res, 900).json({ success: true, data: await blog.publicAuthor() });
}));

router.get('/image/:name', asyncHandler(async (req: Request, res: Response) => {
    const key = `blog/${req.params.name}`;
    if (!IMAGE_KEY.test(key)) throw new AppError('Not found', NOT_FOUND);
    const file = await getObject(key);
    if (!file) throw new AppError('Not found', NOT_FOUND);
    res.set('Content-Type', TYPES[key.split('.').pop() as string]).set('Cache-Control', 'public, max-age=31536000, immutable').set('X-Content-Type-Options', 'nosniff').set('Cross-Origin-Resource-Policy', 'cross-origin').send(file.body);
}));

router.get('/posts/:slug', asyncHandler(async (req: Request, res: Response) => {
    if (!isValidSlug(req.params.slug as string)) throw new AppError('Post not found', NOT_FOUND);
    cached(res, 120).json({ success: true, data: await blog.getPublic(req.params.slug as string) });
}));

export default router;
