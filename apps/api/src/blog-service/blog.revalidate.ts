/**
 * Tells the website to drop its cached blog pages so an approval, edit or take-down shows at once instead of after the
 * usual few minutes. Quietly does nothing when the two settings are absent, and never makes the admin wait or fail.
 */
export const refreshWebsite = (): void => {
    const url = process.env.WEB_REVALIDATE_URL;
    const token = process.env.BLOG_REVALIDATE_TOKEN;
    if (!url || !token) return;
    fetch(url, { method: 'POST', headers: { 'x-revalidate-token': token, 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(5000) }).catch(() => undefined);
};
