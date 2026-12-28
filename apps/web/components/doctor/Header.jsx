'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useDoctorStore } from '@/store/useDoctorStore'
import { usePatientStore } from '@/store/usePatientStore'
import BrandWordmark from '@/components/BrandWordmark'
import { HELP_MAILTO } from '@/lib/contact'

const navLink =
  'inline-flex min-h-[44px] items-center rounded-control px-3 text-sm font-semibold text-ink transition-colors hover:bg-black/5 hover:text-primary'

/**
 * audience="patient" (default): Log in opens the patient login page.
 * audience="doctor": Log in opens the doctor login, for pages written for doctors.
 */
// hideAccountLink: only the logo, no Dashboard or Log in (used while a doctor is still creating their account)
export default function Header({ audience = 'patient', hideAccountLink = false }) {
  const router = useRouter()
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const patientAuthed = usePatientStore((state) => state.isAuthed)

  // "Log in" opens the patient login page, which links to the doctor login for doctors
  const handleLogin = () => router.push('/login')

  return (
    // No background of its own: it sits on the page colour and scrolls away with the page
    <header className="absolute inset-x-0 top-0 z-30">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between">
          <Link href="/" className="flex items-center rounded-control" aria-label="iRehabCare home">
            <BrandWordmark size="lg" />
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
            <Link href="/blog" className={navLink}>
              Blog
            </Link>
            <a href={HELP_MAILTO} className={navLink}>
              Help
            </a>
            {hideAccountLink ? null : doctorAuth.isAuthed ? (
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center rounded-control bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed"
              >
                Dashboard
              </Link>
            ) : patientAuthed && audience !== 'doctor' ? (
              <Link href="/patients" className={navLink}>
                My account
              </Link>
            ) : audience === 'doctor' ? (
              <Link href="/auth" className={navLink}>
                Log in
              </Link>
            ) : (
              <button type="button" onClick={handleLogin} className={navLink}>
                Log in
              </button>
            )}
          </nav>
        </div>
      </div>
    </header>
  )
}
