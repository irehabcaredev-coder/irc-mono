import { RciForm } from '@/components/doctor/RciGate'
import { HELP_EMAIL, HELP_MAILTO } from '@/lib/contact'

/**
 * For an Indian doctor without the Verified badge: what verification is, the two ways to get it, and the form.
 * `onVerified` reloads the profile once the number matches or the card is approved.
 */
export default function GetVerifiedCard({ onVerified }) {
  return (
    <section id="verify" aria-labelledby="verify-title" className="scroll-mt-20 rounded-card border border-warning/40 bg-warning-light p-4 sm:p-6">
      <h2 id="verify-title" className="text-[18px] font-semibold text-ink">
        Get the Verified badge
      </h2>
      <p className="mt-1 text-[15px] leading-[1.5] text-body">
        Patients trust doctors marked Verified. It shows once we have checked your RCI (Rehabilitation Council of India) registration.
      </p>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-[15px] leading-[1.5] text-body">
        <li>Type your RCI registration number below and press Verify. We check it against the RCI register straight away.</li>
        <li>If it is not found, upload a photo or PDF of your RCI card. Our team checks it and the badge appears once it is approved.</li>
      </ol>
      <div className="mt-4">
        <RciForm onVerified={onVerified} />
      </div>
      <p className="mt-4 text-[14px] text-body">
        Questions? Email{' '}
        <a href={HELP_MAILTO} className="font-semibold text-primary hover:text-primary-hover">
          {HELP_EMAIL}
        </a>
      </p>
    </section>
  )
}
