'use client'

import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import useAdminGuard, { errorText } from '@/components/admin/useAdminGuard'
import { PageShell, card, hint, input, label, primaryBtn, secondaryBtn } from '@/components/admin/ui'
import ImagePicker from '@/components/admin/ImagePicker'
import SelectMenu from '@/components/ui/SelectMenu'
import BusyLabel from '@/components/ui/BusyLabel'
import { fetchBlogSettings, saveBlogSettings } from '@/lib/blogAdminApi'

const toForm = (s) => ({
  mode: s.mode,
  postsPerRun: s.postsPerRun,
  pillars: (s.pillars || []).join('\n'),
  competitors: s.competitors || [],
  author: { name: s.author?.name || 'Bhanu Shukla', credentials: s.author?.credentials || '', bio: s.author?.bio || '', photoKey: s.author?.photoKey || null },
})
const toPayload = (f) => ({
  mode: f.mode,
  postsPerRun: Number(f.postsPerRun),
  pillars: f.pillars.split('\n').map((p) => p.trim()).filter(Boolean),
  competitors: f.competitors.filter((c) => c.name.trim() && c.domain.trim()).map((c) => ({ name: c.name.trim(), domain: c.domain.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, ''), kind: c.kind })),
  author: { ...f.author, name: f.author.name.trim(), credentials: f.author.credentials.trim(), bio: f.author.bio.trim() },
})

