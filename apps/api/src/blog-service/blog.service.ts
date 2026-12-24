import prisma from '../config/prisma';
import { AppError } from '../utils/AppError';
import { NOT_FOUND } from '../utils/httpStatusCodes';
import { publicSelect, publicWhere } from './blog.visibility';

const card = { slug: true, title: true, excerpt: true, category: true, concern: true, publishedAt: true, heroImageKey: true, heroImageAlt: true, authorName: true, readingMinutes: true } as const;

export const listPublic = async (page: number, limit: number, category?: string) => {
    const where = { ...publicWhere(), ...(category ? { category } : {}) };
    const [items, total] = await Promise.all([
        prisma.blogPost.findMany({ where, select: card, orderBy: { publishedAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
        prisma.blogPost.count({ where }),
    ]);
    return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
};

export const getPublic = async (slug: string) => {
    const post = await prisma.blogPost.findFirst({ where: { slug, ...publicWhere() }, select: publicSelect });
    if (!post) throw new AppError('Post not found', NOT_FOUND);
    // Three more from the same category, newest first, topped up from the newest of the rest
    const sameCategory = post.category
        ? await prisma.blogPost.findMany({ where: { ...publicWhere(), category: post.category, slug: { not: slug } }, select: card, orderBy: { publishedAt: 'desc' }, take: 3 })
        : [];
    const fill = sameCategory.length < 3
        ? await prisma.blogPost.findMany({ where: { ...publicWhere(), slug: { notIn: [slug, ...sameCategory.map((p) => p.slug)] } }, select: card, orderBy: { publishedAt: 'desc' }, take: 3 - sameCategory.length })
        : [];
    return { post, related: [...sameCategory, ...fill] };
};

export const listForSitemap = () =>
    prisma.blogPost.findMany({ where: publicWhere(), select: { slug: true, updatedAt: true, publishedAt: true }, orderBy: { publishedAt: 'desc' }, take: 5000 });

export const categories = async () => {
    const rows = await prisma.blogPost.groupBy({ by: ['category'], where: { ...publicWhere(), category: { not: null } }, _count: { _all: true } });
    return rows.map((r) => ({ category: r.category as string, count: r._count._all })).sort((a, b) => b.count - a.count);
};

/** The author box. Never returns anything the admin typed beyond these fields. */
export const publicAuthor = async () => {
    const s = await prisma.blogSettings.findUnique({ where: { id: 'default' } });
    const a = (s?.author ?? {}) as Record<string, unknown>;
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
    return { name: str(a.name, 80) || 'Bhanu Shukla', credentials: str(a.credentials, 200), bio: str(a.bio, 1200), photoKey: str(a.photoKey, 200) || null };
};
