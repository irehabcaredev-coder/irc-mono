import Link from 'next/link'
import Header from '@/components/doctor/Header'
import LandingFooter from '@/components/LandingFooter'
import DoctorFAQ from '@/components/landing/DoctorFAQ'
import { BRAND_NAME } from '@/lib/brand'
import { BOOKING_URL, CONTACT_EMAIL } from '@/lib/contact'

export const metadata = {
  title: `For doctors - ${BRAND_NAME}`,
  description: 'Grow your audiology or speech therapy practice with patients who are ready to book.',
}

// Each point describes something the platform does today. Do not add fees, earnings or patient numbers here
// until they are true and final.
const BENEFITS = [
  {
    title: 'Be found',
    text: 'Patients search by concern, city and language. Your profile appears when they match.',
  },
  {
    title: 'Hear about interest',
    text: 'When a patient views your profile, you get an email. Patients can call or message you on WhatsApp if you choose to show your number.',
  },
  {
    title: 'Consult online',
    text: 'Schedule video consultations from your dashboard. Patients join from a link, with nothing to install.',
  },
]

export default function ForDoctorsPage() {
  return (
    <div className="min-h-screen bg-surface font-sans text-ink">
      <Header audience="doctor" />

      <main>
        <section className="border-b border-line bg-page px-4 pb-14 pt-28 sm:px-6 lg:px-8 lg:pb-20 lg:pt-36">
          <div className="mx-auto max-w-[1160px]">
            <h1 className="max-w-[22ch] text-[32px] font-bold leading-[1.12] text-ink sm:text-[40px] lg:text-[48px]">
              Grow your <span className="text-primary">hearing and speech practice</span> with patients ready to book
            </h1>
            <p className="mt-5 max-w-[36rem] text-[16px] leading-[1.6] text-body lg:text-[18px]">
              Create your profile, appear in searches by concern, city and language, and run consultations from one dashboard.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/auth?mode=register"
                className="inline-flex min-h-[48px] items-center justify-center rounded-control bg-primary px-6 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed"
              >
                Join as a doctor
              </Link>
              {/* A person to talk to. With a booking page set, it opens the time slots; without one it opens an email. */}
              {BOOKING_URL ? (
                <a
                  href={BOOKING_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-control border border-line-strong bg-surface px-6 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle"
                >
                  Book a call
                  <span className="sr-only"> (opens a booking page in a new tab)</span>
                </a>
              ) : (
                <a
                  href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Question about listing my practice')}`}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-control border border-line-strong bg-surface px-6 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle"
                >
                  Talk to our team
                </a>
              )}
            </div>
          </div>
        </section>

        <section className="bg-surface px-4 py-14 sm:px-6 lg:px-8 lg:py-20" aria-labelledby="what-you-get">
          <div className="mx-auto max-w-[1160px]">
            <h2 id="what-you-get" className="text-[24px] font-semibold leading-[1.3] text-ink">
              What you get
            </h2>
            <ul className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
              {BENEFITS.map((item) => (
                <li key={item.title} className="border-t border-line-strong pt-5">
                  <h3 className="text-[18px] font-semibold leading-[1.35] text-ink">{item.title}</h3>
                  <p className="mt-2 text-[15px] leading-[1.55] text-body">{item.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <DoctorFAQ />
      </main>

      <LandingFooter />
    </div>
  )
}
