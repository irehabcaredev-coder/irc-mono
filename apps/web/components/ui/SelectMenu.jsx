'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

/**
 * A dropdown that looks the same on every device (the browser's own select does not), built to the
 * "listbox" pattern so keyboards and screen readers work:
 *   click, Enter, Space, Arrow Down/Up open it; Arrow keys, Home and End move; Enter or Space picks;
 *   Escape closes; typing a letter jumps to the next option starting with it.
 *
 * Props: id (put the <label htmlFor> on the same id), value, onChange(value), options [{ value, label }],
 * className (extra classes for the button), placeholder (shown when no option matches the value).
 */
export default function SelectMenu({ id, value, onChange, options, className = '', placeholder = 'Select' }) {
  const autoId = useId()
  const buttonId = id || `select-${autoId}`
  const listId = `${buttonId}-list`
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const wrapRef = useRef(null)
  const listRef = useRef(null)
  const typed = useRef({ text: '', timer: null })

  const selectedIndex = useMemo(() => Math.max(0, options.findIndex((o) => o.value === value)), [options, value])
  const selected = options.find((o) => o.value === value)

  // Close when the click or touch lands outside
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

  // Keep the highlighted option in view while arrowing through a long list
  useEffect(() => {
    if (!open) return
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const openMenu = () => {
    setActive(selectedIndex)
    setOpen(true)
  }

  const choose = (index) => {
    const option = options[index]
    if (option) onChange(option.value)
    setOpen(false)
  }

  const onKeyDown = (e) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        openMenu()
      }
      return
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setActive((i) => Math.min(options.length - 1, i + 1))
        break
      case 'ArrowUp':
        e.preventDefault()
        setActive((i) => Math.max(0, i - 1))
        break
      case 'Home':
        e.preventDefault()
        setActive(0)
        break
      case 'End':
        e.preventDefault()
        setActive(options.length - 1)
        break
      case 'Enter':
      case ' ':
        e.preventDefault()
        choose(active)
        break
      case 'Escape':
        e.preventDefault()
        setOpen(false)
        break
      case 'Tab':
        setOpen(false)
        break
      default:
        // Type-ahead: "sp" jumps to the first option starting with "sp"
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const t = typed.current
          clearTimeout(t.timer)
          t.text += e.key.toLowerCase()
          t.timer = setTimeout(() => (t.text = ''), 600)
          const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(t.text))
          if (hit >= 0) setActive(hit)
        }
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        id={buttonId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${buttonId}-opt-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
        className={`flex w-full min-h-[48px] items-center justify-between gap-2 rounded-control border bg-surface px-3 text-left text-[16px] text-ink hover:border-muted ${
          open ? 'border-primary' : 'border-line-input'
        } ${className}`}
      >
        <span className="min-w-0 break-words py-2 leading-snug">{selected ? selected.label : placeholder}</span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          className="absolute z-50 mt-1 max-h-72 w-full overflow-auto rounded-control border border-line bg-surface py-1 shadow-elev-2"
        >
          {options.map((option, index) => {
            const isSelected = option.value === value
            return (
              <li
                key={option.value || 'any'}
                id={`${buttonId}-opt-${index}`}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActive(index)}
                // mousedown, so the pick happens before the button loses focus
                onMouseDown={(e) => {
                  e.preventDefault()
                  choose(index)
                }}
                className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-2 px-3 py-2 text-[15px] leading-snug ${
                  index === active ? 'bg-primary-light' : ''
                } ${isSelected ? 'font-semibold text-ink' : 'text-body'}`}
              >
                <span className="min-w-0 break-words">{option.label}</span>
                {isSelected && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
