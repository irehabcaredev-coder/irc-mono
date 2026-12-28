import sharp from 'sharp';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST, CONFLICT, NOT_FOUND } from '../utils/httpStatusCodes';
import { putObject } from '../file-service/storage';
import { findPrices } from './blog.claims';
import { createHero, isScene, sceneFor, type Scene } from './blog.images';
import { readingMinutes, uniqueSlug, isValidSlug, RESERVED_SLUGS } from './blog.slug';
import { concernFor } from './blog.concern';
import { refreshWebsite } from './blog.revalidate';

export type Faq = { question: string; answer: string };
export type Source = { title: string; url: string };

/** The fields a person can edit. A snapshot of these is kept before every change. */
export type PostFields = {
    title: string;
    slug: string;
    metaTitle: string | null;
    metaDescription: string | null;
    excerpt: string;
    answer: string;
    body: string;
    faq: Faq[];
    keywords: string[];
    category: string | null;
    concern: string | null;
    sources: Source[];
    heroImageKey: string | null;
    heroImageAlt: string | null;
};

const FIELD_NAMES: (keyof PostFields)[] = ['title', 'slug', 'metaTitle', 'metaDescription', 'excerpt', 'answer', 'body', 'faq', 'keywords', 'category', 'concern', 'sources', 'heroImageKey', 'heroImageAlt'];

const snapshotOf = (post: Record<string, any>): PostFields => Object.fromEntries(FIELD_NAMES.map((k) => [k, post[k]])) as PostFields;

/** Everything on a post that a reader sees, joined, so the price scan cannot miss a corner of it */
const readableText = (p: Pick<PostFields, 'title' | 'excerpt' | 'answer' | 'body' | 'faq'>) =>
    [p.title, p.excerpt, p.answer, p.body, ...(p.faq ?? []).flatMap((f) => [f.question, f.answer])].join('\n');

type Tx = Prisma.TransactionClient;

/**
 * Brings the post's price claims in line with its text. A price that was already verified and has not changed stays
 * verified; a new or changed price is pending; a price that is no longer in the text is marked removed.
 * Returns how many are still pending.
 */
export const syncClaims = async (tx: Tx, postId: string, text: string): Promise<number> => {
    const hits = findPrices(text);
    const existing = await tx.blogClaim.findMany({ where: { postId, status: { not: 'REMOVED' } } });
    const key = (amount: string, sentence: string) => `${amount}|${sentence}`;
    const hitKeys = new Set(hits.map((h) => key(h.amount, h.text)));
    const have = new Set(existing.map((c) => key(c.amount, c.text)));
    for (const c of existing) {
        if (!hitKeys.has(key(c.amount, c.text))) await tx.blogClaim.update({ where: { id: c.id }, data: { status: 'REMOVED' } });
    }
    for (const h of hits) {
        if (!have.has(key(h.amount, h.text))) await tx.blogClaim.create({ data: { postId, text: h.text, amount: h.amount, currency: h.currency } });
    }
    return tx.blogClaim.count({ where: { postId, status: 'PENDING' } });
};

const statusAfterEdit = (current: string, pending: number) => {
    if (pending > 0 && ['DRAFT', 'IN_REVIEW', 'SCHEDULED', 'PUBLISHED'].includes(current)) return 'NEEDS_VERIFICATION' as const;
    if (pending === 0 && current === 'NEEDS_VERIFICATION') return 'IN_REVIEW' as const;
    return current as any;
};

const getSettings = async (tx: Tx | typeof prisma = prisma) => tx.blogSettings.upsert({ where: { id: 'default' }, update: {}, create: { id: 'default' } });

// ---------- posts ----------

export type NewPost = Partial<PostFields> & { title: string; body: string; scene?: string; runId?: string; topicKeyword?: string };

/** 9:00 India time on the first day after the latest scheduled or published post (or tomorrow) */
export const nextSlot = async (): Promise<Date> => {
    const last = await prisma.blogPost.findFirst({ where: { publishedAt: { not: null }, status: { in: ['SCHEDULED', 'PUBLISHED'] } }, orderBy: { publishedAt: 'desc' }, select: { publishedAt: true } });
    const base = last?.publishedAt && last.publishedAt > new Date() ? last.publishedAt : new Date();
    const next = new Date(base.getTime() + 24 * 3600_000);
    next.setUTCHours(3, 30, 0, 0); // 09:00 IST
    return next;
};

