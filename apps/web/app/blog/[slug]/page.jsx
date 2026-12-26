import Link from 'next/link'
import { notFound } from 'next/navigation'
import Header from '@/components/doctor/Header'
import LandingFooter from '@/components/LandingFooter'
import BlogMarkdown from '@/components/blog/BlogMarkdown'
import FindSpecialist from '@/components/blog/FindSpecialist'
import SuggestedSpecialists from '@/components/blog/SuggestedSpecialists'
import { AuthorAvatar, PostCard, dateLong } from '@/components/blog/ui'
import { SITE_URL, absolute, blogImageUrl, getBlogAuthor, getBlogPost } from '@/lib/blogApi'
import { splitForPrompt, tocFrom } from '@/lib/blogBody.mjs'
import { articleJsonLd, breadcrumbJsonLd, faqJsonLd, jsonLdString } from '@/lib/blogSeo.mjs'
import { CONCERN_OPTIONS } from '@/lib/patientConcerns.mjs'
import { BRAND_NAME } from '@/lib/brand'

export const revalidate = 300

export async function generateMetadata({ params }) {
  const data = await getBlogPost(params.slug)
  if (!data) return { title: 'Article not found', robots: { index: false } }
  const { post } = data
  const url = `${SITE_URL}/blog/${post.slug}`
  const image = post.heroImageKey ? absolute(blogImageUrl(post.heroImageKey, true)) : undefined
  return {
    title: { absolute: post.metaTitle || `${post.title} - ${BRAND_NAME}` },
    description: post.metaDescription || post.excerpt,
    keywords: post.keywords,
    alternates: { canonical: url },
    authors: [{ name: post.authorName }],
    openGraph: { type: 'article', url, title: post.metaTitle || post.title, description: post.metaDescription || post.excerpt, siteName: BRAND_NAME, publishedTime: post.publishedAt, modifiedTime: post.updatedAt, authors: [post.authorName], section: post.category || undefined, images: image ? [{ url: image, width: 1200, height: 630, alt: post.heroImageAlt || post.title }] : [{ url: `${SITE_URL}/brand/og-default.png`, width: 1200, height: 630, alt: BRAND_NAME }] },
    twitter: { card: 'summary_large_image', title: post.metaTitle || post.title, description: post.metaDescription || post.excerpt, images: image ? [image] : [`${SITE_URL}/brand/og-default.png`] },
  }
}

