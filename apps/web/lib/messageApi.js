import { apiGet, apiPost, ApiError } from './apiClient'

/**
 * Follow-up notes between a patient and a doctor.
 * `otherId` is the doctor's id when a patient asks, and the patient's id when a doctor asks.
 * `asPatient` picks which signed-in account's token is sent.
 */
export async function fetchThread(otherId, { asPatient }) {
  try {
    return await apiGet(`/messages/with/${otherId}`, { skipAuth: false, usePatientToken: asPatient })
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('Failed to load the notes', 0, 'UNKNOWN_ERROR')
  }
}

export async function sendThreadMessage(otherId, body, { asPatient }) {
  try {
    return await apiPost(`/messages/with/${otherId}`, { body }, { skipAuth: false, usePatientToken: asPatient })
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('Failed to send the note', 0, 'UNKNOWN_ERROR')
  }
}

/** Unread notes per conversation: [{ otherId, unread }] */
export async function fetchUnread({ asPatient }) {
  try {
    return await apiGet('/messages/unread', { skipAuth: false, usePatientToken: asPatient })
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('Failed to load notes', 0, 'UNKNOWN_ERROR')
  }
}
