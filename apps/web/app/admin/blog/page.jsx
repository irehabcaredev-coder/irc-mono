'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import useAdminGuard, { errorText } from '@/components/admin/useAdminGuard'
import { PageShell, StatusBadge, card, formatDate, primaryBtn } from '@/components/admin/ui'
import { fetchBlogOverview, fetchBlogPosts } from '@/lib/blogAdminApi'
import { STATUS, STATUS_ORDER } from '@/lib/blogStatus.mjs'

function Queue({ status, title, empty }) {
  const { data } = useQuery({ queryKey: ['blogQueue', status], queryFn: () => fetchBlogPosts({ status }) })
  const items = data?.items || []
  return (
    <section className={card} aria-labelledby={`q-${status}`}>
      <h2 id={`q-${status}`} className="font-heading text-[18px] font-semibold text-ink">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-[15px] text-body">{empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {items.slice(0, 8).map((p) => (
            <li key={p.id}>
              <Link href={`/admin/blog/posts/${p.id}`} className="flex min-h-[56px] items-center justify-between gap-3 py-2 hover:text-primary">
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-ink">{p.title}</span>
                  <span className="block text-[13px] text-muted">
                    {p.pendingClaims > 0 ? `${p.pendingClaims} price${p.pendingClaims > 1 ? 's' : ''} to verify · ` : ''}Updated {formatDate(p.updatedAt)}
                  </span>
                </span>
                <span className="shrink-0 text-[14px] font-semibold text-primary">Open</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function BlogOverviewPage() {
  const ready = useAdminGuard()
  const { data, isLoading, error } = useQuery({ queryKey: ['blogOverview'], queryFn: fetchBlogOverview, enabled: ready })
  if (!ready) return null

  const days = data?.firstPublishedAt ? Math.floor((Date.now() - new Date(data.firstPublishedAt).getTime()) / 86400000) : null
  const readyForAuto = data?.mode === 'REVIEW_FIRST' && days !== null && days >= 14

  return (
    <PageShell
      title="Blog"
      subtitle="Everything the blog is doing: what is waiting for you, what is live and what the last run found."
      actions={<Link href="/admin/blog/posts" className={primaryBtn}>All posts</Link>}
    >
      {error && <p role="alert" className="mb-4 rounded-card border border-error/30 bg-error-light p-3 text-[15px] text-error">{errorText(error)}</p>}
      {isLoading && <p className="text-[15px] text-body">Loading...</p>}
      {data && (
        <div className="space-y-6">
          {readyForAuto && (
            <p role="status" className="rounded-card border border-primary/30 bg-primary-light p-4 text-[15px] text-ink">
              The first post went live {days} days ago, so the two weeks of review-first are over. If the posts have been reading well, you can switch to automatic publishing in <Link href="/admin/blog/settings" className="font-semibold text-primary underline">Settings</Link>. Posts with unverified prices will still wait for you.
            </p>
          )}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            {STATUS_ORDER.map((s) => (
              <Link key={s} href={`/admin/blog/posts?status=${s}`} className={`${card} block min-h-[88px] hover:border-primary`}>
                <span className="block font-heading text-[28px] font-bold leading-none text-ink">{data.counts[s] || 0}</span>
                <span className="mt-2 block text-[13px] font-semibold text-body">{STATUS[s].label}</span>
              </Link>
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Queue status="NEEDS_VERIFICATION" title={`Prices to verify (${data.pendingClaims} price${data.pendingClaims === 1 ? '' : 's'})`} empty="Nothing waiting. Every price in every post has been verified." />
            <Queue status="IN_REVIEW" title="Ready to review" empty="No posts are waiting for your approval." />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <section className={card}>
              <h2 className="font-heading text-[18px] font-semibold text-ink">Last run</h2>
              {data.lastRun ? (
                <p className="mt-3 text-[15px] text-body">
                  {formatDate(data.lastRun.startedAt)} · {data.lastRun.status.toLowerCase()} · {data.lastRun.topicsFound} topics found, {data.lastRun.postsCreated} posts written.{' '}
                  <Link href="/admin/blog/runs" className="font-semibold text-primary underline">See all runs</Link>
                </p>
              ) : (
                <p className="mt-3 text-[15px] text-body">No run yet.</p>
              )}
            </section>
            <section className={card}>
              <h2 className="font-heading text-[18px] font-semibold text-ink">How posts go live</h2>
              <p className="mt-3 text-[15px] text-body">
                {data.mode === 'AUTO' ? 'Automatic: clean posts schedule themselves. Posts with unverified prices still wait for you.' : 'Review first: every post waits for your approval.'}{' '}
                <Link href="/admin/blog/settings" className="font-semibold text-primary underline">Change</Link>
              </p>
            </section>
          </div>
        </div>
      )}
    </PageShell>
  )
}