export const createPost = async (input: NewPost, adminEmail: string) => {
    const slug = input.slug && isValidSlug(input.slug) ? input.slug : await uniqueSlug(input.title, async (s) => RESERVED_SLUGS.includes(s) || !!(await prisma.blogPost.findUnique({ where: { slug: s }, select: { id: true } })));
    if (input.slug && !isValidSlug(input.slug)) throw new AppError('The web address can only use lower case letters, numbers and hyphens', BAD_REQUEST);
    if (input.slug && (await prisma.blogPost.findUnique({ where: { slug }, select: { id: true } }))) throw new AppError('That web address is already used by another post', CONFLICT);

    const fields = {
        title: input.title.trim(),
        metaTitle: input.metaTitle ?? null,
        metaDescription: input.metaDescription ?? null,
        excerpt: input.excerpt ?? '',
        answer: input.answer ?? '',
        body: input.body,
        faq: input.faq ?? [],
        keywords: input.keywords ?? [],
        category: input.category ?? null,
        concern: input.concern ?? concernFor(`${input.title} ${input.category ?? ''} ${(input.keywords ?? []).join(' ')}`),
        sources: input.sources ?? [],
        heroImageAlt: input.heroImageAlt ?? null,
    };
    let heroImageKey = input.heroImageKey ?? null;
    if (!heroImageKey) {
        const scene: Scene = isScene(input.scene) ? input.scene : sceneFor(`${fields.category ?? ''} ${fields.title} ${fields.keywords.join(' ')}`);
        heroImageKey = (await createHero(slug, scene)).heroKey;
    }
    const topic = input.topicKeyword ? await prisma.blogTopic.findUnique({ where: { keyword: input.topicKeyword }, select: { id: true } }) : null;
    const settings = await getSettings();

    return prisma.$transaction(async (tx) => {
        const post = await tx.blogPost.create({
            data: {
                ...fields,
                faq: fields.faq as any,
                sources: fields.sources as any,
                slug,
                heroImageKey,
                heroImageAlt: fields.heroImageAlt ?? fields.title,
                readingMinutes: readingMinutes(fields.body),
                authorName: ((settings.author ?? {}) as any).name || 'Bhanu Shukla',
                runId: input.runId ?? null,
                topicId: topic?.id ?? null,
                status: 'DRAFT',
            },
        });
        const pending = await syncClaims(tx, post.id, readableText(fields));
        let status: any = pending > 0 ? 'NEEDS_VERIFICATION' : 'IN_REVIEW';
        let data: Prisma.BlogPostUpdateInput = {};
        // AUTO mode: a clean post schedules itself. Anything with an unverified price still waits for a person.
        if (settings.mode === 'AUTO' && pending === 0) {
            const slot = await nextSlot();
            status = 'SCHEDULED';
            data = { publishedAt: slot, scheduledFor: slot, reviewedBy: `auto (${adminEmail})`, reviewedAt: new Date() };
            if (!settings.firstPublishedAt) await tx.blogSettings.update({ where: { id: 'default' }, data: { firstPublishedAt: slot } });
        }
        if (topic) await tx.blogTopic.update({ where: { id: topic.id }, data: { status: 'USED' } });
        return tx.blogPost.update({ where: { id: post.id }, data: { status, ...data } });
    });
};

export const updatePost = async (id: string, patch: Partial<PostFields>, adminEmail: string) => {
    const current = await prisma.blogPost.findUnique({ where: { id } });
    if (!current) throw new AppError('Post not found', NOT_FOUND);
    if (patch.slug !== undefined && patch.slug !== current.slug) {
        if (!isValidSlug(patch.slug)) throw new AppError('The web address can only use lower case letters, numbers and hyphens', BAD_REQUEST);
        if (await prisma.blogPost.findUnique({ where: { slug: patch.slug }, select: { id: true } })) throw new AppError('That web address is already used by another post', CONFLICT);
    }
    const next = { ...snapshotOf(current), ...patch } as PostFields;
    const updated = await prisma.$transaction(async (tx) => {
        await tx.blogRevision.create({ data: { postId: id, snapshot: snapshotOf(current) as any, editedBy: adminEmail } });
        const pending = await syncClaims(tx, id, readableText(next));
        return tx.blogPost.update({
            where: { id },
            data: {
                ...next,
                faq: next.faq as any,
                sources: next.sources as any,
                readingMinutes: readingMinutes(next.body),
                status: statusAfterEdit(current.status, pending),
            },
        });
    });
    refreshWebsite();
    return updated;
};

export const getPost = async (id: string) => {
    const post = await prisma.blogPost.findUnique({
        where: { id },
        include: { claims: { where: { status: { not: 'REMOVED' } }, orderBy: { createdAt: 'asc' } }, revisions: { orderBy: { createdAt: 'desc' }, take: 30, select: { id: true, editedBy: true, createdAt: true } } },
    });
    if (!post) throw new AppError('Post not found', NOT_FOUND);
    return post;
};

