'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import useAdminGuard, { errorText } from '@/components/admin/useAdminGuard'
import { PageShell, StatusBadge, card, formatDate, input } from '@/components/admin/ui'
import { fetchBlogPosts } from '@/lib/blogAdminApi'
import { STATUS, STATUS_ORDER } from '@/lib/blogStatus.mjs'

const chip = (on) => `inline-flex min-h-[44px] items-center rounded-full border px-4 text-[14px] font-semibold transition-colors ${on ? 'border-primary bg-primary-light text-primary' : 'border-line-strong bg-surface text-body hover:bg-subtle'}`

function Posts() {
  const ready = useAdminGuard()
  const router = useRouter()
  const params = useSearchParams()
  const status = params.get('status') || ''
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const { data, isLoading, error } = useQuery({ queryKey: ['blogPosts', status, q, page], queryFn: () => fetchBlogPosts({ status, q, page }), enabled: ready, keepPreviousData: true })
  if (!ready) return null

  const pick = (s) => {
    setPage(1)
    router.replace(s ? `/admin/blog/posts?status=${s}` : '/admin/blog/posts')
  }

  return (
    <PageShell title="All posts" subtitle="Every post the blog has ever had, newest changes first.">
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        <button type="button" onClick={() => pick('')} className={chip(!status)} aria-pressed={!status}>All</button>
        {STATUS_ORDER.map((s) => (
          <button key={s} type="button" onClick={() => pick(s)} className={chip(status === s)} aria-pressed={status === s}>{STATUS[s].label}</button>
        ))}
      </div>
      <label htmlFor="post-search" className="sr-only">Search posts by title</label>
      <input id="post-search" type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Search by title or web address" className={`${input} mb-4 max-w-[420px]`} />
      {error && <p role="alert" className="mb-4 text-[15px] text-error">{errorText(error)}</p>}
      {isLoading && <p className="text-[15px] text-body">Loading...</p>}
      {data && data.items.length === 0 && <p className={`${card} text-[15px] text-body`}>No posts here yet.</p>}
      <ul className="space-y-3">
        {data?.items.map((p) => (
          <li key={p.id}>
            <Link href={`/admin/blog/posts/${p.id}`} className={`${card} flex flex-wrap items-center justify-between gap-3 hover:border-primary`}>
              <span className="min-w-0 flex-1 basis-[260px]">
                <span className="block text-[16px] font-semibold text-ink">{p.title}</span>
                <span className="mt-1 block text-[13px] text-muted">
                  /{p.slug}{p.category ? ` · ${p.category}` : ''} · {p.publishedAt ? `Live ${formatDate(p.publishedAt)}` : `Updated ${formatDate(p.updatedAt)}`}
                </span>
              </span>
              <span className="flex items-center gap-3">
                {p.pendingClaims > 0 && <span className="text-[13px] font-semibold text-warning-text">{p.pendingClaims} to verify</span>}
                <StatusBadge status={p.status} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {data && data.pages > 1 && (
        <div className="mt-5 flex items-center justify-between">
          <button type="button" className={chip(false)} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="text-[14px] text-body">Page {data.page} of {data.pages}</span>
          <button type="button" className={chip(false)} disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </PageShell>
  )
}

export default function PostsPage() {
  return (
    <Suspense fallback={null}>
      <Posts />
    </Suspense>
  )
}
