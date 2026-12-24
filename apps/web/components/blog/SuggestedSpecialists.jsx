'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import DoctorTile, { isPresentable, useOpenDoctor } from '@/components/landing/DoctorTile'
import { fetchAllDoctors } from '@/lib/doctorApi'
import { transformApiDoctorToCard } from '@/lib/dataTransformers'
import { CONCERN_OPTIONS } from '@/lib/patientConcerns.mjs'
import { leadParams } from '@/lib/blogLead.mjs'

const label = (concern) => CONCERN_OPTIONS.find((c) => c.value === concern)?.label

const load = async (specialty) => {
  const response = await fetchAllDoctors({ page: 1, limit: 12, sortBy: 'experience_desc', verified: true, specialty: specialty || undefined })
  const docs = Array.isArray(response) ? response : response?.data || []
  return docs.map(transformApiDoctorToCard).filter(Boolean).filter(isPresentable)
}

/**
 * The most experienced specialists for what the article is about. If nobody matches that concern yet, it shows the
 * most experienced specialists overall rather than an empty box.
 */
export default function SuggestedSpecialists({ concern = '', source = 'blog', limit = 6 }) {
  const openDoctor = useOpenDoctor()
  const { data, isLoading } = useQuery({
    queryKey: ['blogSuggested', concern],
    queryFn: async () => {
      const matched = concern ? await load(concern) : []
      if (matched.length > 0) return { doctors: matched.slice(0, limit), matched: true }
      return { doctors: (await load('')).slice(0, limit), matched: false }
    },
  })
  const doctors = data?.doctors || []
  const matched = !!data?.matched
  const topic = label(concern)

  return (
    <section className="bg-subtle px-4 py-12 sm:px-6 lg:px-8 lg:py-16" aria-labelledby="suggested-h">
      <div className="mx-auto max-w-[1160px]">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h2 id="suggested-h" className="font-heading text-[24px] font-semibold leading-[1.3] text-ink">
              {matched ? 'Specialists suited to this article' : 'Our most experienced specialists'}
            </h2>
            <p className="mt-1 max-w-[62ch] text-[15px] text-body">
              {matched ? `Verified specialists who work with ${topic ? topic.toLowerCase() : 'this'}, most experienced first.` : 'Verified specialists, most experienced first.'}
            </p>
          </div>
          <Link
            href={`/patients?${leadParams({ concern, source, placement: 'end-list' })}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-control px-2 text-[14px] font-semibold text-primary hover:text-primary-hover"
          >
            {matched ? 'See all matching specialists' : 'View all specialists'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading specialists">
            {Array.from({ length: limit }).map((_, i) => <div key={i} className="h-[152px] animate-pulse rounded-card border border-line bg-surface" />)}
          </div>
        ) : doctors.length === 0 ? (
          <p className="text-[15px] text-body">No specialists to show right now. Please check back soon.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {doctors.map((doctor) => (
              <li key={doctor.id}>
                <DoctorTile doctor={doctor} onOpen={openDoctor} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
