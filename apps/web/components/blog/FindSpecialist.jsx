'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import CityPicker from '@/components/CityPicker'
import SelectMenu from '@/components/ui/SelectMenu'
import { CONCERN_OPTIONS } from '@/lib/patientConcerns.mjs'
import { leadParams } from '@/lib/blogLead.mjs'

const fieldLabel = 'mb-1.5 block text-[13px] font-medium text-ink'
const fieldControl = 'w-full min-h-[48px] rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted focus-visible:border-primary'

/**
 * The home page's search ("How can we help you?" + city), placed on blog pages. The concern starts on what the article
 * is about, and the search carries the article's address so we can see which posts bring people in.
 */
export default function FindSpecialist({ concern = '', source = 'blog', placement = 'top', heading, text, id = 'blog-search' }) {
  const router = useRouter()
  const [issue, setIssue] = useState(concern)
  const [city, setCity] = useState('')

  const search = (e) => {
    e.preventDefault()
    router.push(`/patients?${leadParams({ concern: issue, city, source, placement })}`)
  }

  return (
    <section aria-labelledby={`${id}-h`} className="rounded-card border border-line bg-surface p-5 shadow-elev-1 sm:p-6">
      <h2 id={`${id}-h`} className="font-heading text-[20px] font-semibold leading-[1.3] text-ink">
        {heading || 'Find the right specialist'}
      </h2>
      {text && <p className="mt-1 text-[15px] text-body">{text}</p>}
      <form onSubmit={search} className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end" aria-label="Find a specialist">
        <div>
          <label htmlFor={`${id}-concern`} className={fieldLabel}>How can we help you?</label>
          <SelectMenu id={`${id}-concern`} value={issue} onChange={setIssue} options={CONCERN_OPTIONS} />
        </div>
        <div>
          <label htmlFor={`${id}-city`} className={fieldLabel}>City</label>
          <CityPicker id={`${id}-city`} value={city} allowAdd={false} onSelect={({ name }) => setCity(name)} onClear={() => setCity('')} placeholder="Any city" className={fieldControl} />
        </div>
        <button type="submit" className="min-h-[48px] rounded-control bg-primary px-8 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed">
          Search
        </button>
      </form>
    </section>
  )
}
