import Link from 'next/link'
import BrandWordmark from '@/components/BrandWordmark'
import { BRAND_NAME } from '@/lib/brand'
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_HREF, CONTACT_ADDRESS_LINES } from '@/lib/contact'

// Set NEXT_PUBLIC_DOCTORS_URL (e.g. https://doctors.irehabcare.com) once the doctor domain exists;
// until then the doctor landing page is reachable at /for-doctors on this site.
const DOCTORS_URL = process.env.NEXT_PUBLIC_DOCTORS_URL || '/for-doctors'

// Footer text sits on the ink colour; every on-ink colour passes 4.5:1 there (see tailwind.config.js)
const link = 'inline-flex min-h-[44px] items-center text-[14px] text-on-ink transition-colors hover:text-white'

export default function LandingFooter() {
  return (
    <footer className="bg-ink px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
      <div className="mx-auto max-w-[1160px]">
        <div className="grid gap-10 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
          <div>
            <BrandWordmark size="lg" variant="dark" />
            <p className="mt-4 max-w-[26rem] text-[14px] leading-[1.6] text-on-ink-muted">
              Helping people find audiologists and speech-language pathologists, and helping those specialists reach the patients who need them.
            </p>
          </div>

          <nav aria-label="For patients">
            <h2 className="font-heading text-[14px] font-semibold text-white">For patients</h2>
            <ul className="mt-3">
              <li>
                <Link href="/patients" className={link}>
                  Find specialists
                </Link>
              </li>
              <li>
                <Link href="/blog" className={link}>
                  Guides and articles
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="For specialists">
            <h2 className="font-heading text-[14px] font-semibold text-white">For specialists</h2>
            <ul className="mt-3">
              <li>
                <Link href={DOCTORS_URL} className={link}>
                  List your practice
                </Link>
              </li>
              <li>
                <Link href="/auth" className={link}>
                  Specialist login
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Legal">
            <h2 className="font-heading text-[14px] font-semibold text-white">Legal</h2>
            <ul className="mt-3">
              <li>
                <Link href="/privacy-policy" className={link}>
                  Privacy policy
                </Link>
              </li>
              <li>
                <Link href="/terms-and-conditions" className={link}>
                  Terms and conditions
                </Link>
              </li>
              <li>
                <Link href="/refund-policy" className={link}>
                  Refund policy
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-6 border-t border-on-ink-line pt-8 text-[13px] text-on-ink-faint md:flex-row md:items-start md:justify-between">
          <address className="not-italic leading-[1.7]">
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-on-ink-muted hover:text-white">
              {CONTACT_EMAIL}
            </a>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <a href={CONTACT_PHONE_HREF} className="text-on-ink-muted hover:text-white">
              {CONTACT_PHONE}
            </a>
            <br />
            {CONTACT_ADDRESS_LINES.join(', ')}
          </address>
          <p>
            © {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}
