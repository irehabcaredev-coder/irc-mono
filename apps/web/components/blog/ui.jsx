import Link from 'next/link'
import { blogImageUrl } from '@/lib/blogApi'

export const dateLong = (value) => (value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '')

export function PostCard({ post }) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface transition-colors hover:border-line-strong">
      <Link href={`/blog/${post.slug}`} className="block">
        {post.heroImageKey ? (
          <img src={blogImageUrl(post.heroImageKey)} alt={post.heroImageAlt || ''} width="1600" height="900" loading="lazy" className="aspect-video w-full object-cover" />
        ) : (
          <div className="flex aspect-video w-full items-center justify-center bg-primary-light" aria-hidden="true">
            <img src="/brand/mark.svg" alt="" width="72" height="65" className="opacity-90" draggable="false" />
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        {post.category && <p className="text-[13px] font-semibold text-primary">{post.category}</p>}
        <h2 className="mt-1 font-heading text-[20px] font-semibold leading-[1.3] text-ink">
          <Link href={`/blog/${post.slug}`} className="hover:text-primary">{post.title}</Link>
        </h2>
        <p className="mt-2 flex-1 text-[15px] leading-[1.6] text-body">{post.excerpt}</p>
        <p className="mt-4 text-[13px] text-muted">{post.authorName} · {dateLong(post.publishedAt)} · {post.readingMinutes} min read</p>
      </div>
    </article>
  )
}

export function AuthorAvatar({ author, size = 56 }) {
  const initials = (author?.name || 'B').split(/\s+/).map((w) => w[0]).slice(0, 2).join('')
  return author?.photoKey ? (
    <img src={blogImageUrl(author.photoKey)} alt={`Photo of ${author.name}`} width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden="true" className="flex shrink-0 items-center justify-center rounded-full bg-primary-light font-semibold text-primary" style={{ width: size, height: size }}>{initials}</span>
  )
}
