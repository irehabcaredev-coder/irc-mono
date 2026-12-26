'use client'

import Art from '@/components/brand/BrandArt'
import { useOAuthToken } from '@/hooks/useOAuthToken'
import { useState, useEffect, useRef, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, ArrowLeft, BadgeCheck } from 'lucide-react'
import { useDoctorStore } from '@/store/useDoctorStore'
import {
  submitPersonalInfo,
  submitProfessionalInfo,
  submitAvailability,
  verifyRciRegistration,
} from '@/lib/doctorApi'
import AgreementForm from '@/components/doctor/AgreementForm'
import RciCardUpload from '@/components/doctor/RciCardUpload'
import { RCI_REQUIRED } from '@/lib/featureFlags'
import { fetchDoctorProfile, submitCountry, uploadCredential, fetchCredentialStatus, uploadDoctorAvatar, removeDoctorAvatar } from '@/lib/doctorApi'
import AvatarUpload from '@/components/AvatarUpload'

import { ApiError } from '@/lib/apiClient'
import {
  transformBasicDetailsToAPI,
  transformProfessionalDetailsToAPI,
  transformPracticeDetailsToAPI,
} from '@/lib/dataTransformers'
import Header from '@/components/doctor/Header'
import SelectMenu from '@/components/ui/SelectMenu'
import TimezonePicker from '@/components/ui/TimezonePicker'
import { checkFeeInput } from '@/lib/feeInput.mjs'
import { isValidZone } from '@/lib/timeConvert.mjs'
import ConcernPicker from '@/components/doctor/ConcernPicker'
import ChoiceChips from '@/components/doctor/ChoiceChips'
import { AGE_OPTIONS } from '@/lib/practiceOptions.mjs'
import { COUNTRY_LIST, countryOf, suggestTimezone } from '@/lib/countryConfig'
import { checkFile } from '@/lib/imageCompress'
import { keepValidConcerns } from '@/lib/concerns'
import CityPicker from '@/components/CityPicker'
import PhoneInput from '@/components/PhoneInput'
import { isValidE164, PHONE_ERROR } from '@/lib/phone'
import BusyLabel from '@/components/ui/BusyLabel'
import HelpLink from '@/components/HelpLink'
import TimeSelect, { hoursSummary } from '@/components/ui/TimeSelect'
import { experienceError } from '@/lib/experience.mjs'
import { SPECIALTY_OPTIONS } from '@/lib/doctorOptions'

const genders = ['Male', 'Female', 'Other', 'Prefer not to say']
const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const currentYear = new Date().getFullYear()
// Back to 1960, so doctors with long careers can sign up too
const graduationYears = Array.from({ length: currentYear - 1959 }, (_, i) => currentYear - i)

