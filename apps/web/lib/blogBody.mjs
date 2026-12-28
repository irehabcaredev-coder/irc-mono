// Helpers for laying out a post's Markdown: heading ids, the table of contents, and where the mid-article prompt goes.

export const headingId = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** The "## " headings of a post, for the table of contents (code fences are skipped) */
export const tocFrom = (markdown = '') => {
  let fenced = false
  const out = []
  for (const line of markdown.split('\n')) {
    if (/^```/.test(line)) fenced = !fenced
    const m = !fenced && /^##\s+(.+?)\s*#*$/.exec(line)
    if (m) out.push({ id: headingId(m[1].replace(/[*_`]/g, '')), text: m[1].replace(/[*_`]/g, '') })
  }
  return out
}

/**
 * Splits the article at the "## " heading nearest its middle so a prompt can sit between the two halves.
 * Needs at least 4 sections; shorter posts are returned whole (the prompt then only appears at the end).
 */
export const splitForPrompt = (markdown = '') => {
  const lines = markdown.split('\n')
  const at = []
  let fenced = false
  lines.forEach((line, i) => {
    if (/^```/.test(line)) fenced = !fenced
    if (!fenced && /^##\s+/.test(line)) at.push(i)
  })
  if (at.length < 4) return [markdown, '']
  const mid = at[Math.floor(at.length / 2)]
  return [lines.slice(0, mid).join('\n'), lines.slice(mid).join('\n')]
}
