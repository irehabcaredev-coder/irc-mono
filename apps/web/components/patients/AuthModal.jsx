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

export default function AuthModal() {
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

  if (!authModalOpen) return null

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
      setEmailError('Please accept the Privacy Policy to create an account')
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
            disabled={!resetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim()) || isLoading}
            className="w-full px-4 py-2.5 bg-primary-blue text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[1px] p-4">
      <div className="bg-white border border-gray-200 rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          {authMode === 'forgot-password' ? (
            <h2 className="text-lg font-semibold text-gray-900">Forgot Password</h2>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setAuthMode('login')
                  setAuthStep(1)
                  setEmail('')
                  setPassword('')
                  setOtp('')
                  setOtpError('')
                  setEmailError('')
                  setPasswordError('')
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
                }}
                className={`px-3 py-1 text-sm font-medium ${authMode === 'login'
                  ? 'text-primary-blue border-b-2 border-primary-blue'
                  : 'text-gray-600 hover:text-gray-900'
                  }`}
              >
                Log in
              </button>
              <button
                onClick={() => {
                  setAuthMode('register')
                  setAuthStep(1)
                  setEmail('')
                  setPassword('')
                  setOtp('')
                  setOtpError('')
                  setEmailError('')
                  setPasswordError('')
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
                }}
                className={`px-3 py-1 text-sm font-medium ${authMode === 'register'
                  ? 'text-primary-blue border-b-2 border-primary-blue'
                  : 'text-gray-600 hover:text-gray-900'
                  }`}
              >
                Register
              </button>
            </div>
          )}
          <button
            onClick={closeAuthModal}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {authMode === 'forgot-password' ? (
            renderForgotPassword()
          ) : (
            <>
              {authStep === 1 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        setEmailError('')
                      }}
                      placeholder="Enter your email"
                      className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent ${emailError ? 'border-red-300' : 'border-gray-300'
                        }`}
                    />
                    {emailError && (
                      <p className="text-xs text-accent-red mt-1">{emailError}</p>
                    )}
                  </div>
                  {authMode === 'register' && (
                    <>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Password
                        </label>
                        <input
                          type="password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value)
                            setPasswordError('')
                          }}
                          placeholder="Enter your password"
                          className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent ${passwordError ? 'border-red-300' : 'border-gray-300'
                            }`}
                        />
                        {passwordError && (
                          <p className="text-xs text-accent-red mt-1">{passwordError}</p>
                        )}
                        <p className="text-xs text-gray-500 mt-1">
                          Must be at least 8 characters with uppercase, lowercase, and number
                        </p>
                      </div>
                      <p className="text-xs text-gray-500">
                        We'll send a one-time password to your email.
                      </p>
                      <button
                        onClick={handleSendOTP}
                        disabled={!email || !email.includes('@') || !password || !consent || isLoading}
                        className="w-full px-4 py-2.5 bg-primary-blue text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {isLoading ? 'Sending...' : 'Send OTP'}
                      </button>
                    </>
                  )}
                  {authMode === 'login' && (
                    <>
                      <div>
                        <div className="flex justify-between mb-1">
                          <label className="block text-sm font-medium text-gray-700">
                            Password
                          </label>
                          <button
                            onClick={() => {
                              setAuthMode('forgot-password')
                              setForgotPasswordStep(0)
                              setResetEmail(email) // Pre-fill email if available
                              setResetError('')
                              setResetSuccess('')
                            }}
                            className="text-xs text-primary-blue hover:underline"
                          >
                            Forgot password?
                          </button>
                        </div>
                        <input
                          type="password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value)
                            setPasswordError('')
                          }}
                          placeholder="Enter your password"
                          className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-blue focus:border-transparent ${passwordError ? 'border-red-300' : 'border-gray-300'
                            }`}
                        />
                        {passwordError && (
                          <p className="text-xs text-accent-red mt-1">{passwordError}</p>
                        )}
                      </div>
                      <button
                        onClick={handleLogin}
                        disabled={!email || !email.includes('@') || !password || isLoading}
                        className="w-full px-4 py-2 bg-primary-blue text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {isLoading ? 'Logging in...' : 'Log in'}
                      </button>
                    </>
                  )}

                  <label className="mt-4 flex items-start gap-2 text-xs text-gray-600">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => { setConsent(e.target.checked); setEmailError('') }}
                      className="mt-0.5"
                    />
                    <span>
                      I have read and agree to the{' '}
                      <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-primary-blue underline">Privacy Policy</a>
                      {' '}and{' '}
                      <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer" className="text-primary-blue underline">Terms</a>
                      , including how my health information is processed. Needed to create an account.
                    </span>
                  </label>

                  <div className="mt-4">
                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-gray-300"></div>
                      </div>
                      <div className="relative flex justify-center text-sm">
                        <span className="px-2 bg-white text-gray-500">Or continue with</span>
                      </div>
                    </div>

                    <button
                      onClick={handleGoogleSignIn}
                      disabled={isLoading || (authMode === 'register' && !consent)}
                      className="mt-4 w-full flex items-center justify-center px-4 py-2 border border-gray-300 rounded-md font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                      Sign in with Google
                    </button>
                  </div>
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

          <div className="mt-6 pt-4 border-t border-gray-100 text-center">
            <p className="text-xs text-gray-500">
              Are you a doctor?{' '}
              <a href="/auth" className="text-primary-blue font-medium hover:underline">
                Login here
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

