'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiGet } from '@/lib/apiClient'
import { isValidZone } from '@/lib/timeConvert.mjs'
import { canonicalZone } from '@/lib/timezones.mjs'
import { currencyForCountry, currencyForZone } from '@/lib/money.mjs'
import { fetchPatientProfile } from '@/lib/patientApi'
import { usePatientStore } from '@/store/usePatientStore'

// What a visitor chooses about how they read the site, kept in their browser (no account needed):
//   time zone: whose clock the clinic hours are shown on (default: the browser's own)
//   currency:  NATIVE = each doctor's own currency, or INR / USD to see every fee in that one
const ZONE_KEY = 'irc_viewer_zone'
const CURRENCY_KEY = 'irc_currency'
const EVENT = 'irc-viewer-prefs'

const read = (key) => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null // private mode or blocked storage: the choice just lasts until the page closes
  }
}
const memory = {}
const write = (key, value) => {
  memory[key] = value
  try {
    if (value == null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {}
  window.dispatchEvent(new Event(EVENT))
}
const get = (key) => (key in memory ? memory[key] : read(key))

const subscribe = (cb) => {
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

/** The browser's own time zone, or '' if it cannot say. */
export const browserZone = () => {
  try {
    const z = Intl.DateTimeFormat().resolvedOptions().timeZone
    return isValidZone(z) ? canonicalZone(z) : ''
  } catch {
    return ''
  }
}

/** [zone, setZone, isChosen]: the saved choice, else the browser's zone. `zone` is null on the server and for the first paint. */
export function useViewerZone() {
  const saved = useSyncExternalStore(subscribe, () => get(ZONE_KEY), () => null)
  const zone = saved && isValidZone(saved) ? saved : null
  const setZone = useCallback((z) => write(ZONE_KEY, z && isValidZone(z) ? z : null), [])
  const isClient = useSyncExternalStore(subscribe, () => true, () => false)
  return [zone || (isClient ? browserZone() || null : null), setZone, !!zone]
}

/** The country a signed-in patient registered with (their profile address), or '' for a visitor. Shares its cache with the patient page. */
function useViewerCountry() {
  const isAuthed = usePatientStore((s) => s.isAuthed)
  const patientId = usePatientStore((s) => s.patientProfile?.patientId)
  const { data } = useQuery({
    queryKey: ['patientCountry', patientId],
    queryFn: async () => (await fetchPatientProfile(patientId))?.data?.country || '',
    enabled: !!isAuthed && !!patientId,
    staleTime: 10 * 60 * 1000,
  })
  return data || ''
}

/**
 * [preference, setPreference]: 'NATIVE' | 'INR' | 'USD'.
 * Until the reader chooses, prices start in their own currency: from the country on their account (their address), else from
 * their device's time zone. Other countries start on each specialist's own price. A choice, including "as the specialist
 * charges" (NATIVE), is remembered.
 */
export function useCurrencyPreference() {
  const saved = useSyncExternalStore(subscribe, () => get(CURRENCY_KEY), () => null)
  const country = useViewerCountry()
  const [zone] = useViewerZone()
  const own = currencyForCountry(country) || currencyForZone(zone)
  const pref = saved === 'INR' || saved === 'USD' || saved === 'NATIVE' ? saved : own || 'NATIVE'
  const setPref = useCallback((p) => write(CURRENCY_KEY, p === 'INR' || p === 'USD' || p === 'NATIVE' ? p : null), [])
  return [pref, setPref]
}

/** The dollar-to-rupee rate ({ rate, asOf, source, stale }) or null while loading or when it cannot be had. Shared by every card. */
export function useUsdInr() {
  const { data } = useQuery({
    queryKey: ['rate', 'usd-inr'],
    queryFn: async () => (await apiGet('/rates/usd-inr', { skipAuth: true }))?.data ?? null,
    staleTime: 60 * 60 * 1000,
    gcTime: 6 * 60 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  })
  return data && data.rate > 0 ? data : null
}
