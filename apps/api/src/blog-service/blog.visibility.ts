import type { Prisma } from '@prisma/client';

/**
 * The one rule for what the public can read. A post is public only when it has been approved (SCHEDULED or PUBLISHED)
 * and its publish time has passed, so scheduling needs no background job: time passing is what publishes it.
 * Every public query must start from this, and never select claims or admin fields.
 */
export const PUBLIC_STATUSES = ['SCHEDULED', 'PUBLISHED'] as const;

export const publicWhere = (now: Date = new Date()): Prisma.BlogPostWhereInput => ({
    status: { in: [...PUBLIC_STATUSES] },
    publishedAt: { lte: now },
});

/** The same rule for a post already in memory (used by tests and by preview checks) */
export const isPublic = (post: { status: string; publishedAt: Date | null }, now: Date = new Date()): boolean =>
    (PUBLIC_STATUSES as readonly string[]).includes(post.status) && !!post.publishedAt && post.publishedAt <= now;

/** Only these fields ever leave the public API */
export const publicSelect = {
    slug: true,
    title: true,
    metaTitle: true,
    metaDescription: true,
    excerpt: true,
    answer: true,
    body: true,
    faq: true,
    keywords: true,
    category: true,
    concern: true,
    sources: true,
    publishedAt: true,
    updatedAt: true,
    heroImageKey: true,
    heroImageAlt: true,
    authorName: true,
    reviewedBy: true,
    reviewedAt: true,
    readingMinutes: true,
} satisfies Prisma.BlogPostSelect;
