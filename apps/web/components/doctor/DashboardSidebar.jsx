'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Calendar, LayoutDashboard, LogOut, Sparkles, User, Users } from 'lucide-react'
import { useDoctorStore } from '@/store/useDoctorStore'
import BrandWordmark from '@/components/BrandWordmark'

// The places a doctor goes. Settings and Feedback live inside Profile (Account section); Log out stays within reach here too.
const NAV = [
  { href: '/dashboard', label: 'Dashboard', short: 'Home', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/appointments', label: 'Appointments', short: 'Visits', icon: Calendar },
  { href: '/dashboard/patients', label: 'Patients', short: 'Patients', icon: Users },
  { href: '/dashboard/profile', label: 'Profile', short: 'Profile', icon: User },
  { href: '/dashboard/ai-chat', label: 'Ask AI', short: 'Ask AI', icon: Sparkles },
]

export default function DashboardSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const logout = useDoctorStore((state) => state.logout)

  const isActive = (item) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`))

  const handleLogout = () => {
    logout()
    router.push('/')
  }

  const rowCls = (active) =>
    `flex min-h-[44px] w-full items-center gap-3 rounded-control px-3 text-left text-[14px] font-semibold transition-colors ${active ? 'bg-primary-light text-primary' : 'text-ink hover:bg-subtle'}`

  return (
    <>
      {/* Desktop */}
      <aside className="fixed left-0 top-0 z-20 hidden h-screen w-64 flex-col border-r border-line bg-surface lg:flex" aria-label="Doctor menu">
        <div className="flex h-16 items-center px-5">
          <Link href="/dashboard" className="rounded-control" aria-label="iRehabCare dashboard">
            <BrandWordmark size="lg" />
          </Link>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          {NAV.map((item) => {
            const Icon = item.icon
            const active = isActive(item)
            return (
              <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined} className={rowCls(active)}>
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="space-y-1 border-t border-line p-4">
          <button type="button" onClick={handleLogout} className={`${rowCls(false)} hover:!bg-error-light hover:!text-error`}>
            <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
            Log out
          </button>
        </div>
      </aside>

      {/* Phone: a slim top bar and a floating bar at the bottom */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface px-4 lg:hidden">
        <Link href="/dashboard" className="rounded-control" aria-label="iRehabCare dashboard">
          <BrandWordmark size="md" />
        </Link>
        <div className="flex items-center">
          <button type="button" onClick={handleLogout} className="flex h-11 w-11 items-center justify-center rounded-control text-body hover:bg-error-light hover:text-error" aria-label="Log out">
            <LogOut className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <nav aria-label="Doctor menu" className="fixed inset-x-3 z-30 lg:hidden" style={{ bottom: 'max(12px, env(safe-area-inset-bottom))' }}>
        <ul className="flex items-stretch justify-around gap-1 rounded-dialog border border-line bg-surface/80 p-1.5 shadow-elev-2 backdrop-blur-md">
          {NAV.map((item) => {
            const Icon = item.icon
            const active = isActive(item)
            return (
              <li key={item.href} className="flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.label}
                  className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 rounded-card text-[11px] font-semibold transition-colors ${active ? 'bg-primary-light text-primary' : 'text-body'}`}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                  {item.short}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

    </>
  )
}

// The old hamburger button. The phone now has a bottom bar, so nothing is shown; kept so existing pages still import cleanly.
export function MobileMenuButton() {
  return null
}
