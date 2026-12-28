import { SITE_URL, getBlogAuthor, getBlogPosts } from '@/lib/blogApi'
import { BRAND_NAME } from '@/lib/brand'

export const revalidate = 900

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export async function GET() {
  const [data, author] = await Promise.all([getBlogPosts(1), getBlogAuthor()])
  const items = (data?.items || [])
    .map((p) => `<item><title>${esc(p.title)}</title><link>${SITE_URL}/blog/${p.slug}</link><guid isPermaLink="true">${SITE_URL}/blog/${p.slug}</guid><pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate><dc:creator>${esc(author?.name || p.authorName)}</dc:creator><description>${esc(p.excerpt)}</description></item>`)
    .join('')
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>${esc(BRAND_NAME)} guides</title><link>${SITE_URL}/blog</link><description>Hearing, speech and communication guides for patients and families.</description><language>en</language>${items}</channel></rss>`
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=3600' } })
}
