'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Header from '@/components/patients/Header'
import Sidebar from '@/components/patients/Sidebar'
import AuthModal from '@/components/patients/AuthModal'
import DoctorProfile from '@/components/patients/DoctorProfile'
import { usePatientStore } from '@/store/usePatientStore'
import CityPicker from '@/components/CityPicker'
import PhoneInput from '@/components/PhoneInput'
import { isValidE164, PHONE_ERROR } from '@/lib/phone'
import { fetchPatientProfile, submitPatientPersonalInfo, updateSharePreference } from '@/lib/patientApi'
import { mapGenderToAPI } from '@/lib/dataTransformers'
import { getPatientAvatar } from '@/lib/avatars'

const GENDER_FROM_API = { MALE: 'Male', FEMALE: 'Female', OTHER: 'Other', PREFER_NOT_TO_SAY: 'Prefer not to say' }

export default function SettingsPage() {
  const router = useRouter()
  const isAuthed = usePatientStore((state) => state.isAuthed)
  const patientProfile = usePatientStore((state) => state.patientProfile)
  const updatePatientProfile = usePatientStore((state) => state.updatePatientProfile)

  const [name, setName] = useState('')
  const [age, setAge] = useState('')
  const [gender, setGender] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  // Kept so saving does not wipe what this form does not edit
  const [cityState, setCityState] = useState('')
  const [country, setCountry] = useState('IND')
  const [issues, setIssues] = useState([])
  const [saving, setSaving] = useState(false)
  const [ageError, setAgeError] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [shareWithDoctors, setShareWithDoctors] = useState(false)
  const [shareSaving, setShareSaving] = useState(false)
  const [hydrated, setHydrated] = useState(false)
  const patientId = patientProfile?.patientId

  useEffect(() => {
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    if (!isAuthed) {
      router.push('/patients')
      return
    }

    if (patientProfile) {
      setName(patientProfile.name || '')
      setAge(patientProfile.age?.toString() || '')
      setGender(patientProfile.gender || '')
      setPhone(patientProfile.phone || '')
      setCity(patientProfile.city || '')
    }
  }, [hydrated, isAuthed, patientProfile, router])

  // After a Google sign-in the browser only knows id, name and email, so load the full profile from the server
  useEffect(() => {
    if (!isAuthed || !patientId) return
    fetchPatientProfile(patientId)
      .then((res) => {
        const p = res?.data
        if (!p) return
        setShareWithDoctors(p.shareContactWithDoctors === true)
        setName(p.name || '')
        setAge(p.age != null ? String(p.age) : '')
        setGender(GENDER_FROM_API[p.gender] || '')
        setPhone(p.phone || '')
        setCity(p.city || '')
        setCityState(p.state || '')
        setCountry(p.country || 'IND')
        setIssues(Array.isArray(p.issues) ? p.issues : [])
      })
      .catch(() => {})
  }, [isAuthed, patientId])

  const handleShareChange = async (checked) => {
    setShareSaving(true)
    try {
      await updateSharePreference(checked)
      setShareWithDoctors(checked)
      setSuccessMessage('Your choice was saved')
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (e) {
      setSuccessMessage('')
      alert(e.message || 'Could not save your choice. Please try again.')
    } finally {
      setShareSaving(false)
    }
  }

  const handleAgeChange = (value) => {
    setAge(value)
    if (value) {
      const ageNum = parseInt(value)
      if (ageNum < 0) {
        setAgeError('Age cannot be negative')
      } else if (ageNum > 120) {
        setAgeError('Age must be 120 or less')
      } else {
        setAgeError('')
      }
    } else {
      setAgeError('')
    }
  }

  const handlePhoneChange = (value) => {
    setPhone(value)
    setPhoneError(value && !isValidE164(value) ? PHONE_ERROR : '')
  }

  const handleSave = async () => {
    if (!name || !age || !gender || !phone || !city) {
      return
    }
    if (parseInt(age) < 18 || parseInt(age) > 120) {
      setAgeError(parseInt(age) < 18 ? 'You must be 18 or older' : 'Age must be 120 or less')
      return
    }
    if (!isValidE164(phone)) {
      setPhoneError(PHONE_ERROR)
      return
    }

    setSaving(true)
    try {
      // Saved to the server (this used to change only this browser)
      await submitPatientPersonalInfo(patientId, {
        name,
        phone,
        gender: mapGenderToAPI(gender),
        age: parseInt(age),
        city,
        state: cityState,
        country,
        issues,
        shareContactWithDoctors: shareWithDoctors,
      })
      updatePatientProfile({ name, age: parseInt(age), gender, phone, city })
      setAgeError('')
      setPhoneError('')
      setSuccessMessage('Profile updated successfully')
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (e) {
      setSuccessMessage('')
      alert(e.message || 'Could not save your profile. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  if (!hydrated || !isAuthed) {
    return null
  }

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <Sidebar />
      <AuthModal />
      <DoctorProfile />

      {/* Main Content Area */}
      <main className="lg:pl-56 pt-[120px] lg:pt-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-white border border-gray-200 rounded-sm shadow-sm min-h-[calc(100vh-8rem)] p-6 sm:p-8">
            <div className="flex items-center gap-4 mb-6">
              <img
                src={getPatientAvatar({ name, gender })}
                alt={name || 'Patient'}
                className="w-16 h-16 rounded-full object-cover ring-2 ring-blue-100 shrink-0"
              />
              <div>
                <h1 className="text-2xl font-semibold text-gray-900">Profile Settings</h1>
                <p className="text-sm text-gray-500">{name || 'Manage your personal details and privacy preferences'}</p>
              </div>
            </div>

            {successMessage && (
              <div className="mb-4 p-3 bg-green-50 border border-green-200 text-green-800 text-sm rounded-md">
                {successMessage}
              </div>
            )}

            <div className="space-y-4 max-w-md">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Age
                </label>
                <input
                  type="number"
                  value={age}
                  onChange={(e) => handleAgeChange(e.target.value)}
                  placeholder="Enter your age"
                  min="0"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                />
                {ageError && (
                  <p className="text-xs text-accent-red mt-1">{ageError}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Gender
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                >
                  <option value="">Select gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone Number
                </label>
                <PhoneInput
                  value={phone}
                  onChange={handlePhoneChange}
                  placeholder="Phone number"
                  inputClassName="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                />
                {phoneError && (
                  <p className="text-xs text-accent-red mt-1">{phoneError}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  City
                </label>
                <CityPicker
                  value={city}
                  usePatientToken
                  onSelect={({ name, state, country: c }) => { setCity(name); if (state) setCityState(state); if (c) setCountry(c) }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                />
              </div>

              <button
                onClick={handleSave}
                disabled={saving || !name || !age || !gender || !phone || !city || parseInt(age) < 18 || parseInt(age) > 120 || !isValidE164(phone)}
                className="w-full px-4 py-2 bg-primary-blue text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>

            <div className="mt-10 max-w-md border-t border-gray-200 pt-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Privacy</h2>
              <label className="flex items-start gap-3 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={shareWithDoctors}
                  disabled={shareSaving}
                  onChange={(e) => handleShareChange(e.target.checked)}
                  className="mt-1"
                />
                <span>
                  Let doctors whose profile I view see my name, phone number and health concerns so they can contact me.
                  If this is off, doctors only see that a patient viewed their profile.
                </span>
              </label>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

