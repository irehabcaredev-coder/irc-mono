'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import useAdminGuard, { errorText } from '@/components/admin/useAdminGuard'
import { PageShell, StatusBadge, card, formatDate, hint, input, label, primaryBtn, secondaryBtn } from '@/components/admin/ui'
import ImagePicker from '@/components/admin/ImagePicker'
import BlogMarkdown from '@/components/blog/BlogMarkdown'
import BusyLabel from '@/components/ui/BusyLabel'
import SelectMenu from '@/components/ui/SelectMenu'
import { CONCERN_OPTIONS } from '@/lib/patientConcerns.mjs'
import { approveBlogPost, archiveBlogPost, fetchBlogPost, fetchBlogRevision, restoreBlogRevision, saveBlogPost, unpublishBlogPost, verifyBlogClaim } from '@/lib/blogAdminApi'

const EDITABLE = ['title', 'slug', 'metaTitle', 'metaDescription', 'excerpt', 'answer', 'body', 'faq', 'keywords', 'category', 'concern', 'sources', 'heroImageKey', 'heroImageAlt']
const pickFields = (post) => Object.fromEntries(EDITABLE.map((k) => [k, post[k] ?? (k === 'faq' || k === 'sources' || k === 'keywords' ? [] : '')]))
// Optional text fields that were left empty are stored as empty, not as a blank string
const forSave = (form) => ({ ...form, ...Object.fromEntries(['metaTitle', 'metaDescription', 'category', 'concern', 'heroImageAlt'].map((k) => [k, form[k]?.trim() ? form[k].trim() : null])) })
const wordCount = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0)

function Field({ id, title, help, children }) {
  return (
    <div>
      <label htmlFor={id} className={label}>{title}</label>
      {children}
      {help && <p className={hint}>{help}</p>}
    </div>
  )
}