export const listPosts = async (status: string | undefined, q: string | undefined, page: number, limit: number) => {
    const where: Prisma.BlogPostWhereInput = {
        ...(status ? { status: status as any } : {}),
        ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { slug: { contains: q, mode: 'insensitive' } }] } : {}),
    };
    const [items, total] = await Promise.all([
        prisma.blogPost.findMany({
            where,
            orderBy: { updatedAt: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
            select: { id: true, slug: true, title: true, status: true, category: true, publishedAt: true, updatedAt: true, createdAt: true, reviewedBy: true, runId: true, heroImageKey: true, _count: { select: { claims: { where: { status: 'PENDING' } } } } },
        }),
        prisma.blogPost.count({ where }),
    ]);
    return { items: items.map(({ _count, ...p }) => ({ ...p, pendingClaims: _count.claims })), total, page, pages: Math.max(1, Math.ceil(total / limit)) };
};

export const overview = async () => {
    const [byStatus, pendingClaims, lastRun, settings, topicsQueued] = await Promise.all([
        prisma.blogPost.groupBy({ by: ['status'], _count: { _all: true } }),
        prisma.blogClaim.count({ where: { status: 'PENDING', post: { status: { not: 'ARCHIVED' } } } }),
        prisma.blogRun.findFirst({ orderBy: { startedAt: 'desc' } }),
        getSettings(),
        prisma.blogTopic.count({ where: { status: 'QUEUED' } }),
    ]);
    const counts = Object.fromEntries(byStatus.map((r) => [r.status, r._count._all]));
    return { counts, pendingClaims, lastRun, topicsQueued, mode: settings.mode, firstPublishedAt: settings.firstPublishedAt };
};

export const approvePost = async (id: string, adminEmail: string, publishAt?: Date) => {
    const post = await prisma.blogPost.findUnique({ where: { id }, include: { _count: { select: { claims: { where: { status: 'PENDING' } } } } } });
    if (!post) throw new AppError('Post not found', NOT_FOUND);
    if (post._count.claims > 0) throw new AppError(`This post has ${post._count.claims} price${post._count.claims > 1 ? 's' : ''} nobody has verified. Verify each one, or remove it from the text, before publishing.`, CONFLICT, 'UNVERIFIED_PRICES');
    if (!['DRAFT', 'IN_REVIEW', 'ARCHIVED'].includes(post.status)) throw new AppError(`A post that is ${post.status.toLowerCase().replace('_', ' ')} cannot be approved`, CONFLICT);
    if (!post.title.trim() || !post.body.trim() || !post.answer.trim() || !post.excerpt.trim()) throw new AppError('A post needs a title, a short answer, a summary and a body before it can go live', BAD_REQUEST);
    const when = publishAt && publishAt.getTime() > Date.now() ? publishAt : new Date();
    const scheduled = when.getTime() > Date.now();
    const settings = await getSettings();
    const approved = await prisma.$transaction(async (tx) => {
        if (!settings.firstPublishedAt) await tx.blogSettings.update({ where: { id: 'default' }, data: { firstPublishedAt: when } });
        return tx.blogPost.update({ where: { id }, data: { status: scheduled ? 'SCHEDULED' : 'PUBLISHED', publishedAt: when, scheduledFor: scheduled ? when : null, reviewedBy: adminEmail, reviewedAt: new Date() } });
    });
    refreshWebsite();
    return approved;
};

export const unpublishPost = async (id: string) => {
    const post = await prisma.blogPost.findUnique({ where: { id }, select: { status: true } });
    if (!post) throw new AppError('Post not found', NOT_FOUND);
    const done = await prisma.blogPost.update({ where: { id }, data: { status: 'IN_REVIEW', publishedAt: null, scheduledFor: null } });
    refreshWebsite();
    return done;
};

export const archivePost = async (id: string) => {
    if (!(await prisma.blogPost.findUnique({ where: { id }, select: { id: true } }))) throw new AppError('Post not found', NOT_FOUND);
    const done = await prisma.blogPost.update({ where: { id }, data: { status: 'ARCHIVED', publishedAt: null, scheduledFor: null } });
    refreshWebsite();
    return done;
};

export const verifyClaim = async (postId: string, claimId: string, adminEmail: string, sourceUrl: string) => {
    const claim = await prisma.blogClaim.findFirst({ where: { id: claimId, postId } });
    if (!claim || claim.status === 'REMOVED') throw new AppError('Price not found', NOT_FOUND);
    return prisma.$transaction(async (tx) => {
        await tx.blogClaim.update({ where: { id: claimId }, data: { status: 'VERIFIED', sourceUrl, verifiedBy: adminEmail, verifiedAt: new Date() } });
        const pending = await tx.blogClaim.count({ where: { postId, status: 'PENDING' } });
        const post = await tx.blogPost.findUniqueOrThrow({ where: { id: postId }, select: { status: true } });
        if (pending === 0 && post.status === 'NEEDS_VERIFICATION') await tx.blogPost.update({ where: { id: postId }, data: { status: 'IN_REVIEW' } });
        return { pending };
    });
};

