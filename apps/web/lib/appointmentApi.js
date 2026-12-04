import { apiGet, apiPost, apiPut, ApiError } from './apiClient'

/**
 * Appointment API Functions
 * All functions follow the API spec from apis.md
 */

/**
 * Get Patient's Appointments
 * Retrieves paginated list of patient's appointments
 * @param {number} page - Page number (default 1)
 * @param {number} limit - Items per page (default 10)
 * @returns {Promise<{success: boolean, data: array, meta: object}>}
 */
export async function fetchPatientAppointments(page = 1, limit = 10) {
    try {
        const response = await apiGet(
            `/appointments/patient/my-appointments?page=${page}&limit=${limit}`,
            {
                skipAuth: false,
                usePatientToken: true, // Requires patient auth token
            }
        )
        return response
    } catch (error) {
        if (error instanceof ApiError) {
            throw error
        }
        throw new ApiError('Failed to fetch appointments', 0, 'UNKNOWN_ERROR')
    }
}

/**
 * Ask the doctor to cancel or reschedule an appointment. It is a request: nothing changes until the doctor acts.
 * @param {string} appointmentId
 * @param {'CANCEL'|'RESCHEDULE'} type
 * @param {string} [note]
 */
export async function requestAppointmentChange(appointmentId, type, note) {
    try {
        return await apiPost(`/appointments/${appointmentId}/change-request`, { type, note: note || undefined }, { skipAuth: false, usePatientToken: true })
    } catch (error) {
        if (error instanceof ApiError) throw error
        throw new ApiError('Failed to send your request', 0, 'UNKNOWN_ERROR')
    }
}

// ---- The doctor's side (sent with the doctor's login) ----

const doctorCall = async (call, fallback) => {
    try {
        return await call()
    } catch (error) {
        if (error instanceof ApiError) throw error
        throw new ApiError(fallback, 0, 'UNKNOWN_ERROR')
    }
}

/** The summary, prescription and medicines for a finished call, as plain text. Saving marks the appointment completed. */
export const saveAppointmentSummary = (id, { summary, prescription, medicines }) =>
    doctorCall(() => apiPut(`/appointments/${id}/summary`, { summary, prescription, medicines }, { skipAuth: false }), 'Failed to save')

export const cancelAppointment = (id, reason) =>
    doctorCall(() => apiPost(`/appointments/${id}/cancel`, { reason: reason || undefined }, { skipAuth: false }), 'Failed to cancel the appointment')

export const rescheduleAppointment = (id, scheduledAt, scheduledEnd) =>
    doctorCall(() => apiPost(`/appointments/${id}/reschedule`, { scheduledAt, scheduledEnd }, { skipAuth: false }), 'Failed to change the time')

/** Keep the appointment as it is and clear the patient's cancel or reschedule request. */
export const declineChangeRequest = (id) =>
    doctorCall(() => apiPost(`/appointments/${id}/decline-change`, {}, { skipAuth: false }), 'Failed to answer the request')

/** Notes typed during the call, saved as they go. A draft: the patient sees nothing until the write-up is saved. */
export const saveAppointmentDraft = (id, { summary, prescription, medicines }) =>
    doctorCall(() => apiPut(`/appointments/${id}/draft`, { summary, prescription, medicines }, { skipAuth: false }), 'Failed to save your notes')
