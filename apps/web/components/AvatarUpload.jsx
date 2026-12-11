'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera, Loader2, Trash2 } from 'lucide-react'
import Avatar from '@/components/Avatar'
import BusyLabel from '@/components/ui/BusyLabel'

const MAX_BYTES = 30 * 1024 * 1024
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']

/**
 * Clean profile photo uploader for Doctor Profile and Patient Settings > Profile.
 * Shows an instant preview while uploading and keeps changes simple and reversible.
 */
export default function AvatarUpload({
  name = '',
  fallback = 'U',
  src = null,
  hint = 'JPG, PNG or WebP, up to 30 MB.',
  onUpload,
  onRemove,
  onChanged,
}) {
  const inputRef = useRef(null)
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState('') // '' | 'uploading' | 'removing'
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  const currentSrc = preview || src

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setError('')
    setStatus('')

    if (!ACCEPTED.includes(file.type)) {
      setError('Please choose a JPG, PNG, or WebP photo.')
      return
    }
    if (file.size > MAX_BYTES) {
      setError('Photo must be 30 MB or smaller.')
      return
    }

    const localUrl = URL.createObjectURL(file)
    setPreview(localUrl)
    setBusy('uploading')

    try {
      const res = await onUpload(file)
      const nextUrl = res?.data?.profileImageUrl ?? null
      setPreview(null)
      URL.revokeObjectURL(localUrl)
      setStatus('Photo updated.')
      await onChanged?.(nextUrl)
      setTimeout(() => setStatus(''), 3000)
    } catch (err) {
      setPreview(null)
      URL.revokeObjectURL(localUrl)
      setError(err?.message || 'Could not upload your photo. Please try again.')
    } finally {
      setBusy('')
    }
  }

  const handleRemove = async () => {
    if (!src || busy) return
    setError('')
    setStatus('')
    setBusy('removing')
    try {
      await onRemove()
      setStatus('Photo removed.')
      await onChanged?.(null)
      setTimeout(() => setStatus(''), 3000)
    } catch (err) {
      setError(err?.message || 'Could not remove your photo. Please try again.')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <Avatar src={currentSrc} name={name} fallback={fallback} size="2xl" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={handleFileChange}
            aria-label="Choose profile photo"
          />
          <button
            type="button"
            disabled={!!busy}
            onClick={() => inputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === 'uploading' ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Camera className="h-4 w-4 text-primary" aria-hidden="true" />
            )}
            {busy === 'uploading' ? <BusyLabel>Uploading...</BusyLabel> : src ? 'Change photo' : 'Upload photo'}
          </button>

          {src && (
            <button
              type="button"
              disabled={!!busy}
              onClick={handleRemove}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-control border border-line-strong bg-surface px-3.5 text-[14px] font-semibold text-error transition-colors hover:bg-error-light disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === 'removing' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              )}
              Remove
            </button>
          )}
        </div>
        <p className="mt-2 text-[13px] text-muted">{hint}</p>
        {error && (
          <p role="alert" className="mt-1.5 text-[13px] text-error">
            {error}
          </p>
        )}
        {status && (
          <p role="status" className="mt-1.5 text-[13px] text-success-text">
            {status}
          </p>
        )}
      </div>
    </div>
  )
}