export const getRevision = async (postId: string, revisionId: string) => {
    const rev = await prisma.blogRevision.findFirst({ where: { id: revisionId, postId } });
    if (!rev) throw new AppError('Version not found', NOT_FOUND);
    return rev;
};

export const restoreRevision = async (postId: string, revisionId: string, adminEmail: string) => {
    const rev = await getRevision(postId, revisionId);
    const snap = rev.snapshot as unknown as PostFields;
    // The address is kept: restoring old wording must not move a live post
    const { slug: _slug, ...rest } = snap;
    return updatePost(postId, rest, adminEmail);
};

// ---------- settings ----------

export const readSettings = () => getSettings();

export const saveSettings = async (data: { mode?: 'REVIEW_FIRST' | 'AUTO'; postsPerRun?: number; pillars?: string[]; competitors?: unknown[]; author?: Record<string, unknown> }) => {
    const saved = await prisma.blogSettings.upsert({
        where: { id: 'default' },
        create: { id: 'default', ...(data as any) },
        update: data as any,
    });
    refreshWebsite();
    return saved;
};

// ---------- runs and topics ----------

export type RunInput = { trigger?: 'SCHEDULE' | 'MANUAL'; note?: string; log?: { step: string; message: string }[]; topics?: { keyword: string; pillar?: string; intent?: string; score?: number; source?: string; notes?: Record<string, unknown> }[] };

/** Records a run: what was researched and which topics were found. Posts are attached to it as they are created. */
export const createRun = async (input: RunInput, adminEmail: string) => {
    const run = await prisma.blogRun.create({
        data: {
            trigger: input.trigger ?? 'MANUAL',
            startedBy: adminEmail,
            log: (input.log ?? []).map((l) => ({ at: new Date().toISOString(), ...l })) as any,
            topicsFound: input.topics?.length ?? 0,
        },
    });
    for (const t of input.topics ?? []) {
        await prisma.blogTopic.upsert({
            where: { keyword: t.keyword },
            update: { score: t.score ?? 0, notes: (t.notes ?? {}) as any },
            create: { keyword: t.keyword, pillar: t.pillar, intent: t.intent, score: t.score ?? 0, source: t.source ?? 'manual', notes: (t.notes ?? {}) as any },
        });
    }
    return run;
};

export const finishRun = async (id: string, status: 'SUCCEEDED' | 'FAILED', error?: string) => {
    const postsCreated = await prisma.blogPost.count({ where: { runId: id } });
    return prisma.blogRun.update({ where: { id }, data: { status, error: error ?? null, finishedAt: new Date(), postsCreated } });
};

export const listRuns = async (page: number, limit: number) => {
    const [items, total] = await Promise.all([prisma.blogRun.findMany({ orderBy: { startedAt: 'desc' }, skip: (page - 1) * limit, take: limit }), prisma.blogRun.count()]);
    return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
};

export const getRun = async (id: string) => {
    const run = await prisma.blogRun.findUnique({ where: { id }, include: { posts: { select: { id: true, title: true, status: true, slug: true } } } });
    if (!run) throw new AppError('Run not found', NOT_FOUND);
    return run;
};

export const listTopics = (status?: string) => prisma.blogTopic.findMany({ where: status ? { status: status as any } : {}, orderBy: [{ status: 'asc' }, { score: 'desc' }], take: 200 });

// ---------- images ----------

const MAX_UPLOAD = 6 * 1024 * 1024;

/** An image an admin uploads (a replacement hero, or the author's photo): checked by its real contents, resized, stored as WebP */
export const saveImage = async (base64: string, maxWidth = 1600) => {
    const bytes = Buffer.from(base64.replace(/^data:[^;]+;base64,/, ''), 'base64');
    if (bytes.length === 0 || bytes.length > MAX_UPLOAD) throw new AppError('The image must be 6 MB or smaller', BAD_REQUEST);
    let out: Buffer;
    try {
        const meta = await sharp(bytes).metadata();
        if (!['jpeg', 'png', 'webp'].includes(meta.format ?? '')) throw new Error('type');
        out = await sharp(bytes).rotate().resize({ width: maxWidth, withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
    } catch {
        throw new AppError('That file is not a valid JPG, PNG or WebP image', BAD_REQUEST);
    }
    const key = `blog/${randomUUID()}.webp`;
    await putObject(key, out, 'image/webp');
    return { key };
};
