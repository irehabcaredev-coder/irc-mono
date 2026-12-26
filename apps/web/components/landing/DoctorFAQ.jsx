import { ChevronDown } from 'lucide-react'

// Answers describe what the platform does today. Anything about fees, commission or payout timing is
// deliberately left out: add it here once the business terms are final.
const FAQS = [
  {
    q: 'How do I join as a specialist?',
    a: 'Create an account with your email and confirm it with a one-time code. Then fill in five short steps: where you practise, your personal details, the provider agreement, your professional details, and your practice details (address, days, hours and fee). Your progress is saved, so you can stop and finish later.',
  },
  {
    q: 'How do patients find me?',
    a: 'Patients search by their concern and city, and your profile appears in the results. When a patient views your profile, you get an email so you can follow up.',
  },
  {
    q: 'How do consultations work?',
    a: 'Consultations happen over video, right in the browser, so there is nothing to install. You schedule a meeting from your dashboard, and both you and the patient join from the meeting link, which opens 10 minutes before the start time.',
  },
  {
    q: 'How do I get paid?',
    a: 'Online payment for consultations is not switched on yet. You can add your bank details from your profile at any time; they are only needed before you receive a payout.',
  },
  {
    q: 'What do I need to take a consultation?',
    a: 'A phone or computer with a camera and microphone, a stable internet connection, and a modern browser such as Chrome, Safari or Edge.',
  },
]

export default function DoctorFAQ() {
  return (
    <section className="border-t border-line bg-page px-4 py-14 sm:px-6 lg:px-8 lg:py-20" aria-labelledby="doctor-faq">
      <div className="mx-auto max-w-[760px]">
        <h2 id="doctor-faq" className="text-[24px] font-semibold leading-[1.3] text-ink">
          Frequently asked questions
        </h2>

        <div className="mt-8 divide-y divide-line-strong border-y border-line-strong">
          {FAQS.map((item) => (
            <details key={item.q} className="group py-1">
              <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {item.q}
                <ChevronDown className="h-5 w-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="pb-4 pr-9 text-[15px] leading-[1.6] text-body">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