export default function BlogSettingsPage() {
  const ready = useAdminGuard()
  const queryClient = useQueryClient()
  const { data, error: loadError } = useQuery({ queryKey: ['blogSettings'], queryFn: fetchBlogSettings, enabled: ready })
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState({ kind: '', text: '' })

  useEffect(() => { if (data) setForm(toForm(data)) }, [data])
  const dirty = useMemo(() => !!form && !!data && JSON.stringify(form) !== JSON.stringify(toForm(data)), [form, data])

  if (!ready) return null
  if (loadError) return <PageShell title="Blog settings"><p role="alert" className="text-[15px] text-error">{errorText(loadError)}</p></PageShell>
  if (!form) return <PageShell title="Blog settings"><p className="text-[15px] text-body">Loading...</p></PageShell>

  const set = (patch) => setForm({ ...form, ...patch })
  const setAuthor = (patch) => set({ author: { ...form.author, ...patch } })
  const setCompetitor = (i, patch) => set({ competitors: form.competitors.map((c, n) => (n === i ? { ...c, ...patch } : c)) })

  const save = async () => {
    setBusy(true)
    setMessage({ kind: '', text: '' })
    try {
      await saveBlogSettings(toPayload(form))
      await queryClient.invalidateQueries({ queryKey: ['blogSettings'] })
      queryClient.invalidateQueries({ queryKey: ['blogOverview'] })
      setMessage({ kind: 'ok', text: 'Saved.' })
    } catch (err) {
      setMessage({ kind: 'error', text: errorText(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell title="Blog settings" subtitle="Who the posts are written by, how they go live and what the research looks at.">
      <div className="max-w-[760px] space-y-6">
        <section className={`${card} space-y-5`} aria-labelledby="author-h">
          <h2 id="author-h" className="font-heading text-[18px] font-semibold text-ink">Author</h2>
          <p className="text-[14px] text-body">Shown on every post and on the author page. Only add credentials that are accurate and that the author has agreed to publish.</p>
          <div>
            <span className={label}>Photo</span>
            <ImagePicker value={form.author.photoKey} onChange={(key) => setAuthor({ photoKey: key })} purpose="author" shape="round" alt={`Photo of ${form.author.name}`} />
          </div>
          <div><label htmlFor="a-name" className={label}>Name</label><input id="a-name" value={form.author.name} onChange={(e) => setAuthor({ name: e.target.value })} className={input} maxLength={80} /></div>
          <div><label htmlFor="a-cred" className={label}>Credentials</label><input id="a-cred" value={form.author.credentials} onChange={(e) => setAuthor({ credentials: e.target.value })} className={input} maxLength={200} placeholder="For example: M.Sc. Audiology, registered with the RCI" /><p className={hint}>One line under the name.</p></div>
          <div><label htmlFor="a-bio" className={label}>About</label><textarea id="a-bio" value={form.author.bio} onChange={(e) => setAuthor({ bio: e.target.value })} rows={5} maxLength={1200} className={`${input} py-2`} /><p className={hint}>{form.author.bio.length}/1200 characters. Their training, experience and why they write about this.</p></div>
        </section>

        <section className={`${card} space-y-4`} aria-labelledby="mode-h">
          <h2 id="mode-h" className="font-heading text-[18px] font-semibold text-ink">How posts go live</h2>
          <fieldset>
            <legend className="sr-only">Publishing mode</legend>
            {[['REVIEW_FIRST', 'Review first', 'Every post waits for your approval. Use this for the first two weeks.'], ['AUTO', 'Automatic', 'Clean posts schedule themselves, one a day. A post with an unverified price still waits for you.']].map(([v, t, d]) => (
              <label key={v} className={`mb-3 flex min-h-[44px] cursor-pointer items-start gap-3 rounded-control border p-3 ${form.mode === v ? 'border-primary bg-primary-light' : 'border-line'}`}>
                <input type="radio" name="mode" value={v} checked={form.mode === v} onChange={() => set({ mode: v })} className="mt-1 h-4 w-4" />
                <span><span className="block text-[15px] font-semibold text-ink">{t}</span><span className="block text-[14px] text-body">{d}</span></span>
              </label>
            ))}
          </fieldset>
          <div>
            <label htmlFor="ppr" className={label}>Posts written per run</label>
            <SelectMenu id="ppr" value={String(form.postsPerRun)} onChange={(v) => set({ postsPerRun: Number(v) })} options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: `${n} post${n > 1 ? 's' : ''}` }))} />
            <p className={hint}>With a run every 2 days, 2 posts a run means one post a day.</p>
          </div>
        </section>

        <section className={`${card} space-y-4`} aria-labelledby="pillars-h">
          <h2 id="pillars-h" className="font-heading text-[18px] font-semibold text-ink">Topic areas</h2>
          <div>
            <label htmlFor="pillars" className={label}>One topic area per line</label>
            <textarea id="pillars" value={form.pillars} onChange={(e) => set({ pillars: e.target.value })} rows={8} className={`${input} py-2`} />
            <p className={hint}>Research rotates through these so a run never repeats the same area.</p>
          </div>
        </section>

        <section className={`${card} space-y-4`} aria-labelledby="comp-h">
          <h2 id="comp-h" className="font-heading text-[18px] font-semibold text-ink">Competitors to study</h2>
          <p className="text-[14px] text-body">Direct: clinics and platforms offering what we offer. Indirect: health information sites readers also use. Only their page structure is studied, never copied.</p>
          {form.competitors.map((c, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1.2fr_150px_auto]">
              <input aria-label={`Competitor ${i + 1} name`} value={c.name} onChange={(e) => setCompetitor(i, { name: e.target.value })} placeholder="Name" className={input} />
              <input aria-label={`Competitor ${i + 1} website`} value={c.domain} onChange={(e) => setCompetitor(i, { domain: e.target.value })} placeholder="example.com" className={input} />
              <SelectMenu value={c.kind} onChange={(v) => setCompetitor(i, { kind: v })} options={[{ value: 'direct', label: 'Direct' }, { value: 'indirect', label: 'Indirect' }]} />
              <button type="button" onClick={() => set({ competitors: form.competitors.filter((_, n) => n !== i) })} className="min-h-[44px] px-2 text-[14px] font-semibold text-error">Remove</button>
            </div>
          ))}
          <button type="button" onClick={() => set({ competitors: [...form.competitors, { name: '', domain: '', kind: 'direct' }] })} className={secondaryBtn}>Add a competitor</button>
        </section>

        <div className="flex flex-wrap items-center gap-4">
          <button type="button" disabled={!dirty || busy} onClick={save} className={primaryBtn}>{busy ? <BusyLabel>Saving...</BusyLabel> : dirty ? 'Save settings' : 'Saved'}</button>
          {message.text && <p role={message.kind === 'error' ? 'alert' : 'status'} className={`text-[14px] ${message.kind === 'error' ? 'text-error' : 'text-success-text'}`}>{message.text}</p>}
        </div>
      </div>
    </PageShell>
  )
}