function Claims({ post, onChanged }) {
  const [urls, setUrls] = useState({})
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const verify = async (claim) => {
    setError('')
    setBusy(claim.id)
    try {
      await verifyBlogClaim(post.id, claim.id, (urls[claim.id] || '').trim())
      await onChanged()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy('')
    }
  }
  return (
    <section className={card} aria-labelledby="claims-h">
      <h2 id="claims-h" className="font-heading text-[18px] font-semibold text-ink">Prices in this post</h2>
      <p className="mt-1 text-[14px] text-body">A post cannot go live while any price here is unverified. Verify it with a link to where the price comes from, or edit the sentence out of the text and save.</p>
      {post.claims.length === 0 ? (
        <p className="mt-3 text-[15px] text-body">No prices found in this post.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {post.claims.map((c) => (
            <li key={c.id} className="rounded-control border border-line p-3">
              <p className="text-[15px] font-semibold text-ink">{c.amount} <span className="font-normal text-muted">{c.currency || ''}</span></p>
              <p className="mt-1 text-[14px] text-body">"{c.text}"</p>
              {c.status === 'VERIFIED' ? (
                <p className="mt-2 text-[13px] font-semibold text-success-text">
                  Verified by {c.verifiedBy}{c.sourceUrl && <> · <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">source</a></>}
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  <label htmlFor={`src-${c.id}`} className="sr-only">Link to the source of {c.amount}</label>
                  <input id={`src-${c.id}`} type="url" inputMode="url" placeholder="https://where-this-price-comes-from" value={urls[c.id] || ''} onChange={(e) => setUrls({ ...urls, [c.id]: e.target.value })} className={`${input} flex-1 basis-[240px]`} />
                  <button type="button" disabled={busy === c.id || !/^https?:\/\//i.test(urls[c.id] || '')} onClick={() => verify(c)} className={secondaryBtn}>
                    {busy === c.id ? <BusyLabel>Saving...</BusyLabel> : 'Mark verified'}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="mt-3 text-[14px] text-error">{error}</p>}
    </section>
  )
}

function History({ post, dirty, onRestored }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [shown, setShown] = useState(null)
  const view = async (rev) => {
    setError('')
    try {
      setShown({ rev, data: (await fetchBlogRevision(post.id, rev.id)).snapshot })
    } catch (err) {
      setError(errorText(err))
    }
  }
  const restore = async (rev) => {
    if (dirty && !window.confirm('You have unsaved changes. Restoring an older version replaces them. Continue?')) return
    setError('')
    setBusy(rev.id)
    try {
      await restoreBlogRevision(post.id, rev.id)
      setShown(null)
      await onRestored()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy('')
    }
  }
  return (
    <section className={card} aria-labelledby="hist-h">
      <h2 id="hist-h" className="font-heading text-[18px] font-semibold text-ink">Earlier versions</h2>
      <p className="mt-1 text-[14px] text-body">A copy is kept every time the post is saved. Restoring one keeps the current text in the list too.</p>
      {post.revisions.length === 0 ? (
        <p className="mt-3 text-[15px] text-body">No edits yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {post.revisions.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-[14px] text-body">{formatDate(r.createdAt)} · {r.editedBy}</span>
              <span className="flex gap-2">
                <button type="button" onClick={() => view(r)} className={`${secondaryBtn} !min-h-[44px]`}>View</button>
                <button type="button" disabled={busy === r.id} onClick={() => restore(r)} className={secondaryBtn}>{busy === r.id ? <BusyLabel>Restoring...</BusyLabel> : 'Restore'}</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {shown && (
        <div className="mt-4 rounded-control border border-line bg-subtle p-4">
          <p className="text-[13px] font-semibold text-muted">Version from {formatDate(shown.rev.createdAt)}</p>
          <h3 className="mt-1 font-heading text-[18px] font-semibold text-ink">{shown.data.title}</h3>
          <p className="mt-2 whitespace-pre-wrap text-[14px] text-body">{shown.data.answer}</p>
          <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-control bg-surface p-3 text-[13px] text-body">{shown.data.body}</pre>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-[14px] text-error">{error}</p>}
    </section>
  )
}

export default function PostEditorPage() {
  const ready = useAdminGuard()
  const { id } = useParams()
  const queryClient = useQueryClient()
  const { data: post, error: loadError, refetch } = useQuery({ queryKey: ['blogPost', id], queryFn: () => fetchBlogPost(id), enabled: ready })
  const [form, setForm] = useState(null)
  const [tab, setTab] = useState('write')
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState({ kind: '', text: '' })
  const [publishAt, setPublishAt] = useState('')

  useEffect(() => {
    if (post) setForm(pickFields(post))
  }, [post])

  const saved = useMemo(() => (post ? JSON.stringify(pickFields(post)) : ''), [post])
  const dirty = !!form && JSON.stringify(form) !== saved
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  // Warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return
    const warn = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  if (!ready) return null
  if (loadError) return <PageShell title="Post"><p role="alert" className="text-[15px] text-error">{errorText(loadError, 'This post could not be loaded.')}</p></PageShell>
  if (!post || !form) return <PageShell title="Post"><p className="text-[15px] text-body">Loading...</p></PageShell>

  const reload = async () => {
    await refetch()
    queryClient.invalidateQueries({ queryKey: ['blogOverview'] })
    queryClient.invalidateQueries({ queryKey: ['blogQueue'] })
    queryClient.invalidateQueries({ queryKey: ['blogPosts'] })
  }
  const run = async (name, fn, okText) => {
    setBusy(name)
    setMessage({ kind: '', text: '' })
    try {
      await fn()
      await reload()
      setMessage({ kind: 'ok', text: okText })
    } catch (err) {
      setMessage({ kind: 'error', text: errorText(err) })
    } finally {
      setBusy('')
    }
  }

  const pending = post.claims.filter((c) => c.status === 'PENDING').length
  const live = post.status === 'PUBLISHED' || post.status === 'SCHEDULED'
  const canApprove = !dirty && pending === 0 && ['DRAFT', 'IN_REVIEW', 'ARCHIVED'].includes(post.status)
  const setFaq = (i, patch) => set({ faq: form.faq.map((f, n) => (n === i ? { ...f, ...patch } : f)) })
  const setSource = (i, patch) => set({ sources: form.sources.map((s, n) => (n === i ? { ...s, ...patch } : s)) })

  return (
    <PageShell
      title={form.title || 'Untitled post'}
      subtitle={`Written by ${post.authorName}${post.reviewedBy ? ` · approved by ${post.reviewedBy}` : ''} · ${post.readingMinutes} min read`}
      actions={<StatusBadge status={post.status} />}
    >
      <p className="mb-4 text-[14px]"><Link href="/admin/blog/posts" className="font-semibold text-primary underline">All posts</Link></p>
      {pending > 0 && <p role="status" className="mb-4 rounded-card border border-warning/30 bg-warning-light p-3 text-[15px] text-warning-text">This post has {pending} price{pending > 1 ? 's' : ''} that nobody has verified. It is held back from the site until each one is verified or removed from the text.</p>}
      {live && post.publishedAt && <p className="mb-4 text-[14px] text-body">{post.status === 'SCHEDULED' ? 'Goes live' : 'Live since'} {formatDate(post.publishedAt)} at <span className="font-mono">/blog/{post.slug}</span></p>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <section className={`${card} space-y-5`}>
            <Field id="f-title" title="Title"><input id="f-title" value={form.title} onChange={(e) => set({ title: e.target.value })} className={input} maxLength={200} /></Field>
            <Field id="f-answer" title="Short answer" help={`${wordCount(form.answer)} words. Shown first on the page and used by search and AI answers. Aim for 40 to 60 words.`}>
              <textarea id="f-answer" value={form.answer} onChange={(e) => set({ answer: e.target.value })} rows={3} className={`${input} py-2`} maxLength={700} />
            </Field>
            <Field id="f-excerpt" title="Summary for the blog list"><textarea id="f-excerpt" value={form.excerpt} onChange={(e) => set({ excerpt: e.target.value })} rows={2} className={`${input} py-2`} maxLength={400} /></Field>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span id="body-l" className={label}>Article</span>
                <div role="tablist" aria-label="Article view" className="flex gap-1">
                  {['write', 'preview'].map((t) => (
                    <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={`min-h-[44px] rounded-control px-3 text-[14px] font-semibold ${tab === t ? 'bg-primary-light text-primary' : 'text-body hover:bg-black/5'}`}>{t === 'write' ? 'Write' : 'Preview'}</button>
                  ))}
                </div>
              </div>
              {tab === 'write' ? (
                <>
                  <textarea aria-labelledby="body-l" value={form.body} onChange={(e) => set({ body: e.target.value })} rows={22} className={`${input} py-3 font-mono text-[14px] leading-[1.6]`} />
                  <p className={hint}>{wordCount(form.body)} words. Markdown: ## for headings, - for lists, | for tables.</p>
                </>
              ) : (
                <div className="rounded-control border border-line bg-surface p-5">
                  {form.answer && <div className="mb-6 rounded-card border border-primary/30 bg-primary-light p-4 text-[17px] leading-[1.7] text-ink"><strong>Short answer: </strong>{form.answer}</div>}
                  <BlogMarkdown>{form.body}</BlogMarkdown>
                  {form.faq.length > 0 && (
                    <div className="mt-8">
                      <h2 className="mb-3 font-heading text-[26px] font-bold text-ink">Frequently asked questions</h2>
                      {form.faq.map((f, i) => <div key={i} className="mb-4"><h3 className="font-heading text-[18px] font-semibold text-ink">{f.question}</h3><p className="mt-1 text-[17px] leading-[1.7] text-body">{f.answer}</p></div>)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          <section className={`${card} space-y-4`} aria-labelledby="faq-h">
            <h2 id="faq-h" className="font-heading text-[18px] font-semibold text-ink">Questions and answers</h2>
            {form.faq.map((f, i) => (
              <div key={i} className="space-y-2 rounded-control border border-line p-3">
                <label htmlFor={`q-${i}`} className={label}>Question {i + 1}</label>
                <input id={`q-${i}`} value={f.question} onChange={(e) => setFaq(i, { question: e.target.value })} className={input} maxLength={300} />
                <label htmlFor={`a-${i}`} className={label}>Answer</label>
                <textarea id={`a-${i}`} value={f.answer} onChange={(e) => setFaq(i, { answer: e.target.value })} rows={3} className={`${input} py-2`} maxLength={2000} />
                <button type="button" onClick={() => set({ faq: form.faq.filter((_, n) => n !== i) })} className="min-h-[44px] text-[14px] font-semibold text-error">Remove this question</button>
              </div>
            ))}
            {form.faq.length < 12 && <button type="button" onClick={() => set({ faq: [...form.faq, { question: '', answer: '' }] })} className={secondaryBtn}>Add a question</button>}
          </section>

          <section className={`${card} space-y-4`} aria-labelledby="src-h">
            <h2 id="src-h" className="font-heading text-[18px] font-semibold text-ink">Sources</h2>
            {form.sources.map((s, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                <input aria-label={`Source ${i + 1} name`} value={s.title} onChange={(e) => setSource(i, { title: e.target.value })} placeholder="Name" className={input} />
                <input aria-label={`Source ${i + 1} link`} type="url" value={s.url} onChange={(e) => setSource(i, { url: e.target.value })} placeholder="https://" className={input} />
                <button type="button" onClick={() => set({ sources: form.sources.filter((_, n) => n !== i) })} className="min-h-[44px] px-2 text-[14px] font-semibold text-error">Remove</button>
              </div>
            ))}
            {form.sources.length < 20 && <button type="button" onClick={() => set({ sources: [...form.sources, { title: '', url: '' }] })} className={secondaryBtn}>Add a source</button>}
          </section>

          <section className={`${card} space-y-5`} aria-labelledby="seo-h">
            <h2 id="seo-h" className="font-heading text-[18px] font-semibold text-ink">Search and sharing</h2>
            <Field id="f-slug" title="Web address" help={live ? 'This post is live. Changing the address breaks links people already have.' : 'Lower case words joined by hyphens.'}>
              <div className="flex items-center gap-2"><span className="text-[14px] text-muted">/blog/</span><input id="f-slug" value={form.slug} onChange={(e) => set({ slug: e.target.value })} className={input} maxLength={90} /></div>
            </Field>
            <Field id="f-mt" title="Search title" help={`${(form.metaTitle || '').length}/60 characters. Leave empty to use the title.`}><input id="f-mt" value={form.metaTitle || ''} onChange={(e) => set({ metaTitle: e.target.value })} className={input} maxLength={70} /></Field>
            <Field id="f-md" title="Search description" help={`${(form.metaDescription || '').length}/160 characters.`}><textarea id="f-md" value={form.metaDescription || ''} onChange={(e) => set({ metaDescription: e.target.value })} rows={2} className={`${input} py-2`} maxLength={170} /></Field>
            <Field id="f-cat" title="Category"><input id="f-cat" value={form.category || ''} onChange={(e) => set({ category: e.target.value })} className={input} maxLength={80} /></Field>
            <Field id="f-concern" title="Concern this article is about" help="Chooses which specialists are suggested under the article and what the search box starts on.">
              <SelectMenu id="f-concern" value={form.concern || ''} onChange={(v) => set({ concern: v })} options={CONCERN_OPTIONS.map((c) => (c.value ? c : { value: '', label: 'No specific concern (show the most experienced overall)' }))} />
            </Field>
            <Field id="f-kw" title="Keywords" help="Separate with commas."><input id="f-kw" value={form.keywords.join(', ')} onChange={(e) => set({ keywords: e.target.value.split(',').map((k) => k.trim()).filter(Boolean).slice(0, 20) })} className={input} /></Field>
            <div>
              <span className={label}>Main image</span>
              <ImagePicker value={form.heroImageKey} onChange={(key) => set({ heroImageKey: key })} alt={form.heroImageAlt || ''} />
              <Field id="f-alt" title="Image description (for screen readers and search)"><input id="f-alt" value={form.heroImageAlt || ''} onChange={(e) => set({ heroImageAlt: e.target.value })} className={`${input} mt-3`} maxLength={200} /></Field>
            </div>
          </section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-4 lg:self-start">
          <section className={`${card} space-y-4`} aria-labelledby="act-h">
            <h2 id="act-h" className="font-heading text-[18px] font-semibold text-ink">Publish</h2>
            <button type="button" disabled={!dirty || busy === 'save'} onClick={() => run('save', () => saveBlogPost(id, forSave(form)), 'Saved.')} className={`${primaryBtn} w-full`}>
              {busy === 'save' ? <BusyLabel>Saving...</BusyLabel> : dirty ? 'Save changes' : 'Saved'}
            </button>
            {dirty && <p className={hint}>Save before approving: approval uses the saved text.</p>}
            {!live && (
              <>
                <div>
                  <label htmlFor="f-when" className={label}>Go live at (optional)</label>
                  <input id="f-when" type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} className={input} />
                  <p className={hint}>Leave empty to publish now.</p>
                </div>
                <button type="button" disabled={!canApprove || busy === 'approve'} onClick={() => run('approve', () => approveBlogPost(id, publishAt ? new Date(publishAt).toISOString() : undefined), publishAt ? 'Approved and scheduled.' : 'Approved and published.')} className={`${primaryBtn} w-full`}>
                  {busy === 'approve' ? <BusyLabel>Approving...</BusyLabel> : publishAt ? 'Approve and schedule' : 'Approve and publish'}
                </button>
                {!canApprove && <p className={hint}>{pending > 0 ? 'Verify the prices first.' : dirty ? 'Save your changes first.' : post.status === 'NEEDS_VERIFICATION' ? 'Verify the prices first.' : 'This post cannot be approved in its current state.'}</p>}
              </>
            )}
            {live && (
              <button type="button" disabled={busy === 'unpublish'} onClick={() => { if (window.confirm('Take this post off the site? It goes back to "Ready to review".')) run('unpublish', () => unpublishBlogPost(id), 'Taken off the site.') }} className={`${secondaryBtn} w-full`}>
                {busy === 'unpublish' ? <BusyLabel>Working...</BusyLabel> : 'Take off the site'}
              </button>
            )}
            {post.status !== 'ARCHIVED' && (
              <button type="button" disabled={busy === 'archive'} onClick={() => { if (window.confirm('Archive this post? It is removed from the site.')) run('archive', () => archiveBlogPost(id), 'Archived.') }} className="min-h-[44px] w-full text-[14px] font-semibold text-error">Archive</button>
            )}
            {message.text && <p role={message.kind === 'error' ? 'alert' : 'status'} className={`text-[14px] ${message.kind === 'error' ? 'text-error' : 'text-success-text'}`}>{message.text}</p>}
          </section>
          <Claims post={post} onChanged={reload} />
          <History post={post} dirty={dirty} onRestored={reload} />
        </aside>
      </div>
    </PageShell>
  )
}
