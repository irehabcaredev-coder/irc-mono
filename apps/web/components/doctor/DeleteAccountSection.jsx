'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { useDoctorStore } from '@/store/useDoctorStore'
import { deleteDoctorAccount } from '@/lib/doctorApi'
import BusyLabel from '@/components/ui/BusyLabel'

/** Lets a doctor erase their account. Typing DELETE guards against a stray click. */
export default function DeleteAccountSection() {
  const router = useRouter()
  const logout = useDoctorStore((state) => state.logout)
  const [open, setOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  const handleDelete = async () => {
    setDeleting(true)
    setError('')
    try {
      await deleteDoctorAccount()
      logout()
      router.push('/')
    } catch (e) {
      setError(e.message || 'Could not delete your account. Please try again.')
      setDeleting(false)
    }
  }

  return (
    <section aria-labelledby="delete-title" className="rounded-card border border-line bg-surface p-4 sm:p-6">
      <h2 id="delete-title" className="text-[18px] font-semibold text-ink">
        Delete account
      </h2>
      <p className="mt-1 text-[14px] leading-[1.55] text-body">
        This permanently erases your profile, contact numbers, bank details, license documents, patient conversations and AI chats, and removes you from the listing. It cannot be undone. Payment records are kept without your personal details for 7 years, as the law requires. You cannot delete your account while you have upcoming appointments.
      </p>

      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-control border border-error px-4 text-[14px] font-semibold text-error transition-colors hover:bg-error-light">
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete my account
        </button>
      ) : (
        <div className="mt-4 max-w-sm space-y-3">
          <div>
            <label htmlFor="delete-confirm" className="mb-1.5 block text-[13px] font-medium text-ink">
              Type <strong>DELETE</strong> to confirm
            </label>
            <input id="delete-confirm" type="text" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className="min-h-[48px] w-full rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink" />
          </div>
          {error && (
            <p role="alert" className="text-[14px] text-error">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={handleDelete} disabled={confirmText !== 'DELETE' || deleting} className="min-h-[48px] flex-1 rounded-control bg-error px-4 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50">
              {deleting ? <BusyLabel>Deleting...</BusyLabel> : 'Delete permanently'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                setConfirmText('')
                setError('')
              }}
              disabled={deleting}
              className="min-h-[48px] flex-1 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink hover:bg-subtle"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
