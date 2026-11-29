import RciGate from '@/components/doctor/RciGate'
import ContactConsentPrompt from '@/components/doctor/ContactConsentPrompt'
import ConcernsPrompt from '@/components/doctor/ConcernsPrompt'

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
