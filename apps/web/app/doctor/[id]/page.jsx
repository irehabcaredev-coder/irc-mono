'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import Header from '@/components/doctor/Header'
import DoctorCard from '@/components/patients/DoctorCard'
import DoctorProfile from '@/components/patients/DoctorProfile'
import RequestAppointmentDialog from '@/components/patients/RequestAppointmentDialog'
import { fetchPublicDoctor } from '@/lib/doctorApi'
import { usePatientStore } from '@/store/usePatientStore'
import { transformApiDoctorToCard } from '@/lib/dataTransformers'

/**
 * The page behind the link a doctor shares (WhatsApp, a clinic QR code). Anyone can read it. To ask for an appointment
 * a patient logs in first; what they were doing is remembered and finished after they log in.
 */
function PublicDoctor() {
  const { id } = useParams()
  const signedIn = usePatientStore((state) => state.isAuthed)
  const { data, isLoading, error } = useQuery({
    queryKey: ['publicDoctor', id, signedIn],
    queryFn: () => fetchPublicDoctor(id, { signedIn }),
    select: (r) => transformApiDoctorToCard(r?.data),
    retry: false,
  })

  return (
    <div className="min-h-screen bg-page">
      <Header />
      <DoctorProfile />
      <RequestAppointmentDialog />
      <main className="mx-auto max-w-[680px] px-4 pb-16 pt-24 sm:px-6">
        {isLoading ? (
          <div className="h-[260px] animate-pulse rounded-card border border-line bg-subtle" aria-busy="true" aria-label="Loading" />
        ) : error || !data ? (
          <section className="rounded-card border border-line bg-surface p-6 text-center sm:p-10">
            <h1 className="text-[24px] font-bold leading-[1.2] text-ink">We could not find this specialist</h1>
            <p className="mt-2 text-[15px] text-body">The link may be wrong, or the profile is no longer listed.</p>
            <Link href="/patients" className="mt-6 inline-flex min-h-[48px] items-center rounded-control bg-primary px-6 text-[14px] font-semibold text-white hover:bg-primary-hover">
              Find a specialist
            </Link>
          </section>
        ) : (
          <>
            <h1 className="sr-only">{data.name}</h1>
            <DoctorCard doctor={data} showExpertise />
            <p className="mt-6 text-center text-[14px] text-body">
              Looking for someone else?{' '}
              <Link href="/patients" className="font-semibold text-primary hover:text-primary-hover">
                Find specialists
              </Link>
            </p>
          </>
        )}
      </main>
    </div>
  )
}

export default function PublicDoctorPage() {
  return (
    <Suspense fallback={null}>
      <PublicDoctor />
    </Suspense>
  )
}
