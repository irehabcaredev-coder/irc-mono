'use client'

import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import FilesPanel from '@/components/FilesPanel'

/**
 * Share a file during the call: a report from the patient, or a prescription PDF from the doctor. It is filed under this
 * appointment, and the doctor sees it on the call at once.
 */
export default function CallUploadDialog({ otherId, otherName, asPatient, appointmentId, onUploaded, onClose }) {
  const closeRef = useRef(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="call-upload-title">
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-dialog bg-surface p-6 text-ink shadow-elev-3 sm:rounded-dialog sm:p-8">
        <button ref={closeRef} type="button" onClick={onClose} className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-ink" aria-label="Close">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <h2 id="call-upload-title" className="pr-10 text-[22px] font-bold leading-[1.25]">
          {asPatient ? 'Share a report' : 'Upload a prescription'}
        </h2>
        <p className="mt-1 text-[15px] text-body">{asPatient ? `${otherName} sees it on the call straight away.` : `${otherName} can open it from their account.`}</p>
        <div className="mt-5">
          <FilesPanel otherId={otherId} asPatient={asPatient} appointmentId={appointmentId} onUploaded={onUploaded} />
        </div>
      </div>
    </div>
  )
}
