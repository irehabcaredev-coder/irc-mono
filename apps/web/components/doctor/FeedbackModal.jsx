'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { useDoctorStore } from '@/store/useDoctorStore'
import { submitDoctorFeedback } from '@/lib/feedbackApi'
import { getDoctorScreenName } from '@/lib/screenName'
import { AlertCircle, CheckCircle, X } from 'lucide-react'
import BusyLabel from '@/components/ui/BusyLabel'

export default function FeedbackModal({ isOpen, onClose }) {
  const pathname = usePathname()
  const doctorProfile = useDoctorStore((state) => state.doctorProfile)
  
  // Form state
  const [name, setName] = useState('')
  const [feedback, setFeedback] = useState('')
  const [validationError, setValidationError] = useState('')

  // Auto-detect screen name from current pathname
  const screenName = getDoctorScreenName({ pathname })

  // Auto-fill name from doctor profile when modal opens
  useEffect(() => {
    if (isOpen && doctorProfile?.basic?.name) {
      setName(doctorProfile.basic.name)
    }
  }, [isOpen, doctorProfile])

  // Close modal on Escape key
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      // Reset after a short delay to allow close animation
      setTimeout(() => {
        setFeedback('')
        setValidationError('')
      }, 300)
    }
  }, [isOpen])

  // Mutation with retry logic
  const mutation = useMutation({
    mutationFn: async ({ name, screen, feedback }) => {
      // First attempt
      try {
        return await submitDoctorFeedback({ name, screen, feedback })
      } catch (error) {
        // Only retry on transient failures (network errors or 5xx server errors)
        const isTransientError = 
          error.message?.includes('Network error') ||
          error.message?.includes('Failed to fetch') ||
          error.message?.includes('HTTP error! status: 5')
        
        if (isTransientError) {
          // Wait ~800ms before retry
          await new Promise(resolve => setTimeout(resolve, 800))
          // Retry once
          return await submitDoctorFeedback({ name, screen, feedback })
        }
        // Re-throw non-transient errors
        throw error
      }
    },
    onSuccess: () => {
      // Clear only feedback textarea, keep name
      setFeedback('')
      setValidationError('')
    },
  })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setValidationError('')

    // Client-side validation
    if (!name || !name.trim()) {
      setValidationError('Name is required')
      return
    }

    if (!feedback || feedback.trim().length < 10) {
      setValidationError('Feedback must be at least 10 characters')
      return
    }

    if (feedback.length > 1500) {
      setValidationError('Feedback must not exceed 1500 characters')
      return
    }

    // Note: Webhook URL is configured server-side only (not exposed to client)
    // The API route will handle the configuration check

    // Submit feedback with auto-detected screen name
    mutation.mutate({ 
      name: name.trim(), 
      screen: screenName,
      feedback: feedback.trim() 
    })
  }

  if (!isOpen) return null

  const error = validationError || (mutation.isError ? mutation.error?.message || 'Something went wrong. Please try again.' : '')

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="feedback-title">
      <div className="relative max-h-full w-full max-w-md overflow-y-auto rounded-t-dialog bg-surface p-6 shadow-elev-3 sm:rounded-dialog sm:p-8">
        <button type="button" onClick={onClose} className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-ink" aria-label="Close">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <h2 id="feedback-title" className="pr-10 text-[22px] font-bold leading-[1.25] text-ink">
          Send feedback
        </h2>
        <p className="mt-1 text-[15px] text-body">Tell us what to improve, or what went wrong.</p>

        {mutation.isSuccess && (
          <p role="status" className="mt-4 flex items-center gap-2 rounded-control bg-success-light p-3 text-[14px] text-success-text">
            <CheckCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            Thank you for your feedback.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 flex items-center gap-2 rounded-control bg-error-light p-3 text-[14px] text-error">
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
          <div>
            <label htmlFor="feedback-name" className="mb-1.5 block text-[13px] font-medium text-ink">
              Name
            </label>
            <input id="feedback-name" type="text" value={name} onChange={(e) => setName(e.target.value)} disabled={mutation.isPending} className="min-h-[48px] w-full rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted disabled:bg-subtle" />
          </div>
          <div>
            <label htmlFor="feedback-text" className="mb-1.5 block text-[13px] font-medium text-ink">
              Your feedback
            </label>
            <textarea
              id="feedback-text"
              value={feedback}
              onChange={(e) => {
                setFeedback(e.target.value)
                setValidationError('')
              }}
              disabled={mutation.isPending}
              rows={6}
              maxLength={1500}
              className="w-full resize-y rounded-control border border-line-input bg-surface px-3 py-2.5 text-[16px] text-ink hover:border-muted disabled:bg-subtle"
            />
            <p className="mt-1 flex justify-between text-[13px] text-muted">
              <span>At least 10 characters</span>
              <span className="tabular">{feedback.length}/1500</span>
            </p>
          </div>
          <button
            type="submit"
            disabled={mutation.isPending || !name.trim() || feedback.trim().length < 10}
            className="min-h-[48px] w-full rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text"
          >
            {mutation.isPending ? <BusyLabel>Sending...</BusyLabel> : 'Send feedback'}
          </button>
        </form>
      </div>
    </div>
  )
}
