'use client'

import { useDoctorStore } from '@/store/useDoctorStore'
import ShareProfileCard from '@/components/doctor/ShareProfileCard'

/** "Share your profile" on the doctor's Profile screen (on a phone this is where it lives; the computer dashboard also has it). */
export default function ShareProfileSection() {
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const name = useDoctorStore((state) => state.doctorProfile?.basic?.name)
  if (!doctorAuth.doctorId) return null
  return <ShareProfileCard doctorId={doctorAuth.doctorId} doctorName={name} />
}
