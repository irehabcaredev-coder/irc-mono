'use client'

import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BadgeCheck, Clock, Globe, GraduationCap, MapPin, MessageCircle, Phone, Stethoscope, Users, Video, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { usePatientStore } from '@/store/usePatientStore'
import { fetchDoctorProfile } from '@/lib/doctorApi'
import { transformApiDoctorToCard } from '@/lib/dataTransformers'
import { whatsappUrl } from '@/lib/phone'
import { describeAvailability } from '@/lib/availability'
import { experienceText, tidyCase, locationLine, qualificationText, specialtyLabel } from '@/lib/doctorDisplay'
import { expertiseFor } from '@/lib/concerns'
import { agesText, VISIT_SENTENCE } from '@/lib/practiceOptions.mjs'
import Avatar from '@/components/Avatar'

export default function DoctorProfile() {
  const router = useRouter()
  const { profileDrawerOpen, selectedDoctorId, closeProfileDrawer, isAuthed, setPendingAction, openRequestDialog, addViewedDoctor, requestedDoctorIds } =
    usePatientStore()

  const { data: apiDoctor, isLoading } = useQuery({
    queryKey: ['doctor', selectedDoctorId],
    queryFn: () => fetchDoctorProfile(selectedDoctorId, { usePatientToken: true }),
    enabled: !!selectedDoctorId && profileDrawerOpen && isAuthed,
  })

  const lastViewedRef = useRef(null)

  useEffect(() => {
    if (profileDrawerOpen && selectedDoctorId && isAuthed) {
      if (lastViewedRef.current !== selectedDoctorId) {
          addViewedDoctor(selectedDoctorId)
          lastViewedRef.current = selectedDoctorId
      }
    } else {
        lastViewedRef.current = null
    }
  }, [profileDrawerOpen, selectedDoctorId, isAuthed, addViewedDoctor])

  if (!profileDrawerOpen || !selectedDoctorId) return null

  const shell = (children) => (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Specialist profile">
      <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-dialog bg-surface p-6 shadow-elev-3 sm:rounded-dialog sm:p-8">
        <button
          type="button"
          onClick={closeProfileDrawer}
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-ink"
          aria-label="Close"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        {children}
      </div>
    </div>
  )

  if (isLoading) {
    return shell(
      <div className="animate-pulse" aria-busy="true" aria-label="Loading profile">
        <div className="h-14 w-14 rounded-full bg-subtle" />
        <div className="mt-4 h-6 w-1/2 rounded bg-subtle" />
        <div className="mt-2 h-4 w-1/3 rounded bg-subtle" />
        <div className="mt-6 h-4 w-2/3 rounded bg-subtle" />
      </div>
    )
  }

  if (!apiDoctor?.data) return null

  const doctor = transformApiDoctorToCard(apiDoctor.data)
  if (!doctor) return null

  // Signed-out visitors go to the login page; what they were doing is remembered and finished after they sign in
  const requireLogin = (action) => {
    setPendingAction({ ...action, doctorName: doctor.name })
    closeProfileDrawer()
    router.push('/login')
  }

  const handleCall = () => {
    if (!isAuthed) return requireLogin({ type: 'CALL', doctorId: doctor.id })
    window.location.href = `tel:${doctor.phone}`
  }

  const handleWhatsApp = () => {
    if (!isAuthed) return requireLogin({ type: 'WHATSAPP', doctorId: doctor.id })
    window.open(whatsappUrl(doctor.whatsapp), '_blank')
  }

  const handleRequest = () => {
    if (!isAuthed) return requireLogin({ type: 'REQUEST', doctorId: doctor.id })
    closeProfileDrawer()
    openRequestDialog(doctor.id)
  }

  const qualification = qualificationText(doctor.qualification)
  const experience = experienceText(doctor.experienceYears)
  const location = locationLine(doctor)
  const shownName = tidyCase(doctor.name)
  const availability = describeAvailability({ days: doctor.availableDays, timing: doctor.availableTiming, country: doctor.country, timeZone: doctor.timezone })
  const isRequested = requestedDoctorIds.includes(doctor.id)
  const expertise = expertiseFor(doctor.expertise)

  const row = (Icon, label, content) =>
    content ? (
      <div className="flex gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
        <div>
          <dt className="text-[13px] font-medium text-muted">{label}</dt>
          <dd className="mt-0.5 text-[15px] leading-[1.5] text-ink">{content}</dd>
        </div>
      </div>
    ) : null

  return shell(
    <>
      <div className="flex items-center gap-4 pr-10">
        <Avatar src={doctor.profileImageUrl} name={doctor.name} fallback="DR" size="xl" />
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-x-2 text-[22px] font-bold leading-[1.25] text-ink">
            {shownName}
            {doctor.verified && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-success-light px-2 py-0.5 text-[13px] font-semibold text-success-text">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Verified
              </span>
            )}
          </h2>
          <p className="text-[15px] text-body">{specialtyLabel(doctor.specialty)}</p>
        </div>
      </div>

      <dl className="mt-6 space-y-4">
        {row(GraduationCap, 'Qualification and experience', [qualification, experience].filter(Boolean).join(' · '))}
        {row(
          Stethoscope,
          'Areas of expertise',
          expertise.length > 0 && (
            <ul className="mt-1 flex flex-wrap gap-2">
              {expertise.map(({ key, plain, term }) => (
                <li key={key} className="rounded-sm bg-subtle px-2.5 py-1 text-[14px] leading-[1.4] text-ink">
                  {plain}
                  <span className="block text-[12px] text-muted">{term}</span>
                </li>
              ))}
            </ul>
          ),
        )}
        {row(Users, 'Patient ages', agesText(doctor.ageGroups))}
        {row(MapPin, 'Practice', location)}
        {row(
          Clock,
          'Availability',
          availability && (
            <>
              {availability.today === true && <span className="font-semibold text-success-text">Available today · </span>}
              {availability.days}
              {availability.hours && (
                <span className="tabular">
                  , {availability.hours}
                  {availability.zone ? ` ${availability.zone}` : ''}
                </span>
              )}
              {availability.local && <span className="block text-muted tabular">{availability.local} in your time</span>}
            </>
          ),
        )}
        {row(Globe, 'Languages', doctor.languages.join(', '))}
        {row(Video, 'How the appointment happens', VISIT_SENTENCE)}
      </dl>

      <div className="mt-8 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={handleRequest}
          className="min-h-[48px] flex-1 rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed"
        >
          {isRequested ? 'Request sent' : isAuthed ? 'Request appointment' : 'Log in to request appointment'}
        </button>
        <button
          type="button"
          onClick={handleCall}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:border-primary hover:bg-primary-light"
        >
          <Phone className="h-4 w-4 text-primary" aria-hidden="true" />
          Call
        </button>
        <button
          type="button"
          onClick={handleWhatsApp}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:border-success hover:bg-success-light"
        >
          <MessageCircle className="h-4 w-4 text-success" aria-hidden="true" />
          WhatsApp
        </button>
      </div>
    </>,
  )
}
