'use client'

import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import DoctorTile, { isPresentable, useOpenDoctor } from '@/components/landing/DoctorTile'
import { fetchAllDoctors } from '@/lib/doctorApi'
import { transformApiDoctorToCard } from '@/lib/dataTransformers'

const VISIBLE = 15 // five full rows of three

export default function BestDoctors() {
  const router = useRouter()
  const openDoctor = useOpenDoctor()

  const { data, isLoading } = useQuery({
    queryKey: ['landingTopDoctors'],
    queryFn: async () => {
      const response = await fetchAllDoctors({ page: 1, limit: 30, sortBy: 'experience_desc', verified: true })
      const docs = Array.isArray(response) ? response : response?.data || []
      return docs.map(transformApiDoctorToCard).filter(Boolean).filter(isPresentable).slice(0, VISIBLE)
    },
  })

  const doctors = data || []

  return (
    <section className="bg-surface px-4 py-14 sm:px-6 lg:px-8 lg:py-20" aria-labelledby="our-doctors">
      <div className="mx-auto max-w-[1160px]">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <h2 id="our-doctors" className="text-[24px] font-semibold leading-[1.3] text-ink">
            Our specialists
          </h2>
          <button
            onClick={() => router.push('/patients')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-control px-2 text-[14px] font-semibold text-primary hover:text-primary-hover"
          >
            View all specialists <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading specialists">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-[152px] animate-pulse rounded-card border border-line bg-subtle" />
            ))}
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
