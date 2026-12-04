'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Header from '@/components/doctor/Header'
import LandingFooter from '@/components/LandingFooter'
import BestDoctors from '@/components/landing/BestDoctors'
import CityPicker from '@/components/CityPicker'
import SelectMenu from '@/components/ui/SelectMenu'

const CONCERNS = [
  { value: '', label: 'Any concern' },
  { value: 'AUDIOLOGIST', label: 'Hearing loss or hearing test' },
  { value: 'SPEECH_THERAPIST', label: 'Speech and communication' },
  { value: 'CHILD_SPEECH', label: "Child's speech development" },
  { value: 'ADULT_SPEECH', label: 'Adult speech difficulty' },
]

const STEPS = [
  { title: 'Search', text: 'Choose your concern and your city. You can narrow the results by language.' },
  { title: 'Compare', text: 'Read each doctor’s profile: their qualification, years of experience and the languages they speak.' },
  { title: 'Get in touch', text: 'Call the doctor, message them on WhatsApp, or arrange an online consultation.' },
]

const fieldLabel = 'mb-1.5 block text-[13px] font-medium text-ink'
const fieldControl =
  'w-full min-h-[48px] rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted focus-visible:border-primary'

export default function LandingPage() {
  const router = useRouter()
  const [issue, setIssue] = useState('')
  const [city, setCity] = useState('')

  const handleSearch = (e) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (issue) params.set('tab', issue)
    if (city) params.set('search', city)
    const query = params.toString()
    router.push(`/patients${query ? `?${query}` : ''}`)
  }

  return (
    <div className="min-h-screen bg-surface font-sans text-ink">
      <Header />

      <main>
        {/* Hero: one short message and the search. Nothing else. */}
        <section className="border-b border-line bg-page px-4 pb-16 pt-32 sm:px-6 lg:px-8 lg:pb-24 lg:pt-40">
          <div className="mx-auto max-w-[820px] text-center">
            <h1 className="text-[32px] font-bold leading-[1.12] text-ink sm:text-[40px] lg:text-[48px]">
              <span className="block">Find the right doctor</span>
              <span className="block text-primary">for your hearing and speech</span>
            </h1>

            <form
              onSubmit={handleSearch}
              className="mx-auto mt-10 grid max-w-[760px] gap-4 text-left sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
              aria-label="Find a doctor"
            >
              <div>
                <label htmlFor="concern" className={fieldLabel}>
                  Concern
                </label>
                <SelectMenu id="concern" value={issue} onChange={setIssue} options={CONCERNS} />
              </div>

              <div>
                <label htmlFor="city" className={fieldLabel}>
                  City
                </label>
                <CityPicker
                  id="city"
                  value={city}
                  allowAdd={false}
                  onSelect={({ name }) => setCity(name)}
                  onClear={() => setCity('')}
                  placeholder="Any city"
                  className={fieldControl}
                />
              </div>

              <button
                type="submit"
                className="min-h-[48px] rounded-control bg-primary px-8 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed"
              >
                Search
              </button>
            </form>
          </div>
        </section>

        <BestDoctors />

        {/* How it works: a real sequence, so the numbers are earned */}
        <section className="bg-surface px-4 pb-14 sm:px-6 lg:px-8 lg:pb-20" aria-labelledby="how-it-works">
          <div className="mx-auto max-w-[1160px] border-t border-line pt-14 lg:pt-16">
            <h2 id="how-it-works" className="text-[24px] font-semibold leading-[1.3] text-ink">
              How it works
            </h2>
            <ol className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
              {STEPS.map((step, index) => (
                <li key={step.title} className="border-t border-line-strong pt-5">
                  <span className="font-heading text-[14px] font-semibold text-primary tabular">Step {index + 1}</span>
                  <h3 className="mt-2 text-[18px] font-semibold leading-[1.35] text-ink">{step.title}</h3>
                  <p className="mt-2 text-[15px] leading-[1.55] text-body">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* For doctors: a plain invitation, no invented praise */}
        <section className="border-t border-line bg-page px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <div className="mx-auto flex max-w-[1160px] flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-[40rem]">
              <h2 className="text-[24px] font-semibold leading-[1.3] text-ink">Are you an audiologist or speech therapist?</h2>
              <p className="mt-2 text-[16px] leading-[1.6] text-body">
                List your practice on iRehabCare so patients searching in your city can find you.
              </p>
            </div>
            <Link
              href="/for-doctors"
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-control border border-line-strong bg-surface px-6 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle"
            >
              See how it works for doctors
            </Link>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  )
}
