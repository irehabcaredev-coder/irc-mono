'use client'

/**
 * A short "tick everything that applies" question shown as buttons (for example the ages a clinician sees, or whether they
 * see patients online or in person). Styled to match ConcernPicker, so the sign-up and profile screens look the same.
 */
export default function ChoiceChips({ id, legend, hint, options, value = [], onChange, error }) {
  const toggle = (key) => onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key])

  return (
    <fieldset aria-describedby={hint ? `${id}-hint` : undefined}>
      <legend className="text-sm font-medium text-gray-700">{legend}</legend>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-[13px] text-gray-500">
          {hint}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((item) => {
          const checked = value.includes(item.value)
          return (
            <label
              key={item.value}
              className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-control border px-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-primary ${
                checked ? 'border-primary bg-primary-light font-semibold text-primary' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggle(item.value)} />
              {item.label}
            </label>
          )
        })}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </fieldset>
  )
}
