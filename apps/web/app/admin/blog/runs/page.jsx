'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import useAdminGuard, { errorText } from '@/components/admin/useAdminGuard'
import { PageShell, StatusBadge, card, formatDate, secondaryBtn } from '@/components/admin/ui'
import { fetchBlogRun, fetchBlogRuns, fetchBlogTopics } from '@/lib/blogAdminApi'

const RUN_TONE = { RUNNING: 'text-primary', SUCCEEDED: 'text-success-text', FAILED: 'text-error' }

function RunDetail({ id }) {
  const { data, error } = useQuery({ queryKey: ['blogRun', id], queryFn: () => fetchBlogRun(id) })
  if (error) return <p role="alert" className="mt-3 text-[14px] text-error">{errorText(error)}</p>
  if (!data) return <p className="mt-3 text-[14px] text-body">Loading...</p>
  const log = Array.isArray(data.log) ? data.log : []
  return (
    <div className="mt-4 space-y-4 border-t border-line pt-4">
      {data.error && <p role="alert" className="text-[14px] text-error">{data.error}</p>}
      <div>
        <h3 className="text-[14px] font-semibold text-ink">Posts written</h3>
        {data.posts.length === 0 ? <p className="text-[14px] text-body">None.</p> : (
          <ul className="mt-1 space-y-1">
            {data.posts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2 text-[14px]">
                <Link href={`/admin/blog/posts/${p.id}`} className="font-semibold text-primary underline">{p.title}</Link>
                <StatusBadge status={p.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <h3 className="text-[14px] font-semibold text-ink">What happened</h3>
        {log.length === 0 ? <p className="text-[14px] text-body">No notes were recorded.</p> : (
          <ol className="mt-1 space-y-1">
            {log.map((l, i) => (
              <li key={i} className="text-[14px] text-body"><span className="font-semibold text-ink">{l.step}</span> · {l.message}</li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}

export default function RunsPage() {
  const ready = useAdminGuard()
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState('')
  const { data, isLoading, error } = useQuery({ queryKey: ['blogRuns', page], queryFn: () => fetchBlogRuns(page), enabled: ready })
  const { data: topics } = useQuery({ queryKey: ['blogTopics'], queryFn: fetchBlogTopics, enabled: ready })
  if (!ready) return null

  return (
    <PageShell title="Runs" subtitle="Each run researches what people search for and what competitors cover, then writes posts. Topic scores are a ranking guess from free sources (search suggestions and competitor pages), not search volumes.">
      {error && <p role="alert" className="mb-4 text-[15px] text-error">{errorText(error)}</p>}
      {isLoading && <p className="text-[15px] text-body">Loading...</p>}
      {data && data.items.length === 0 && <p className={`${card} text-[15px] text-body`}>No runs yet.</p>}
      <ul className="space-y-3">
        {data?.items.map((r) => (
          <li key={r.id} className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[16px] font-semibold text-ink">{formatDate(r.startedAt)}</p>
                <p className="text-[14px] text-body">
                  <span className={`font-semibold ${RUN_TONE[r.status]}`}>{r.status.toLowerCase()}</span> · {r.trigger === 'SCHEDULE' ? 'scheduled' : 'manual'}{r.startedBy ? ` by ${r.startedBy}` : ''} · {r.topicsFound} topics, {r.postsCreated} posts
                </p>
              </div>
              <button type="button" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? '' : r.id)} className={secondaryBtn}>{open === r.id ? 'Hide details' : 'Details'}</button>
            </div>
            {open === r.id && <RunDetail id={r.id} />}
          </li>
        ))}
      </ul>
      {data && data.pages > 1 && (
        <div className="mt-5 flex items-center justify-between">
          <button type="button" className={secondaryBtn} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="text-[14px] text-body">Page {data.page} of {data.pages}</span>
          <button type="button" className={secondaryBtn} disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
      <section className={`${card} mt-8`} aria-labelledby="topics-h">
        <h2 id="topics-h" className="font-heading text-[18px] font-semibold text-ink">Topic ideas</h2>
        {!topics || topics.length === 0 ? <p className="mt-3 text-[15px] text-body">No topics yet.</p> : (
          <ul className="mt-3 divide-y divide-line">
            {topics.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-[15px] text-ink">{t.keyword}{t.pillar ? <span className="text-muted"> · {t.pillar}</span> : null}</span>
                <span className="text-[13px] font-semibold text-body">{t.status === 'USED' ? 'Written' : t.status === 'SKIPPED' ? 'Skipped' : 'Queued'} · score {Math.round(t.score)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageShell>
  )
}
