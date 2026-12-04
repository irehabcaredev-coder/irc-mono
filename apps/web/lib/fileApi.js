import { apiGet, apiPost, apiPostForm, apiRequest, ApiError } from './apiClient'

/**
 * Files shared in a patient-doctor thread, and the other-device (QR) upload.
 * `otherId` is the doctor's id when a patient asks, and the patient's id when a doctor asks.
 * `asPatient` picks which signed-in account's token is sent.
 */
const wrap = async (call, fallback) => {
  try {
    return await call()
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(fallback, 0, 'UNKNOWN_ERROR')
  }
}

const auth = (asPatient) => ({ skipAuth: false, usePatientToken: asPatient })

export const listFiles = (otherId, { asPatient, appointmentId }) =>
  wrap(() => apiGet(`/files/with/${otherId}${appointmentId ? `?appointmentId=${appointmentId}` : ''}`, auth(asPatient)), 'Failed to load files')

export const uploadFile = (otherId, file, { asPatient, appointmentId }) => {
  const form = new FormData()
  form.append('file', file)
  if (appointmentId) form.append('appointmentId', appointmentId)
  return wrap(() => apiPostForm(`/files/with/${otherId}`, form, auth(asPatient)), 'Failed to upload the file')
}

export const getFileLink = (fileId, { asPatient }) => wrap(() => apiGet(`/files/${fileId}/link`, auth(asPatient)), 'Failed to open the file')

export const deleteFile = (fileId, { asPatient }) => wrap(() => apiRequest(`/files/${fileId}`, { ...auth(asPatient), method: 'DELETE' }), 'Failed to remove the file')

export const createUploadSession = (otherId, { asPatient, appointmentId }) =>
  wrap(() => apiPost(`/files/with/${otherId}/session`, appointmentId ? { appointmentId } : {}, auth(asPatient)), 'Failed to start the phone upload')

export const getUploadSession = (token, { asPatient }) => wrap(() => apiGet(`/files/session/${token}`, auth(asPatient)), 'Failed to check the link')

export const uploadToSession = (token, file, { asPatient }) => {
  const form = new FormData()
  form.append('file', file)
  return wrap(() => apiPostForm(`/files/session/${token}`, form, auth(asPatient)), 'Failed to upload the file')
}

export const closeUploadSession = (token, { asPatient }) => wrap(() => apiRequest(`/files/session/${token}`, { ...auth(asPatient), method: 'DELETE' }), 'Failed to close the link')