export default async function BlogPostPage({ params }) {
  const [data, author] = await Promise.all([getBlogPost(params.slug), getBlogAuthor()])
  if (!data) notFound()
  const { post, related } = data
  const url = `${SITE_URL}/blog/${post.slug}`
  const topic = CONCERN_OPTIONS.find((c) => c.value === post.concern)?.label
  const toc = tocFrom(post.body)
  const [first, second] = splitForPrompt(post.body)
  const image = post.heroImageKey ? blogImageUrl(post.heroImageKey) : ''
  const faq = faqJsonLd(post.faq)

  const jsonLd = [
    articleJsonLd({ post, author, url, image: image && absolute(image), siteName: BRAND_NAME, logo: `${SITE_URL}/logo.png` }),
    breadcrumbJsonLd([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Blog', url: `${SITE_URL}/blog` }, { name: post.title, url }]),
    ...(faq ? [faq] : []),
  ]

  const prompt = (
    <div className="my-10">
      <FindSpecialist concern={post.concern || ''} source={post.slug} placement="middle" id="blog-search-mid" heading={topic ? `Need help with ${topic.toLowerCase()}?` : 'Need to talk to a specialist?'} text="See verified specialists, most experienced first, and ask for an appointment." />
    </div>
  )

  return (
    <div className="min-h-screen bg-surface font-sans text-ink">
      <Header />
      {jsonLd.map((d, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(d) }} />)}

      <main>
        <article>
          <header className="border-b border-line bg-page px-4 pb-10 pt-28 sm:px-6 lg:px-8 lg:pb-14 lg:pt-32">
            <div className="mx-auto max-w-[820px]">
              <nav aria-label="Breadcrumb" className="mb-4 text-[14px] text-muted">
                <Link href="/" className="hover:text-ink">Home</Link> <span aria-hidden="true">/</span> <Link href="/blog" className="hover:text-ink">Blog</Link>
                {post.category && <> <span aria-hidden="true">/</span> <Link href={`/blog?category=${encodeURIComponent(post.category)}`} className="hover:text-ink">{post.category}</Link></>}
              </nav>
              <h1 className="font-heading text-[32px] font-bold leading-[1.15] text-ink sm:text-[40px]">{post.title}</h1>
              <div className="mt-5 flex items-center gap-3">
                <AuthorAvatar author={author} size={44} />
                <p className="text-[14px] leading-[1.5] text-body">
                  <span className="font-semibold text-ink">Written by <Link href="/blog/author" className="hover:text-primary">{post.authorName}</Link></span>
                  {author?.credentials && <span className="block">{author.credentials}</span>}
                  <span className="block text-muted">
                    {post.reviewedAt ? `Reviewed ${dateLong(post.reviewedAt)}` : `Published ${dateLong(post.publishedAt)}`}
                    {post.updatedAt && dateLong(post.updatedAt) !== dateLong(post.publishedAt) ? ` · Updated ${dateLong(post.updatedAt)}` : ''} · {post.readingMinutes} min read
                  </span>
                </p>
              </div>
              <div className="mt-8">
                <FindSpecialist concern={post.concern || ''} source={post.slug} placement="top" id="blog-search-top" heading={topic ? `Looking for a specialist for ${topic.toLowerCase()}?` : 'Looking for a specialist?'} />
              </div>
            </div>
          </header>

          <div className="px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
            <div className="mx-auto max-w-[760px]">
              {image && <img src={image} alt={post.heroImageAlt || post.title} width="1600" height="900" fetchPriority="high" className="mb-8 aspect-video w-full rounded-card border border-line object-cover" />}

              {post.answer && (
                <div className="mb-8 rounded-card border border-primary/30 bg-primary-light p-5 text-[18px] leading-[1.7] text-ink">
                  <strong className="font-semibold">The short answer: </strong>{post.answer}
                </div>
              )}

              {toc.length >= 3 && (
                <nav aria-label="In this article" className="mb-8 rounded-card border border-line p-5">
                  <p className="font-heading text-[16px] font-semibold text-ink">In this article</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-[15px]">
                    {toc.map((t) => <li key={t.id}><a href={`#${t.id}`} className="text-primary hover:underline">{t.text}</a></li>)}
                  </ol>
                </nav>
              )}

              <BlogMarkdown>{first}</BlogMarkdown>
              {second && prompt}
              {second && <BlogMarkdown>{second}</BlogMarkdown>}

              {post.faq?.length > 0 && (
                <section aria-labelledby="faq-h" className="mt-10">
                  <h2 id="faq-h" className="mb-4 font-heading text-[26px] font-bold leading-[1.25] text-ink">Frequently asked questions</h2>
                  <div className="divide-y divide-line rounded-card border border-line">
                    {post.faq.map((f, i) => (
                      <details key={i} className="group p-5" {...(i === 0 ? { open: true } : {})}>
                        <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 font-heading text-[18px] font-semibold text-ink">{f.question}</summary>
                        <p className="mt-2 text-[17px] leading-[1.7] text-body">{f.answer}</p>
                      </details>
                    ))}
                  </div>
                </section>
              )}

              {post.sources?.length > 0 && (
                <section aria-labelledby="sources-h" className="mt-10">
                  <h2 id="sources-h" className="mb-3 font-heading text-[20px] font-semibold text-ink">Sources</h2>
                  <ul className="list-disc space-y-1 pl-6 text-[15px] text-body">
                    {post.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">{s.title}</a></li>)}
                  </ul>
                </section>
              )}

              <p className="mt-10 rounded-card bg-subtle p-4 text-[14px] leading-[1.6] text-body">
                This article is for general information and is not a diagnosis or a substitute for advice from a qualified audiologist or speech-language pathologist. If you or your child have symptoms, please see a specialist.
              </p>

              {author && (
                <section aria-labelledby="author-h" className="mt-8 flex gap-4 rounded-card border border-line p-5">
                  <AuthorAvatar author={author} size={64} />
                  <div>
                    <h2 id="author-h" className="font-heading text-[18px] font-semibold text-ink">About {author.name}</h2>
                    {author.credentials && <p className="text-[14px] font-semibold text-body">{author.credentials}</p>}
                    {author.bio && <p className="mt-1 text-[15px] leading-[1.6] text-body">{author.bio}</p>}
                  </div>
                </section>
              )}
            </div>
          </div>
        </article>

        <SuggestedSpecialists concern={post.concern || ''} source={post.slug} />

        <section className="bg-surface px-4 py-12 sm:px-6 lg:px-8" aria-label="Search for a specialist">
          <div className="mx-auto max-w-[820px]">
            <FindSpecialist concern={post.concern || ''} source={post.slug} placement="bottom" id="blog-search-end" heading="Ready to speak to a specialist?" text="Choose what you need help with and we will show you who can help." />
          </div>
        </section>

        {related.length > 0 && (
          <section className="border-t border-line bg-page px-4 py-12 sm:px-6 lg:px-8 lg:py-16" aria-labelledby="related-h">
            <div className="mx-auto max-w-[1160px]">
              <h2 id="related-h" className="mb-6 font-heading text-[24px] font-semibold text-ink">Keep reading</h2>
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((p) => <li key={p.slug}><PostCard post={p} /></li>)}
              </ul>
            </div>
          </section>
        )}
      </main>
      <LandingFooter />
    </div>
  )
}
