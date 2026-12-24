'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useDoctorStore } from '@/store/useDoctorStore'
import { fetchDoctorProfile, acceptContactConsent } from '@/lib/doctorApi'
import BusyLabel from '@/components/ui/BusyLabel'

/**
 * For doctors who registered before consent was asked: their phone / WhatsApp numbers are shown on their public
 * profile, and this asks them to confirm that. Closing it does nothing (the profile stays as it is); it shows again
 * on the next sign-in until they accept.
 */
export default function ContactConsentPrompt() {
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const queryClient = useQueryClient()
  const [dismissed, setDismissed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const { data } = useQuery({
    queryKey: ['doctorProfile', doctorAuth.doctorId],
    queryFn: () => fetchDoctorProfile(doctorAuth.doctorId),
    enabled: !!doctorAuth.doctorId && doctorAuth.isAuthed,
  })

  const profile = data?.data
  if (dismissed || !profile || profile.onboardingStep !== 'COMPLETE' || profile.contactConsentAt) return null

  const accept = async () => {
    setSaving(true)
    setError('')
    try {
      await acceptContactConsent()
      await queryClient.invalidateQueries({ queryKey: ['doctorProfile', doctorAuth.doctorId] })
    } catch (e) {
      setError(e.message || 'Could not save. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="consent-title">
      <div className="w-full max-w-md rounded-t-dialog bg-surface p-6 shadow-elev-3 sm:rounded-dialog sm:p-8">
        <h2 id="consent-title" className="text-[22px] font-bold leading-[1.25] text-ink">
          Confirm your public contact details
        </h2>
        <p className="mt-2 text-[15px] leading-[1.55] text-body">
          Your phone and WhatsApp numbers are shown on your public iRehabCare profile so patients can contact you. Please confirm you agree. You can ask us to remove them at any time.
        </p>
        {error && (
          <p role="alert" className="mt-3 text-[14px] text-error">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
          <button type="button" onClick={accept} disabled={saving} className="min-h-[48px] flex-1 rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:opacity-50">
            {saving ? <BusyLabel>Saving...</BusyLabel> : 'I agree'}
          </button>
          <button type="button" onClick={() => setDismissed(true)} disabled={saving} className="min-h-[48px] flex-1 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle disabled:opacity-50">
            Not now
          </button>
        </div>
      </div>
    </div>
  )
}
