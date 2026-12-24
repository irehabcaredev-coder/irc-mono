import { Router, Request, Response } from 'express';
import { z } from 'zod';
import asyncHandler from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST } from '../utils/httpStatusCodes';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { requireAdmin } from '../admin-service/admin.routes';
import * as svc from './blog.admin.service';
import { SCENES } from './blog.images';
import { BLOG_CONCERNS } from './blog.concern';

const router = Router();
router.use(requireAdmin);

const parse = <T>(schema: z.ZodType<T>, value: unknown): T => {
    const r = schema.safeParse(value);
    if (!r.success) throw new AppError(r.error.issues[0] ? `${r.error.issues[0].path.join('.') || 'request'}: ${r.error.issues[0].message}` : 'Invalid request', BAD_REQUEST);
    return r.data;
};
const who = (req: Request) => (req as AuthenticatedRequest).user?.email ?? 'admin';
const id = (req: Request, name = 'id') => String(req.params[name]);
const ok = (res: Response, data: unknown) => res.json({ success: true, data });

const httpUrl = z.string().trim().max(500).url().refine((u) => /^https?:\/\//i.test(u), 'must start with http:// or https://');
const faq = z.array(z.object({ question: z.string().trim().min(3).max(300), answer: z.string().trim().min(3).max(2000) })).max(12);
const sources = z.array(z.object({ title: z.string().trim().min(1).max(200), url: httpUrl })).max(20);

const fields = {
    title: z.string().trim().min(5).max(200),
    slug: z.string().trim().max(90).optional(),
    metaTitle: z.string().trim().max(70).nullable().optional(),
    metaDescription: z.string().trim().max(170).nullable().optional(),
    excerpt: z.string().trim().max(400).optional(),
    answer: z.string().trim().max(700).optional(),
    body: z.string().max(60_000),
    faq: faq.optional(),
    keywords: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
    category: z.string().trim().max(80).nullable().optional(),
    concern: z.enum(BLOG_CONCERNS).nullable().optional(),
    sources: sources.optional(),
    heroImageKey: z.string().regex(/^blog\/[a-z0-9-]{8,80}\.webp$/).nullable().optional(),
    heroImageAlt: z.string().trim().max(200).nullable().optional(),
};
const createSchema = z.object({ ...fields, body: fields.body.min(1), scene: z.enum(SCENES).optional(), runId: z.string().uuid().optional(), topicKeyword: z.string().trim().max(200).optional() });
const patchSchema = z.object(fields).partial();

router.get('/overview', asyncHandler(async (_req, res) => ok(res, await svc.overview())));

router.get('/posts', asyncHandler(async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 25));
    const status = typeof req.query.status === 'string' && /^[A-Z_]+$/.test(req.query.status) ? req.query.status : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) || undefined : undefined;
    ok(res, await svc.listPosts(status, q, page, limit));
}));

router.post('/posts', asyncHandler(async (req, res) => {
    const post = await svc.createPost(parse(createSchema, req.body) as any, who(req));
    res.status(201).json({ success: true, data: post });
}));

router.get('/posts/:id', asyncHandler(async (req, res) => ok(res, await svc.getPost(id(req)))));

router.patch('/posts/:id', asyncHandler(async (req, res) => ok(res, await svc.updatePost(id(req), parse(patchSchema, req.body) as any, who(req)))));

router.post('/posts/:id/approve', asyncHandler(async (req, res) => {
    const { publishAt } = parse(z.object({ publishAt: z.string().datetime().optional() }), req.body ?? {});
    ok(res, await svc.approvePost(id(req), who(req), publishAt ? new Date(publishAt) : undefined));
}));
router.post('/posts/:id/unpublish', asyncHandler(async (req, res) => ok(res, await svc.unpublishPost(id(req)))));
router.post('/posts/:id/archive', asyncHandler(async (req, res) => ok(res, await svc.archivePost(id(req)))));

router.post('/posts/:id/claims/:claimId/verify', asyncHandler(async (req, res) => {
    const { sourceUrl } = parse(z.object({ sourceUrl: httpUrl }), req.body);
    ok(res, await svc.verifyClaim(id(req), id(req, 'claimId'), who(req), sourceUrl));
}));

router.get('/posts/:id/revisions/:revisionId', asyncHandler(async (req, res) => ok(res, await svc.getRevision(id(req), id(req, 'revisionId')))));
router.post('/posts/:id/revisions/:revisionId/restore', asyncHandler(async (req, res) => ok(res, await svc.restoreRevision(id(req), id(req, 'revisionId'), who(req)))));

router.post('/images', asyncHandler(async (req, res) => {
    const { data, purpose } = parse(z.object({ data: z.string().min(100), purpose: z.enum(['hero', 'author']).default('hero') }), req.body);
    ok(res, await svc.saveImage(data, purpose === 'author' ? 800 : 1600));
}));

const authorSchema = z.object({
    name: z.string().trim().min(2).max(80),
    credentials: z.string().trim().max(200).optional().default(''),
    bio: z.string().trim().max(1200).optional().default(''),
    photoKey: z.string().regex(/^blog\/[a-z0-9-]{8,80}\.webp$/).nullable().optional(),
});
const settingsSchema = z.object({
    mode: z.enum(['REVIEW_FIRST', 'AUTO']).optional(),
    postsPerRun: z.number().int().min(1).max(6).optional(),
    pillars: z.array(z.string().trim().min(2).max(80)).max(40).optional(),
    competitors: z.array(z.object({ name: z.string().trim().min(1).max(80), domain: z.string().trim().min(3).max(120), kind: z.enum(['direct', 'indirect']) })).max(40).optional(),
    author: authorSchema.optional(),
});
router.get('/settings', asyncHandler(async (_req, res) => ok(res, await svc.readSettings())));
router.put('/settings', asyncHandler(async (req, res) => ok(res, await svc.saveSettings(parse(settingsSchema, req.body) as any))));

const runSchema = z.object({
    trigger: z.enum(['SCHEDULE', 'MANUAL']).optional(),
    log: z.array(z.object({ step: z.string().max(60), message: z.string().max(1000) })).max(100).optional(),
    topics: z.array(z.object({ keyword: z.string().trim().min(3).max(200), pillar: z.string().max(80).optional(), intent: z.string().max(40).optional(), score: z.number().min(0).max(100).optional(), source: z.string().max(40).optional(), notes: z.record(z.string(), z.unknown()).optional() })).max(200).optional(),
});
router.get('/runs', asyncHandler(async (req, res) => ok(res, await svc.listRuns(Math.max(1, parseInt(req.query.page as string) || 1), 20))));
router.post('/runs', asyncHandler(async (req, res) => res.status(201).json({ success: true, data: await svc.createRun(parse(runSchema, req.body ?? {}), who(req)) })));
router.get('/runs/:id', asyncHandler(async (req, res) => ok(res, await svc.getRun(id(req)))));
router.post('/runs/:id/finish', asyncHandler(async (req, res) => {
    const { status, error } = parse(z.object({ status: z.enum(['SUCCEEDED', 'FAILED']), error: z.string().max(1000).optional() }), req.body);
    ok(res, await svc.finishRun(id(req), status, error));
}));
router.get('/topics', asyncHandler(async (req, res) => ok(res, await svc.listTopics(typeof req.query.status === 'string' && /^[A-Z]+$/.test(req.query.status) ? req.query.status : undefined))));

export default router;
