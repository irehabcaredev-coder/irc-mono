/**
 * The label a button shows while it waits for the server ("Saving...", "Sending..."), with a spinning circle so people
 * can see it is working and do not tap again. Saves can take a few seconds.
 */
export default function BusyLabel({ children }) {
  return (
    <span className="inline-flex items-center justify-center gap-2" role="status" aria-live="polite">
      <svg className="h-4 w-4 shrink-0 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {children}
    </span>
  )
}
