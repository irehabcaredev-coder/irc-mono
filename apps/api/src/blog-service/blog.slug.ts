/** A readable, safe web address for a title: lower case words joined by hyphens, at most 80 characters */
export const slugify = (title: string): string => {
    const slug = title
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/['\u2019]/g, '') // buyer's -> buyers, not buyer-s
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    const cut = slug.length > 80 ? slug.slice(0, 80).replace(/-[^-]*$/, '') : slug;
    return cut || 'post';
};

/** The first slug from the title that is not already taken: title, title-2, title-3 ... */
export const uniqueSlug = async (title: string, isTaken: (slug: string) => Promise<boolean>): Promise<string> => {
    const base = slugify(title);
    if (!(await isTaken(base))) return base;
    for (let n = 2; n < 100; n++) {
        const candidate = `${base}-${n}`;
        if (!(await isTaken(candidate))) return candidate;
    }
    return `${base}-${Date.now().toString(36)}`;
};

// /blog/author and /blog/feed.xml are real pages, so no post may take those addresses
export const RESERVED_SLUGS = ['author', 'feed', 'feed-xml', 'page'];

export const isValidSlug = (slug: string): boolean => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 90 && !RESERVED_SLUGS.includes(slug);

/** Words per minute for health reading, rounded up, never less than one minute */
export const readingMinutes = (markdown: string): number => Math.max(1, Math.ceil(markdown.split(/\s+/).filter(Boolean).length / 200));