function OnboardingContent() {
  const router = useRouter()
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const setAuth = useDoctorStore((state) => state.setAuth)
  const doctorProfile = useDoctorStore((state) => state.doctorProfile)
  const setOnboardingStep = useDoctorStore((state) => state.setOnboardingStep)
  const setOnboarded = useDoctorStore((state) => state.setOnboarded)
  const updateBasicDetails = useDoctorStore((state) => state.updateBasicDetails)
  const updateProfessionalDetails = useDoctorStore((state) => state.updateProfessionalDetails)
  const updatePracticeDetails = useDoctorStore((state) => state.updatePracticeDetails)

  const searchParams = useSearchParams()
  const { token: tokenFromUrl, pending: oauthPending } = useOAuthToken(searchParams)

  const [step, setStep] = useState(1) // 0 is choosing a country; 1 to 4 are the rest
  const [country, setCountry] = useState('IND')
  const [countryChosen, setCountryChosen] = useState(null) // null = not yet known
  const cfg = countryOf(country)
  // United States: the ASHA certificate upload ('PENDING' | 'APPROVED' | 'REJECTED' | null) while the form is open
  const [certUpload, setCertUpload] = useState(null)
  const [certUploading, setCertUploading] = useState(false)
  const [certError, setCertError] = useState('')
  const [timezoneTouched, setTimezoneTouched] = useState(false)
  const [errors, setErrors] = useState({})
  const [submitLoading, setSubmitLoading] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [contactConsent, setContactConsent] = useState(false) // agrees the phone number is shown on the public profile
  const [isHydrated, setIsHydrated] = useState(false)
  const hasInitialized = useRef(false)

  // RCI verification gates the whole flow: null = not yet known, false = must verify, true = verified
  const [rciVerified, setRciVerified] = useState(null)
  const [rciNumber, setRciNumber] = useState('')
  const [rciLoading, setRciLoading] = useState(false)
  const [rciError, setRciError] = useState('')
  const [rciNotFound, setRciNotFound] = useState(false)

  // Provider agreement: null = not yet known. Step 2 of the wizard; nothing after it opens until it is accepted
  const [agreementAccepted, setAgreementAccepted] = useState(null)

  // JWT Parser (Robust for base64url)
  const parseJwt = (token) => {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
      return JSON.parse(jsonPayload);
    } catch (e) {
      console.error("JWT Parse Error:", e);
      return null;
    }
  };

  // Step 2: Basic Details state
  const [basicData, setBasicData] = useState(doctorProfile.basic || {
    name: '',
    age: null,
    gender: '',
    languages: [],
    phone: '',
  })

  // Step 3: Professional Details state
  const [professionalData, setProfessionalData] = useState(doctorProfile.professional || {
    specialty: '',
    concerns: [],
    ageGroups: [],
    certificationType: '',
    certificationNumber: '',
    stateLicenseNumber: '',
    yearsOfExperience: null,
    recentGraduation: null,
  })

  // Step 4: Practice Details state
  const [practiceData, setPracticeData] = useState(doctorProfile.practice || {
    address: '',
    city: '',
    state: '',
    postalCode: '',
    timezone: '',
    availableDays: [],
    timings: {
      from: '',
      to: '',
    },
  })

  // Registration ends with the consultation fee, in the doctor's currency. Bank details are added later from the profile.
  const [paymentData, setPaymentData] = useState({ consultationFee: '' })

  // Step 5 (after registration is saved): an optional profile photo. The same upload the dashboard profile uses.
  const [photoUrl, setPhotoUrl] = useState(null)

  // Wait for Zustand to hydrate from localStorage
  useEffect(() => {
    setIsHydrated(true)
  }, [])

  useEffect(() => {
    if (!isHydrated || !doctorAuth.isAuthed || !doctorAuth.doctorId) return
    let cancelled = false
    fetchDoctorProfile(doctorAuth.doctorId)
      .then((result) => {
        if (cancelled) return
        setRciVerified(Boolean(result?.data?.rciVerified))
        setAgreementAccepted(Boolean(result?.data?.agreementAccepted))
        setCountry(result?.data?.country || 'IND')
        setCountryChosen(Boolean(result?.data?.countrySelectedAt))
        if (result?.data?.country === 'USA') fetchCredentialStatus().then((r) => !cancelled && setCertUpload(r?.data?.status || null)).catch(() => {})
      })
      .catch(() => {
        // Can't tell, so keep the gate closed; the server enforces it regardless
        if (cancelled) return
        setRciVerified(false)
        setAgreementAccepted(false)
        setCountryChosen(true)
      })
    return () => { cancelled = true }
  }, [isHydrated, doctorAuth.isAuthed, doctorAuth.doctorId])

  // A new doctor chooses their country before anything else
  useEffect(() => {
    if (countryChosen === false && step !== 0) setStep(0)
  }, [countryChosen, step])

  useEffect(() => {
    if (RCI_REQUIRED && rciVerified === false && step !== 1 && step !== 0) setStep(1)
    else if ((rciVerified || !RCI_REQUIRED) && agreementAccepted === false && step > 2) setStep(2)
  }, [rciVerified, agreementAccepted, step])

  const handleVerifyRci = async () => {
    if (!rciNumber.trim()) {
      setRciError('Enter your license number')
      return
    }
    setRciError('')
    setRciNotFound(false)
    setRciLoading(true)
    try {
      await verifyRciRegistration(rciNumber)
      setRciVerified(true)
    } catch (error) {
      setRciNotFound(error instanceof ApiError && error.status === 404)
      setRciError(error instanceof ApiError ? error.message : 'Could not verify your license number. Please try again.')
    } finally {
      setRciLoading(false)
    }
  }

  // Helper: map backend onboarding step to UI step number
  const getStepFromOnboardingStep = (onboardingStep) => {
    switch (onboardingStep) {
      case 'PERSONAL_INFO_COMPLETE':
        return { step: 1, redirect: null }   // Land on personal info (even if backend says complete)
      case 'PROFESSIONAL_INFO_COMPLETE':
        return { step: 2, redirect: null }   // Provider agreement, then professional info
      case 'AVAILABILITY_COMPLETE':
        return { step: 4, redirect: null }   // Move to availability
      case 'PAYMENT_INFO_COMPLETE':
        return { step: 4, redirect: null }   // Practice is saved; the fee now sits on the Practice step, so finish there
      case 'COMPLETE':
        return { step: null, redirect: '/dashboard' }
      case 'EMAIL_VERIFIED':
      default:
        return { step: 1, redirect: null }   // Start at personal info
    }
  }

  useEffect(() => {
    // Only run auth checks after hydration
    if (!isHydrated || oauthPending) return

    // Skip if initial auth/step setup has already been done
    // This prevents handleSubmitStep's setOnboardingStep from re-triggering this effect
    if (hasInitialized.current) return

    const handleAuth = async () => {
      // 1. Check for token in URL (Google OAuth flow)
      if (tokenFromUrl) {
        // IMMEDIATE PRIORITY: Save token to localStorage so API calls work
        localStorage.setItem('doctor_token', tokenFromUrl)

        const decoded = parseJwt(tokenFromUrl)
        if (decoded && decoded.email && decoded.doctorId) {
          // Update store with initial auth info
          setAuth(decoded.email, 'google', decoded.doctorId, tokenFromUrl)

          let resolvedOnboardingStep = null

          // Sync with backend to get latest onboarding step and data
          try {
            const profileResult = await fetchDoctorProfile(decoded.doctorId)
            if (profileResult.success && profileResult.data) {
              const { onboardingStep, ...profileData } = profileResult.data

              resolvedOnboardingStep = onboardingStep

              // Update store with latest step
              setOnboardingStep(onboardingStep)

              // Update profile data if available
              if (profileData.personalInfo) {
                updateBasicDetails(profileData.personalInfo)
              }
              if (profileData.professionalInfo) {
                updateProfessionalDetails(profileData.professionalInfo)
              }
              if (profileData.availability) {
                updatePracticeDetails(profileData.availability)
              }

              // If complete, mark as onboarded
              if (onboardingStep === 'COMPLETE') {
                setOnboarded(profileResult.data)
              }
            }
          } catch (error) {
            console.error("Failed to sync profile:", error)
            // Continue with URL token, user might be new — start at step 1
          }

          // Determine and set the correct step for this Google OAuth user
          const { step: resolvedStep, redirect } = getStepFromOnboardingStep(resolvedOnboardingStep)
          if (redirect) {
            router.push(redirect)
          } else {
            setStep(resolvedStep)
          }
          hasInitialized.current = true
          return
        }
      }

      // 2. If no URL token, check if already authenticated
      if (!doctorAuth.isAuthed || !doctorAuth.doctorId) {
        // Double check localStorage just in case
        const localToken = localStorage.getItem('doctor_token')
        if (localToken) {
          const decoded = parseJwt(localToken)
          if (decoded) {
            setAuth(decoded.email, 'email', decoded.doctorId, localToken)
            // Don't mark initialized yet — effect will re-run once auth is set
            return
          }
        }

        router.push('/auth')
        return
      }

      // 3. Determine starting step based on onboarding step from store
      const { step: resolvedStep, redirect } = getStepFromOnboardingStep(doctorAuth.onboardingStep)
      if (redirect) {
        router.push(redirect)
      } else {
        setStep(resolvedStep)
      }
      hasInitialized.current = true
    }

    handleAuth()

  }, [isHydrated, oauthPending, tokenFromUrl, router, setAuth, setOnboardingStep, setOnboarded, updateBasicDetails, updateProfessionalDetails, updatePracticeDetails, doctorAuth.isAuthed, doctorAuth.doctorId, doctorAuth.onboardingStep])

  const validateStep = (stepNum) => {
    const newErrors = {}

    if (stepNum === 1) {
      // Step 1: RCI verification, then Personal Info
      if (RCI_REQUIRED && !rciVerified) newErrors.rci = 'Verify your RCI registration number to continue'
      if (!basicData?.name?.trim()) newErrors.name = 'Name is required'
      if (!basicData?.age || basicData?.age < 18 || basicData?.age > 100) {
        newErrors.age = 'Please enter a valid age (18-100)'
      }
      if (!basicData?.gender) newErrors.gender = 'Please select gender'
      if (!basicData?.languages || basicData.languages.length === 0) {
        newErrors.languages = 'Please select at least one language'
      }
      if (!isValidE164(basicData?.phone)) {
        newErrors.phone = PHONE_ERROR
      }
      if (!contactConsent) newErrors.contactConsent = 'Please agree to show your contact number on your profile to continue'
    }

    if (stepNum === 3) {
      // United States: the ASHA certification, as a number or an uploaded certificate (at least one)
      if (country === 'USA') {
        const hasNumber = !!professionalData?.certificationNumber?.trim()
        if (hasNumber && !/^[A-Za-z0-9-]{4,20}$/.test(professionalData.certificationNumber.trim())) {
          newErrors.certificationNumber = 'Enter the number as shown on your ASHA certificate'
        }
        const hasUpload = certUpload && certUpload !== 'REJECTED'
        if (!hasNumber && !hasUpload) newErrors.credential = 'Enter your certification number or upload your certificate'
        if (hasNumber && professionalData?.specialty === 'Both' && !professionalData?.certificationType) newErrors.certificationType = 'Choose CCC-SLP or CCC-A'
      }
      // Step 3: Professional Info
      if (!professionalData?.specialty?.trim()) {
        newErrors.specialty = 'Please select a specialty'
      } else if (!(professionalData?.concerns?.length > 0)) {
        newErrors.concerns = 'Choose at least one thing you treat'
      }
      if (!(professionalData?.ageGroups?.length > 0)) newErrors.ageGroups = 'Choose at least one age group'
      if (
        professionalData?.yearsOfExperience === null ||
        professionalData?.yearsOfExperience === undefined ||
        professionalData?.yearsOfExperience < 0 ||
        professionalData?.yearsOfExperience > 50
      ) {
        newErrors.yearsOfExperience = 'Please enter valid years of experience (0-50)'
      }
      if (!newErrors.yearsOfExperience && professionalData?.recentGraduation) {
        const tooMuch = experienceError(professionalData.yearsOfExperience, professionalData.recentGraduation)
        if (tooMuch) newErrors.yearsOfExperience = tooMuch
      }
      if (!professionalData?.recentGraduation) {
        newErrors.recentGraduation = 'Please select graduation year'
      }
    }

    if (stepNum === 4) {
      if (cfg.postalRequired && !/^\d{5}(-\d{4})?$/.test((practiceData?.postalCode || '').trim())) newErrors.postalCode = 'Enter a ZIP code like 60601'
      if (!isValidZone(practiceData?.timezone || cfg.defaultTimezone)) newErrors.timezone = 'Choose the time zone your hours are in'
      const feeCheck = checkFeeInput(paymentData?.consultationFee, cfg.currency.code)
      if (feeCheck.error) newErrors.consultationFee = feeCheck.error
      // Step 4: Availability
      if (!practiceData?.address?.trim() || practiceData.address.trim().length < 5) {
        newErrors.address = 'Address must be at least 5 characters'
      }
      if (!practiceData?.city?.trim() || practiceData.city.trim().length < 2) {
        newErrors.city = 'City is required'
      }
      if (!practiceData?.state?.trim() || practiceData.state.trim().length < 2) {
        newErrors.state = 'State is required'
      }
      if (!practiceData?.availableDays || practiceData.availableDays.length === 0) {
        newErrors.availableDays = 'Please select at least one day'
      }
      if (!practiceData?.timings?.from || !practiceData?.timings?.to) {
        newErrors.timings = 'Please select both start and end time'
      } else {
        // Validate timing format
        const from = practiceData.timings.from
        const to = practiceData.timings.to
        if (from >= to) {
          newErrors.timings = 'The closing time must be later than the opening time'
        }
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  // Submit handlers for each step
  const handleSubmitStep = async (stepNum) => {
    if (!validateStep(stepNum)) {
      return
    }

    setSubmitError('')
    setSubmitLoading(true)

    try {
      const doctorId = doctorAuth.doctorId

      if (stepNum === 0) {
        // Choose the country: the fields, credential and clock that follow depend on it
        await submitCountry(country)
        setCountryChosen(true)
        setPracticeData((prev) => ({ ...prev, country, timezone: cfg.defaultTimezone }))
        setStep(1)
      } else if (stepNum === 1) {
        // Submit Personal Info
        const apiData = transformBasicDetailsToAPI(basicData)
        const result = await submitPersonalInfo(doctorId, { ...apiData, contactConsent })

        if (result.success && result.data) {
          updateBasicDetails(basicData)
          setOnboardingStep(result.data.onboardingStep)
          setStep(2)
        }
      } else if (stepNum === 3) {
        // Submit Professional Info
        const apiData = transformProfessionalDetailsToAPI(professionalData)
        const result = await submitProfessionalInfo(doctorId, apiData)

        if (result.success && result.data) {
          updateProfessionalDetails(professionalData)
          setOnboardingStep(result.data.onboardingStep)
          setStep(4)
        }
      } else if (stepNum === 4) {
        // Submit Availability
        const apiData = transformPracticeDetailsToAPI({ ...practiceData, country, timezone: practiceData.timezone || cfg.defaultTimezone })
        const result = await submitAvailability(doctorId, { ...apiData, consultationFee: Number(paymentData.consultationFee) })

        if (result.success && result.data) {
          // Registration is complete. Force COMPLETE so the dashboard does not send the doctor back here.
          updatePracticeDetails(practiceData)
          setOnboardingStep('COMPLETE')
          setOnboarded({ basic: basicData, professional: professionalData, practice: practiceData, payment: paymentData })
          // One more, optional step: a photo. Registration itself is already saved, so leaving here loses nothing.
          setStep(5)
        }
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.errorCode === 'INVALID_ONBOARDING_STEP') {
          setSubmitError('Please complete the previous steps first.')
        } else {
          setSubmitError(error.message || 'Failed to save information. Please try again.')
        }
      } else {
        setSubmitError('An error occurred. Please try again.')
      }
    } finally {
      setSubmitLoading(false)
    }
  }

  // Each step opens at its top. Next is at the bottom of the page, so without this the first questions would be out of sight
  const shownStep = useRef(step)
  useEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    window.scrollTo(0, 0)
  }, [step])

  const handleNext = () => {
    if (step === 5) {
      router.push('/dashboard')
      return
    }
    handleSubmitStep(step)
  }

  const handleBack = () => {
    if (step > 0) {
      setStep(step - 1)
      setSubmitError('')
    }
  }

  const handleCertFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setCertError('')
    const problem = checkFile(file)
    if (problem) return setCertError(problem.replace('30 MB', '5 MB'))
    if (file.size > 5 * 1024 * 1024) return setCertError('This file is larger than 5 MB. Choose a smaller one.')
    if (!/^(application\/pdf|image\/(jpeg|png))$/.test(file.type)) return setCertError('Upload a PDF, JPG or PNG file.')
    setCertUploading(true)
    try {
      await uploadCredential(file)
      setCertUpload('PENDING')
      setErrors((prev) => ({ ...prev, credential: null }))
    } catch (err) {
      setCertError(err instanceof ApiError ? err.message : 'Could not upload the file. Please try again.')
    } finally {
      setCertUploading(false)
    }
  }

  const toggleLanguage = (lang) => {
    const currentLanguages = basicData?.languages || []
    const languages = currentLanguages.includes(lang)
      ? currentLanguages.filter((l) => l !== lang)
      : [...currentLanguages, lang]
    setBasicData((prev) => ({ ...prev, languages }))
    if (errors.languages) {
      setErrors((prev) => ({ ...prev, languages: null }))
    }
  }

  const toggleDay = (day) => {
    const currentDays = practiceData?.availableDays || []
    const days = currentDays.includes(day)
      ? currentDays.filter((d) => d !== day)
      : [...currentDays, day]
    setPracticeData((prev) => ({ ...prev, availableDays: days }))
    if (errors.availableDays) {
      setErrors((prev) => ({ ...prev, availableDays: null }))
    }
  }

  if (!isHydrated) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-blue mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-paper">
      <Header hideAccountLink />
      <div className="pt-32 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto">
          <div className="mb-8">
            <div className="text-center">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                {step === 0 && 'Where do you practise?'}
                {step === 1 && 'Personal Information'}
                {step === 2 && 'Provider Agreement'}
                {step === 3 && 'Professional Details'}
                {step === 4 && 'Practice Details'}
                {step === 5 && 'Add your photo'}
              </h1>
              <p className="text-gray-600">Step {step + 1} of 6</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-8">
            {submitError && (
              <div className="mb-6 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
                {submitError}
              </div>
            )}

            {/* Step 0: Country. Everything after this adapts to it. */}
            {step === 0 && (
              <fieldset className="space-y-4">
                <legend className="mb-2 text-sm text-gray-600">Your country decides the details we ask for, the professional certification we need, and the time zone for your hours.</legend>
                {COUNTRY_LIST.map((c) => (
                  <label key={c.code} className={`flex cursor-pointer items-center gap-4 rounded-lg border p-4 transition-colors ${country === c.code ? 'border-primary bg-primary-light' : 'border-gray-300 hover:bg-gray-50'}`}>
                    <input type="radio" name="country" value={c.code} checked={country === c.code} onChange={() => setCountry(c.code)} className="h-4 w-4" />
                    <span className="text-3xl" aria-hidden="true">{c.flag}</span>
                    <span>
                      <span className="block text-base font-semibold text-gray-900">{c.name}</span>
                      <span className="block text-sm text-gray-600">{c.blurb}</span>
                    </span>
                  </label>
                ))}
                <p className="text-[13px] text-gray-500">You cannot change this after registering. Contact support if you picked the wrong one.</p>
              </fieldset>
            )}

            {/* Step 1: Personal Information */}
            {step === 1 && (
              <div className="space-y-6">
                {country === 'IND' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    License number{RCI_REQUIRED ? ' *' : ' (optional)'}
                  </label>
                  {rciVerified ? (
                    <div className="flex items-center gap-2 px-4 py-3 bg-green-50 border border-green-200 text-green-700 rounded-lg text-sm font-medium">
                      <BadgeCheck className="w-5 h-5" />
                      License verified
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-3">
                        <input
                          type="text"
                          value={rciNumber}
                          onChange={(e) => {
                            setRciNumber(e.target.value)
                            if (rciError) setRciError('')
                            if (errors.rci) setErrors((prev) => ({ ...prev, rci: null }))
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              handleVerifyRci()
                            }
                          }}
                          disabled={rciLoading || rciVerified === null}
                          className="min-w-0 flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-blue focus:border-transparent uppercase"
                          placeholder="e.g. A12345"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyRci}
                          disabled={rciLoading || rciVerified === null}
                          className="shrink-0 px-6 py-3 bg-primary-blue text-white rounded-lg font-semibold hover:bg-[#155a7a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {rciLoading ? <BusyLabel>Verifying...</BusyLabel> : 'Verify'}
                        </button>
                      </div>
                      <p className="mt-1 text-[13px] text-gray-500">
                        Your license must be active. Each license number can be linked to one account only.
                      </p>
                    </>
                  )}
                  {(rciError || errors.rci) && (
                    <p className="mt-1 text-sm text-accent-red">{rciError || errors.rci}</p>
                  )}
                  {rciVerified === false && (
                    <div className="mt-4">
                      <RciCardUpload registrationNo={rciNumber} expanded={rciNotFound} onApproved={() => setRciVerified(true)} />
                    </div>
                  )}
                </div>

                )}

                <fieldset
                  disabled={RCI_REQUIRED && !rciVerified}
                  className={`space-y-6 min-w-0 border-0 p-0 m-0 transition-opacity ${!RCI_REQUIRED || rciVerified ? '' : 'opacity-50 pointer-events-none select-none'}`}
                >
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={basicData?.name || ''}
                    onChange={(e) => {
                      setBasicData((prev) => ({ ...prev, name: e.target.value }))
                      if (errors.name) setErrors((prev) => ({ ...prev, name: null }))
                    }}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                    placeholder="Dr. John Doe"
                  />
                  {errors.name && (
                    <p className="mt-1 text-sm text-accent-red">{errors.name}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Age *
                    </label>
                    <input
                      type="number"
                      min="18"
                      max="90"
                      value={basicData?.age || ''}
                      onChange={(e) => {
                        setBasicData((prev) => ({ ...prev, age: parseInt(e.target.value) || null }))
                        if (errors.age) setErrors((prev) => ({ ...prev, age: null }))
                      }}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                      placeholder="30"
                    />
                    {errors.age && (
                      <p className="mt-1 text-sm text-accent-red">{errors.age}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="ob-gender" className="block text-sm font-medium text-gray-700 mb-2">
                      Gender *
                    </label>
                    <SelectMenu
                      id="ob-gender"
                      value={basicData?.gender || ''}
                      onChange={(v) => {
                        setBasicData((prev) => ({ ...prev, gender: v }))
                        if (errors.gender) setErrors((prev) => ({ ...prev, gender: null }))
                      }}
                      placeholder="Select"
                      options={genders.map((g) => ({ value: g, label: g }))}
                    />
                    {errors.gender && (
                      <p className="mt-1 text-sm text-accent-red">{errors.gender}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Phone / WhatsApp Number *
                  </label>
                  <PhoneInput
                    defaultIso={cfg.phoneIso}
                    value={basicData?.phone || ''}
                    onChange={(value) => {
                      setBasicData((prev) => ({ ...prev, phone: value }))
                      if (errors.phone) setErrors((prev) => ({ ...prev, phone: null }))
                    }}
                    placeholder="Phone number"
                  />
                  {errors.phone && (
                    <p className="mt-1 text-sm text-accent-red">{errors.phone}</p>
                  )}
                  <label className="mt-3 flex items-start gap-2 text-sm text-gray-600">
                    <input
                      type="checkbox"
                      checked={contactConsent}
                      onChange={(e) => {
                        setContactConsent(e.target.checked)
                        if (errors.contactConsent) setErrors((prev) => ({ ...prev, contactConsent: null }))
                      }}
                      className="mt-1"
                    />
                    <span>
                      I agree that this phone / WhatsApp number is shown publicly on my iRehabCare profile so patients can contact me.
                      I can ask to have it removed at any time. *
                    </span>
                  </label>
                  {errors.contactConsent && (
                    <p className="mt-1 text-sm text-accent-red">{errors.contactConsent}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Languages Spoken * (Select all that apply)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {cfg.languages.map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleLanguage(lang)}
                        className={`px-4 py-2 rounded-lg font-medium transition-colors ${basicData?.languages?.includes(lang)
                          ? 'bg-primary-blue text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                      >
                        {lang}
                      </button>
                    ))}
                  </div>
                  {errors.languages && (
                    <p className="mt-2 text-sm text-accent-red">{errors.languages}</p>
                  )}
                </div>
                </fieldset>
              </div>
            )}

            {/* Step 2: Provider Agreement. Reading and accepting happens inside the form; it moves the wizard on itself */}
            {step === 2 && (
              <AgreementForm
                alreadyAccepted={agreementAccepted === true}
                onAccepted={() => {
                  setAgreementAccepted(true)
                  setSubmitError('')
                  setStep(3)
                }}
                onContinue={() => setStep(3)}
              />
            )}

            {/* Step 3: Professional Details */}
            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <label htmlFor="ob-specialty" className="block text-sm font-medium text-gray-700 mb-2">
                    Specialty *
                  </label>
                  <SelectMenu
                    id="ob-specialty"
                    value={professionalData?.specialty || ''}
                    onChange={(v) => {
                      // Concerns that do not fit the new specialty are dropped
                      setProfessionalData((prev) => ({ ...prev, specialty: v, concerns: keepValidConcerns(v, prev.concerns || []) }))
                      if (errors.specialty) setErrors((prev) => ({ ...prev, specialty: null }))
                    }}
                    placeholder="Select specialty"
                    options={SPECIALTY_OPTIONS}
                  />
                  {errors.specialty && (
                    <p className="mt-1 text-sm text-accent-red">{errors.specialty}</p>
                  )}

                  <ConcernPicker
                    specialty={professionalData?.specialty}
                    value={professionalData?.concerns || []}
                    onChange={(concerns) => {
                      setProfessionalData((prev) => ({ ...prev, concerns }))
                      if (errors.concerns) setErrors((prev) => ({ ...prev, concerns: null }))
                    }}
                    error={errors.concerns}
                  />

                  <div className="mt-6">
                    <ChoiceChips
                      id="ob-ages"
                      legend="Which ages do you see? *"
                      hint="Tick everything that applies. Patients can search by age. It is shown on your public profile."
                      options={AGE_OPTIONS}
                      value={professionalData?.ageGroups || []}
                      onChange={(ageGroups) => {
                        setProfessionalData((prev) => ({ ...prev, ageGroups }))
                        if (errors.ageGroups) setErrors((prev) => ({ ...prev, ageGroups: null }))
                      }}
                      error={errors.ageGroups}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Years of Experience *
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      value={professionalData?.yearsOfExperience || ''}
                      onChange={(e) => {
                        setProfessionalData((prev) => ({ ...prev, yearsOfExperience: parseInt(e.target.value) || 0 }))
                        if (errors.yearsOfExperience) setErrors((prev) => ({ ...prev, yearsOfExperience: null }))
                      }}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                      placeholder="0"
                    />
                    {errors.yearsOfExperience && (
                      <p className="mt-1 text-sm text-accent-red">{errors.yearsOfExperience}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="ob-graduation" className="block text-sm font-medium text-gray-700 mb-2">
                      Graduation Year *
                    </label>
                    <SelectMenu
                      id="ob-graduation"
                      value={professionalData?.recentGraduation ? String(professionalData.recentGraduation) : ''}
                      onChange={(v) => {
                        setProfessionalData((prev) => ({ ...prev, recentGraduation: parseInt(v) || null }))
                        if (errors.recentGraduation) setErrors((prev) => ({ ...prev, recentGraduation: null }))
                      }}
                      placeholder="Select"
                      options={graduationYears.map((year) => ({ value: String(year), label: String(year) }))}
                    />
                    {errors.recentGraduation && (
                      <p className="mt-1 text-sm text-accent-red">{errors.recentGraduation}</p>
                    )}
                  </div>
                </div>

                {country === 'USA' && (
                  <fieldset className="space-y-4 rounded-lg border border-gray-200 p-4">
                    <legend className="px-1 text-sm font-semibold text-gray-900">ASHA certification *</legend>
                    <p className="text-sm text-gray-600">
                      Enter your CCC-SLP or CCC-A certification number, or upload a copy of your certificate. One of the two is required; you can give both.
                    </p>

                    {professionalData?.specialty === 'Both' ? (
                      <div>
                        <label htmlFor="ob-certtype" className="block text-sm font-medium text-gray-700 mb-2">
                          Which certification is the number for?
                        </label>
                        <SelectMenu
                          id="ob-certtype"
                          value={professionalData?.certificationType || ''}
                          onChange={(v) => {
                            setProfessionalData((prev) => ({ ...prev, certificationType: v }))
                            if (errors.certificationType) setErrors((prev) => ({ ...prev, certificationType: null }))
                          }}
                          placeholder="Select"
                          options={[{ value: 'CCC_SLP', label: 'CCC-SLP (speech-language pathology)' }, { value: 'CCC_A', label: 'CCC-A (audiology)' }]}
                        />
                        {errors.certificationType && <p className="mt-1 text-sm text-accent-red">{errors.certificationType}</p>}
                      </div>
                    ) : professionalData?.specialty ? (
                      <p className="text-sm text-gray-700">
                        This is your <strong>{professionalData.specialty === 'Audiologist' ? 'CCC-A' : 'CCC-SLP'}</strong> certification.
                      </p>
                    ) : null}

                    <div>
                      <label htmlFor="ob-certno" className="block text-sm font-medium text-gray-700 mb-2">
                        Certification number
                      </label>
                      <input
                        id="ob-certno"
                        type="text"
                        value={professionalData?.certificationNumber || ''}
                        onChange={(e) => {
                          setProfessionalData((prev) => ({ ...prev, certificationNumber: e.target.value }))
                          if (errors.certificationNumber || errors.credential) setErrors((prev) => ({ ...prev, certificationNumber: null, credential: null }))
                        }}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                        placeholder="For example 12345678"
                      />
                      {errors.certificationNumber && <p className="mt-1 text-sm text-accent-red">{errors.certificationNumber}</p>}
                    </div>

                    <div>
                      <p className="block text-sm font-medium text-gray-700 mb-2">Or upload your certificate</p>
                      <input id="ob-certfile" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={handleCertFile} className="sr-only" />
                      <label htmlFor="ob-certfile" className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 ${certUploading ? 'opacity-60' : ''}`}>
                        {certUploading ? <BusyLabel>Uploading...</BusyLabel> : certUpload && certUpload !== 'REJECTED' ? 'Replace the file' : 'Choose a PDF, JPG or PNG'}
                      </label>
                      <p className="mt-1 text-[13px] text-gray-500">Up to 5 MB. Only our review team can see it.</p>
                      {certUpload === 'PENDING' && <p className="mt-2 text-sm text-green-700" role="status">Certificate uploaded. It will be reviewed.</p>}
                      {certUpload === 'APPROVED' && <p className="mt-2 text-sm text-green-700" role="status">Certificate verified.</p>}
                      {certUpload === 'REJECTED' && <p className="mt-2 text-sm text-accent-red">The last upload could not be verified. Upload a clearer copy.</p>}
                      {certError && <p role="alert" className="mt-2 text-sm text-accent-red">{certError}</p>}
                    </div>
                    {errors.credential && <p role="alert" className="text-sm text-accent-red">{errors.credential}</p>}

                    <div>
                      <label htmlFor="ob-licence" className="block text-sm font-medium text-gray-700 mb-2">
                        State licence number (optional)
                      </label>
                      <input
                        id="ob-licence"
                        type="text"
                        value={professionalData?.stateLicenseNumber || ''}
                        onChange={(e) => setProfessionalData((prev) => ({ ...prev, stateLicenseNumber: e.target.value }))}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                      />
                    </div>
                  </fieldset>
                )}
              </div>
            )}

            {/* Step 4: Practice Details */}
            {step === 4 && (
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Address *
                  </label>
                  <textarea
                    value={practiceData?.address || ''}
                    onChange={(e) => {
                      setPracticeData((prev) => ({ ...prev, address: e.target.value }))
                      if (errors.address) setErrors((prev) => ({ ...prev, address: null }))
                    }}
                    rows={3}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                    placeholder="Clinic/Hospital address"
                  />
                  {errors.address && (
                    <p className="mt-1 text-sm text-accent-red">{errors.address}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      City *
                    </label>
                    <CityPicker
                      value={practiceData?.city || ''}
                      state={practiceData?.state || ''}
                      onlyCountry={country}
                      onSelect={({ name, state }) => {
                        // Picking a city also suggests the time zone for it, until the doctor chooses one themselves
                        setPracticeData((prev) => ({ ...prev, city: name, state, country, ...(timezoneTouched ? {} : { timezone: suggestTimezone(country, state, name) }) }))
                        setErrors((prev) => ({ ...prev, city: null, state: null }))
                      }}
                      placeholder="Search city"
                    />
                    {errors.city && (
                      <p className="mt-1 text-sm text-accent-red">{errors.city}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      State *
                    </label>
                    <input
                      type="text"
                      value={practiceData?.state || ''}
                      onChange={(e) => {
                        setPracticeData((prev) => ({ ...prev, state: e.target.value }))
                        if (errors.state) setErrors((prev) => ({ ...prev, state: null }))
                      }}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                      placeholder={country === 'USA' ? 'Illinois' : 'Maharashtra'}
                    />
                    {errors.state && (
                      <p className="mt-1 text-sm text-accent-red">{errors.state}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Available Days *
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {daysOfWeek.map((day) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`px-4 py-2 rounded-lg font-medium transition-colors ${practiceData?.availableDays?.includes(day)
                          ? 'bg-primary-blue text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                  {errors.availableDays && (
                    <p className="mt-2 text-sm text-accent-red">{errors.availableDays}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="onb-from" className="block text-sm font-medium text-gray-700 mb-2">
                      Opening time *
                    </label>
                    <TimeSelect
                      id="onb-from"
                      value={practiceData?.timings?.from || ''}
                      onChange={(v) => {
                        setPracticeData((prev) => ({
                          ...prev,
                          timings: { ...prev.timings, from: v },
                        }))
                        if (errors.timings) setErrors((prev) => ({ ...prev, timings: null }))
                      }}
                      className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label htmlFor="onb-to" className="block text-sm font-medium text-gray-700 mb-2">
                      Closing time *
                    </label>
                    <TimeSelect
                      id="onb-to"
                      value={practiceData?.timings?.to || ''}
                      onChange={(v) => {
                        setPracticeData((prev) => ({
                          ...prev,
                          timings: { ...prev.timings, to: v },
                        }))
                        if (errors.timings) setErrors((prev) => ({ ...prev, timings: null }))
                      }}
                      className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                    />
                  </div>
                </div>
                {errors.timings ? (
                  <p className="text-sm text-accent-red">{errors.timings}</p>
                ) : (
                  hoursSummary(practiceData?.timings?.from, practiceData?.timings?.to) && (
                    <p className="text-sm text-gray-700">{hoursSummary(practiceData.timings.from, practiceData.timings.to)} Patients see these hours.</p>
                  )
                )}

                {cfg.postalRequired && (
                  <div>
                    <label htmlFor="ob-zip" className="block text-sm font-medium text-gray-700 mb-2">
                      ZIP code *
                    </label>
                    <input
                      id="ob-zip"
                      type="text"
                      inputMode="numeric"
                      value={practiceData?.postalCode || ''}
                      onChange={(e) => {
                        setPracticeData((prev) => ({ ...prev, postalCode: e.target.value }))
                        if (errors.postalCode) setErrors((prev) => ({ ...prev, postalCode: null }))
                      }}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                      placeholder="60601"
                    />
                    {errors.postalCode && <p className="mt-1 text-sm text-accent-red">{errors.postalCode}</p>}
                  </div>
                )}

                <div>
                  <label htmlFor="ob-timezone" className="block text-sm font-medium text-gray-700 mb-2">
                    Time zone of your hours *
                  </label>
                  <TimezonePicker
                    id="ob-timezone"
                    value={practiceData?.timezone || cfg.defaultTimezone}
                    onChange={(v) => {
                      setTimezoneTouched(true)
                      setPracticeData((prev) => ({ ...prev, timezone: v }))
                      if (errors.timezone) setErrors((prev) => ({ ...prev, timezone: null }))
                    }}
                    suggested={[suggestTimezone(country, practiceData?.state, practiceData?.city), ...cfg.timezones.map((z) => z.value)]}
                  />
                  <p className="mt-1 text-[13px] text-gray-500">
                    We chose this from your city. Change it if your hours are on a different clock. Patients see your hours in their own time too.
                  </p>
                  {errors.timezone && <p className="mt-1 text-sm text-accent-red">{errors.timezone}</p>}
                </div>

                <div>
                  <label htmlFor="ob-fee" className="block text-sm font-medium text-gray-700 mb-2">
                    Consultation fee ({cfg.currency.symbol} {cfg.currency.code}) *
                  </label>
                  <input
                    id="ob-fee"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={9}
                    value={paymentData.consultationFee}
                    onChange={(e) => {
                      setPaymentData((prev) => ({ ...prev, consultationFee: e.target.value }))
                      if (errors.consultationFee) setErrors((prev) => ({ ...prev, consultationFee: null }))
                    }}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                    placeholder={country === 'USA' ? '90' : '500'}
                  />
                  {errors.consultationFee && <p className="mt-1 text-sm text-accent-red">{errors.consultationFee}</p>}
                  <p className="mt-1 text-[13px] text-gray-500">{country === 'USA' ? 'In US dollars.' : 'In Indian rupees.'} Patients elsewhere can see it converted to their currency.</p>
                  <p className="mt-1 text-[13px] text-gray-500">You can add your bank details later from your profile. They are only needed before you receive a payout.</p>
                </div>
              </div>
            )}

            {/* Step 5: Profile photo (optional). Registration is already complete; this only helps patients recognise you. */}
            {step === 5 && (
              <div className="space-y-4">
                <Art name="care-heart" size={96} className="mx-auto" />
                <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800" role="status">
                  Your registration is complete. Adding a photo is optional.
                </p>
                <AvatarUpload
                  name={basicData?.name || 'Specialist'}
                  fallback="DR"
                  src={photoUrl}
                  hint="A clear, friendly photo helps patients recognize you. JPG, PNG or WebP, up to 30 MB. You can change it any time from your profile."
                  onUpload={uploadDoctorAvatar}
                  onRemove={removeDoctorAvatar}
                  onChanged={(url) => setPhotoUrl(url)}
                />
              </div>
            )}

            <div className={`mt-8 flex flex-col-reverse gap-3 sm:flex-row ${step === 5 ? 'sm:justify-end' : 'sm:justify-between'}`}>
              {step !== 5 && <button
                onClick={handleBack}
                disabled={step === 0 || submitLoading}
                className="flex items-center justify-center px-6 py-3 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ArrowLeft className="w-5 h-5 mr-2" />
                Back
              </button>}
              {step !== 2 && <button
                onClick={handleNext}
                disabled={submitLoading || (step === 1 && RCI_REQUIRED && !rciVerified)}
                className="flex items-center justify-center px-6 py-3 bg-primary-blue text-white rounded-lg font-semibold hover:bg-[#155a7a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitLoading
                  ? <BusyLabel>Saving...</BusyLabel>
                  : step === 5
                    ? (photoUrl ? 'Go to my dashboard' : 'Skip for now')
                    : step === 4
                    ? 'Complete registration'
                    : step === 0
                      ? 'Continue'
                      : 'Next'}
                {!submitLoading && <ArrowRight className="w-5 h-5 ml-2" />}
              </button>}
            </div>
          </div>
          <HelpLink className="mt-6" />
        </div>
      </div>
    </div>
  )
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-paper flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-blue mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    }>
      <OnboardingContent />
    </Suspense>
  )
}
