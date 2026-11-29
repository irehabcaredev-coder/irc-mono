'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useDoctorStore } from '@/store/useDoctorStore'
import { fetchDoctorProfile } from '@/lib/doctorApi'
import ConcernsEditor from '@/components/doctor/ConcernsEditor'

/**
 * For doctors who registered before "what do you treat" was asked. It appears after they have confirmed their contact
 * details, and shows again on the next sign-in until they answer. Closing it changes nothing: until they answer, they
 * are matched to patients by specialty alone.
 */
export default function ConcernsPrompt() {
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const [dismissed, setDismissed] = useState(false)

  const { data } = useQuery({
    queryKey: ['doctorProfile', doctorAuth.doctorId],
    queryFn: () => fetchDoctorProfile(doctorAuth.doctorId),
    enabled: !!doctorAuth.doctorId && doctorAuth.isAuthed,
  })

  const profile = data?.data
  const answered = (profile?.concerns || []).length > 0
  // One question at a time: the contact-details confirmation comes first
  if (dismissed || !profile || profile.onboardingStep !== 'COMPLETE' || !profile.contactConsentAt || answered || !profile.specialty) return null

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center overflow-y-auto bg-black/40 px-4 py-6" role="dialog" aria-modal="true" aria-labelledby="concerns-title">
      <div className="w-full max-w-lg rounded-dialog bg-white p-6 shadow-elev-3">
        <h2 id="concerns-title" className="text-lg font-semibold text-gray-900">
          What do you treat?
        </h2>
        <p className="mt-1 text-sm text-gray-600">This helps patients with the right concern find you.</p>
        <ConcernsEditor doctorId={doctorAuth.doctorId} specialty={profile.specialty} initial={profile.concerns || []} onSaved={() => setDismissed(true)}>
          <button type="button" onClick={() => setDismissed(true)} className="min-h-[44px] flex-1 rounded-control border border-gray-300 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50">
            Not now
          </button>
        </ConcernsEditor>
      </div>
    </div>
  )
}
