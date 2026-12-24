'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Header from '@/components/patients/Header'
import Sidebar from '@/components/patients/Sidebar'
import AuthModal from '@/components/patients/AuthModal'
import DoctorProfile from '@/components/patients/DoctorProfile'
import { usePatientStore } from '@/store/usePatientStore'
import CityPicker from '@/components/CityPicker'
import SelectMenu from '@/components/ui/SelectMenu'
import PhoneInput from '@/components/PhoneInput'
import { isValidE164, PHONE_ERROR } from '@/lib/phone'
import { fetchPatientProfile, removePatientAvatar, submitPatientPersonalInfo, updateSharePreference, uploadPatientAvatar } from '@/lib/patientApi'
import AvatarUpload from '@/components/AvatarUpload'
import { mapGenderToAPI } from '@/lib/dataTransformers'
import BusyLabel from '@/components/ui/BusyLabel'

const GENDER_OPTIONS = ['Male', 'Female', 'Other', 'Prefer not to say'].map((g) => ({ value: g, label: g }))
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
  const [saveError, setSaveError] = useState('')
  const [shareWithDoctors, setShareWithDoctors] = useState(false)
  const [shareSaving, setShareSaving] = useState(false)
  const [profileImageUrl, setProfileImageUrl] = useState(null)
  const patientId = patientProfile?.patientId

  // The saved login is read after the first paint, so do not send anyone away before it has been read
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => setHydrated(true), [])

  useEffect(() => {
    if (!hydrated) return
    if (!isAuthed) {
      router.push('/patients')
      return
    }

    // The browser's copy of the profile is often partial (no phone, age or city), so it only fills boxes that are
    // still empty. It must never blank what the server's full profile below has already filled in.
    if (patientProfile) {
      setName((v) => v || patientProfile.name || '')
      setAge((v) => v || patientProfile.age?.toString() || '')
      setGender((v) => v || patientProfile.gender || '')
      setPhone((v) => v || patientProfile.phone || '')
      setCity((v) => v || patientProfile.city || '')
      setProfileImageUrl((v) => v || patientProfile.profileImageUrl || null)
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
        setProfileImageUrl(p.profileImageUrl || null)
        updatePatientProfile({ profileImageUrl: p.profileImageUrl || null })
      })
      .catch(() => {})
  }, [isAuthed, patientId])

  const handleShareChange = async (checked) => {
    setSaveError('')
    setShareSaving(true)
    try {
      await updateSharePreference(checked)
      setShareWithDoctors(checked)
      setSuccessMessage('Your choice was saved')
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (e) {
      setSuccessMessage('')
      setSaveError(e.message || 'Could not save your choice. Please try again.')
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

    setSaveError('')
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
      setSaveError(e.message || 'Could not save your profile. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  if (!isAuthed) {
    return null
  }

  const inputCls = 'w-full min-h-[48px] rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted'
  const labelCls = 'mb-1.5 block text-[13px] font-medium text-ink'
  const errorCls = 'mt-1.5 text-[13px] text-error'
  const canSave = !(saving || !name || !age || !gender || !phone || !city || parseInt(age) < 18 || parseInt(age) > 120 || !isValidE164(phone))

  return (
    <div className="min-h-screen bg-page">
      <Header />
      <Sidebar />
      <AuthModal />
      <DoctorProfile />

      <main className="pb-32 pt-16 lg:pb-12 lg:pl-64">
        <div className="mx-auto max-w-[920px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
          <h1 className="text-[28px] font-bold leading-[1.2] text-ink sm:text-[32px]">Your profile</h1>

          {successMessage && (
            <p role="status" className="mt-5 rounded-control bg-success-light p-3 text-[14px] text-success-text">
              {successMessage}
            </p>
          )}
          {saveError && (
            <p role="alert" className="mt-5 rounded-control bg-error-light p-3 text-[14px] text-error">
              {saveError}
            </p>
          )}

          <section aria-label="Profile photo" className="mt-6 max-w-md rounded-card border border-line bg-surface p-5 sm:p-6">
            <h2 className="mb-4 text-[16px] font-semibold text-ink">Profile photo</h2>
            <AvatarUpload
              name={name || 'Patient'}
              fallback="P"
              src={profileImageUrl}
              hint="Optional. Only you and the specialists you consult can see this. JPG, PNG or WebP, up to 30 MB."
              onUpload={uploadPatientAvatar}
              onRemove={removePatientAvatar}
              onChanged={(nextUrl) => {
                setProfileImageUrl(nextUrl)
                updatePatientProfile({ profileImageUrl: nextUrl })
              }}
            />
          </section>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (canSave) handleSave()
            }}
            noValidate
            className="mt-6 max-w-md space-y-5 rounded-card border border-line bg-surface p-5 sm:p-6"
          >
            <div>
              <label htmlFor="p-name" className={labelCls}>
                Full name
              </label>
              <input id="p-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
            </div>

            <div>
              <label htmlFor="p-age" className={labelCls}>
                Age
              </label>
              <input id="p-age" type="number" inputMode="numeric" value={age} onChange={(e) => handleAgeChange(e.target.value)} min="0" aria-describedby={ageError ? 'p-age-error' : undefined} className={inputCls} />
              {ageError && (
                <p id="p-age-error" className={errorCls}>
                  {ageError}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="p-gender" className={labelCls}>
                Gender
              </label>
              <SelectMenu id="p-gender" value={gender} onChange={setGender} placeholder="Select" options={GENDER_OPTIONS} />
            </div>

            <div>
              <label htmlFor="p-phone" className={labelCls}>
                Phone number
              </label>
              <PhoneInput id="p-phone" value={phone} onChange={handlePhoneChange} placeholder="Phone number" inputClassName={inputCls} defaultIso={country === 'USA' ? 'US' : 'IN'} />
              {phoneError && <p className={errorCls}>{phoneError}</p>}
            </div>

            <div>
              <label htmlFor="p-city" className={labelCls}>
                City
              </label>
              <CityPicker
                id="p-city"
                value={city}
                usePatientToken
                onSelect={({ name, state, country: c }) => {
                  setCity(name)
                  if (state) setCityState(state)
                  if (c) setCountry(c)
                }}
                className={inputCls}
              />
            </div>

            <button type="submit" disabled={!canSave} className="min-h-[48px] w-full rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text">
              {saving ? <BusyLabel>Saving...</BusyLabel> : 'Save changes'}
            </button>
          </form>

          <section aria-labelledby="privacy-title" className="mt-8 max-w-md rounded-card border border-line bg-surface p-5 sm:p-6">
            <h2 id="privacy-title" className="text-[20px] font-semibold text-ink">
              Privacy
            </h2>
            <label className="mt-3 flex min-h-[44px] items-start gap-3 text-[14px] leading-[1.5] text-body">
              <input type="checkbox" checked={shareWithDoctors} disabled={shareSaving} onChange={(e) => handleShareChange(e.target.checked)} className="mt-1 h-4 w-4 shrink-0" />
              <span>
                Let specialists whose profile I view see my name, phone number and health concerns so they can contact me. If this is off, specialists only see that a patient viewed their profile. Asking a specialist for an appointment always shares your name and phone with that specialist.
              </span>
            </label>
          </section>
        </div>
      </main>
    </div>
  )
}
