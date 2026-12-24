import { notFound } from 'next/navigation'
import Header from '@/components/doctor/Header'
import LandingFooter from '@/components/LandingFooter'
import FindSpecialist from '@/components/blog/FindSpecialist'
import { AuthorAvatar, PostCard } from '@/components/blog/ui'
import { SITE_URL, getBlogAuthor, getBlogPosts } from '@/lib/blogApi'

export const revalidate = 900

export async function generateMetadata() {
  const author = await getBlogAuthor()
  return {
    title: `${author?.name || 'Author'}: articles`,
    description: author?.bio ? author.bio.slice(0, 160) : `Articles written by ${author?.name || 'our author'}.`,
    alternates: { canonical: `${SITE_URL}/blog/author` },
  }
}

export default async function AuthorPage() {
  const [author, data] = await Promise.all([getBlogAuthor(), getBlogPosts(1)])
  if (!author) notFound()
  const items = data?.items || []
  const person = { '@context': 'https://schema.org', '@type': 'Person', name: author?.name, description: author?.credentials || undefined, url: `${SITE_URL}/blog/author` }
  return (
    <div className="min-h-screen bg-surface font-sans text-ink">
      <Header />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, '\\u003c') }} />
      <main>
        <section className="border-b border-line bg-page px-4 pb-12 pt-32 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[820px] flex-col items-start gap-5 sm:flex-row">
            <AuthorAvatar author={author} size={96} />
            <div>
              <h1 className="font-heading text-[32px] font-bold leading-[1.15] text-ink">{author?.name}</h1>
              {author?.credentials && <p className="mt-1 text-[16px] font-semibold text-body">{author.credentials}</p>}
              {author?.bio && <p className="mt-3 text-[17px] leading-[1.7] text-body">{author.bio}</p>}
            </div>
          </div>
        </section>
        <section className="px-4 py-12 sm:px-6 lg:px-8" aria-label="Articles">
          <div className="mx-auto max-w-[1160px]">
            {items.length > 0 && <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.map((p) => <li key={p.slug}><PostCard post={p} /></li>)}</ul>}
            <div className="mx-auto mt-12 max-w-[820px]"><FindSpecialist source="blog-author" placement="author" id="blog-search-author" /></div>
          </div>
        </section>
      </main>
      <LandingFooter />
    </div>
  )
}
