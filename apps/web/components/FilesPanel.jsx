'use client'

import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Camera, FileText, Smartphone, Trash2 } from 'lucide-react'
import QRCode from 'qrcode'
import { ACCEPT, checkFile, prepareFile, sizeText } from '@/lib/imageCompress'
import { closeUploadSession, createUploadSession, deleteFile, getFileLink, listFiles, uploadFile } from '@/lib/fileApi'
import { ApiError } from '@/lib/apiClient'

const button =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60'

const when = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/**
 * The files shared in one thread, and the three ways to add one: take a photo, choose a file, or scan a QR code with
 * another device (for a laptop that has no camera, or where the file is on the phone).
 */
export default function FilesPanel({ otherId, asPatient, appointmentId, onUploaded }) {
  const queryClient = useQueryClient()
  const key = ['threadFiles', asPatient ? 'patient' : 'doctor', otherId, appointmentId || 'all']
  const cameraRef = useRef(null)
  const fileRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [touch, setTouch] = useState(false)
  const [qr, setQr] = useState(null) // { token, image, expiresAt }

  useEffect(() => {
    setTouch(window.matchMedia('(pointer: coarse)').matches)
  }, [])

  const { data: files = [], isLoading } = useQuery({
    queryKey: key,
    queryFn: () => listFiles(otherId, { asPatient, appointmentId }),
    select: (r) => r?.data || [],
    // While the QR code is up, look for files arriving from the phone
    refetchInterval: qr ? 3000 : false,
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: key })

  const handle = async (e) => {
    const picked = Array.from(e.target.files || [])
    e.target.value = '' // so choosing the same file again still works
    if (!picked.length) return
    setError('')
    setBusy(true)
    try {
      for (const file of picked) {
        const problem = checkFile(file)
        if (problem) throw new Error(problem)
        await uploadFile(otherId, await prepareFile(file), { asPatient, appointmentId })
      }
      await refresh()
      onUploaded?.()
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : 'Could not upload the file. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const open = async (file) => {
    setError('')
    try {
      const res = await getFileLink(file.id, { asPatient })
      window.open(res.data.url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setError(err.message || 'Could not open the file')
    }
  }

  const remove = async (file) => {
    if (!confirm(`Remove ${file.name}?`)) return
    setError('')
    try {
      await deleteFile(file.id, { asPatient })
      await refresh()
    } catch (err) {
      setError(err.message || 'Could not remove the file')
    }
  }

  const startPhoneUpload = async () => {
    setError('')
    try {
      const res = await createUploadSession(otherId, { asPatient, appointmentId })
      const { token, expiresAt } = res.data
      const image = await QRCode.toDataURL(`${window.location.origin}/upload/${token}`, { margin: 1, width: 220 })
      setQr({ token, image, expiresAt })
    } catch (err) {
      setError(err.message || 'Could not start the phone upload')
    }
  }

  const stopPhoneUpload = async () => {
    const current = qr
    setQr(null)
    if (current) await closeUploadSession(current.token, { asPatient }).catch(() => undefined)
    refresh()
  }

  // Closing the panel while the link is live ends it
  useEffect(
    () => () => {
      if (qr) closeUploadSession(qr.token, { asPatient }).catch(() => undefined)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [qr?.token],
  )

  return (
    <div>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={handle} />
      <input ref={fileRef} type="file" accept={ACCEPT} multiple className="sr-only" tabIndex={-1} onChange={handle} />

      <div className="flex flex-wrap gap-2">
        {touch && (
          <button type="button" onClick={() => cameraRef.current?.click()} disabled={busy} className={button}>
            <Camera className="h-4 w-4" aria-hidden="true" />
            Take a photo
          </button>
        )}
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className={button}>
          <FileText className="h-4 w-4" aria-hidden="true" />
          Choose a file
        </button>
        {!touch && (
          <button type="button" onClick={qr ? stopPhoneUpload : startPhoneUpload} disabled={busy} className={button}>
            <Smartphone className="h-4 w-4" aria-hidden="true" />
            {qr ? 'Hide QR code' : 'Use your phone'}
          </button>
        )}
      </div>
      <p className="mt-2 text-[13px] text-muted">PDF, JPG, PNG or iPhone photos, up to 30 MB. Photos are made smaller before they are sent.</p>

      {qr && (
        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-control bg-subtle p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr.image} alt="QR code. Scan it with your phone camera to upload from the phone." width={160} height={160} className="rounded-sm bg-white" />
          <div className="min-w-0 flex-1 text-[14px] leading-[1.5] text-body">
            <p className="font-semibold text-ink">Scan with your phone</p>
            <p>Open your phone camera and point it at this code. You will need to be signed in to the same account on the phone. The code works for 10 minutes.</p>
          </div>
        </div>
      )}

      {busy && (
        <p role="status" className="mt-3 text-[14px] text-body">
          Uploading...
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-[14px] text-error">
          {error}
        </p>
      )}

      <ul className="mt-5 divide-y divide-line rounded-control border border-line">
        {isLoading ? (
          <li className="p-4 text-[14px] text-muted">Loading...</li>
        ) : files.length === 0 ? (
          <li className="p-4 text-[14px] text-body">No files yet.</li>
        ) : (
          files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 p-3">
              <FileText className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <button type="button" onClick={() => open(f)} className="block max-w-full truncate text-left text-[14px] font-semibold text-primary hover:text-primary-hover">
                  {f.name}
                </button>
                <p className="text-[13px] text-muted tabular">
                  {f.fromMe ? 'You' : asPatient ? 'Specialist' : 'Patient'} · {sizeText(f.sizeBytes)} · {when(f.createdAt)}
                </p>
              </div>
              {f.fromMe && (
                <button type="button" onClick={() => remove(f)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-muted hover:bg-error-light hover:text-error" aria-label={`Remove ${f.name}`}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </li>
          ))
        )}
      </ul>
    </div>
  )
}
