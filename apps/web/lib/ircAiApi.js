// Client for iRehabCare's /ai/v1/* gateway endpoints (proxied by apps/api to irc-ai)

import { apiPost, apiPostForm, ApiError } from '@/lib/apiClient'

function getApiBaseUrl() {
  const envUrl =
    process.env.NEXT_PUBLIC_BASE_ENDPOINT ||
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    'http://localhost:8000'

  if (typeof window !== 'undefined') {
    try {
      const url = new URL(envUrl)
      if (
        (url.hostname === 'localhost' || url.hostname === '127.0.0.1') &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1'
      ) {
        url.hostname = window.location.hostname
        return url.origin
      }
    } catch (_) {}
  }

  return envUrl
}

function authOptions({ asPatient = false, optional = false } = {}) {
  if (typeof window === 'undefined') return { skipAuth: true }
  const token = localStorage.getItem(asPatient ? 'patient_token' : 'doctor_token')
  if (!token && optional) return { skipAuth: true }
  return { usePatientToken: asPatient }
}

// --- Doctor clinical tools ---

export function generateSoapNotes(payload) {
  return apiPost('/ai/v1/clinical/soap-notes', payload)
}

export function generatePatientSummary(payload) {
  return apiPost('/ai/v1/clinical/patient-summary', payload)
}

export function extractFollowUps(payload) {
  return apiPost('/ai/v1/clinical/follow-ups', payload)
}

export function draftCarePlan(payload) {
  return apiPost('/ai/v1/clinical/care-plan', payload)
}

export function generatePreVisitBrief(payload) {
  return apiPost('/ai/v1/intake/pre-visit-brief', payload)
}

export function qualifyLead(payload) {
  return apiPost('/ai/v1/leads/qualify', payload)
}

export function assistMessaging(payload) {
  return apiPost('/ai/v1/messaging/assist', payload)
}

export function generateProgressReportJson(payload) {
  return apiPost('/ai/v1/reports/progress-pdf?format=json', payload)
}

export async function downloadProgressReportPdf(payload) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('doctor_token') : null
  const response = await fetch(`${getApiBaseUrl()}/ai/v1/reports/progress-pdf?format=pdf`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    let message = 'Could not generate the PDF report right now. Please try again.'
    try {
      const errData = await response.json()
      message = errData?.message || errData?.detail || message
    } catch (_) {}
    throw new ApiError(message, response.status, 'AI_PDF_ERROR')
  }

  const blob = await response.blob()
  const disposition = response.headers.get('Content-Disposition') || ''
  const match = disposition.match(/filename="?([^"]+)"?/i)
  const safeName = (payload?.patient_name || 'patient').replace(/[^a-z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '') || 'patient'
  const filename = match?.[1] || `progress-report-${safeName}.pdf`
  return { blob, filename }
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// --- Shared / patient tools ---

export function explainReport(formData, { asPatient = false } = {}) {
  return apiPostForm('/ai/v1/reports/explain', formData, authOptions({ asPatient }))
}

export function runGuidedIntake(payload, { asPatient = true } = {}) {
  return apiPost('/ai/v1/intake/chat', payload, authOptions({ asPatient, optional: true }))
}

export function askPracticeAssistant(payload) {
  return apiPost('/ai/v1/care/practice-assistant', payload, authOptions({ asPatient: true }))
}

export function evaluateScreening(payload, { asPatient = true } = {}) {
  return apiPost('/ai/v1/screening/evaluate', payload, authOptions({ asPatient, optional: true }))
}
