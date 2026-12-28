'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { fetchCountries } from '@/lib/countryApi'
import { parseStoredPhone } from '@/lib/phone'

// Only used if /countries cannot be reached, so the form still works
const FALLBACK_COUNTRIES = [
  { iso: 'IN', name: 'India', dialCode: '91', flag: '🇮🇳' },
  { iso: 'US', name: 'United States', dialCode: '1', flag: '🇺🇸' },
]

const DEFAULT_ISO = 'IN'

/**
 * Phone number field with a country code picker.
 * `value` and `onChange` use the full number in E.164 ("+19015020245"), or '' when empty.
 */
export default function PhoneInput({
  value,
  onChange,
  placeholder = 'Phone number',
  inputClassName = 'w-full min-h-[48px] rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted',
  id,
  disabled = false,
  defaultIso, // the country code shown while the field is empty (the doctor's or patient's country)
}) {
  const { data } = useQuery({
    queryKey: ['countries'],
    queryFn: fetchCountries,
    staleTime: Infinity,
    retry: 1,
  })
  const countries = data?.length ? data : FALLBACK_COUNTRIES

  const [iso, setIso] = useState(defaultIso || DEFAULT_ISO)
  const [national, setNational] = useState('')
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const wrapRef = useRef(null)

  const selected = countries.find((c) => c.iso === iso) || countries[0]
  const compose = (country, digits) => (digits ? `+${country.dialCode}${digits}` : '')

  // Follow the value when the parent sets it (profile loaded, form reset)
  useEffect(() => {
    if ((value || '') === compose(selected, national)) return
    const parsed = parseStoredPhone(value)
    if (parsed) {
      setIso(parsed.iso || defaultIso || DEFAULT_ISO)
      setNational(parsed.national)
    } else {
      setNational('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  // The country code follows the country choice while nothing has been typed
  useEffect(() => {
    if (!value && defaultIso) setIso(defaultIso)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultIso])

  useEffect(() => {
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^\+/, '')
    if (!q) return countries
    return countries.filter(
      (c) => c.name.toLowerCase().includes(q) || c.iso.toLowerCase() === q || c.dialCode.startsWith(q)
    )
  }, [countries, search])

  const pickCountry = (c) => {
    setIso(c.iso)
    setOpen(false)
    setSearch('')
    onChange(compose(c, national))
  }

  const changeNational = (raw) => {
    // The full number is at most 15 digits including the country code
    const digits = raw.replace(/\D/g, '').slice(0, 15 - selected.dialCode.length)
    setNational(digits)
    onChange(compose(selected, digits))
  }

  return (
    <div ref={wrapRef} className="relative flex">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-[48px] items-center gap-1.5 rounded-l-control border border-r-0 border-line-input bg-subtle px-3 text-[14px] text-ink hover:bg-line disabled:opacity-50"
        aria-label="Country code"
        aria-expanded={open}
      >
        <span className="text-lg leading-none">{selected.flag}</span>
        <span>+{selected.dialCode}</span>
        <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
      </button>
      <input
        id={id}
        type="tel"
        inputMode="tel"
        value={national}
        disabled={disabled}
        onChange={(e) => changeNational(e.target.value)}
        placeholder={placeholder}
        className={`${inputClassName} !rounded-l-none min-w-0`}
      />

      {open && (
        <div className="absolute left-0 top-full z-30 mt-1 w-72 rounded-control border border-line bg-surface shadow-elev-2">
          <div className="border-b border-line p-2">
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search country or code"
              aria-label="Search country or code"
              className="w-full min-h-[44px] rounded-control border border-line-input bg-surface px-3 text-[15px] text-ink"
            />
          </div>
          <div className="max-h-64 overflow-y-auto">
            {filtered.map((c) => (
              <button
                key={c.iso}
                type="button"
                onClick={() => pickCountry(c)}
                className={`flex min-h-[44px] w-full items-center gap-2 px-3 text-left text-[14px] hover:bg-subtle ${c.iso === iso ? 'bg-primary-light' : ''}`}
              >
                <span className="text-lg leading-none">{c.flag}</span>
                <span className="flex-1 truncate text-ink">{c.name}</span>
                <span className="text-body tabular">+{c.dialCode}</span>
              </button>
            ))}
            {filtered.length === 0 && <div className="px-3 py-3 text-[14px] text-muted">No matching country</div>}
          </div>
        </div>
      )}
    </div>
  )
}
