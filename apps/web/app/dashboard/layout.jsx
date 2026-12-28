import RciGate from '@/components/doctor/RciGate'
import ContactConsentPrompt from '@/components/doctor/ContactConsentPrompt'
import ConcernsPrompt from '@/components/doctor/ConcernsPrompt'
import { BRAND_NAME } from '@/lib/brand'

// The browser tab title for the doctor dashboard home; its sections name themselves
export const metadata = { title: { default: 'Specialist dashboard', template: `%s - ${BRAND_NAME}` } }

export default function DashboardLayout({ children }) {
  return (
    <RciGate>
      {/* Room for the phone's top bar and floating bottom bar */}
      <div className="pb-28 pt-14 lg:pb-0 lg:pt-0">{children}</div>
      <ContactConsentPrompt />
      <ConcernsPrompt />
    </RciGate>
  )
}
