'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useDoctorStore } from '@/store/useDoctorStore'
import { usePatientStore } from '@/store/usePatientStore'
import BrandWordmark from '@/components/BrandWordmark'

const navLink =
  'inline-flex min-h-[44px] items-center rounded-control px-3 text-sm font-semibold text-ink transition-colors hover:bg-black/5 hover:text-primary'

export default function Header() {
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
            {doctorAuth.isAuthed ? (
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center rounded-control bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed"
              >
                Dashboard
              </Link>
            ) : patientAuthed ? (
              <Link href="/patients" className={navLink}>
                My account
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
