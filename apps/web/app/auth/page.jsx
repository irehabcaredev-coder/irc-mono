'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useDoctorStore } from '@/store/useDoctorStore'
import { createDoctorAccount, verifyOTP, loginDoctor, forgotDoctorPassword, resetDoctorPassword } from '@/lib/doctorApi'
import { ApiError } from '@/lib/apiClient'
import Link from 'next/link'
import BrandWordmark from '@/components/BrandWordmark'
import { BRAND_NAME } from '@/lib/brand'

export default function AuthPage() {
  const router = useRouter()
  const setAuth = useDoctorStore((state) => state.setAuth)
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)

  const [mode, setMode] = useState('login') // 'login' | 'register' | 'forgot'
  const [resetSent, setResetSent] = useState(false)
  const [newPassword, setNewPassword] = useState('')

  // The doctors' landing page links here with ?mode=register so "Join as a doctor" opens the sign-up form
  // ...and Google sign-in sends people back with ?auth_error=consent_required when a new account did not accept the policy
  const [consentError, setConsentError] = useState('')
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('mode') === 'register') setMode('register')
    if (params.get('auth_error') === 'consent_required') {
      setMode('register')
      setConsentError('Please accept the Privacy Policy to create your account, then continue with Google again.')
    } else if (params.get('auth_error')) {
      setError('Google sign-in could not be completed. Please try again.')
    }
  }, [])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [otp, setOtp] = useState('')
  const [doctorId, setDoctorId] = useState(null)
  const [consent, setConsent] = useState(false) // Privacy Policy and Terms accepted
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!email || !email.includes('@')) {
      setError('Please enter a valid email address')
      return
    }

    if (!password) {
      setError('Please enter your password')
      return
    }

    setLoading(true)
    try {
      const result = await loginDoctor(email, password)
      if (result.success && result.data) {
        const { doctorId, token, email: doctorEmail, name, onboardingStep } = result.data

        // Store auth in Zustand
        setAuth(doctorEmail, 'email', doctorId, token, onboardingStep)

        // Also store token in localStorage (loginDoctor handles this, but ensure it's set)
        if (typeof window !== 'undefined' && token) {
          localStorage.setItem('doctor_token', token)
        }

        setSuccess('Login successful!')
        setTimeout(() => {
          // Route based on onboarding step
          const next = new URLSearchParams(window.location.search).get('next')
          const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : null
          if (onboardingStep === 'COMPLETE') {
            router.push(safeNext || '/dashboard')
          } else {
            router.push('/onboarding')
          }
        }, 500)
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.errorCode === 'INVALID_CREDENTIALS' || err.status === 401) {
          setError('Invalid email or password. Please try again.')
        } else {
          setError(err.message || 'Login failed. Please try again.')
        }
      } else {
        setError('Login failed. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleCreateAccount = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!email || !email.includes('@')) {
      setError('Please enter a valid email address')
      return
    }

    if (!password || password.length < 8) {
      setError('Password must be at least 8 characters long')
      return
    }

    if (!consent) {
      setConsentError('Please accept the Privacy Policy to create an account')
      return
    }

    // Validate password requirements
    const hasUpperCase = /[A-Z]/.test(password)
    const hasLowerCase = /[a-z]/.test(password)
    const hasNumber = /[0-9]/.test(password)

    if (!hasUpperCase || !hasLowerCase || !hasNumber) {
      setError('Password must contain at least one uppercase letter, one lowercase letter, and one number')
      return
    }

    setLoading(true)
    try {
      const result = await createDoctorAccount(email, password, consent)
      if (result.success && result.data) {
        setDoctorId(result.data.doctorId)
        setSuccess('Account created! Check your email for the verification code.')
        setOtpSent(true)
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setError('An account with this email already exists. Please sign in instead.')
        } else {
          setError(err.message || 'Failed to create account. Please try again.')
        }
      } else {
        setError('Failed to create account. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOTP = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!otp || otp.length !== 6) {
      setError('Please enter a 6-digit OTP')
      return
    }

    setLoading(true)
    try {
      const result = await verifyOTP(email, otp)
      if (result.success && result.data) {
        const { doctorId: verifiedDoctorId, token } = result.data

        // Store auth in Zustand — force EMAIL_VERIFIED for registration flow
        // so onboarding always starts at step 1 (Personal Information)
        setAuth(email, 'email', verifiedDoctorId, token, 'EMAIL_VERIFIED')

        // Also store token in localStorage (apiClient handles this, but ensure it's set)
        if (typeof window !== 'undefined' && token) {
          localStorage.setItem('doctor_token', token)
        }

        setSuccess('Email verified successfully!')

        setTimeout(() => {
          // Registration flow — always go to onboarding step 1
          router.push('/onboarding')
        }, 500)
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.errorCode === 'INVALID_OTP') {
          setError('Invalid verification code. Please check and try again.')
        } else if (err.errorCode === 'OTP_EXPIRED') {
          setError('Verification code has expired. Please create a new account to get a new code.')
        } else {
          setError(err.message || 'Verification failed. Please try again.')
        }
      } else {
        setError('Verification failed. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleSignIn = () => {
    setError('')
    if (mode === 'register' && !consent) {
      setConsentError('Please accept the Privacy Policy to create an account')
      return
    }
    // Redirect to backend Google OAuth endpoint using NEXT_PUBLIC_BASE_ENDPOINT
    const baseEndpoint = (process.env.NEXT_PUBLIC_BASE_ENDPOINT || 'http://localhost:3000').replace(/\/$/, '')
    window.location.href = `${baseEndpoint}/auth/google/doctor${consent ? '?consent=true' : ''}`
  }

  const handleRequestReset = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    if (!email || !email.includes('@')) {
      setError('Please enter a valid email address')
      return
    }
    setLoading(true)
    try {
      await forgotDoctorPassword(email)
      setResetSent(true)
      setSuccess('If an account exists for that email, a 6-digit reset code has been sent.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send reset code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    if (!otp || otp.length !== 6) {
      setError('Please enter the 6-digit code from your email')
      return
    }
    if (!newPassword || newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError('Password must be at least 8 characters with an uppercase letter, a lowercase letter, and a number')
      return
    }
    setLoading(true)
    try {
      await resetDoctorPassword(email, otp, newPassword)
      setMode('login')
      setResetSent(false)
      setOtp('')
      setNewPassword('')
      setPassword('')
      setSuccess('Password updated. You can log in with your new password now.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reset password. Please check the code and try again.')
    } finally {
      setLoading(false)
    }
  }

  const switchMode = (next) => {
    setMode(next)
    setOtpSent(false)
    setResetSent(false)
    setOtp('')
    setNewPassword('')
    if (next !== 'forgot') setEmail('')
    setPassword('')
    setDoctorId(null)
    setError('')
    setSuccess('')
    setConsentError('')
  }

  const isLogin = mode === 'login'
  const isForgot = mode === 'forgot'
  const inputCls = 'w-full min-h-[48px] rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted'
  const primaryBtn =
    'w-full min-h-[48px] rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text'
  const linkBtn = 'font-semibold text-primary hover:text-primary-hover'
  const heading = otpSent ? 'Check your email' : isForgot ? 'Reset your password' : isLogin ? 'Doctor log in' : `Join ${BRAND_NAME}`

  return (
    <div className="min-h-screen bg-page px-4 pb-16 pt-6 sm:px-6">
      <header className="mx-auto flex h-12 max-w-[1160px] items-center">
        <Link href="/" className="rounded-control" aria-label="iRehabCare home">
          <BrandWordmark size="lg" />
        </Link>
      </header>

      <main className="mx-auto mt-8 flex justify-center sm:mt-12">
        <div className="w-full max-w-[440px] rounded-card border border-line bg-surface p-6 sm:p-8">
          <h1 className="text-[26px] font-bold leading-[1.2] text-ink">{heading}</h1>
          {!otpSent && !isLogin && !isForgot && <p className="mt-2 text-[15px] text-body">Create your doctor account to get started.</p>}
          {isForgot && <p className="mt-2 text-[15px] text-body">{resetSent ? `Enter the 6-digit code sent to ${email} and choose a new password.` : 'Enter your account email and we will send a 6-digit reset code.'}</p>}

          {error && (
            <p role="alert" className="mt-5 rounded-control bg-error-light p-3 text-[14px] text-error">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="mt-5 rounded-control bg-success-light p-3 text-[14px] text-success-text">
              {success}
            </p>
          )}

          {isForgot ? (
            <form onSubmit={resetSent ? handleResetPassword : handleRequestReset} noValidate className="mt-6 space-y-5">
              <div>
                <label htmlFor="reset-email" className="mb-1.5 block text-[13px] font-medium text-ink">
                  Email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  disabled={resetSent}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`${inputCls} disabled:bg-subtle`}
                />
              </div>

              {resetSent && (
                <>
                  <div>
                    <label htmlFor="reset-otp" className="mb-1.5 block text-[13px] font-medium text-ink">
                      6-digit code
                    </label>
                    <input
                      id="reset-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      maxLength={6}
                      className={`${inputCls} text-center text-[22px] tracking-[0.35em] tabular`}
                    />
                  </div>
                  <div>
                    <label htmlFor="reset-password" className="mb-1.5 block text-[13px] font-medium text-ink">
                      New password
                    </label>
                    <input
                      id="reset-password"
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={inputCls}
                    />
                    <p className="mt-1.5 text-[13px] text-muted">
                      At least 8 characters, with an uppercase letter, a lowercase letter and a number.
                    </p>
                  </div>
                </>
              )}

              <button type="submit" disabled={loading} className={primaryBtn}>
                {loading ? (resetSent ? 'Updating password...' : 'Sending code...') : resetSent ? 'Update password' : 'Send reset code'}
              </button>

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="min-h-[44px] w-full text-[14px] font-semibold text-primary hover:text-primary-hover"
              >
                Back to log in
              </button>
            </form>
          ) : !otpSent ? (
            <div className="mt-6">
              <form onSubmit={isLogin ? handleLogin : handleCreateAccount} noValidate className="space-y-5">
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-[13px] font-medium text-ink">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor="password" className="block text-[13px] font-medium text-ink">
                      Password
                    </label>
                    {isLogin && (
                      <button type="button" onClick={() => switchMode('forgot')} className="text-[13px] font-semibold text-primary hover:text-primary-hover">
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    id="password"
                    type="password"
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-describedby={!isLogin ? 'password-hint' : undefined}
                    className={inputCls}
                  />
                  {!isLogin && (
                    <p id="password-hint" className="mt-1.5 text-[13px] text-muted">
                      At least 8 characters, with an uppercase letter, a lowercase letter and a number.
                    </p>
                  )}
                </div>

                {!isLogin && (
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
                        aria-describedby={consentError ? 'consent-error' : undefined}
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
                        , including how my professional details are processed and shown to patients.
                      </span>
                    </label>
                    {consentError && (
                      <p id="consent-error" className="mt-1 text-[13px] text-error">
                        {consentError}
                      </p>
                    )}
                  </div>
                )}

                <button type="submit" disabled={loading} className={primaryBtn}>
                  {loading ? (isLogin ? 'Logging in...' : 'Creating account...') : isLogin ? 'Log in' : 'Create account'}
                </button>
                {!isLogin && <p className="-mt-2 text-center text-[13px] text-muted">We'll email you a one-time code to confirm your address.</p>}
              </form>

              <div className="my-6 flex items-center gap-3 text-[13px] text-muted" aria-hidden="true">
                <span className="h-px flex-1 bg-line-strong" />
                or
                <span className="h-px flex-1 bg-line-strong" />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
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
                    New to {BRAND_NAME}?{' '}
                    <button type="button" onClick={() => switchMode('register')} className={linkBtn}>
                      Create a doctor account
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
                Are you a patient?{' '}
                <Link href="/login" className={linkBtn}>
                  Log in as a patient
                </Link>
              </p>
            </div>
          ) : (
            <form onSubmit={handleVerifyOTP} noValidate className="mt-6 space-y-5">
              <div>
                <label htmlFor="otp" className="mb-1.5 block text-[13px] font-medium text-ink">
                  Enter the 6-digit code
                </label>
                <input
                  id="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  maxLength={6}
                  aria-describedby="otp-hint"
                  className={`${inputCls} text-center text-[24px] tracking-[0.4em] tabular`}
                />
                <p id="otp-hint" className="mt-1.5 text-[13px] text-muted">
                  We sent a code to {email}.
                </p>
              </div>

              <button type="submit" disabled={loading} className={primaryBtn}>
                {loading ? 'Verifying...' : 'Verify and continue'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setOtpSent(false)
                  setOtp('')
                  setDoctorId(null)
                  setError('')
                  setSuccess('')
                }}
                className="min-h-[44px] w-full text-[14px] font-semibold text-primary hover:text-primary-hover"
              >
                Use a different email
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}
