'use client'

import { useState, useEffect, useRef } from 'react'
import { MapPin, Plus, Loader2 } from 'lucide-react'
import { searchCities, addCity } from '@/lib/cityApi'

const inputClass =
  'w-full min-h-[48px] rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted'

/**
 * Searchable city dropdown backed by the City table, with an "Add city" option
 * when what was typed is not in the list.
 *
 * onSelect receives { name, state, country } for a picked or newly added city;
 * country is an ISO alpha-3 code (IND, USA).
 * `state` prefills the state field of the add form, `country` the country select.
 * allowAdd={false} makes it search-only (filters); onClear fires when the text is emptied.
 */
export default function CityPicker({
  value,
  state = '',
  country = 'IND',
  onSelect,
  placeholder = 'Search city',
  className = inputClass,
  usePatientToken = false,
  allowAdd = true,
  onClear,
  onlyCountry, // when set (a country code), only that country's cities are searched and added
  id,
}) {
  const [query, setQuery] = useState(value || '')
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [adding, setAdding] = useState(false)
  const [newState, setNewState] = useState(state)
  const [newCountry, setNewCountry] = useState(onlyCountry || country)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const wrapRef = useRef(null)

  // Follow the value when the parent changes it (e.g. profile loaded after mount)
  useEffect(() => {
    setQuery(value || '')
  }, [value])

  useEffect(() => {
    if (!open || adding) return
    let cancelled = false
    setLoading(true)
    const t = setTimeout(async () => {
      try {
        const rows = await searchCities(query, 20, onlyCountry)
        if (!cancelled) setResults(rows)
      } catch {
        if (!cancelled) setResults([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [query, open, adding, onlyCountry])

  useEffect(() => {
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false)
        setAdding(false)
        setError('')
        setQuery(value || '')
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [value])

  const pick = (city) => {
    setQuery(city.name)
    setOpen(false)
    setAdding(false)
    onSelect({ name: city.name, state: city.state, country: city.country })
  }

  const trimmed = query.trim()
  const exact = results.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())

  const startAdd = () => {
    setNewState(state)
    setNewCountry(country)
    setError('')
    setAdding(true)
  }

  const submitAdd = async () => {
    if (trimmed.length < 2 || newState.trim().length < 2) {
      setError('Enter the city and its state')
      return
    }
    setSaving(true)
    setError('')
    try {
      const city = await addCity(trimmed, newState.trim(), newCountry, { usePatientToken })
      pick(city)
    } catch (e) {
      setError(e?.message || 'Could not add city')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <input
        id={id}
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          if (!e.target.value.trim()) onClear?.()
          setOpen(true)
          setAdding(false)
        }}
        onFocus={() => setOpen(true)}
        className={className}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
      />

      {open && (
        <div className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-control border border-line bg-surface shadow-elev-2">
          {adding ? (
            <div className="p-3 space-y-2">
              <p className="text-[14px] text-body">
                Add <span className="font-semibold">{trimmed}</span> as a new city
              </p>
              <input
                type="text"
                value={newState}
                onChange={(e) => setNewState(e.target.value)}
                aria-label="State"
                className="w-full min-h-[44px] rounded-control border border-line-input bg-surface px-3 text-[15px] text-ink"
                placeholder="State"
              />
              <select
                value={onlyCountry || newCountry}
                disabled={!!onlyCountry}
                onChange={(e) => setNewCountry(e.target.value)}
                aria-label="Country"
                className="w-full min-h-[44px] rounded-control border border-line-input bg-surface px-3 text-[15px] text-ink"
              >
                <option value="IND">India (IND)</option>
                <option value="USA">United States (USA)</option>
              </select>
              {error && <p role="alert" className="text-[13px] text-error">{error}</p>}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={submitAdd}
                  disabled={saving}
                  className="min-h-[44px] rounded-control bg-primary px-4 text-[14px] font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text"
                >
                  {saving ? 'Adding…' : 'Add city'}
                </button>
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="min-h-[44px] rounded-control px-4 text-[14px] font-semibold text-body hover:bg-subtle"
                >
                  Back
                </button>
              </div>
            </div>
          ) : (
            <>
              {loading && results.length === 0 && (
                <div className="flex items-center gap-2 px-4 py-3 text-[14px] text-muted">
                  <Loader2 className="w-4 h-4 animate-spin" /> Searching…
                </div>
              )}
              {results.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => pick(c)}
                  className="flex min-h-[44px] w-full items-center gap-2 px-4 text-left text-[14px] hover:bg-subtle"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <span className="text-ink">{c.name}</span>
                  <span className="text-body">{c.state}</span>
                  <span className="ml-auto text-[12px] text-muted">{c.country}</span>
                </button>
              ))}
              {!loading && results.length === 0 && trimmed && (
                <div className="px-4 py-3 text-[14px] text-muted">No matching city</div>
              )}
              {allowAdd && trimmed.length >= 2 && !exact && !loading && (
                <button
                  type="button"
                  onClick={startAdd}
                  className="flex min-h-[44px] w-full items-center gap-2 border-t border-line px-4 text-left text-[14px] font-semibold text-primary hover:bg-subtle"
                >
                  <Plus className="w-4 h-4" /> Add &quot;{trimmed}&quot; as a new city
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
