import { apiPost, apiPut, apiPatch, apiGet, apiDelete, apiPostForm, apiPutForm, ApiError } from './apiClient'

/**
 * Doctor Onboarding API Functions
 * All functions follow the API spec from apis.md
 */

/**
 * Step 1: Create doctor account with email and password
 * @param {string} email - Doctor email
 * @param {string} password - Doctor password (must meet requirements)
 * @returns {Promise<{success: boolean, data: {doctorId: string, mockOtp?: string}}>}
 */
export async function createDoctorAccount(email, password, consent, confirmOtherRole = false) {
  try {
    const response = await apiPost('/doctors/onboarding/auth', {
      email: email.trim(),
      password,
      consent: consent === true,
      ...(confirmOtherRole ? { confirmOtherRole: true } : {}),
    })
    return response
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to create account', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Step 2: Verify OTP code
 * @param {string} email - Doctor email
 * @param {string} otp - 6-digit OTP code
 * @returns {Promise<{success: boolean, data: {doctorId: string, token: string, onboardingStep: string}}>}
 */
export async function verifyOTP(email, otp) {
  try {
    const response = await apiPost('/doctors/onboarding/verify-otp', {
      email: email.trim(),
      otp: otp.trim(),
    })

    // Store token in localStorage for subsequent requests
    if (response.data?.token) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('doctor_token', response.data.token)
      }
    }

    return response
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to verify OTP', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * The current Provider Registration & Compliance Agreement. Public: readable before anyone signs up.
 * @returns {Promise<{success: boolean, data: {version: string, title: string, content: string, attestations: string[], contentHash: string}}>}
 */
export async function fetchProviderAgreement() {
  try {
    return await apiGet('/agreements/provider', { skipAuth: true })
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to load the agreement', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Record the signed-in doctor's acceptance of the agreement they just read.
 * @param {{version: string, contentHash: string, attestations: boolean[], signatureName: string}} acceptance
 * @returns {Promise<{success: boolean, data: {acceptedAt: string, version: string}}>}
 */
export async function acceptProviderAgreement(acceptance) {
  try {
    return await apiPost('/agreements/provider/accept', acceptance)
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to record your acceptance', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Verify the doctor's RCI registration number against the RCI register and link it to this account.
 * Must succeed before any other onboarding step is accepted. One RCI number can back only one account.
 * @param {string} registrationNo - RCI registration number
 * @returns {Promise<{success: boolean, data: {verified: boolean}}>}
 */
export async function verifyRciRegistration(registrationNo) {
  try {
    return await apiPost('/doctors/onboarding/rci-verify', { registrationNo: registrationNo.trim() })
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to verify RCI registration', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Upload a photo/PDF of the RCI card for admin review (for registrations not in our register)
 * @param {File} file - JPG or PNG photo, max 5 MB
 * @param {string} registrationNo - Optional: the number printed on the card
 */
export async function uploadRciCard(file, registrationNo) {
  const form = new FormData()
  form.append('card', file)
  if (registrationNo && registrationNo.trim()) form.append('registrationNo', registrationNo.trim())
  return await apiPostForm('/doctors/onboarding/rci-card', form)
}

/**
 * Latest RCI card upload of the signed-in doctor: { status: 'PENDING' | 'APPROVED' | 'REJECTED', reviewNote } or null
 */
export async function fetchRciCardStatus() {
  const response = await apiGet('/doctors/onboarding/rci-card')
  return response.data || null
}

/**
 * Step 3: Submit personal information
 * @param {string} doctorId - Doctor UUID
 * @param {object} personalInfo - Personal information object
 * @param {string} personalInfo.name - Doctor name
 * @param {number} personalInfo.age - Doctor age (18-100)
 * @param {string} personalInfo.gender - Gender (MALE, FEMALE, OTHER, PREFER_NOT_TO_SAY)
 * @param {string[]} personalInfo.languages - Array of languages
 * @param {string} personalInfo.contactNumber - Contact phone number
 * @param {string} personalInfo.whatsappNumber - WhatsApp phone number
 * @returns {Promise<{success: boolean, data: {doctorId: string, onboardingStep: string}}>}
 */
export async function submitPersonalInfo(doctorId, personalInfo) {
  try {
    const response = await apiPost(
      '/doctors/onboarding/personal-info',
      {
        doctorId,
        name: personalInfo.name.trim(),
        age: personalInfo.age,
        gender: personalInfo.gender,
        languages: personalInfo.languages,
        contactNumber: personalInfo.contactNumber,
        whatsappNumber: personalInfo.whatsappNumber,
        contactConsent: personalInfo.contactConsent === true,
      },
      { skipAuth: false } // Requires auth token
    )
    return response
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to save personal information', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Step 4: Submit professional information
 * @param {string} doctorId - Doctor UUID
 * @param {object} professionalInfo - Professional information object
 * @param {string} professionalInfo.specialty - Doctor specialty
 * @param {number} professionalInfo.yearsOfExperience - Years of experience (0-50)
 * @param {string} professionalInfo.latestQualification - Latest qualification/degree
 * @param {string[]} professionalInfo.concerns - What the doctor treats (see lib/concerns.js)
 * @returns {Promise<{success: boolean, data: {doctorId: string, onboardingStep: string}}>}
 */
export async function submitProfessionalInfo(doctorId, professionalInfo) {
  try {
    const response = await apiPost(
      '/doctors/onboarding/professional-info',
      {
        doctorId,
        specialty: professionalInfo.specialty.trim(),
        yearsOfExperience: professionalInfo.yearsOfExperience,
        latestQualification: professionalInfo.latestQualification.trim(),
        concerns: professionalInfo.concerns || [],
        ...(professionalInfo.ageGroups?.length ? { ageGroups: professionalInfo.ageGroups } : {}),
        // United States only; the server ignores them for other countries
        ...(professionalInfo.certificationType ? { certificationType: professionalInfo.certificationType } : {}),
        ...(professionalInfo.certificationNumber?.trim() ? { certificationNumber: professionalInfo.certificationNumber.trim() } : {}),
        ...(professionalInfo.stateLicenseNumber?.trim() ? { stateLicenseNumber: professionalInfo.stateLicenseNumber.trim() } : {}),
      },
      { skipAuth: false } // Requires auth token
    )
    return response
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to save professional information', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Step 5: Submit availability and location (final onboarding step)
 * @param {string} doctorId - Doctor UUID
 * @param {object} availabilityInfo - Availability information object
 * @param {string} availabilityInfo.address - Practice address
 * @param {string} availabilityInfo.city - City
 * @param {string} availabilityInfo.state - State
 * @param {string[]} availabilityInfo.availableDays - Array of days (MONDAY, TUESDAY, etc.)
 * @param {string} availabilityInfo.availableTiming - Timing in format "HH:MM-HH:MM"
 * @returns {Promise<{success: boolean, data: {doctorId: string, onboardingStep: string, email: string, name: string}}>}
 */
export async function submitAvailability(doctorId, availabilityInfo) {
  try {
    const response = await apiPost(
      '/doctors/onboarding/availability',
      {
        doctorId,
        address: availabilityInfo.address.trim(),
        city: availabilityInfo.city.trim(),
        state: availabilityInfo.state.trim(),
        locality: null,
        postalCode: availabilityInfo.postalCode?.trim() || null,
        timezone: availabilityInfo.timezone,
        availableDays: availabilityInfo.availableDays,
        availableTiming: availabilityInfo.availableTiming,
        consultationFee: availabilityInfo.consultationFee,
      },
      { skipAuth: false } // Requires auth token
    )
    return response
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to save availability information', 0, 'UNKNOWN_ERROR')
  }
}


/**
 * Doctor Login
 * Login with email and password for existing doctors
 * @param {string} email - Doctor email
 * @param {string} password - Doctor password
 * @returns {Promise<{success: boolean, data: {doctorId: string, token: string, email: string, name: string, onboardingStep: string}}>}
 */
export async function loginDoctor(email, password) {
  try {
    const response = await apiPost(
      '/doctors/login',
      {
        email: email.trim(),
        password,
      },
      { skipAuth: true } // Login doesn't require auth token
    )

    // Store the token under the right key. A patient can end up here by using the doctor login page, and the
    // server then signs them in as a patient (data.role === 'patient').
    if (response.data?.token) {
      if (typeof window !== 'undefined') {
        localStorage.setItem(response.data.role === 'patient' ? 'patient_token' : 'doctor_token', response.data.token)
      }
    }

    return response
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to login', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Fetch Doctor by ID
 * Get a specific doctor by their ID
 * @param {string} doctorId - Doctor UUID
 * @param {object} options - Request options
 * @returns {Promise<{success: boolean, data: object}>}
 */
export async function fetchDoctorProfile(doctorId, options = {}) {
  try {
    const response = await apiGet(`/doctors/${doctorId}`, {
      skipAuth: false, // May or may not require auth, but include token if available
      ...options
    })
    return response
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to fetch doctor profile', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Fetch All Doctors
 * Get a list of all doctors
 * @param {object} options - Request options
 * @param {number} options.page - Page number (default 1)
 * @param {number} options.limit - Items per page (default 10)
 * @returns {Promise<{success: boolean, data: array, count: number}>}
 */
export async function fetchAllDoctors({ page = 1, limit = 10, search, specialty, doctorType, age, mode, country, lang, saved, sortBy, verified, verifiedOnly, usePatientToken = false } = {}) {
  try {
    const params = new URLSearchParams()
    params.append('page', page)
    params.append('limit', limit)

    if (search) params.append('search', search)
    if (specialty) params.append('specialty', specialty)
    if (doctorType) params.append('type', doctorType)
    if (age) params.append('age', age)
    if (mode) params.append('mode', mode)
    if (country) params.append('country', country)
    if (lang) params.append('lang', lang)
    if (saved) params.append('saved', saved)
    if (sortBy) params.append('sortBy', sortBy)
    if (verified) params.append('verified', 'true')
    if (verifiedOnly) params.append('verifiedOnly', 'true')

    const response = await apiGet(`/doctors?${params.toString()}`, {
      skipAuth: false,
      usePatientToken, // the Saved tab needs to know which patient is asking
    })
    return response
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to fetch doctors', 0, 'UNKNOWN_ERROR')
  }
}

// Helper to parse JWT
const parseJwt = (token) => {
  try {
    const base64Url = token.split('.')[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
    }).join(''))
    return JSON.parse(jsonPayload)
  } catch (e) {
    return null
  }
}

/**
 * Track a lead event (profile view, etc.)
 * @param {string} doctorId - Doctor UUID
 * @param {string} type - Event type (e.g., 'Profile View', 'Clicked WhatsApp', 'Clicked Call')
 * @param {string} patientId - Patient UUID (optional)
 * @returns {Promise<{success: boolean, data: object}>}
 */
export async function trackLeadEvent(doctorId, type = 'Profile View', patientId = null) {
  try {
    let finalPatientId = patientId

    // Fallback: Try to get patientId from token if not provided
    if (!finalPatientId && typeof window !== 'undefined') {
      // 1. Try explicit ID in localStorage
      const storedId = localStorage.getItem('patient_id')
      if (storedId) {
        finalPatientId = storedId
      }

      // 2. Try decoding token if still no ID
      if (!finalPatientId) {
        const token = localStorage.getItem('patient_token')
        if (token) {
          const decoded = parseJwt(token)
          if (decoded?.patientId || decoded?.id || decoded?.userId) {
            finalPatientId = decoded.patientId || decoded.id || decoded.userId
          }
        }
      }
    }

    const body = { type }
    if (finalPatientId) {
      body.patientId = finalPatientId
    }

    // Using the /view endpoint, assuming it handles tracking logic
    // We send 'type' in body so backend can distinguish events
    const response = await apiPost(
      `/doctors/${doctorId}/view`,
      body,
      { skipAuth: false, usePatientToken: true } // Include auth if available (so we know WHO viewed)
    )
    return response
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    // Don't throw for tracking errors to avoid blocking UI
    console.error('Failed to track lead event:', error)
    return { success: false }
  }
}

/**
 * View Doctor Profile
 * View a doctor's profile and increment the view count
 * This endpoint should be called when a patient views a doctor's profile
 * @param {string} doctorId - Doctor UUID
 * @param {string} patientId - Patient UUID (optional)
 * @returns {Promise<{success: boolean, data: object}>}
 */
export async function viewDoctorProfile(doctorId, patientId = null) {
  return trackLeadEvent(doctorId, 'Profile View', patientId)
}

/**
 * TODO: Update doctor profile
 * This endpoint is not documented in apis.md
 * When available, implement PATCH/PUT /doctors/:id or /doctors/profile or similar
 */
export async function updateDoctorProfile(doctorId, updates) {
  // TODO: Implement when API endpoint is available
  // For now, throw error to indicate it's not implemented
  throw new ApiError('Profile update endpoint not yet available', 501, 'NOT_IMPLEMENTED')
}

/**
 * Fetch leads/events (people who viewed profile)
 * Get all lead events for a doctor (profile views, saves, clicks, etc.)
 * @param {string} doctorId - Doctor UUID
 * @param {object} options - Request options
 * @param {number} options.page - Page number (default 1)
 * @param {number} options.limit - Items per page (default 10)
 * @returns {Promise<{success: boolean, data: array, count: number}>}
 */
export async function fetchLeadEvents(doctorId, { page = 1, limit = 10 } = {}) {
  try {
    const response = await apiGet(`/doctors/${doctorId}/leads?page=${page}&limit=${limit}`, {
      skipAuth: false, // Requires auth token
    })
    // Return the response object (containing list and count)
    return response.data || []
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to fetch lead events', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Schedule an appointment
 * @param {string} patientId - Patient UUID
 * @param {string} scheduledAt - ISO Date string for start time
 * @param {string} scheduledEnd - ISO Date string for end time
 * @param {string} meetingName - Name of the meeting
 * @returns {Promise<{success: boolean, data: object}>}
 */
export async function scheduleAppointment(patientId, scheduledAt, scheduledEnd, meetingName) {
  try {
    const response = await apiPost(
      '/appointments/schedule',
      {
        patientId,
        scheduledAt,
        scheduledEnd,
        meetingName
      },
      { skipAuth: false }
    )
    return response
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to schedule appointment', 0, 'UNKNOWN_ERROR')
  }
}


/**
 * Get doctor appointments
 * @param {object} options - Request options
 * @param {number} options.page - Page number (default 1)
 * @param {number} options.limit - Items per page (default 10)
 * @returns {Promise<{success: boolean, data: array, count: number}>}
 */
export async function getDoctorAppointments({ page = 1, limit = 10 } = {}) {
  try {
    const response = await apiGet(`/appointments/doctor/my-appointments?page=${page}&limit=${limit}`, {
      skipAuth: false,
    })
    return response
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to fetch appointments', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Accept that the doctor's contact numbers are shown publicly (for doctors who registered before this was asked).
 */
export async function acceptContactConsent() {
  try {
    return await apiPost('/doctors/me/contact-consent', {}, { skipAuth: false })
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to save your choice', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Delete the signed-in doctor's account. Personal and payout details are erased immediately; payment records
 * are kept without personal details for the legal retention period.
 */
export async function deleteDoctorAccount() {
  try {
    return await apiDelete('/doctors/me', undefined, { skipAuth: false })
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to delete account', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Ask a doctor for an appointment. Sending the request shares the patient's name, phone number and the note with
 * that doctor. Asking again within a day returns { alreadyRequested: true } and sends nothing more.
 * @param {string} doctorId
 * @param {string} [note] optional, up to 300 characters
 * @returns {Promise<{success: boolean, data: {alreadyRequested: boolean, requestedAt: string}}>}
 */
export async function requestAppointment(doctorId, note) {
  try {
    return await apiPost(`/doctors/${doctorId}/appointment-request`, { note: note?.trim() || undefined }, { skipAuth: false, usePatientToken: true })
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to send your request', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Save what the doctor treats (the concern ticks). Used for matching patients; never shown publicly.
 * @param {string[]} concerns
 */
export async function updateConcerns(concerns) {
  try {
    return await apiPut('/doctors/me/concerns', { concerns }, { skipAuth: false })
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to save what you treat', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * The doctor's dashboard data: what is waiting for them, progress for a period, and profile views.
 * @param {'week'|'month'|'quarter'|'all'} range
 */
export async function fetchDoctorDashboard(range = 'month') {
  try {
    // The browser's clock offset, so "this week" and "this month" start at the right hour for the doctor
    const tz = new Date().getTimezoneOffset() // minutes behind UTC (India: -330)
    return await apiGet(`/doctors/me/dashboard?range=${range}&tz=${tz}`, { skipAuth: false })
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to load the dashboard', 0, 'UNKNOWN_ERROR')
  }
}

/** One doctor's public page, for the link a doctor shares. No sign-in needed. */
export async function fetchPublicDoctor(doctorId, { signedIn = false } = {}) {
  try {
    // A signed-in patient also gets the specialist's phone numbers; a guest never does
    return await apiGet(`/doctors/public/${doctorId}`, signedIn ? { usePatientToken: true } : { skipAuth: true })
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to load the doctor', 0, 'UNKNOWN_ERROR')
  }
}

/** The doctor's patients: everyone who asked for an appointment or has one, with what is waiting on each. */
export async function fetchMyPatients() {
  try {
    return await apiGet('/doctors/me/patients', { skipAuth: false })
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to load your patients', 0, 'UNKNOWN_ERROR')
  }
}

/** One patient's history with this doctor: who they are, their request, and every appointment. */
export async function fetchMyPatient(patientId) {
  try {
    return await apiGet(`/doctors/me/patients/${patientId}`, { skipAuth: false })
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to load the patient', 0, 'UNKNOWN_ERROR')
  }
}

/**
 * Change part of the doctor's own profile. Send only the fields being changed; the server accepts a fixed list
 * (personal, professional and practice details) and refuses anything else.
 */
export async function updateMyProfile(fields) {
  try {
    return await apiPatch('/doctors/me/profile', fields, { skipAuth: false })
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError('Failed to save your profile', 0, 'UNKNOWN_ERROR')
  }
}


// ---- Registration: country first, and the United States credential ----

/** Step one of registration. The country decides the fields, the credential and the clock that follow. */
export async function submitCountry(country) {
  try {
    return await apiPost('/doctors/onboarding/country', { country }, { skipAuth: false })
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('Failed to save your country', 0, 'UNKNOWN_ERROR')
  }
}

/** United States: upload the ASHA certificate (PDF, JPG or PNG, up to 5 MB) for review. */
export async function uploadCredential(file) {
  try {
    const form = new FormData()
    form.append('card', file) // the server reads the document from the "card" field
    return await apiPostForm('/doctors/onboarding/credential', form, { skipAuth: false })
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('Failed to upload the certificate', 0, 'UNKNOWN_ERROR')
  }
}

/** The doctor's latest certificate upload (never the file): { status: 'PENDING' | 'APPROVED' | 'REJECTED', reviewNote } or null. */
export async function fetchCredentialStatus() {
  try {
    return await apiGet('/doctors/onboarding/credential', { skipAuth: false })
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('Failed to check the certificate', 0, 'UNKNOWN_ERROR')
  }
}

// ---- Bank details (profile): optional, and changing them needs the password again ----

export const fetchBank = async () => {
  try {
    return await apiGet('/doctors/me/bank', { skipAuth: false })
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('Failed to load bank details', 0, 'UNKNOWN_ERROR')
  }
}

/** Google sign-in accounts have no password: they get a code by email instead. */
export const requestBankCode = async () => {
  try {
    return await apiPost('/doctors/me/bank/code', {}, { skipAuth: false })
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('Failed to send the code', 0, 'UNKNOWN_ERROR')
  }
}

/** Returns { token } good for a few minutes; send it with the save. */
export const unlockBank = async ({ password, code }) => {
  try {
    return await apiPost('/doctors/me/bank/unlock', { password: password || undefined, code: code || undefined }, { skipAuth: false })
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('Failed to confirm your identity', 0, 'UNKNOWN_ERROR')
  }
}

export const saveBank = async (fields, unlockToken) => {
  try {
    return await apiPut('/doctors/me/bank', fields, { skipAuth: false, headers: { 'x-bank-unlock': unlockToken } })
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('Failed to save bank details', 0, 'UNKNOWN_ERROR')
  }
}

export const removeBank = async (unlockToken) => {
  try {
    return await apiDelete('/doctors/me/bank', undefined, { skipAuth: false, headers: { 'x-bank-unlock': unlockToken } })
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('Failed to remove bank details', 0, 'UNKNOWN_ERROR')
  }
}

export async function uploadDoctorAvatar(file) {
  const form = new FormData()
  form.append('avatar', file)
  return apiPutForm('/doctors/me/avatar', form, { skipAuth: false })
}

export async function removeDoctorAvatar() {
  return apiDelete('/doctors/me/avatar', undefined, { skipAuth: false })
}
