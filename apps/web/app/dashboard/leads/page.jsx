import { redirect } from 'next/navigation'

// Leads became the Patients screen (requests, notes and history in one place).
export default function LeadsPage() {
  redirect('/dashboard/patients')
}
