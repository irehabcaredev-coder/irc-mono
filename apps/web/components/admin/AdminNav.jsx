'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'

const SECTIONS = [
  { href: '/admin', label: 'Credential review', match: (p) => p === '/admin' },
  { href: '/admin/blog', label: 'Blog', match: (p) => p.startsWith('/admin/blog') },
]
const BLOG = [
  { href: '/admin/blog', label: 'Overview', exact: true },
  { href: '/admin/blog/posts', label: 'All posts' },
  { href: '/admin/blog/runs', label: 'Runs' },
  { href: '/admin/blog/settings', label: 'Settings' },
]

const tab = (active) =>
  `inline-flex min-h-[44px] items-center whitespace-nowrap rounded-control px-3 text-[14px] font-semibold transition-colors ${active ? 'bg-primary-light text-primary' : 'text-body hover:bg-black/5 hover:text-ink'}`

/** The bar across the top of every admin page except sign-in */
export default function AdminNav() {
  const pathname = usePathname() || ''
  const router = useRouter()
  if (pathname === '/admin/login') return null
  const inBlog = pathname.startsWith('/admin/blog')

  const signOut = () => {
    localStorage.removeItem('admin_token')
    router.replace('/admin/login')
  }

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1160px] flex-wrap items-center gap-x-2 px-4 sm:px-6">
        <nav aria-label="Admin sections" className="flex items-center gap-1 overflow-x-auto py-1">
          {SECTIONS.map((s) => (
            <Link key={s.href} href={s.href} className={tab(s.match(pathname))}>
              {s.label}
            </Link>
          ))}
        </nav>
        {inBlog && (
          <button type="button" onClick={signOut} className="ml-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-control px-3 text-[14px] font-semibold text-body hover:bg-black/5 hover:text-ink">
            <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
          </button>
        )}
      </div>
      {inBlog && (
        <div className="border-t border-line bg-subtle">
          <nav aria-label="Blog" className="mx-auto flex max-w-[1160px] items-center gap-1 overflow-x-auto px-4 py-1 sm:px-6">
            {BLOG.map((s) => (
              <Link key={s.href} href={s.href} className={tab(s.exact ? pathname === s.href : pathname.startsWith(s.href))}>
                {s.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  )
}
