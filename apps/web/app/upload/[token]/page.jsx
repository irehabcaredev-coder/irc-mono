'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Camera, Check, FileText } from 'lucide-react'
import BrandWordmark from '@/components/BrandWordmark'
import { ACCEPT, checkFile, prepareFile, sizeText } from '@/lib/imageCompress'
import { getUploadSession, uploadToSession } from '@/lib/fileApi'

const primary =
  'flex min-h-[48px] w-full items-center justify-center gap-2 rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text'
const secondary =
  'flex min-h-[48px] w-full items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle disabled:opacity-60'

/**
 * Where the QR code leads. The phone must be signed in as the person who started the upload. Which account that is
 * is for the server to say: it answers "belongs to another account" if this phone is signed in as someone else.
 */
export default function UploadFromPhonePage() {
  const { token } = useParams()
  const [state, setState] = useState('checking') // checking | signedOut | wrongAccount | expired | ready
  const [asPatient, setAsPatient] = useState(true)
  const [info, setInfo] = useState(null)
  const [sent, setSent] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const cameraRef = useRef(null)
  const fileRef = useRef(null)

  const back = `/upload/${token}`

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const candidates = []
      if (localStorage.getItem('patient_token')) candidates.push(true)
      if (localStorage.getItem('doctor_token')) candidates.push(false)
      if (!candidates.length) return setState('signedOut')

      let sawMismatch = false
      for (const patient of candidates) {
        try {
          const res = await getUploadSession(token, { asPatient: patient })
          if (cancelled) return
          setAsPatient(patient)
          setInfo(res.data)
          return setState('ready')
        } catch (err) {
          if (err.status === 403) sawMismatch = true
          else if (err.status === 404) return !cancelled && setState('expired')
        }
      }
      if (!cancelled) setState(sawMismatch ? 'wrongAccount' : 'signedOut')
    })()
    return () => {
      cancelled = true
    }
  }, [token])

  const signOutAndGo = (path) => {
    ;['patient_token', 'patient_id', 'doctor_token'].forEach((k) => localStorage.removeItem(k))
    window.location.assign(path)
  }

  const handle = async (e) => {
    const picked = Array.from(e.target.files || [])
    e.target.value = ''
    if (!picked.length) return
    setError('')
    setBusy(true)
    try {
      for (const file of picked) {
        const problem = checkFile(file)
        if (problem) throw new Error(problem)
        const ready = await prepareFile(file)
        const res = await uploadToSession(token, ready, { asPatient })
        setSent((s) => [...s, res.data])
      }
    } catch (err) {
      setError(err.message || 'Could not upload the file. Please try again.')
      if (err.status === 404) setState('expired')
    } finally {
      setBusy(false)
    }
  }

  const card = (children) => (
    <div className="min-h-screen bg-page px-4 pb-16 pt-6 sm:px-6">
      <header className="mx-auto flex h-12 max-w-[1160px] items-center">
        <Link href="/" className="rounded-control" aria-label="iRehabCare home">
          <BrandWordmark size="lg" />
        </Link>
      </header>
      <main className="mx-auto mt-6 flex justify-center">
        <div className="w-full max-w-[440px] rounded-card border border-line bg-surface p-6 sm:p-8">{children}</div>
      </main>
    </div>
  )

  if (state === 'checking') return card(<p className="text-[15px] text-body">Checking the link...</p>)

  if (state === 'expired')
    return card(
      <>
        <h1 className="text-[24px] font-bold leading-[1.2] text-ink">This link has expired</h1>
        <p className="mt-2 text-[15px] leading-[1.55] text-body">Go back to the other screen and choose Use your phone again to get a new code.</p>
      </>,
    )

  if (state === 'signedOut')
    return card(
      <>
        <h1 className="text-[24px] font-bold leading-[1.2] text-ink">Log in to continue</h1>
        <p className="mt-2 text-[15px] leading-[1.55] text-body">Log in on this phone to the same account you are using on the other screen.</p>
        <div className="mt-6 space-y-3">
          <Link href={`/login?next=${encodeURIComponent(back)}`} className={primary}>
            Log in as a patient
          </Link>
          <Link href={`/auth?next=${encodeURIComponent(back)}`} className={secondary}>
            Log in as a specialist
          </Link>
        </div>
      </>,
    )

  if (state === 'wrongAccount')
    return card(
      <>
        <h1 className="text-[24px] font-bold leading-[1.2] text-ink">This link belongs to another account</h1>
        <p className="mt-2 text-[15px] leading-[1.55] text-body">This phone is signed in as someone else. Switch to the account you started the upload from.</p>
        <div className="mt-6 space-y-3">
          <button type="button" onClick={() => signOutAndGo(`/login?next=${encodeURIComponent(back)}`)} className={primary}>
            Switch account (patient)
          </button>
          <button type="button" onClick={() => signOutAndGo(`/auth?next=${encodeURIComponent(back)}`)} className={secondary}>
            Switch account (specialist)
          </button>
        </div>
      </>,
    )

  return card(
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={handle} />
      <input ref={fileRef} type="file" accept={ACCEPT} multiple className="sr-only" tabIndex={-1} onChange={handle} />

      <h1 className="text-[24px] font-bold leading-[1.2] text-ink">Upload for {info?.otherName}</h1>
      <p className="mt-2 text-[15px] leading-[1.55] text-body">Take a photo of a report, or choose a file from this phone. It appears on the other screen straight away.</p>

      <div className="mt-6 space-y-3">
        <button type="button" onClick={() => cameraRef.current?.click()} disabled={busy} className={primary}>
          <Camera className="h-5 w-5" aria-hidden="true" />
          Take a photo
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className={secondary}>
          <FileText className="h-5 w-5" aria-hidden="true" />
          Choose a file
        </button>
      </div>
      <p className="mt-3 text-[13px] text-muted">PDF, JPG, PNG or iPhone photos, up to 30 MB. Photos are made smaller before they are sent.</p>

      {busy && (
        <p role="status" className="mt-4 text-[14px] text-body">
          Uploading...
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-[14px] text-error">
          {error}
        </p>
      )}

      {sent.length > 0 && (
        <ul className="mt-5 space-y-2" aria-label="Uploaded from this phone">
          {sent.map((f) => (
            <li key={f.id} className="flex items-center gap-2 rounded-control bg-success-light px-3 py-2 text-[14px] text-success-text">
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span className="tabular">{sizeText(f.sizeBytes)}</span>
            </li>
          ))}
        </ul>
      )}
    </>,
  )
}
