import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

/**
 * Renders a post's Markdown in the site's own type scale (no raw HTML is allowed through, so a post can never inject markup).
 * Headings get ids so the table of contents can link to them. Used by the public post page and the admin preview.
 */
export const headingId = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const textOf = (children) => (Array.isArray(children) ? children.map(textOf).join('') : typeof children === 'object' && children?.props ? textOf(children.props.children) : String(children ?? ''))

const components = {
  h1: ({ children }) => <h2 className="mb-3 mt-10 font-heading text-[26px] font-bold leading-[1.25] text-ink">{children}</h2>,
  h2: ({ children }) => (
    <h2 id={headingId(textOf(children))} className="mb-3 mt-10 scroll-mt-24 font-heading text-[26px] font-bold leading-[1.25] text-ink">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 id={headingId(textOf(children))} className="mb-2 mt-7 scroll-mt-24 font-heading text-[20px] font-semibold leading-[1.3] text-ink">
      {children}
    </h3>
  ),
  p: ({ children }) => <p className="mb-5 text-[17px] leading-[1.75] text-body">{children}</p>,
  ul: ({ children }) => <ul className="mb-5 list-disc space-y-2 pl-6 text-[17px] leading-[1.7] text-body">{children}</ul>,
  ol: ({ children }) => <ol className="mb-5 list-decimal space-y-2 pl-6 text-[17px] leading-[1.7] text-body">{children}</ol>,
  a: ({ href, children }) => {
    const external = /^https?:\/\//i.test(href || '')
    return (
      <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="font-semibold text-primary underline underline-offset-2 hover:text-primary-hover">
        {children}
      </a>
    )
  },
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  blockquote: ({ children }) => <blockquote className="mb-5 rounded-r-card border-l-4 border-primary bg-primary-light px-5 py-3 text-[17px] leading-[1.7] text-ink">{children}</blockquote>,
  hr: () => <hr className="my-8 border-line" />,
  table: ({ children }) => (
    <div className="mb-6 overflow-x-auto rounded-card border border-line">
      <table className="w-full border-collapse text-left text-[15px]">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border-b border-line bg-subtle px-4 py-3 font-semibold text-ink">{children}</th>,
  td: ({ children }) => <td className="border-b border-line px-4 py-3 text-body">{children}</td>,
  img: () => null,
}

export default function BlogMarkdown({ children }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components} skipHtml>
      {children || ''}
    </ReactMarkdown>
  )
}
