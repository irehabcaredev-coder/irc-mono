import { redirect } from 'next/navigation'

// Settings now live inside the Profile screen (the Account section at the bottom).
export default function SettingsPage() {
  redirect('/dashboard/profile#account')
}
