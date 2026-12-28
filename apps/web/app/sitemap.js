import { SITE_URL, getBlogSitemap, getSitemapDoctors } from '@/lib/blogApi'

export const revalidate = 3600

const STATIC = ['/', '/patients', '/for-doctors', '/blog', '/privacy-policy', '/terms-and-conditions', '/refund-policy']

export default async function sitemap() {
  const [posts, doctors] = await Promise.all([getBlogSitemap(), getSitemapDoctors()])
  const docs = Array.isArray(doctors) ? doctors : []
  return [
    ...STATIC.map((path) => ({ url: `${SITE_URL}${path === '/' ? '' : path}`, changeFrequency: path === '/blog' ? 'daily' : 'weekly', priority: path === '/' ? 1 : 0.7 })),
    ...(posts || []).map((p) => ({ url: `${SITE_URL}/blog/${p.slug}`, lastModified: p.updatedAt, changeFrequency: 'monthly', priority: 0.8 })),
    ...docs.filter((d) => d.id && (d.name || '').trim().length >= 3).map((d) => ({ url: `${SITE_URL}/doctor/${d.id}`, changeFrequency: 'monthly', priority: 0.5 })),
  ]
}
