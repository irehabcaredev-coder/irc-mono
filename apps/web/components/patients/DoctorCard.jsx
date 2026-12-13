'use client'

import { useRouter } from 'next/navigation'
import { BadgeCheck, Bookmark, BookmarkCheck, Clock, Globe, MapPin, MessageCircle, Phone, Video, Stethoscope, Users } from 'lucide-react'
import { usePatientStore } from '@/store/usePatientStore'
import { whatsappUrl } from '@/lib/phone'
import { describeAvailability } from '@/lib/availability'
import { experienceText, tidyCase, languagesPreview, locationLine, qualificationText, specialtyLabel } from '@/lib/doctorDisplay'
import { expertiseLabels } from '@/lib/concerns'
import { agesText, visitLine } from '@/lib/practiceOptions.mjs'
import Avatar from '@/components/Avatar'

const iconButton =
  'inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-control border border-line-strong bg-surface px-3 text-[14px] font-semibold transition-colors'

/**
 * One doctor in the list. It shows only what the doctor entered, and shows nothing for anything they left empty.
 * One main button (View profile); asking for an appointment, calling and WhatsApp are secondary.
 */
// `showExpertise` lists the clinician's areas of expertise on the card; the lists leave it off to stay short (the profile has it)
export default function DoctorCard({ doctor, showExpertise = false }) {
  const router = useRouter()
  const savedDoctorIds = usePatientStore((state) => state.savedDoctorIds)
  const requestedDoctorIds = usePatientStore((state) => state.requestedDoctorIds)
  const toggleSavedDoctor = usePatientStore((state) => state.toggleSavedDoctor)
  const addIntentEvent = usePatientStore((state) => state.addIntentEvent)
  const isAuthed = usePatientStore((state) => state.isAuthed)
  const setPendingAction = usePatientStore((state) => state.setPendingAction)
  const openProfileDrawer = usePatientStore((state) => state.openProfileDrawer)
  const openRequestDialog = usePatientStore((state) => state.openRequestDialog)
  const addViewedDoctor = usePatientStore((state) => state.addViewedDoctor)

  const isSaved = savedDoctorIds.includes(doctor.id)
  const isRequested = requestedDoctorIds.includes(doctor.id)

  // Signed-out visitors go to the login page; what they were doing is remembered and finished after they sign in
  const requireLogin = (action) => {
    setPendingAction({ ...action, doctorName: doctor.name })
    router.push('/login')
  }

  const handleCall = () => {
    addIntentEvent({ type: 'CALL', doctorId: doctor.id, doctorName: doctor.name })
    if (!isAuthed) return requireLogin({ type: 'CALL', doctorId: doctor.id })
    addViewedDoctor(doctor.id)
    window.location.href = `tel:${doctor.phone}`
  }

  const handleWhatsApp = () => {
    addIntentEvent({ type: 'WHATSAPP', doctorId: doctor.id, doctorName: doctor.name })
    if (!isAuthed) return requireLogin({ type: 'WHATSAPP', doctorId: doctor.id })
    addViewedDoctor(doctor.id)
    window.open(whatsappUrl(doctor.whatsapp), '_blank')
  }

  const handleViewProfile = () => {
    addIntentEvent({ type: 'VIEW_PROFILE', doctorId: doctor.id, doctorName: doctor.name })
    if (!isAuthed) return requireLogin({ type: 'PROFILE', doctorId: doctor.id })
    openProfileDrawer(doctor.id)
  }

  const handleRequest = () => {
    addIntentEvent({ type: 'REQUEST_APPOINTMENT', doctorId: doctor.id, doctorName: doctor.name })
    if (!isAuthed) return requireLogin({ type: 'REQUEST', doctorId: doctor.id })
    openRequestDialog(doctor.id)
  }

  const handleSave = () => {
    if (!isAuthed) return requireLogin({ type: 'SAVE', doctorId: doctor.id })
    toggleSavedDoctor(doctor.id)
    addIntentEvent({ type: isSaved ? 'UNSAVE_DOCTOR' : 'SAVE_DOCTOR', doctorId: doctor.id, doctorName: doctor.name })
  }

  const qualification = qualificationText(doctor.qualification)
  const experience = experienceText(doctor.experienceYears)
  const location = locationLine(doctor)
  const shownName = tidyCase(doctor.name)
  const availability = describeAvailability({ days: doctor.availableDays, timing: doctor.availableTiming, country: doctor.country, timeZone: doctor.timezone })
  const { shown: languages, extra } = languagesPreview(doctor.languages)
  const expertise = expertiseLabels(doctor.expertise)

  return (
    <article className="rounded-card border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <Avatar src={doctor.profileImageUrl} name={doctor.name} fallback="DR" size="lg" />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="flex flex-wrap items-center gap-x-2 text-[18px] font-semibold leading-[1.35] text-ink">
                {shownName}
                {doctor.verified && (
                  <span className="inline-flex items-center gap-1 rounded-sm bg-success-light px-2 py-0.5 text-[13px] font-semibold text-success-text">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Verified
                  </span>
                )}
              </h3>
              <p className="text-[14px] leading-[1.4] text-body">{specialtyLabel(doctor.specialty)}</p>
            </div>
            <button
              type="button"
              onClick={handleSave}
              className="-mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-primary"
              aria-label={isSaved ? `Remove ${doctor.name} from saved specialists` : `Save ${doctor.name}`}
              aria-pressed={isSaved}
              title={isSaved ? 'Saved' : 'Save specialist'}
            >
              {isSaved ? <BookmarkCheck className="h-5 w-5 text-primary" aria-hidden="true" /> : <Bookmark className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>

          {(qualification || experience) && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              {/* Experience is the first thing people compare, so it gets the colour */}
              {experience && (
                <span className="inline-flex items-center rounded-control bg-primary-light px-2.5 py-1 text-[13px] font-semibold text-primary tabular">
                  {experience}
                </span>
              )}
              {qualification && <span className="text-[14px] text-body">{qualification}</span>}
            </div>
          )}
        </div>
      </div>

      <ul className="mt-4 space-y-2 text-[14px] leading-[1.45] text-body">
        {showExpertise && expertise.length > 0 && (
          <li className="flex items-start gap-2.5">
            <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <span>{expertise.join(', ')}</span>
          </li>
        )}
        {showExpertise && agesText(doctor.ageGroups) && (
          <li className="flex items-start gap-2.5">
            <Users className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <span>Sees: {agesText(doctor.ageGroups)}</span>
          </li>
        )}
        {location && (
          <li className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <span>{location}</span>
          </li>
        )}
        {availability && (
          <li className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <span>
              {availability.today === true && <span className="font-semibold text-success-text">Available today · </span>}
              {availability.days}
              {availability.hours && (
                <span className="tabular">
                  , {availability.hours}
                  {availability.zone ? ` ${availability.zone}` : ''}
                </span>
              )}
              {availability.local && <span className="block text-muted tabular">{availability.local} in your time</span>}
            </span>
          </li>
        )}
        {languages.length > 0 && (
          <li className="flex items-start gap-2.5">
            <Globe className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <span>
              {languages.join(', ')}
              {extra > 0 && <span className="text-muted"> +{extra} more</span>}
            </span>
          </li>
        )}
        <li className="flex items-start gap-2.5">
          <Video className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          <span>{visitLine(doctor.consultModes)}</span>
        </li>
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleViewProfile}
          className="min-h-[44px] rounded-control bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed"
        >
          View profile
        </button>
        <button
          type="button"
          onClick={handleRequest}
          className={`min-h-[44px] rounded-control border px-4 text-[14px] font-semibold transition-colors ${
            isRequested
              ? 'border-success bg-success-light text-success-text'
              : 'border-primary bg-surface text-primary hover:bg-primary-light'
          }`}
        >
          {isRequested ? 'Request sent' : isAuthed ? 'Request appointment' : 'Log in to request appointment'}
        </button>
        <span className="ml-auto flex gap-2">
          <button type="button" onClick={handleCall} className={`${iconButton} text-primary hover:border-primary hover:bg-primary-light`} aria-label={`Call ${doctor.name}`}>
            <Phone className="h-5 w-5" aria-hidden="true" />
            Call
          </button>
          <button type="button" onClick={handleWhatsApp} className={`${iconButton} text-success hover:border-success hover:bg-success-light`} aria-label={`Message ${doctor.name} on WhatsApp`}>
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            WhatsApp
          </button>
        </span>
      </div>
    </article>
  )
}
