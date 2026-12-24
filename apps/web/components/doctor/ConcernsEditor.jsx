'use client'

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import ConcernPicker from '@/components/doctor/ConcernPicker'
import { updateConcerns } from '@/lib/doctorApi'
import { keepValidConcerns } from '@/lib/concerns'
import BusyLabel from '@/components/ui/BusyLabel'

/** The concern ticks with a Save button, for doctors who need to fill them in (or change them) after registering. */
export default function ConcernsEditor({ doctorId, specialty, initial = [], onSaved, children }) {
  const queryClient = useQueryClient()
  const [value, setValue] = useState(keepValidConcerns(specialty, initial))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const save = async () => {
    if (value.length === 0) {
      setError('Choose at least one thing you treat')
      return
    }
    setSaving(true)
    setError('')
    try {
      await updateConcerns(value)
      await queryClient.invalidateQueries({ queryKey: ['doctorProfile', doctorId] })
      onSaved?.(value)
    } catch (e) {
      setError(e.message || 'Could not save. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <ConcernPicker specialty={specialty} value={value} onChange={(v) => { setValue(v); setError('') }} error={error} />
      <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="min-h-[44px] flex-1 rounded-control bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:opacity-50"
        >
          {saving ? <BusyLabel>Saving...</BusyLabel> : 'Save'}
        </button>
        {children}
      </div>
    </div>
  )
}
