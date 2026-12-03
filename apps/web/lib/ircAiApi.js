import { apiGet, apiPost } from './apiClient'

function getApiBase() {
  return (
    process.env.NEXT_PUBLIC_BASE_ENDPOINT ||
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    'http://localhost:8000'
  ).replace(/\/$/, '')
}

function getToken(role = 'doctor') {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(role === 'patient' ? 'patient_token' : 'doctor_token')
}

export const checkAiHealth = () => apiGet('/ai/v1/health', { skipAuth: true })

// ---- Doctor Clinical Tools ----
export const generateSoapNotes = (payload) => apiPost('/ai/v1/clinical/soap-notes', payload)
export const generatePatientSummary = (payload) => apiPost('/ai/v1/clinical/patient-summary', payload)
export const extractFollowUps = (payload) => apiPost('/ai/v1/clinical/follow-ups', payload)
export const draftCarePlan = (payload) => apiPost('/ai/v1/clinical/care-plan', payload)
export const generatePreVisitBrief = (payload) => apiPost('/ai/v1/intake/pre-visit-brief', payload)
export const qualifyLeadWithAi = (payload) => apiPost('/ai/v1/leads/qualify', payload)
export const runMessagingAssist = (payload) => apiPost('/ai/v1/messaging/assist', payload)

export const generateProgressReportJson = (payload) => apiPost('/ai/v1/reports/progress-pdf?format=json', payload)

export async function downloadProgressReportPdf(payload) {
  const token = getToken('doctor')
  const resp = await fetch(`${getApiBase()}/ai/v1/reports/progress-pdf?format=pdf`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  })
  if (!resp.ok) {
    let msg = `Failed to generate PDF (HTTP ${resp.status})`
    try {
      const err = await resp.json()
      if (err?.message) msg = err.message
    } catch {}
    throw new Error(msg)
  }
  const blob = await resp.blob()
  const disposition = resp.headers.get('content-disposition') || ''
  const match = disposition.match(/filename="?([^"]+)"?/)
  const filename = match ? match[1] : 'progress-report.pdf'
  return { blob, filename }
}

// ---- Shared Report Explainer (Doctor or Patient) ----
export async function explainMedicalReport({ file, reportText, audience = 'both', patientAge, preferredLanguage = 'English', notes, role = 'doctor' }) {
  const token = getToken(role)
  const form = new FormData()
  form.append('audience', audience)
  form.append('preferred_language', preferredLanguage)
  if (reportText) form.append('report_text', reportText)
  if (patientAge !== undefined && patientAge !== '') form.append('patient_age', String(patientAge))
  if (notes) form.append('notes', notes)
  if (file) form.append('file', file)

  const resp = await fetch(`${getApiBase()}/ai/v1/reports/explain`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  })
  const data = await resp.json().catch(() => ({}))
  if (!resp.ok) {
    throw new Error(data?.message || data?.detail || `Report analysis failed (HTTP ${resp.status})`)
  }
  return data
}

// ---- Patient / Public AI Tools ----
export const runGuidedIntake = (payload) =>
  apiPost('/ai/v1/intake/chat', payload, { usePatientToken: true, skipAuth: true })

export const askPracticeAssistant = (payload) =>
  apiPost('/ai/v1/care/practice-assistant', payload, { usePatientToken: true })

export const evaluateScreening = (payload) =>
  apiPost('/ai/v1/screening/evaluate', payload, { skipAuth: true })
