'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LifeBuoy, LogOut } from 'lucide-react'
import { HELP_MAILTO } from '@/lib/contact'
import { usePatientStore } from '@/store/usePatientStore'
import BrandWordmark from '@/components/BrandWordmark'

const headerButton =
  'inline-flex min-h-[44px] items-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-subtle'

/** The bar across the top of the patient screens: the logo, and either Log in or Log out. */
export default function Header() {
  const router = useRouter()
  const isAuthed = usePatientStore((state) => state.isAuthed)
  const logout = usePatientStore((state) => state.logout)

  return (
    <header className="fixed inset-x-0 top-0 z-30 h-16 border-b border-line bg-surface">
      <div className="flex h-full items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <Link href="/" className="flex items-center rounded-control" aria-label="iRehabCare home">
            <BrandWordmark size="lg" />
          </Link>
        </div>

        <div className="flex items-center gap-2">
        <a href={HELP_MAILTO} className={headerButton} aria-label="Help: email us">
          <LifeBuoy className="h-4 w-4" aria-hidden="true" />
          Help
        </a>
        {isAuthed ? (
          <button type="button" onClick={logout} className={headerButton}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Log out</span>
            <span className="sr-only sm:hidden">Log out</span>
          </button>
        ) : (
          <button type="button" onClick={() => router.push('/login')} className={headerButton}>
            Log in
          </button>
        )}
        </div>
      </div>
    </header>
  )
}
