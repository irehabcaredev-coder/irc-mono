'use client'

import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { X, Phone, MessageCircle, Bookmark, BookmarkCheck } from 'lucide-react'
import { usePatientStore } from '@/store/usePatientStore'
import { fetchDoctorProfile } from '@/lib/doctorApi'
import { transformApiDoctorToCard } from '@/lib/dataTransformers'
import { whatsappUrl } from '@/lib/phone'
import { getDoctorAvatar, formatSpecialty, formatLocation } from '@/lib/avatars'

export default function DoctorProfile() {
  const {
    profileDrawerOpen,
    selectedDoctorId,
    closeProfileDrawer,
    isAuthed,
    openAuthModal,
    addViewedDoctor,
    savedDoctorIds,
    toggleSavedDoctor,
  } = usePatientStore()

  const { data: apiDoctor, isLoading } = useQuery({
    queryKey: ['doctor', selectedDoctorId],
    queryFn: () => fetchDoctorProfile(selectedDoctorId, { usePatientToken: true }),
    enabled: !!selectedDoctorId && profileDrawerOpen,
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

  if (isLoading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-4">
        <div className="bg-white border border-gray-200 rounded-sm shadow-lg w-full max-w-2xl p-6">
          <div className="animate-pulse">
            <div className="h-6 bg-gray-200 rounded w-1/3 mb-4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
            <div className="h-4 bg-gray-200 rounded w-1/3"></div>
          </div>
        </div>
      </div>
    )
  }

  if (!apiDoctor?.data) return null

  const doctor = transformApiDoctorToCard(apiDoctor.data)
  if (!doctor) return null

  const handleCall = () => {
    if (!isAuthed) {
      openAuthModal('login', { type: 'CALL', doctorId: doctor.id })
      return
    }
    window.location.href = `tel:${doctor.phone}`
  }

  const handleWhatsApp = () => {
    if (!isAuthed) {
      openAuthModal('login', { type: 'WHATSAPP', doctorId: doctor.id })
      return
    }
    window.open(whatsappUrl(doctor.whatsapp), '_blank')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-4">
      <div className="bg-white border border-gray-200 rounded-sm shadow-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 sticky top-0 bg-white">
          <h2 className="text-xl font-semibold text-gray-900">Doctor Profile</h2>
          <button
            onClick={closeProfileDrawer}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Basic Info */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <img
                src={getDoctorAvatar(doctor)}
                alt={doctor.name}
                className="w-20 h-20 rounded-full object-cover shrink-0 ring-2 ring-blue-100"
              />
              <div>
                <h3 className="text-2xl font-semibold text-gray-900 mb-1">{doctor.name}</h3>
                <p className="text-sm text-gray-600 mb-1">
                  {formatSpecialty(doctor.specialty)}
                  {doctor.qualification ? `, ${doctor.qualification}` : ''}
                </p>
                <p className="text-sm font-medium text-gray-700">{doctor.clinic}</p>
                <p className="text-sm text-gray-600">
                  {formatLocation(doctor.locality, doctor.city) || 'Available online'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!isAuthed) {
                  openAuthModal('login', { type: 'SAVE', doctorId: doctor.id })
                  return
                }
                toggleSavedDoctor(doctor.id)
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 shrink-0"
              aria-label={savedDoctorIds.includes(doctor.id) ? 'Unsave doctor' : 'Save doctor'}
            >
              {savedDoctorIds.includes(doctor.id) ? (
                <>
                  <BookmarkCheck className="w-4 h-4 fill-accent-red text-accent-red" />
                  Saved
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4 text-gray-500" />
                  Save
                </>
              )}
            </button>
          </div>

          {/* Experience */}
          <div>
            <h4 className="text-sm font-semibold text-gray-900 mb-2">Experience</h4>
            <p className="text-sm text-gray-700">{doctor.experienceYears}+ years</p>
          </div>

          {/* Languages */}
          <div>
            <h4 className="text-sm font-semibold text-gray-900 mb-2">Languages</h4>
            <div className="flex flex-wrap gap-2">
              {doctor.languages.map((lang) => (
                <span
                  key={lang}
                  className="px-2 py-1 text-xs bg-gray-50 text-gray-700 rounded"
                >
                  {lang}
                </span>
              ))}
            </div>
          </div>

          {/* Consult Modes */}
          <div>
            <h4 className="text-sm font-semibold text-gray-900 mb-2">Consultation Modes</h4>
            <div className="flex flex-wrap gap-2">
              {doctor.consultModes.map((mode) => (
                <span
                  key={mode}
                  className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded"
                >
                  {mode === 'CLINIC' ? 'Clinic' : mode === 'HOME_VISIT' ? 'Home Visit' : 'Online'}
                </span>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200">
            <button
              onClick={handleCall}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-primary-blue text-white text-sm font-medium rounded-md hover:bg-blue-700 transition-colors"
            >
              <Phone className="w-4 h-4" />
              Call
            </button>
            <button
              onClick={handleWhatsApp}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 border border-green-600 text-green-600 text-sm font-medium rounded-md hover:bg-green-50 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

