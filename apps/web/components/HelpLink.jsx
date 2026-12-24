import { HELP_EMAIL, HELP_MAILTO } from '@/lib/contact'

/** One line under forms and in menus: who to write to when stuck */
export default function HelpLink({ className = '' }) {
  return (
    <p className={`text-center text-[14px] text-body ${className}`}>
      Stuck or something not working? Email us at{' '}
      <a href={HELP_MAILTO} className="font-semibold text-primary underline-offset-2 hover:underline">
        {HELP_EMAIL}
      </a>
    </p>
  )
}
