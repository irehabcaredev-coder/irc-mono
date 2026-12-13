'use client'

import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import SelectMenu from '@/components/ui/SelectMenu'
import { AGE_OPTIONS, MODE_OPTIONS, COUNTRY_OPTIONS } from '@/lib/practiceOptions.mjs'

// A specialist who is both an audiologist and a speech-language pathologist is listed under either choice
export const DOCTOR_TYPES = [
  { value: '', label: 'Any' },
  { value: 'AUDIOLOGIST', label: 'Audiologist' },
  { value: 'SPEECH_THERAPIST', label: 'Speech-Language Pathologist' },
]

export const AGE_FILTER_OPTIONS = [{ value: '', label: 'Any age' }, ...AGE_OPTIONS]
export const MODE_FILTER_OPTIONS = [{ value: '', label: 'Any' }, ...MODE_OPTIONS]
export const COUNTRY_FILTER_OPTIONS = [{ value: '', label: 'All countries' }, ...COUNTRY_OPTIONS]

export const SORT_OPTIONS = [
  { value: '', label: 'Most experienced first (usual order)' },
  { value: 'experience_desc', label: 'Most experienced first' },
  { value: 'experience_asc', label: 'Least experienced first' },
]

const label = 'mb-1.5 block text-[13px] font-medium text-ink'

/** A short question with a few answers shown as buttons (one can be picked) */
function ChoiceRow({ legend, options, value, onPick }) {
  return (
    <fieldset>
      <legend className={label}>{legend}</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={legend}>
        {options.map((option) => {
          const selected = value === option.value
          return (
            <button
              key={option.value || 'any'}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onPick(option.value)}
              className={`min-h-[44px] rounded-control border px-4 text-[14px] font-semibold transition-colors ${
                selected ? 'border-primary bg-primary-light text-primary' : 'border-line-strong bg-surface text-ink hover:bg-subtle'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/**
 * The extra filters, kept out of the main row so the page stays simple: specialist type, age, consultation type, language, country, how to
 * sort, and a name search. Changes apply straight away; the count in the button shows how many are on.
 */
export default function FilterDialog({ open, onClose, languageOptions, values, onChange, onClear, resultCount }) {
  const closeRef = useRef(null)

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="filters-title">
      <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-dialog bg-surface p-6 shadow-elev-3 sm:rounded-dialog sm:p-8">
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-ink"
          aria-label="Close filters"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <h2 id="filters-title" className="pr-10 text-[22px] font-bold leading-[1.25] text-ink">
          Filters
        </h2>

        <div className="mt-6 space-y-6">
          <ChoiceRow legend="Specialist type" options={DOCTOR_TYPES} value={values.doctorType} onPick={(v) => onChange({ doctorType: v })} />

          <div>
            <label htmlFor="filter-age" className={label}>
              Patient age
            </label>
            <SelectMenu id="filter-age" value={values.age} onChange={(v) => onChange({ age: v })} options={AGE_FILTER_OPTIONS} />
          </div>

          <ChoiceRow legend="Consultation type" options={MODE_FILTER_OPTIONS} value={values.mode} onPick={(v) => onChange({ mode: v })} />

          <div>
            <label htmlFor="filter-language" className={label}>
              Preferred language
            </label>
            <SelectMenu id="filter-language" value={values.language} onChange={(v) => onChange({ language: v })} options={languageOptions} />
          </div>

          <div>
            <label htmlFor="filter-country" className={label}>
              Country
            </label>
            <SelectMenu id="filter-country" value={values.country} onChange={(v) => onChange({ country: v })} options={COUNTRY_FILTER_OPTIONS} />
            <p className="mt-1.5 text-[13px] leading-[1.45] text-muted">Specialists are registered to practise in one country. Pick yours to see who can see you.</p>
          </div>

          <div className="flex items-start justify-between gap-4">
            <div>
              <p id="verified-label" className="text-[14px] font-semibold text-ink">
                Verified specialists only
              </p>
              <p id="verified-hint" className="mt-0.5 text-[13px] leading-[1.45] text-muted">
                Their registration has been checked. Verified specialists are listed first either way.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={values.verifiedOnly}
              aria-labelledby="verified-label"
              aria-describedby="verified-hint"
              onClick={() => onChange({ verifiedOnly: !values.verifiedOnly })}
              className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors ${values.verifiedOnly ? 'bg-primary' : 'bg-line-input'}`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-surface shadow-elev-1 transition-transform ${values.verifiedOnly ? 'translate-x-5' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          <div>
            <label htmlFor="filter-sort" className={label}>
              Sort by
            </label>
            <SelectMenu id="filter-sort" value={values.sortBy} onChange={(v) => onChange({ sortBy: v })} options={SORT_OPTIONS} />
          </div>

          <div>
            <label htmlFor="filter-name" className={label}>
              Specialist or clinic name
            </label>
            <input
              id="filter-name"
              type="search"
              value={values.name}
              onChange={(e) => onChange({ name: e.target.value })}
              className="w-full min-h-[48px] rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted focus-visible:border-primary"
            />
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onClear}
            className="min-h-[48px] flex-1 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle"
          >
            Clear all
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] flex-1 rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed"
          >
            {resultCount > 0 ? `Show ${resultCount} ${resultCount === 1 ? 'specialist' : 'specialists'}` : 'Done'}
          </button>
        </div>
      </div>
    </div>
  )
}
