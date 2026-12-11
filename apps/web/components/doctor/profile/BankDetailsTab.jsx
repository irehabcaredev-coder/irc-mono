'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Landmark, ShieldCheck } from 'lucide-react'
import { fetchBank, removeBank, requestBankCode, saveBank, unlockBank } from '@/lib/doctorApi'
import { countryOf } from '@/lib/countryConfig'
import SelectMenu from '@/components/ui/SelectMenu'
import { errCls, fieldCls, labelCls } from '@/components/doctor/profile/SectionCard'
import PasswordInput from '@/components/ui/PasswordInput'
import BusyLabel from '@/components/ui/BusyLabel'

const primaryBtn = 'min-h-[48px] rounded-control bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text'
const secondaryBtn = 'min-h-[48px] rounded-control border border-line-strong bg-surface px-5 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle'

const abaOk = (n) => {
  if (!/^\d{9}$/.test(n)) return false
  const d = n.split('').map(Number)
  return (3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8])) % 10 === 0
}

/**
 * Where the doctor is paid. Entirely optional: registration never asks for it, and nothing else on iRehabCare depends
 * on it. It is only needed before a payout. Seeing or changing it means proving who you are again first.
 */
export default function BankDetailsTab() {
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['doctorBank'], queryFn: fetchBank, select: (r) => r?.data })
  const [mode, setMode] = useState('view') // 'view' | 'confirm' | 'form'
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [form, setForm] = useState({ holderName: '', accountNumber: '', confirmAccount: '', bankCode: '', accountType: '' })

  if (isLoading || !data) return <div className="h-40 animate-pulse rounded-card border border-line bg-subtle" aria-busy="true" aria-label="Loading" />

  const cfg = countryOf(data.country)
  const usa = data.country === 'USA'
  const byPassword = data.unlockWith === 'password'
  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }))
    setError('')
  }
  const reload = () => queryClient.invalidateQueries({ queryKey: ['doctorBank'] })

  const startChange = () => {
    setSaved('')
    setError('')
    setPassword('')
    setCode('')
    setCodeSent(false)
    setMode('confirm')
  }

  const sendCode = async () => {
    setBusy(true)
    setError('')
    try {
      await requestBankCode()
      setCodeSent(true)
    } catch (e) {
      setError(e.message || 'Could not send the code')
    } finally {
      setBusy(false)
    }
  }

  const confirm = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await unlockBank(byPassword ? { password } : { code })
      setToken(res.data.token)
      setPassword('')
      setCode('')
      setForm({ holderName: data.account?.holderName || '', accountNumber: '', confirmAccount: '', bankCode: data.account?.bankCode || '', accountType: data.account?.accountType || '' })
      setMode('form')
    } catch (err) {
      setError(err.message || 'Could not confirm it is you')
    } finally {
      setBusy(false)
    }
  }

  const check = () => {
    if (form.holderName.trim().length < 2) return 'Enter the name on the account'
    if (!/^\d+$/.test(form.accountNumber)) return 'The account number can only have digits'
    if (usa ? !/^\d{4,17}$/.test(form.accountNumber) : !/^\d{9,18}$/.test(form.accountNumber)) return `The account number is ${cfg.bank.accountHint}`
    if (form.accountNumber !== form.confirmAccount) return 'The two account numbers do not match'
    if (usa) {
      if (!abaOk(form.bankCode)) return 'That routing number does not look right. Check each digit.'
      if (!form.accountType) return 'Choose checking or savings'
    } else if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(form.bankCode.toUpperCase())) {
      return 'Enter a valid IFSC code, such as HDFC0001234'
    }
    return ''
  }

  const submit = async (e) => {
    e.preventDefault()
    const problem = check()
    if (problem) return setError(problem)
    setBusy(true)
    setError('')
    try {
      await saveBank({ holderName: form.holderName.trim(), accountNumber: form.accountNumber, bankCode: usa ? form.bankCode : form.bankCode.toUpperCase(), ...(usa ? { accountType: form.accountType } : {}) }, token)
      await reload()
      setMode('view')
      setSaved('Bank details saved.')
    } catch (err) {
      setError(err.message || 'Could not save. Please try again.')
      if (err.status === 403) setMode('confirm') // the confirmation expired
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!confirm_remove()) return
    setBusy(true)
    setError('')
    try {
      await removeBank(token)
      await reload()
      setMode('view')
      setSaved('Bank details removed.')
    } catch (err) {
      setError(err.message || 'Could not remove them')
    } finally {
      setBusy(false)
    }
  }
  const confirm_remove = () => window.confirm('Remove your bank details? You can add them again later.')

  return (
    <section aria-labelledby="bank-title" className="rounded-card border border-line bg-surface p-4 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary" aria-hidden="true">
          <Landmark className="h-5 w-5" />
        </span>
        <div>
          <h2 id="bank-title" className="text-[18px] font-semibold text-ink">
            Bank details
          </h2>
          <p className="mt-0.5 text-[14px] leading-[1.5] text-body">Optional. You only need these before you receive a payout, so you can register and use your profile without them.</p>
        </div>
      </div>

      {saved && (
        <p role="status" className="mt-4 rounded-control bg-success-light p-3 text-[14px] text-success-text">
          {saved}
        </p>
      )}

      {mode === 'view' && (
        <div className="mt-5">
          {data.configured ? (
            <>
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-[13px] font-semibold uppercase tracking-wide text-muted">Name on the account</dt>
                  <dd className="mt-0.5 text-[15px] text-ink">{data.account.holderName}</dd>
                </div>
                <div>
                  <dt className="text-[13px] font-semibold uppercase tracking-wide text-muted">Account number</dt>
                  <dd className="mt-0.5 text-[15px] text-ink tabular">•••• {data.account.accountLast4}</dd>
                </div>
                <div>
                  <dt className="text-[13px] font-semibold uppercase tracking-wide text-muted">{cfg.bank.codeLabel}</dt>
                  <dd className="mt-0.5 text-[15px] text-ink tabular">{data.account.bankCode}</dd>
                </div>
                {usa && data.account.accountType && (
                  <div>
                    <dt className="text-[13px] font-semibold uppercase tracking-wide text-muted">Account type</dt>
                    <dd className="mt-0.5 text-[15px] text-ink">{data.account.accountType === 'CHECKING' ? 'Checking' : 'Savings'}</dd>
                  </div>
                )}
              </dl>
              <div className="mt-5 flex flex-wrap gap-2">
                <button type="button" onClick={startChange} className={primaryBtn}>
                  Update bank details
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-[15px] leading-[1.55] text-body">No bank details added yet.</p>
              <button type="button" onClick={startChange} className={`${primaryBtn} mt-4`}>
                Add bank details
              </button>
            </>
          )}
        </div>
      )}

      {mode === 'confirm' && (
        <form onSubmit={confirm} noValidate className="mt-5 max-w-sm space-y-4">
          <p className="flex items-start gap-2 text-[14px] leading-[1.5] text-body">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
            {byPassword ? 'To protect your account, enter your password again to continue.' : 'To protect your account, we will email you a code to continue.'}
          </p>
          {byPassword ? (
            <div>
              <label htmlFor="bank-password" className={labelCls}>
                Your password
              </label>
              <PasswordInput id="bank-password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError('') }} className={fieldCls} />
            </div>
          ) : codeSent ? (
            <div>
              <label htmlFor="bank-code" className={labelCls}>
                6-digit code from your email
              </label>
              <input id="bank-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setError('') }} className={fieldCls} />
            </div>
          ) : (
            <button type="button" onClick={sendCode} disabled={busy} className={secondaryBtn}>
              {busy ? <BusyLabel>Sending...</BusyLabel> : 'Email me a code'}
            </button>
          )}
          {error && (
            <p role="alert" className="text-[14px] text-error">
              {error}
            </p>
          )}
          {(byPassword || codeSent) && (
            <div className="flex gap-2">
              <button type="submit" disabled={busy || (byPassword ? !password : code.length !== 6)} className={primaryBtn}>
                {busy ? 'Checking...' : 'Continue'}
              </button>
              <button type="button" onClick={() => setMode('view')} className={secondaryBtn}>
                Cancel
              </button>
            </div>
          )}
          {!byPassword && !codeSent && (
            <button type="button" onClick={() => setMode('view')} className="text-[14px] font-semibold text-primary">
              Cancel
            </button>
          )}
        </form>
      )}

      {mode === 'form' && (
        <form onSubmit={submit} noValidate className="mt-5 max-w-md space-y-5">
          <div>
            <label htmlFor="bank-holder" className={labelCls}>
              Name on the account
            </label>
            <input id="bank-holder" value={form.holderName} onChange={(e) => set({ holderName: e.target.value })} autoComplete="off" className={fieldCls} />
            <p className="mt-1.5 text-[13px] text-muted">Exactly as it appears at your bank.</p>
          </div>
          <div>
            <label htmlFor="bank-code-field" className={labelCls}>
              {cfg.bank.codeLabel}
            </label>
            <input id="bank-code-field" value={form.bankCode} onChange={(e) => set({ bankCode: usa ? e.target.value.replace(/\D/g, '').slice(0, 9) : e.target.value.toUpperCase().slice(0, 11) })} autoComplete="off" inputMode={usa ? 'numeric' : 'text'} className={fieldCls} />
            <p className="mt-1.5 text-[13px] text-muted">{cfg.bank.codeHint}</p>
          </div>
          <div>
            <label htmlFor="bank-account" className={labelCls}>
              Account number
            </label>
            <input id="bank-account" value={form.accountNumber} onChange={(e) => set({ accountNumber: e.target.value.replace(/\D/g, '') })} autoComplete="off" inputMode="numeric" className={fieldCls} />
            <p className="mt-1.5 text-[13px] text-muted">{cfg.bank.accountHint}</p>
          </div>
          <div>
            <label htmlFor="bank-account2" className={labelCls}>
              Enter the account number again
            </label>
            <input id="bank-account2" value={form.confirmAccount} onChange={(e) => set({ confirmAccount: e.target.value.replace(/\D/g, '') })} onPaste={(e) => e.preventDefault()} autoComplete="off" inputMode="numeric" className={fieldCls} />
            <p className="mt-1.5 text-[13px] text-muted">Typed, not pasted, to avoid a mistake.</p>
          </div>
          {usa && (
            <div>
              <label htmlFor="bank-type" className={labelCls}>
                Account type
              </label>
              <SelectMenu id="bank-type" value={form.accountType} onChange={(v) => set({ accountType: v })} placeholder="Select" options={[{ value: 'CHECKING', label: 'Checking' }, { value: 'SAVINGS', label: 'Savings' }]} />
            </div>
          )}
          {error && (
            <p role="alert" className={errCls.replace('mt-1.5', '')}>
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className={primaryBtn}>
              {busy ? <BusyLabel>Saving...</BusyLabel> : 'Save bank details'}
            </button>
            <button type="button" onClick={() => setMode('view')} disabled={busy} className={secondaryBtn}>
              Cancel
            </button>
            {data.configured && (
              <button type="button" onClick={remove} disabled={busy} className="min-h-[48px] rounded-control px-4 text-[14px] font-semibold text-error hover:bg-error-light">
                Remove
              </button>
            )}
          </div>
          <p className="text-[13px] leading-[1.5] text-muted">Your account number is stored encrypted, and only the last four digits are ever shown.</p>
        </form>
      )}
    </section>
  )
}
