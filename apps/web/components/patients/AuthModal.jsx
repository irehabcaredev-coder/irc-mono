'use client'

import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { usePatientStore } from '@/store/usePatientStore'
import { fetchDoctorProfile } from '@/lib/doctorApi'
import { transformApiDoctorToCard } from '@/lib/dataTransformers'
import { createPatientAccount, verifyPatientOTP, submitPatientPersonalInfo, loginPatient } from '@/lib/patientApi'
import { ApiError } from '@/lib/apiClient'
import { mapGenderToAPI } from '@/lib/dataTransformers'
import CityPicker from '@/components/CityPicker'
import PhoneInput from '@/components/PhoneInput'
import { isValidE164, whatsappUrl, PHONE_ERROR } from '@/lib/phone'

const issuesOptions = ['Speech & Communication', 'Hearing', 'Child-related', 'Adult / Age-related', 'Not sure']

export default function AuthModal({ variant = 'modal' }) {
  const {
    authModalOpen,
    authMode,
    authStep,
    pendingAction,
    closeAuthModal,
    setAuthStep,
    setAuthMode,
    setAuthSuccess,
    clearPendingAction,
    setActiveTab,
    setTempPatientId,
    tempPatientId,
  } = usePatientStore()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [name, setName] = useState('')
  const [age, setAge] = useState('')
  const [gender, setGender] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [country, setCountry] = useState('IND')
  const [issues, setIssues] = useState('')
  const [nameError, setNameError] = useState('')
  const [ageError, setAgeError] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [otpError, setOtpError] = useState('')
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [otpSent, setOtpSent] = useState(false)
  const [resendTimer, setResendTimer] = useState(0)
  const [patientId, setPatientId] = useState(null)
  const [mockOtp, setMockOtp] = useState(null) // For dev mode
  const [consent, setConsent] = useState(false) // Privacy Policy accepted
  const [consentError, setConsentError] = useState('')
  const [shareWithDoctors, setShareWithDoctors] = useState(false) // optional: show my details to doctors I view

  // Forgot Password State
  const [forgotPasswordStep, setForgotPasswordStep] = useState(0) // 0: email, 1: otp, 2: new password
  const [resetEmail, setResetEmail] = useState('')
  const [resetOtp, setResetOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [resetError, setResetError] = useState('')
  const [resetSuccess, setResetSuccess] = useState('')

  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [resendTimer])

  // Fetch doctor data if we have a pending action
  // This hook must be called before any early returns to follow Rules of Hooks
  const { data: doctorData } = useQuery({
    queryKey: ['doctor', pendingAction?.doctorId],
    queryFn: () => fetchDoctorProfile(pendingAction.doctorId, { usePatientToken: true }),
    enabled: !!pendingAction?.doctorId,
  })

  // As a page (/login) it is always shown; as a dialog it follows the store's open flag
  const isPage = variant === 'page'
  if (!isPage && !authModalOpen) return null

  const handleSendOTP = async () => {
    if (!email || !email.includes('@')) {
      setEmailError('Please enter a valid email address')
      return
    }

    if (authMode === 'register' && !password) {
      setPasswordError('Password is required')
      return
    }

    if (authMode === 'register' && password.length < 8) {
      setPasswordError('Password must be at least 8 characters')
      return
    }

    if (authMode === 'register' && !consent) {
      setConsentError('Please accept the Privacy Policy to create an account')
      return
    }

    setEmailError('')
    setPasswordError('')
    setIsLoading(true)

    try {
      if (authMode === 'register') {
        // Registration: Create account and send OTP
        const result = await createPatientAccount(email, password, consent)
        if (result.success && result.data) {
          const pid = result.data.patientId
          setPatientId(pid)
          setTempPatientId(pid) // Persist in store
          if (typeof window !== 'undefined' && pid) {
            localStorage.setItem('patient_id', pid)
          }
          if (result.data.mockOtp) {
            setMockOtp(result.data.mockOtp)
          }
          setOtpSent(true)
          setAuthStep(2)
          setResendTimer(30)
          setOtpError('')
        }
      } else {
        // Login: For now, we'll use password-based login, but if OTP is needed, handle here
        // Actually, login should use password directly, not OTP
        // This function might not be needed for login mode
        setOtpError('Please use password to login')
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 409) {
          setEmailError('An account with this email already exists')
        } else {
          setEmailError(error.message || 'Failed to send OTP')
        }
      } else {
        setEmailError('An error occurred. Please try again.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerifyOTP = async () => {
    if (otp.length !== 6) return

    setIsLoading(true)
    setOtpError('')

    try {
      if (authMode === 'register') {
        // Registration: Verify OTP
        const result = await verifyPatientOTP(email, otp)
        if (result.success && result.data) {
          const data = result.data
          const pId = data.patientId || data.id || data.userId
          setPatientId(pId)
          setTempPatientId(pId) // Persist in store
          if (typeof window !== 'undefined' && pId) {
            localStorage.setItem('patient_id', pId)
          }
          console.log('OTP verified, patientId:', pId)
          // Token is already stored in localStorage by verifyPatientOTP
          setAuthStep(3) // Move to personal info step
        }
      } else {
        // Login mode shouldn't reach here if using password
        setOtpError('Invalid flow')
      }
    } catch (error) {
      if (error instanceof ApiError) {
        setOtpError(error.message || 'Invalid OTP. Please try again.')
      } else {
        setOtpError('An error occurred. Please try again.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleLogin = async () => {
    if (!email || !email.includes('@')) {
      setEmailError('Please enter a valid email address')
      return
    }

    if (!password) {
      setPasswordError('Password is required')
      return
    }

    setEmailError('')
    setPasswordError('')
    setIsLoading(true)

    try {
      const result = await loginPatient(email, password)
      if (result.success && result.data) {
        const data = result.data
        const patientId = data.patientId || data.id || data.userId
        const { token, email: patientEmail, name, onboardingStep } = data

        console.log('Login success, patientId identified:', patientId, 'from data:', data)

        // Token is already stored in localStorage by loginPatient
        // Update store with patient data
        const profile = { name, email: patientEmail, patientId, onboardingStep }
        setAuthSuccess(patientEmail, profile)
        setActiveTab('DASHBOARD')
        setEmail('')
        setPassword('')
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          setEmailError('Invalid email or password')
        } else {
          setEmailError(error.message || 'Login failed')
        }
      } else {
        setEmailError('An error occurred. Please try again.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const replayPendingAction = async () => {
    if (!pendingAction) {
      clearPendingAction()
      return
    }

    // If we need doctor data (for CALL or WHATSAPP), wait for it
    if ((pendingAction.type === 'CALL' || pendingAction.type === 'WHATSAPP') && !doctorData?.data) {
      // Wait a bit and try again
      setTimeout(replayPendingAction, 200)
      return
    }

    const doctor = doctorData?.data ? transformApiDoctorToCard(doctorData.data) : null

    setTimeout(() => {
      if (pendingAction.type === 'CALL') {
        if (doctor?.phone) {
          window.location.href = `tel:${doctor.phone}`
        }
      } else if (pendingAction.type === 'WHATSAPP') {
        if (doctor?.whatsapp) {
          window.open(whatsappUrl(doctor.whatsapp), '_blank')
        }
      } else if (pendingAction.type === 'PROFILE') {
        const { openProfileDrawer } = usePatientStore.getState()
        openProfileDrawer(pendingAction.doctorId)
      } else if (pendingAction.type === 'SAVE') {
        const { toggleSavedDoctor } = usePatientStore.getState()
        toggleSavedDoctor(pendingAction.doctorId)
      }
      clearPendingAction()
    }, 100)
  }

  const handleAuthSuccess = (patientEmail, patientProfile) => {
    setAuthSuccess(patientEmail, patientProfile)
    setEmail('')
    setPassword('')
    setOtp('')
    setName('')
    setAge('')
    setGender('')
    setPhone('')
    setCity('')
    setState('')
    setCountry('IND')
    setIssues('')
    setNameError('')
    setOtpSent(false)
    setPatientId(null)
    setMockOtp(null)
    replayPendingAction()
  }

  const handleCompleteRegistration = async () => {
    if (!name || !age || !gender || !phone || !city) return

    // Reset errors
    setNameError('')
    setAgeError('')
    setPhoneError('')

    // Validation
    if (name.trim().length < 2) {
      setNameError('Name must be at least 2 character')
      return
    }

    if (parseInt(age) < 18 || parseInt(age) > 120) {
      setAgeError(parseInt(age) < 18 ? 'You must be 18 or older. Book for a child through your own account.' : 'Age must be 120 or less')
      return
    }

    if (!isValidE164(phone)) {
      setPhoneError(PHONE_ERROR)
      return
    }

    // Local state is lost on a page reload (common on mobile) while the persisted store keeps the step
    const activePatientId = patientId || tempPatientId
    if (!activePatientId) {
      setPhoneError('Registration session expired. Please start over.')
      return
    }

    setIsLoading(true)

    try {
      // Format phone number with country code
      const formattedPhone = phone

      const result = await submitPatientPersonalInfo(activePatientId, {
        name: name.trim(),
        phone: formattedPhone,
        gender: mapGenderToAPI(gender),
        age: parseInt(age),
        city,
        state: state.trim(),
        country,
        issues: issues ? [issues] : [],
        shareContactWithDoctors: shareWithDoctors,
      })

      if (result.success && result.data) {
        const data = result.data
        const finalPatientId = data.patientId || data.id || data.userId || activePatientId // Fallback to state patientId
        const { email: patientEmail, name: patientName } = data

        console.log('Registration complete, finalPatientId:', finalPatientId)

        const profile = {
          patientId: finalPatientId,
          name: patientName,
          email: patientEmail,
          age: parseInt(age),
          gender,
          phone: formattedPhone,
          city,
          state,
          country,
        }
        handleAuthSuccess(patientEmail, profile)
        setActiveTab('DASHBOARD')
      }
    } catch (error) {
      if (error instanceof ApiError) {
        // Helper to determine where to show error
        const msg = error.message || ''
        if (msg.toLowerCase().includes('name')) {
          setNameError(msg)
        } else if (msg.toLowerCase().includes('age')) {
          setAgeError(msg)
        } else {
          setPhoneError(msg || 'Failed to complete registration')
        }
      } else {
        setPhoneError('An error occurred. Please try again.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleResendOTP = () => {
    if (resendTimer > 0) return
    setOtp('')
    setOtpError('')
    handleSendOTP()
  }

  const handleChangeEmail = () => {
    setOtp('')
    setOtpSent(false)
    setOtpError('')
    setAuthStep(1)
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

  const handleGoogleSignIn = () => {
    setEmailError('')
    setPasswordError('')
    if (authMode === 'register' && !consent) {
      setConsentError('Please accept the Privacy Policy to create an account')
      return
    }
    // Redirect to backend Google OAuth endpoint using NEXT_PUBLIC_BASE_ENDPOINT
    const baseEndpoint = (process.env.NEXT_PUBLIC_BASE_ENDPOINT || 'http://localhost:3000').replace(/\/$/, '')
    // Returning users can sign in without ticking; a brand new account needs the privacy notice accepted (the server checks)
    window.location.href = `${baseEndpoint}/auth/google/patient${consent ? '?consent=true' : ''}`
  }





  const handleForgotPassword = async () => {
    if (!resetEmail || !resetEmail.includes('@')) {
      setResetError('Please enter a valid email address')
      return
    }

    setResetError('')
    setIsLoading(true)

    try {
      const { forgotPassword } = await import('@/lib/patientApi')
      await forgotPassword(resetEmail)
      setForgotPasswordStep(1)
      setResetSuccess('OTP sent to your email')
    } catch (error) {
      if (error instanceof ApiError) {
        setResetError(error.message || 'Failed to send OTP')
      } else {
        setResetError('An error occurred. Please try again.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerifyResetOtp = async () => {
    if (resetOtp.length !== 6) return

    setResetError('')
    setIsLoading(true)

    try {
      const { verifyResetOtp } = await import('@/lib/patientApi')
      await verifyResetOtp(resetEmail, resetOtp)
      setForgotPasswordStep(2)
      setResetSuccess('OTP verified. Please enter new password.')
    } catch (error) {
      if (error instanceof ApiError) {
        setResetError(error.message || 'Invalid OTP')
      } else {
        setResetError('An error occurred. Please try again.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleResetPassword = async () => {
    if (!newPassword || newPassword.length < 8) {
      setResetError('Password must be at least 8 characters')
      return
    }
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/
    if (!newPassword || !passwordRegex.test(newPassword)) {
      setResetError('Password must be at least 8 characters with uppercase, lowercase, and number')
      return
    }

    setResetError('')
    setIsLoading(true)

    try {
      const { resetPassword } = await import('@/lib/patientApi')
      await resetPassword(resetEmail, resetOtp, newPassword)
      setResetSuccess('Password reset successfully. Please login.')
      setTimeout(() => {
        setAuthMode('login')
        setAuthStep(1)
        setForgotPasswordStep(0)
        setEmail(resetEmail)
        setResetEmail('')
        setResetOtp('')
        setNewPassword('')
        setResetSuccess('')
      }, 2000)
    } catch (error) {
      if (error instanceof ApiError) {
        setResetError(error.message || 'Failed to reset password')
      } else {
        setResetError('An error occurred. Please try again.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const renderForgotPassword = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-lg font-medium text-gray-900">Reset Password</h3>
        <button
          onClick={() => {
            setForgotPasswordStep(0)
            setAuthMode('login')
            setResetError('')
            setResetSuccess('')
          }}
          className="text-sm text-gray-500 hover:text-gray-700"
        >
          Back to Login
        </button>
      </div>

      {resetSuccess && (
        <div className="p-2 bg-green-50 text-green-700 text-sm rounded border border-green-200">
          {resetSuccess}
        </div>
      )}

      {forgotPasswordStep === 0 && (
        <>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={resetEmail}
              onChange={(e) => {
                setResetEmail(e.target.value)
                setResetError('')
              }}
              placeholder="Enter your registered email"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent"
            />
          </div>
          <button
            onClick={handleForgotPassword}
            disabled={!resetEmail || isLoading}
            className="w-full px-4 py-2 bg-primary-blue text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isLoading ? 'Sending OTP...' : 'Send OTP'}
          </button>
        </>
      )}

      {forgotPasswordStep === 1 && (
        <>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Enter OTP
            </label>
            <input
              type="text"
              value={resetOtp}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, '').slice(0, 6)
                setResetOtp(value)
                setResetError('')
              }}
              placeholder="000000"
              maxLength={6}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent text-center text-lg tracking-widest"
            />
          </div>
          <button
            onClick={handleVerifyResetOtp}
            disabled={resetOtp.length !== 6 || isLoading}
            className="w-full px-4 py-2 bg-primary-blue text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isLoading ? 'Verifying...' : 'Verify OTP'}
          </button>
        </>
      )}

      {forgotPasswordStep === 2 && (
        <>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              New Password
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value)
                setResetError('')
              }}
              placeholder="Enter new password"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent"
            />
            <p className="text-xs text-gray-500 mt-1">
              Must be at least 8 characters with uppercase, lowercase, and number
            </p>
          </div>
          <button
            onClick={handleResetPassword}
            disabled={!newPassword || isLoading}
            className="w-full px-4 py-2 bg-primary-blue text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isLoading ? 'Resetting...' : 'Reset Password'}
          </button>
        </>
      )}

      {resetError && (
        <p className="text-xs text-accent-red mt-1">{resetError}</p>
      )}
    </div>
  )

  const resetForm = () => {
    setAuthStep(1)
    setEmail('')
    setPassword('')
    setOtp('')
    setOtpError('')
    setEmailError('')
    setPasswordError('')
    setConsentError('')
    setOtpSent(false)
    setPatientId(null)
    setMockOtp(null)
    setName('')
    setAge('')
    setGender('')
    setPhone('')
    setCity('')
    setIssues('')
    setNameError('')
  }

  const switchMode = (mode) => {
    setAuthMode(mode)
    resetForm()
  }

  const labelCls = 'mb-1.5 block text-[13px] font-medium text-ink'
  const inputCls = (hasError) =>
    `w-full min-h-[48px] rounded-control border bg-surface px-3 text-[16px] text-ink hover:border-muted ${
      hasError ? 'border-error' : 'border-line-input'
    }`
  const primaryBtn =
    'w-full min-h-[48px] rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text'
  const linkBtn = 'font-semibold text-primary hover:text-primary-hover'

  const isLogin = authMode === 'login'
  const isRegister = authMode === 'register'
  const Heading = isPage ? 'h1' : 'h2'
  const heading =
    authMode === 'forgot-password'
      ? 'Reset your password'
      : authStep === 2
        ? 'Check your email'
        : authStep === 3
          ? 'A few details about you'
          : isRegister
            ? 'Create your account'
            : 'Log in'

  const body = (
    <>
      <Heading className="text-[26px] font-bold leading-[1.2] text-ink">{heading}</Heading>

      <div className="mt-6">
        {authMode === 'forgot-password' ? (
          renderForgotPassword()
        ) : (
          <>
            {authStep === 1 && (
              <div>
                <form
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (isRegister) handleSendOTP()
                    else handleLogin()
                  }}
                  className="space-y-5"
                >
                  <div>
                    <label htmlFor="auth-email" className={labelCls}>
                      Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        setEmailError('')
                      }}
                      aria-invalid={!!emailError}
                      aria-describedby={emailError ? 'auth-email-error' : undefined}
                      className={inputCls(!!emailError)}
                    />
                    {emailError && (
                      <p id="auth-email-error" className="mt-1.5 text-[13px] text-error">
                        {emailError}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between">
                      <label htmlFor="auth-password" className={labelCls}>
                        Password
                      </label>
                      {isLogin && (
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('forgot-password')
                            setForgotPasswordStep(0)
                            setResetEmail(email) // Pre-fill email if available
                            setResetError('')
                            setResetSuccess('')
                          }}
                          className="mb-1.5 text-[13px] font-medium text-primary hover:text-primary-hover"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <input
                      id="auth-password"
                      type="password"
                      autoComplete={isLogin ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value)
                        setPasswordError('')
                      }}
                      aria-invalid={!!passwordError}
                      aria-describedby={passwordError ? 'auth-password-error' : isRegister ? 'auth-password-hint' : undefined}
                      className={inputCls(!!passwordError)}
                    />
                    {passwordError && (
                      <p id="auth-password-error" className="mt-1.5 text-[13px] text-error">
                        {passwordError}
                      </p>
                    )}
                    {isRegister && (
                      <p id="auth-password-hint" className="mt-1.5 text-[13px] text-muted">
                        At least 8 characters, with an uppercase letter, a lowercase letter and a number.
                      </p>
                    )}
                  </div>

                  {isRegister && (
                    <div>
                      <label className="flex min-h-[44px] items-start gap-3 text-[14px] leading-[1.5] text-body">
                        <input
                          type="checkbox"
                          checked={consent}
                          onChange={(e) => {
                            setConsent(e.target.checked)
                            setConsentError('')
                          }}
                          className="mt-1 h-4 w-4 shrink-0"
                          aria-describedby={consentError ? 'auth-consent-error' : undefined}
                        />
                        <span>
                          I agree to the{' '}
                          <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-primary underline">
                            Privacy Policy
                          </a>{' '}
                          and{' '}
                          <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer" className="text-primary underline">
                            Terms
                          </a>
                          , including how my health information is processed.
                        </span>
                      </label>
                      {consentError && (
                        <p id="auth-consent-error" className="mt-1 text-[13px] text-error">
                          {consentError}
                        </p>
                      )}
                    </div>
                  )}

                  <button type="submit" disabled={isLoading} className={primaryBtn}>
                    {isRegister ? (isLoading ? 'Sending code...' : 'Continue') : isLoading ? 'Logging in...' : 'Log in'}
                  </button>
                  {isRegister && (
                    <p className="-mt-2 text-center text-[13px] text-muted">We'll email you a one-time code to confirm your address.</p>
                  )}
                </form>

                <div className="my-6 flex items-center gap-3 text-[13px] text-muted" aria-hidden="true">
                  <span className="h-px flex-1 bg-line-strong" />
                  or
                  <span className="h-px flex-1 bg-line-strong" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isLoading}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  Continue with Google
                </button>

                <p className="mt-8 text-center text-[14px] text-body">
                  {isLogin ? (
                    <>
                      New to iRehabCare?{' '}
                      <button type="button" onClick={() => switchMode('register')} className={linkBtn}>
                        Create an account
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <button type="button" onClick={() => switchMode('login')} className={linkBtn}>
                        Log in
                      </button>
                    </>
                  )}
                </p>
                <p className="mt-3 text-center text-[14px] text-body">
                  Are you a doctor?{' '}
                  <a href="/auth" className={linkBtn}>
                    Log in as a doctor
                  </a>
                </p>
              </div>
            )}

              {authStep === 2 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Enter OTP
                    </label>
                    <input
                      type="text"
                      value={otp}
                      onChange={(e) => {
                        const value = e.target.value.replace(/\D/g, '').slice(0, 6)
                        setOtp(value)
                        setOtpError('')
                      }}
                      onPaste={(e) => {
                        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
                        setOtp(pasted)
                        setOtpError('')
                      }}
                      placeholder="000000"
                      maxLength={6}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent text-center text-lg tracking-widest"
                    />
                    {otpError && (
                      <p className="text-xs text-accent-red mt-1">{otpError}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <button
                      onClick={handleChangeEmail}
                      className="text-primary-blue hover:underline"
                    >
                      Change email
                    </button>
                    <button
                      onClick={handleResendOTP}
                      disabled={resendTimer > 0}
                      className="text-primary-blue hover:underline disabled:text-gray-400 disabled:cursor-not-allowed"
                    >
                      {resendTimer > 0 ? `Resend OTP (${resendTimer}s)` : 'Resend OTP'}
                    </button>
                  </div>
                  {mockOtp && (
                    <div className="p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-800">
                      <strong>Dev Mode:</strong> Use OTP: {mockOtp}
                    </div>
                  )}
                  <button
                    onClick={handleVerifyOTP}
                    disabled={otp.length !== 6 || isLoading}
                    className="w-full px-4 py-2 bg-primary-blue text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isLoading ? 'Verifying...' : 'Verify'}
                  </button>
                </div>
              )}

              {authStep === 3 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value)
                        setNameError('')
                      }}
                      placeholder="Enter your full name"
                      className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent ${nameError ? 'border-red-300' : 'border-gray-300'
                        }`}
                    />
                    {nameError && (
                      <p className="text-xs text-accent-red mt-1">{nameError}</p>
                    )}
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
                      state={state}
                      country={country}
                      usePatientToken
                      onSelect={({ name, state: cityState, country: cityCountry }) => {
                        setCity(name)
                        setState(cityState)
                        setCountry(cityCountry)
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      What issues are you facing?
                    </label>
                    <select
                      value={issues}
                      onChange={(e) => setIssues(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent"
                    >
                      <option value="">Select an option</option>
                      {issuesOptions.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-start gap-2 text-xs text-gray-600">
                    <input
                      type="checkbox"
                      checked={shareWithDoctors}
                      onChange={(e) => setShareWithDoctors(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      <strong>Optional.</strong> Let doctors whose profile I view see my name, phone number and the issue I selected, so they can contact me.
                      If unticked, doctors see only that a patient viewed their profile. You can change this any time in Settings.
                    </span>
                  </label>
                  <button
                    onClick={handleCompleteRegistration}
                    disabled={!name || !age || !gender || !phone || !city || isLoading || parseInt(age) < 0 || parseInt(age) > 120 || !isValidE164(phone)}
                    className="w-full px-4 py-2 bg-primary-blue text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isLoading ? 'Completing...' : 'Complete'}
                  </button>
                </div>
              )}
          </>
        )}
      </div>
    </>
  )

  // As a page: a plain card on the page. As a dialog: the same content over a dimmed screen, with a way out.
  if (isPage) {
    return <div className="w-full max-w-[440px] rounded-card border border-line bg-surface p-6 sm:p-8">{body}</div>
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-label={heading}>
      <div className="relative max-h-full w-full max-w-md overflow-y-auto rounded-dialog bg-surface p-6 shadow-elev-3 sm:p-8">
        <button
          type="button"
          onClick={closeAuthModal}
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-ink"
          aria-label="Close"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        {body}
      </div>
    </div>
  )
}
