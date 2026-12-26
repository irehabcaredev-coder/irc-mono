// The brand's own pictures, drawn as flat shapes in the brand blue (see public/brand). Decorative: they sit beside text
// that says the same thing, so they are hidden from screen readers.
//   mark         the brain and R from the logo, in the logo's own colours
//   speech-ear   a voice reaching an ear: for specialists (audiology and speech)
//   care-heart   a person held in a caring hand: for patients
//   person-plus  a new person: for creating an account

export function BrandMark({ size = 40, className = '' }) {
  return <img src="/brand/mark.svg" alt="" aria-hidden="true" width={size} height={Math.round(size * 0.9)} className={`select-none ${className}`} draggable="false" />
}

export default function Art({ name, size = 96, className = '' }) {
  return <img src={`/brand/${name}.svg`} alt="" aria-hidden="true" width={size} height={size} className={`select-none ${className}`} draggable="false" />
}

/** The mark in a soft circle: the small brand badge used for the assistant and similar places. */
export function MarkBadge({ size = 36, className = '' }) {
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-surface ring-1 ring-line ${className}`} style={{ width: size, height: size }}>
      <BrandMark size={Math.round(size * 0.58)} />
    </span>
  )
}
