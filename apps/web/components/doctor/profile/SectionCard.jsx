'use client'

import { useState } from 'react'
import { Pencil } from 'lucide-react'
import BusyLabel from '@/components/ui/BusyLabel'

export const fieldCls = 'w-full min-h-[48px] rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted disabled:bg-subtle disabled:text-muted'
export const labelCls = 'mb-1.5 block text-[13px] font-medium text-ink'
export const errCls = 'mt-1.5 text-[13px] text-error'

/**
 * One block of the profile that can be edited on its own. It shows the facts; "Edit" swaps in the form; Save sends
 * only that block to the server and shows whatever the server says if it refuses.
 *
 *  view():               what to show normally
 *  form(draft, setDraft): the fields, given the working copy
 *  start():              a fresh working copy from the saved profile
 *  save(draft):          returns the changed fields for the server, or throws an Error with a message to show
 */
export default function SectionCard({ id, title, hint, view, form, start, save, onSaved }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const begin = () => {
    setDraft(start())
    setError('')
    setSaved(false)
    setEditing(true)
  }

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await save(draft)
      setEditing(false)
      setSaved(true)
      onSaved?.()
      setTimeout(() => setSaved(false), 3000)
    } catch (err) {
      setError(err.message || 'Could not save. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="rounded-card border border-line bg-surface p-4 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id={`${id}-title`} className="text-[18px] font-semibold text-ink">
            {title}
          </h2>
          {hint && <p className="mt-0.5 text-[13px] leading-[1.5] text-muted">{hint}</p>}
        </div>
        {!editing && (
          <button type="button" onClick={begin} className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-control px-3 text-[14px] font-semibold text-primary hover:bg-primary-light">
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Edit
          </button>
        )}
      </div>

      {saved && (
        <p role="status" className="mt-3 rounded-control bg-success-light p-3 text-[14px] text-success-text">
          Saved
        </p>
      )}

      {editing ? (
        <form onSubmit={submit} noValidate className="mt-4 space-y-5">
          {form(draft, (patch) => setDraft((d) => ({ ...d, ...patch })))}
          {error && (
            <p role="alert" className="rounded-control bg-error-light p-3 text-[14px] text-error">
              {error}
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button type="submit" disabled={saving} className="min-h-[48px] flex-1 rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text">
              {saving ? <BusyLabel>Saving...</BusyLabel> : 'Save'}
            </button>
            <button type="button" onClick={() => setEditing(false)} disabled={saving} className="min-h-[48px] flex-1 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-4">{view()}</div>
      )}
    </section>
  )
}

/** A label and its value in view mode. An empty value reads "Not set" so gaps are visible. */
export function Fact({ label, children }) {
  const empty = children === null || children === undefined || children === ''
  return (
    <div>
      <dt className="text-[13px] font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className={`mt-0.5 text-[15px] ${empty ? 'text-muted' : 'text-ink'}`}>{empty ? 'Not set' : children}</dd>
    </div>
  )
}

/** Tick-box chips for choosing several things (languages, days). */
export function ChipGroup({ legend, options, value, onChange, error }) {
  const toggle = (o) => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o])
  return (
    <fieldset>
      <legend className={labelCls}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o)
          return (
            <label key={o} className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-control border px-3 text-[14px] transition-colors focus-within:ring-2 focus-within:ring-primary ${on ? 'border-primary bg-primary-light font-semibold text-primary' : 'border-line-strong bg-surface text-body hover:bg-subtle'}`}>
              <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(o)} />
              {o}
            </label>
          )
        })}
      </div>
      {error && <p className={errCls}>{error}</p>}
    </fieldset>
  )
}
