'use client'

import { useState } from 'react'
import { FileText } from 'lucide-react'
import { getFileLink } from '@/lib/fileApi'
import { sizeText } from '@/lib/imageCompress'

const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

/**
 * Files shared with this doctor (a patient's reports) or by them (a prescription PDF), each opening in a new tab.
 * Used under an appointment and on a patient's page. `mine(file)` says whether the doctor shared it; the API sends
 * either `fromMe` (the thread list) or `uploadedBy` (the appointment list).
 */
export default function SharedFiles({ files = [], heading = 'Files shared', compact = false }) {
  const [error, setError] = useState('')
  if (files.length === 0) return null

  const mine = (f) => (f.fromMe !== undefined ? f.fromMe : f.uploadedBy === 'DOCTOR')
  const open = async (f) => {
    setError('')
    try {
      const res = await getFileLink(f.id, { asPatient: false })
      window.open(res.data.url, '_blank', 'noopener,noreferrer')
    } catch (e) {
      setError(e.message || 'Could not open the file')
    }
  }

  return (
    <div className={compact ? 'mt-4' : ''}>
      <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">
        {heading} ({files.length})
      </p>
      <ul className="mt-1 divide-y divide-line">
        {files.map((f) => (
          <li key={f.id} className="flex items-center gap-2 py-1">
            <FileText className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <button type="button" onClick={() => open(f)} className="min-h-[36px] min-w-0 flex-1 truncate text-left text-[14px] font-semibold text-primary hover:text-primary-hover">
              {f.name}
            </button>
            <span className="shrink-0 text-[12px] text-muted tabular">
              {mine(f) ? 'Prescription' : 'Report'} · {sizeText(f.sizeBytes)} · {day(f.createdAt)}
            </span>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-[13px] text-error">
          {error}
        </p>
      )}
    </div>
  )
}
