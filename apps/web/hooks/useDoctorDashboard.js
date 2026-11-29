'use client'

import { useQuery } from '@tanstack/react-query'
import { useDoctorStore } from '@/store/useDoctorStore'
import { fetchDoctorDashboard, fetchDoctorProfile, getDoctorAppointments } from '@/lib/doctorApi'

/** The data behind the doctor's dashboard and analytics screens. React Query shares each request between them. */
export function useDoctorDashboard(range = 'month') {
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const doctorId = doctorAuth.doctorId

  const profile = useQuery({
    queryKey: ['doctorProfile', doctorId],
    queryFn: () => fetchDoctorProfile(doctorId),
    select: (r) => r?.data,
    enabled: !!doctorId && doctorAuth.isAuthed,
  })

  const appointments = useQuery({
    queryKey: ['doctorAppointments', doctorId],
    queryFn: async () => {
      const res = await getDoctorAppointments({ page: 1, limit: 200 })
      return Array.isArray(res) ? res : res.data || []
    },
    enabled: !!doctorId,
    refetchInterval: 30000,
  })

  const dash = useQuery({
    queryKey: ['doctorDashboard', doctorId, range],
    queryFn: () => fetchDoctorDashboard(range),
    select: (r) => r?.data,
    enabled: !!doctorId,
    refetchInterval: 60000,
    placeholderData: (prev) => prev, // keep the old numbers on screen while a new period loads
  })

  return { doctorId, doctorAuth, profile: profile.data, appointments: appointments.data || [], appointmentsLoading: appointments.isLoading, dash: dash.data, dashLoading: dash.isLoading }
}
