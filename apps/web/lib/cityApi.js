import { apiGet, apiPost } from './apiClient'

export async function searchCities(q, limit = 20, country) {
  const params = new URLSearchParams({ limit: String(limit) })
  if (country) params.set('country', country)
  if (q?.trim()) params.set('q', q.trim())
  const response = await apiGet(`/cities?${params}`, { skipAuth: true })
  return response.data
}

// Pass usePatientToken when a patient is the one adding the city
export async function addCity(name, state, country = 'IND', { usePatientToken = false } = {}) {
  const response = await apiPost('/cities', { name, state, country }, { usePatientToken })
  return response.data
}
