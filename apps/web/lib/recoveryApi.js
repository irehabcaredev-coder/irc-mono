import { apiPost } from './apiClient'

/**
 * Password recovery. The same three calls serve the patient page and the doctor page: the server works on the email
 * address, so whichever page the person used, every account on that email gets the new password.
 */

/** Sends a code to the email if it has an account. The answer is the same either way, so it never says which. */
export const requestPasswordReset = (email) => apiPost('/auth/forgot-password', { email: email.trim() }, { skipAuth: true })

/** Checks the 6-digit code. Five wrong tries cancel it; the answer stays the same, so it does not show who has an account. */
export const checkResetCode = (email, otp) => apiPost('/auth/verify-reset-otp', { email: email.trim(), otp: otp.trim() }, { skipAuth: true })

/** Sets the new password with a code that was checked */
export const setNewPassword = (email, otp, newPassword) =>
  apiPost('/auth/reset-password', { email: email.trim(), otp: otp.trim(), newPassword }, { skipAuth: true })
