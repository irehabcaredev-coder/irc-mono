'use client'

import { useState } from 'react'
import { ApiError } from '@/lib/apiClient'
import { requestPasswordReset, checkResetCode, setNewPassword } from '@/lib/recoveryApi'
import { passwordProblem, PASSWORD_HINT } from '@/lib/passwordRule.mjs'
import PasswordInput from '@/components/ui/PasswordInput'
import BusyLabel from '@/components/ui/BusyLabel'

const labelCls = 'mb-1.5 block text-[13px] font-medium text-ink'
const inputCls = 'w-full min-h-[48px] rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted'
const primaryBtn =
  'w-full min-h-[48px] rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text'
const linkBtn = 'font-semibold text-primary hover:text-primary-hover'

/**
 * The three steps of a password reset (email, code, new password), shared by the patient and the doctor login pages.
 * `onDone(email)` runs after the password was changed; `onBack()` returns to the login form.
 */
export default function ForgotPasswordFlow({ initialEmail = '', onBack, onDone }) {
  const [step, setStep] = useState(0) // 0 email, 1 code, 2 new password
  const [email, setEmail] = useState(initialEmail)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  const fail = (e, fallback) => {
    setError(e instanceof ApiError && e.message ? e.message : fallback)
    return e instanceof ApiError ? e.errorCode : null
  }

  const sendCode = async () => {
    if (!email || !email.includes('@')) return setError('Please enter a valid email address')
    setError('')
    setBusy(true)
    try {
      await requestPasswordReset(email)
      setCode('')
      setStep(1)
      setInfo('If that email has an account, we have sent a 6-digit code to it.')
    } catch (e) {
      fail(e, 'We could not send the code. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const checkCode = async () => {
    if (code.length !== 6) return
    setError('')
    setBusy(true)
    try {
      await checkResetCode(email, code)
      setInfo('Code accepted. Choose your new password.')
      setStep(2)
    } catch (e) {
      const reason = fail(e, 'That code did not work. Please try again.')
      // Five wrong tries cancel the code: send them back to ask for a new one
      if (reason === 'TOO_MANY_ATTEMPTS') {
        setStep(0)
        setCode('')
        setInfo('')
      }
    } finally {
      setBusy(false)
    }
  }

  const savePassword = async () => {
    const problem = passwordProblem(password)
    if (problem) return setError(problem)
    setError('')
    setBusy(true)
    try {
      await setNewPassword(email, code, password)
      onDone?.(email)
    } catch (e) {
      const reason = fail(e, 'We could not change the password. Please try again.')
      if (reason === 'TOO_MANY_ATTEMPTS' || reason === 'INVALID_OTP') {
        setStep(0)
        setCode('')
        setPassword('')
        setInfo('')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      {info && (
        <p role="status" className="rounded-control bg-success-light p-3 text-[14px] text-success-text">
          {info}
        </p>
      )}

      {step === 0 && (
        <form
          noValidate
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            if (!busy) sendCode()
          }}
        >
          <div>
            <label htmlFor="reset-email" className={labelCls}>
              Email
            </label>
            <input
              autoFocus
              id="reset-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setError('')
              }}
              className={inputCls}
            />
            <p className="mt-1.5 text-[13px] text-muted">We will email you a code to reset your password.</p>
          </div>
          <button type="submit" disabled={!email || busy} className={primaryBtn}>
            {busy ? <BusyLabel>Sending...</BusyLabel> : 'Send code'}
          </button>
          {/* Left the page to read the email and came back: the code is still good for 10 minutes */}
          <p className="text-center text-[14px] text-body">
            Already have a code?{' '}
            <button
              type="button"
              disabled={!email.includes('@') || busy}
              onClick={() => {
                setError('')
                setInfo('')
                setStep(1)
              }}
              className={`${linkBtn} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              Enter it
            </button>
          </p>
        </form>
      )}

      {step === 1 && (
        <form
          noValidate
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            if (!busy) checkCode()
          }}
        >
          <div>
            <label htmlFor="reset-otp" className={labelCls}>
              Enter the 6-digit code
            </label>
            <input
              autoFocus
              id="reset-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                setError('')
              }}
              maxLength={6}
              className={`${inputCls} text-center text-[24px] tracking-[0.4em] tabular`}
            />
            <p className="mt-1.5 text-[13px] text-muted">
              The code works for 10 minutes. It is cancelled after 5 wrong tries.{' '}
              <button type="button" onClick={sendCode} disabled={busy} className={linkBtn}>
                Send a new code
              </button>
            </p>
          </div>
          <button type="submit" disabled={code.length !== 6 || busy} className={primaryBtn}>
            {busy ? <BusyLabel>Checking...</BusyLabel> : 'Continue'}
          </button>
        </form>
      )}

      {step === 2 && (
        <form
          noValidate
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            if (!busy) savePassword()
          }}
        >
          <div>
            <label htmlFor="reset-password" className={labelCls}>
              New password
            </label>
            <PasswordInput
              autoFocus
              id="reset-password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setError('')
              }}
              aria-describedby="reset-password-hint"
              className={inputCls}
            />
            <p id="reset-password-hint" className="mt-1.5 text-[13px] text-muted">
              {PASSWORD_HINT} Anyone signed in with the old password will be signed out.
            </p>
          </div>
          <button type="submit" disabled={!password || busy} className={primaryBtn}>
            {busy ? <BusyLabel>Saving...</BusyLabel> : 'Reset password'}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-[14px] text-error">
          {error}
        </p>
      )}

      <p className="text-center text-[14px]">
        <button type="button" onClick={onBack} className={linkBtn}>
          Back to log in
        </button>
      </p>
    </div>
  )
}
