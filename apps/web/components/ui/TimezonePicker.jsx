'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { allZones, canonicalZone, filterZones, zoneOption } from '@/lib/timezones.mjs'
import { isValidZone } from '@/lib/timeConvert.mjs'

/**
 * Pick any time zone in the world. Type a city, a country, "IST" or "+5:30" to find it. The zones in `suggested`
 * (the clinic's country, or the one for the chosen city) come first, so most people never need to search.
 * Same pattern as SelectMenu: a combobox with a listbox, arrow keys, Enter to pick, Escape to close.
 *
 * Props: id, value (a zone name or ''), onChange(zone), suggested (zone names), className, placeholder,
 * autoOpen (open the list as soon as it appears, for pickers shown on request).
 */
export default function TimezonePicker({ id, value, onChange, suggested = [], className = '', placeholder = 'Select a time zone', autoOpen = false }) {
  const autoId = useId()
  const baseId = id || `tz-${autoId}`
  const listId = `${baseId}-list`
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const wrapRef = useRef(null)
  const listRef = useRef(null)
  const inputRef = useRef(null)

  // Built in the browser (the list of zones comes from it); empty until then so the first paint matches the server
  const [options, setOptions] = useState([])
  useEffect(() => {
    const now = new Date()
    const zones = new Set(allZones())
    if (isValidZone(value)) zones.add(canonicalZone(value))
    setOptions([...zones].sort().map((z) => zoneOption(z, now)))
  }, [value])

  const byValue = useMemo(() => new Map(options.map((o) => [o.value, o])), [options])
  const shown = useMemo(() => {
    const found = filterZones(options, query)
    if (query.trim()) return found
    const first = suggested.filter((z) => byValue.has(z))
    const rest = found.filter((o) => !first.includes(o.value))
    return [...first.map((z) => byValue.get(z)), ...rest]
  }, [options, query, suggested, byValue])
  const suggestedCount = query.trim() ? 0 : suggested.filter((z) => byValue.has(z)).length
  const selected = byValue.get(canonicalZone(value)) || (isValidZone(value) ? zoneOption(value) : null)

  useEffect(() => {
    if (!open) return
    const close = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('touchstart', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('touchstart', close)
    }
  }, [open])

  useEffect(() => {
    if (open) listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const openMenu = () => {
    setQuery('')
    const i = shown.findIndex((o) => o.value === canonicalZone(value))
    setActive(Math.max(0, i))
    setOpen(true)
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  // Shown because someone asked to change the zone: open the list for them instead of asking for a second click
  const opened = useRef(false)
  useEffect(() => {
    if (autoOpen && !opened.current && options.length > 0) {
      opened.current = true
      openMenu()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen, options.length])

  const choose = (index) => {
    const option = shown[index]
    if (option) onChange(option.value)
    setOpen(false)
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(shown.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      choose(active)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
    } else if (e.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        id={baseId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={(e) => {
          if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
            e.preventDefault()
            openMenu()
          }
        }}
        className={`flex w-full min-h-[48px] items-center justify-between gap-2 rounded-control border bg-surface px-3 text-left text-[16px] text-ink hover:border-muted ${open ? 'border-primary' : 'border-line-input'} ${className}`}
      >
        <span className="min-w-0 break-words py-2 leading-snug">
          {selected ? (
            <>
              {selected.label}
              <span className="block text-[13px] text-muted">{selected.hint}</span>
            </>
          ) : (
            placeholder
          )}
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-control border border-line bg-surface shadow-elev-2">
          <div className="flex items-center gap-2 border-b border-line px-3">
            <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={shown[active] ? `${baseId}-opt-${active}` : undefined}
              aria-label="Search time zones"
              autoComplete="off"
              spellCheck={false}
              maxLength={60}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(0)
              }}
              onKeyDown={onKeyDown}
              placeholder="Search a city, country or +5:30"
              className="min-h-[44px] w-full bg-transparent py-2 text-[15px] text-ink outline-none placeholder:text-muted"
            />
          </div>
          <ul ref={listRef} id={listId} role="listbox" className="max-h-64 overflow-auto py-1">
            {shown.length === 0 && <li className="px-3 py-3 text-[14px] text-muted">No time zone matches “{query.trim()}”.</li>}
            {shown.map((option, index) => {
              const isSelected = option.value === canonicalZone(value)
              return (
                <li
                  key={option.value}
                  id={`${baseId}-opt-${index}`}
                  role="option"
                  aria-selected={isSelected}
                  data-active={index === active}
                  onMouseEnter={() => setActive(index)}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    choose(index)
                  }}
                  className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-2 px-3 py-2 text-[15px] leading-snug ${index === active ? 'bg-primary-light' : ''} ${isSelected ? 'font-semibold text-ink' : 'text-body'} ${index === suggestedCount && suggestedCount > 0 ? 'border-t border-line' : ''}`}
                >
                  <span className="min-w-0">
                    {option.label}
                    <span className="block text-[12px] font-normal text-muted">{option.hint}</span>
                  </span>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
