import { timingSafeEqual } from 'crypto'
import { revalidatePath, revalidateTag } from 'next/cache'

// Called by the API when a blog post is approved, edited or taken down, so the change shows at once.
// Without BLOG_REVALIDATE_TOKEN set this does nothing, and the pages simply refresh every few minutes.
export async function POST(request) {
  const expected = process.env.BLOG_REVALIDATE_TOKEN
  if (!expected) return new Response('Not found', { status: 404 })
  const given = request.headers.get('x-revalidate-token') || ''
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return new Response('Forbidden', { status: 403 })
  revalidateTag('blog')
  revalidatePath('/blog', 'layout')
  revalidatePath('/sitemap.xml')
  return Response.json({ revalidated: true })
}
