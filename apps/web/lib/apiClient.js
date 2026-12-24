// Base API client for making authenticated requests
// Reads from NEXT_PUBLIC_BASE_ENDPOINT environment variable
// In your .env.local file, set: NEXT_PUBLIC_BASE_ENDPOINT=https://irehabcare-be.onrender.com

import { loginAddress, rememberSignedOut } from '@/lib/signedOut.mjs'

// Helper to safely get error logger function
// Uses lazy evaluation to avoid SSR issues and potential circular dependencies
function getErrorLogger() {
  if (typeof window === 'undefined') return null
  
  try {
    // Try to access the errorLogger module
    // Using a function to delay evaluation until needed
    const errorLoggerModule = require('./errorLogger')
    return errorLoggerModule?.logError || null
  } catch (e) {
    // Module not available or not yet initialized - that's okay
    return null
  }
}

function getBaseUrl() {
  const envUrl =
    process.env.NEXT_PUBLIC_BASE_ENDPOINT ||
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    'http://localhost:8000';

  if (typeof window !== 'undefined') {
    try {
      const url = new URL(envUrl);
      // If environment variable points to localhost/127.0.0.1, but user is accessing via an IP or custom hostname:
      if (
        (url.hostname === 'localhost' || url.hostname === '127.0.0.1') &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1'
      ) {
        url.hostname = window.location.hostname;
        return url.origin;
      }
    } catch (_) {}
  }

  return envUrl;
}

class ApiError extends Error {
  constructor(message, status, errorCode) {
    super(message);
    this.status = status;
    this.errorCode = errorCode;
    this.name = 'ApiError';
  }
}

/**
 * Makes an API request with automatic token injection
 * @param {string} endpoint - API endpoint (e.g., '/doctors/onboarding/auth')
 * @param {object} options - Fetch options
 * @param {boolean} options.skipAuth - Skip adding Authorization header
 * @param {boolean} options.usePatientToken - Use patient_token instead of doctor_token
 * @returns {Promise<object>} Parsed JSON response
 */
