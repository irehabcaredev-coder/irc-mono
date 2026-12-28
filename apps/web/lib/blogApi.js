// Reading the blog from the server (pages, sitemap, feed). Every call is cached for a few minutes (ISR), and a failed call
// returns nothing rather than breaking a build or a page.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://irehabcare.com').replace(/\/$/, '')

// The address pages use on the server. In local testing the browser talks to /_api (a proxy), which a server cannot use.
const serverBase = () => {
  const b = process.env.BLOG_API_URL || process.env.NEXT_PUBLIC_BASE_ENDPOINT || ''
  return b.startsWith('/') || !b ? process.env.DEV_API_PROXY || 'http://localhost:8123' : b.replace(/\/$/, '')
}

// The address a visitor's browser (and search engines) use for images
const publicBase = () => (process.env.NEXT_PUBLIC_BASE_ENDPOINT || '').replace(/\/$/, '')

async function get(path, revalidate = 300) {
  try {
    const res = await fetch(`${serverBase()}${path}`, { next: { revalidate, tags: ['blog'] } })
    if (!res.ok) return null
    return (await res.json()).data ?? null
  } catch {
    return null
  }
}

export const getBlogPosts = (page = 1, category = '') => get(`/blog?page=${page}&limit=12${category ? `&category=${encodeURIComponent(category)}` : ''}`)
export const getBlogPost = (slug) => get(`/blog/posts/${encodeURIComponent(slug)}`, 120)
export const getBlogCategories = () => get('/blog/categories')
export const getBlogAuthor = () => get('/blog/author', 900)
export const getBlogSitemap = () => get('/blog/sitemap', 900)
export const getSitemapDoctors = () => get('/doctors?page=1&limit=100&sortBy=experience_desc&verified=true', 3600)

/** A stored blog image as a link the browser can load ("social" is the 1200x630 copy made for link previews) */
export const blogImageUrl = (key, social = false) => {
  if (!key) return ''
  const name = key.replace(/^blog\//, '')
  return `${publicBase()}/blog/image/${social ? name.replace(/\.webp$/, '-social.webp') : name}`
}

/** An absolute link for search engines and link previews */
export const absolute = (url) => (/^https?:\/\//i.test(url) ? url : `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`)
