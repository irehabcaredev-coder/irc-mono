'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiGet } from '@/lib/apiClient'
import { isValidZone } from '@/lib/timeConvert.mjs'
import { canonicalZone } from '@/lib/timezones.mjs'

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

/** [preference, setPreference]: 'NATIVE' | 'INR' | 'USD'. */
export function useCurrencyPreference() {
  const saved = useSyncExternalStore(subscribe, () => get(CURRENCY_KEY), () => null)
  const pref = saved === 'INR' || saved === 'USD' ? saved : 'NATIVE'
  const setPref = useCallback((p) => write(CURRENCY_KEY, p === 'INR' || p === 'USD' ? p : null), [])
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