export async function apiRequest(endpoint, options = {}) {
  const url = `${getBaseUrl()}${endpoint}`;
  
  // Determine which token to use
  let token = null
  if (typeof window !== 'undefined') {
    if (options.useAdminToken) {
      token = localStorage.getItem('admin_token')
    } else if (options.usePatientToken) {
      token = localStorage.getItem('patient_token')
    } else {
      token = localStorage.getItem('doctor_token')
    }
  }

  // Public endpoints that should NEVER receive a token
  const PUBLIC_ENDPOINTS = [
    '/doctors/login',
    '/patients/login',
    '/doctors/onboarding/auth',
    '/patients/onboarding/auth',
    '/doctors/onboarding/verify-otp',
    '/patients/onboarding/verify-otp',
    '/admin/login',
  ]

  // Check if endpoint is public
  const isPublicEndpoint = 
    PUBLIC_ENDPOINTS.includes(endpoint) || 
    endpoint.includes('/auth/google')

  // A FormData body needs the browser to set the multipart Content-Type (with its boundary)
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...options.headers,
  }

  // Add Authorization header if token exists and not explicitly disabled, AND not a public endpoint
  if (token && !options.skipAuth && !isPublicEndpoint) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const config = {
    ...options,
    headers,
  }

  try {
    const response = await fetch(url, config)
    const rawText = await response.text()
    let data = null
    if (rawText) {
      try {
        data = JSON.parse(rawText)
      } catch (e) {
        data = null
      }
    }

    if (!response.ok) {
      const apiError = new ApiError(
        (data && (data.message || data.error)) || rawText || response.statusText || 'An error occurred',
        response.status,
        (data && (data.code || (typeof data.error === 'string' ? data.error : null))) || 'UNKNOWN_ERROR'
      )
      
      // Log API error with context (DO NOT log request body or auth headers)
      // Classify 401/403 as "api_auth" warnings, not errors
      const errorLoggerFn = getErrorLogger()
      if (errorLoggerFn && typeof window !== 'undefined') {
        try {
          // Determine severity and error type
          const status = response.status
          const isAuthError = status === 401 || status === 403
          const errorType = isAuthError ? 'api_auth' : 'api_error'
          const severity = isAuthError ? 'warning' : (status >= 500 ? 'error' : 'info')
          
          // Sanitize URL: only log path, not query params or full URL
          let safeUrl = endpoint || url
          try {
            const urlObj = new URL(url)
            safeUrl = urlObj.pathname // Only path, no query params
          } catch (e) {
            // If URL parsing fails, use endpoint (which is already just a path)
            safeUrl = endpoint || url
          }
          
          // Only log response snippet if it's a small, simple error message
          // Skip for 401/403 to reduce noise
          let responseSnippet = null
          if (!isAuthError) {
            try {
              const dataStr = JSON.stringify(data)
              // Only log if it's a small error message (likely safe)
              if (dataStr.length < 200 && (data.message || data.error)) {
                responseSnippet = dataStr.substring(0, 200)
              }
            } catch (e) {
              // Ignore
            }
          }
          
          errorLoggerFn(errorType, apiError, {
            errorType,
            severity,
            apiUrl: safeUrl, // Only path, no query params
            apiMethod: config.method || 'GET',
            apiStatus: status,
            apiResponseSnippet: responseSnippet, // May be null if sensitive or 401/403
            extra: {
              endpoint, // Safe: just the path
              errorCode: apiError.errorCode,
              // DO NOT include: request body, headers, tokens, cookies
            },
          })
        } catch (e) {
          // Silently fail - don't break error handling
        }
      }
      
      // The server no longer accepts this session (e.g. tokens issued before a forced sign-out).
      // Drop it and everything persisted from it, then send the user to sign in again.
      if (typeof window !== 'undefined' && token && data && data.error === 'INVALID_TOKEN') {
        try {
          if (options.useAdminToken) {
            localStorage.removeItem('admin_token')
          } else {
            const patient = !!options.usePatientToken
            localStorage.removeItem(patient ? 'patient_token' : 'doctor_token')
            localStorage.removeItem(patient ? 'patient-store' : 'doctor-storage')
          }
        } catch (e) {
          // Storage unavailable; the redirect still forces a fresh sign-in
        }
        if (options.useAdminToken) {
          window.location.assign('/admin/login')
        } else {
          rememberSignedOut(data.message)
          window.location.assign(loginAddress(!!options.usePatientToken, window.location.pathname + window.location.search))
        }
      }

      throw apiError
    }

    if (data !== null) return data
    return { success: true, data: rawText || null }
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    
    // Network or other errors
    const networkError = new ApiError(
      error.message || 'Network error. Please check your connection.',
      0,
      'NETWORK_ERROR'
    )
    
    // Log network errors (fetch patch will also catch these, but this provides more context)
    // DO NOT log request body or auth headers
    const errorLoggerFn = getErrorLogger()
    if (errorLoggerFn && typeof window !== 'undefined') {
      try {
        // Sanitize URL: only log path, not query params
        let safeUrl = endpoint || url
        try {
          const urlObj = new URL(url)
          safeUrl = urlObj.pathname // Only path, no query params
        } catch (e) {
          safeUrl = endpoint || url
        }
        
        errorLoggerFn('api_error', networkError, {
          apiUrl: safeUrl, // Only path, no query params
          apiMethod: config.method || 'GET',
          apiStatus: 0,
          extra: {
            endpoint, // Safe: just the path
            networkError: true,
            originalError: error.message,
            // DO NOT include: request body, headers, tokens, cookies
          },
        })
      } catch (e) {
        // Silently fail
      }
    }
    
    throw networkError
  }
}

/**
 * POST a multipart form (file upload)
 */
export async function apiPostForm(endpoint, formData, options = {}) {
  return apiRequest(endpoint, { ...options, method: 'POST', body: formData })
}

export async function apiPutForm(endpoint, formData, options = {}) {
  return apiRequest(endpoint, { ...options, method: 'PUT', body: formData })
}

/**
 * Fetches a binary response (e.g. an uploaded card) with the admin token and returns it as a Blob
 */
export async function apiGetBlob(endpoint) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('admin_token') : null
  const response = await fetch(`${getBaseUrl()}${endpoint}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!response.ok) throw new ApiError('Could not load the file', response.status, 'UNKNOWN_ERROR')
  return response.blob()
}

/**
 * GET request helper
 */
export async function apiGet(endpoint, options = {}) {
  return apiRequest(endpoint, { ...options, method: 'GET' })
}

/**
 * POST request helper
 */
export async function apiPost(endpoint, body, options = {}) {
  return apiRequest(endpoint, {
    ...options,
    method: 'POST',
    body: JSON.stringify(body),
  })
}

/**
 * PATCH request helper
 */
export async function apiPatch(endpoint, body, options = {}) {
  return apiRequest(endpoint, {
    ...options,
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

/**
 * PUT request helper
 */
export async function apiPut(endpoint, body, options = {}) {
  return apiRequest(endpoint, {
    ...options,
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

/**
 * DELETE request helper
 */
export async function apiDelete(endpoint, body, options = {}) {
  return apiRequest(endpoint, {
    ...options,
    method: 'DELETE',
    body: body ? JSON.stringify(body) : undefined,
  })
}

export { ApiError }
