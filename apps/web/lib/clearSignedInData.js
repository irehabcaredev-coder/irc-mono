// Everything the site keeps in the browser for a signed-in doctor or patient: tokens, profile copies, saved and viewed
// doctors, Ask AI chats, and a half-finished sign-up. Logging out removes all of it, so the next person on a shared
// phone or computer sees none of it.
const SIGNED_IN_KEYS = [
  'doctor_token',
  'patient_token',
  'patient_id',
  'doctor-storage',
  'patient-store',
  'ai-chat-store',
  'doctor-ai-chat-store',
  'pending_signup',
]

/** Remove the signed-in data, then load `goTo` fresh so nothing stays in the page's memory either */
export function clearSignedInData(goTo) {
  if (typeof window === 'undefined') return
  SIGNED_IN_KEYS.forEach((key) => localStorage.removeItem(key))
  if (goTo) window.location.assign(goTo)
}
