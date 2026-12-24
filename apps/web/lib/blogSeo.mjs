// Structured data (JSON-LD) that tells search engines and answer engines what a post is: the article, its questions and
// answers, and where it sits on the site. Pure functions so they can be tested.

export const articleJsonLd = ({ post, author, url, image, siteName, logo }) => ({
  '@context': 'https://schema.org',
  '@type': 'Article',
  headline: post.title,
  description: post.metaDescription || post.excerpt,
  image: image ? [image] : undefined,
  datePublished: post.publishedAt,
  dateModified: post.updatedAt || post.publishedAt,
  mainEntityOfPage: { '@type': 'WebPage', '@id': url },
  author: { '@type': 'Person', name: post.authorName, ...(author?.credentials ? { description: author.credentials } : {}), url: author ? `${new URL(url).origin}/blog/author` : undefined },
  publisher: { '@type': 'Organization', name: siteName, logo: { '@type': 'ImageObject', url: logo } },
  keywords: (post.keywords || []).join(', ') || undefined,
  articleSection: post.category || undefined,
})

export const faqJsonLd = (faq = []) => {
  const items = faq.filter((f) => f.question?.trim() && f.answer?.trim())
  if (items.length === 0) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  }
}

export const breadcrumbJsonLd = (crumbs) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.url })),
})

/** Safe to place inside a <script> tag: nothing in a post can close the tag early */
export const jsonLdString = (data) => JSON.stringify(data).replace(/</g, '\\u003c')
