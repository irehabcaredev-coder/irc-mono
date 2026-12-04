'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useDoctorStore } from '@/store/useDoctorStore'
import { fetchDoctorProfile } from '@/lib/doctorApi'
import ConcernsEditor from '@/components/doctor/ConcernsEditor'

/** "What you treat" on the doctor's profile page. Saved straight to the server; not shown on the public profile. */
export default function ConcernsSection() {
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const [saved, setSaved] = useState(false)

  const { data } = useQuery({
    queryKey: ['doctorProfile', doctorAuth.doctorId],
    queryFn: () => fetchDoctorProfile(doctorAuth.doctorId),
    enabled: !!doctorAuth.doctorId && doctorAuth.isAuthed,
  })
  const profile = data?.data
  if (!profile?.specialty) return null

  return (
    <section aria-labelledby="treat-title" className="rounded-card border border-line bg-surface p-4 sm:p-6">
      <h2 id="treat-title" className="text-[18px] font-semibold text-ink">
        What you treat
      </h2>
      {saved && (
        <p role="status" className="mt-3 rounded-control bg-success-light p-3 text-sm text-success-text">
          Saved
        </p>
      )}
      <ConcernsEditor
        key={`${profile.specialty}|${(profile.concerns || []).join(',')}`}
        doctorId={doctorAuth.doctorId}
        specialty={profile.specialty}
        initial={profile.concerns || []}
        onSaved={() => setSaved(true)}
      />
    </section>
  )
}
