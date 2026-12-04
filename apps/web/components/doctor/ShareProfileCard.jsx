'use client'

import { useEffect, useState } from 'react'
import { Check, Copy, Download, Share2 } from 'lucide-react'
import QRCode from 'qrcode'

/** The doctor's public profile link, to post on WhatsApp or print: copy, share, and a QR code to download. */
export default function ShareProfileCard({ doctorId, doctorName }) {
  const [url, setUrl] = useState('')
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!doctorId) return
    const link = `${window.location.origin}/doctor/${doctorId}`
    setUrl(link)
    QRCode.toDataURL(link, { margin: 2, width: 512 }).then(setQr).catch(() => setQr(''))
  }, [doctorId])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Some browsers block clipboard access; the link is on screen to copy by hand
    }
  }

  const waText = encodeURIComponent(`${doctorName ? `${doctorName} on iRehabCare` : 'My iRehabCare profile'}: ${url}`)
  const btn = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle'

  return (
    <section aria-labelledby="share-title" className="rounded-card border border-line bg-surface p-4 sm:p-5">
      <h2 id="share-title" className="text-[16px] font-semibold text-ink">
        Share your profile
      </h2>
      <p className="mt-1 text-[14px] leading-[1.5] text-body">Anyone with this link can see your public profile and ask you for an appointment.</p>

      <div className="mt-3 flex items-center gap-2">
        <input readOnly value={url} aria-label="Your profile link" onFocus={(e) => e.target.select()} className="min-h-[44px] min-w-0 flex-1 rounded-control border border-line-input bg-subtle px-3 text-[14px] text-ink" />
        <button type="button" onClick={copy} className={btn} aria-label="Copy link">
          {copied ? <Check className="h-4 w-4 text-success" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${waText}`} target="_blank" rel="noopener noreferrer" className={btn}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          Share on WhatsApp
        </a>
        {qr && (
          <a href={qr} download="irehabcare-profile-qr.png" className={btn}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Download QR
          </a>
        )}
      </div>

      {qr && (
        <div className="mt-4 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR code for your profile link" width={96} height={96} className="rounded-sm border border-line bg-white" />
          <p className="text-[13px] leading-[1.5] text-muted">Print it for your clinic desk. A patient scans it and lands on your profile.</p>
        </div>
      )}
    </section>
  )
}
