import Link from 'next/link'
import Header from '@/components/doctor/Header'
import LandingFooter from '@/components/LandingFooter'
import FindSpecialist from '@/components/blog/FindSpecialist'
import SuggestedSpecialists from '@/components/blog/SuggestedSpecialists'
import { PostCard } from '@/components/blog/ui'
import { SITE_URL, getBlogCategories, getBlogPosts } from '@/lib/blogApi'
import { BRAND_NAME } from '@/lib/brand'

export const revalidate = 300

export async function generateMetadata({ searchParams }) {
  const data = await getBlogPosts(1, searchParams?.category || '')
  const empty = !data || data.items.length === 0
  return {
    title: 'Hearing, speech and communication guides',
    description: 'Plain-language guides on hearing loss, hearing aids, tinnitus, balance, stuttering, child speech and language, voice and swallowing, written for patients and families.',
    alternates: { canonical: `${SITE_URL}/blog` },
    robots: empty ? { index: false, follow: true } : undefined,
    openGraph: { type: 'website', url: `${SITE_URL}/blog`, title: `Guides from ${BRAND_NAME}`, siteName: BRAND_NAME, images: [{ url: `${SITE_URL}/brand/og-default.png`, width: 1200, height: 630, alt: BRAND_NAME }] },
  }
}

export default async function BlogIndexPage({ searchParams }) {
  const page = Math.max(1, parseInt(searchParams?.page) || 1)
  const category = typeof searchParams?.category === 'string' ? searchParams.category.slice(0, 80) : ''
  const [data, categories] = await Promise.all([getBlogPosts(page, category), getBlogCategories()])
  const items = data?.items || []
  const link = (p, c) => `/blog?${new URLSearchParams({ ...(c ? { category: c } : {}), ...(p > 1 ? { page: String(p) } : {}) }).toString()}`.replace(/\?$/, '')
  const chip = (on) => `inline-flex min-h-[44px] items-center rounded-full border px-4 text-[14px] font-semibold ${on ? 'border-primary bg-primary-light text-primary' : 'border-line-strong bg-surface text-body hover:bg-subtle'}`

  return (
    <div className="min-h-screen bg-surface font-sans text-ink">
      <Header />
      <main>
        <section className="border-b border-line bg-page px-4 pb-14 pt-32 sm:px-6 lg:px-8 lg:pb-16 lg:pt-36">
          <div className="mx-auto max-w-[820px]">
            <h1 className="text-center font-heading text-[32px] font-bold leading-[1.15] text-ink sm:text-[40px]">Hearing, speech and communication guides</h1>
            <p className="mx-auto mt-3 max-w-[60ch] text-center text-[17px] leading-[1.6] text-body">Plain answers for patients and families, written by specialists.</p>
            <div className="mt-8"><FindSpecialist source="blog-index" placement="index" id="blog-search-index" heading="Find the right specialist" /></div>
          </div>
        </section>

        <section className="px-4 py-12 sm:px-6 lg:px-8 lg:py-16" aria-label="Articles">
          <div className="mx-auto max-w-[1160px]">
            {categories?.length > 0 && (
              <nav aria-label="Topics" className="mb-8 flex flex-wrap gap-2">
                <Link href="/blog" className={chip(!category)}>All</Link>
                {categories.map((c) => <Link key={c.category} href={link(1, c.category)} className={chip(category === c.category)}>{c.category}</Link>)}
              </nav>
            )}
            {items.length === 0 ? (
              <p className="rounded-card border border-line bg-subtle p-6 text-[16px] text-body">Our first guides are on their way. In the meantime you can <Link href="/patients" className="font-semibold text-primary underline">find a specialist</Link>.</p>
            ) : (
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((p) => <li key={p.slug}><PostCard post={p} /></li>)}
              </ul>
            )}
            {data && data.pages > 1 && (
              <nav aria-label="Pages" className="mt-10 flex items-center justify-between">
                {page > 1 ? <Link href={link(page - 1, category)} rel="prev" className={chip(false)}>Previous</Link> : <span />}
                <span className="text-[14px] text-body">Page {page} of {data.pages}</span>
                {page < data.pages ? <Link href={link(page + 1, category)} rel="next" className={chip(false)}>Next</Link> : <span />}
              </nav>
            )}
          </div>
        </section>

        <SuggestedSpecialists source="blog-index" />
      </main>
      <LandingFooter />
    </div>
  )
}
