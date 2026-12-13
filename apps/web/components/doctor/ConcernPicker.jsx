'use client'

import { groupsForSpecialty } from '@/lib/concerns'

/**
 * "What do you treat?" under the specialty. Tick everything that applies. Patients searching for these concerns are
 * shown the doctors who ticked them. The ticked areas are also shown on the public profile.
 */
export default function ConcernPicker({ specialty, value = [], onChange, error }) {
  const groups = groupsForSpecialty(specialty)
  if (groups.length === 0) return null

  const toggle = (key) => onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key])

  return (
    <fieldset className="mt-6" aria-describedby="concern-help">
      <legend className="text-sm font-medium text-gray-700">What do you treat? *</legend>
      <p id="concern-help" className="mt-1 text-[13px] text-gray-500">
        Tick everything that applies. Patients searching for these concerns will find you. They are also shown on your public profile, so tick only what you are qualified to treat.
      </p>

      <div className="mt-4 space-y-5">
        {groups.map((group) => (
          <div key={group.id}>
            {groups.length > 1 && <p className="mb-2 text-sm font-semibold text-gray-900">{group.title}</p>}
            <div className="flex flex-wrap gap-2">
              {group.items.map((item) => {
                const checked = value.includes(item.key)
                return (
                  <label
                    key={item.key}
                    className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-control border px-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-primary ${
                      checked ? 'border-primary bg-primary-light font-semibold text-primary' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggle(item.key)} />
                    {item.label}
                  </label>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </fieldset>
  )
}
