'use client'

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { usePatientStore } from '@/store/usePatientStore'
import { fetchPatientAppointments } from '@/lib/appointmentApi'
import { fetchMyRequests, fetchPatientProfile, fetchSavedDoctors } from '@/lib/patientApi'

/**
 * What the signed-in patient has done so far: appointments, doctors they asked, doctors they saved.
 * The dashboard and the menu both read this, so the menu shows only the places that have something in them.
 * React Query shares one request between every component that uses it.
 */
export function usePatientActivity() {
  const patientId = usePatientStore((state) => state.patientProfile?.patientId)
  const isAuthed = usePatientStore((state) => state.isAuthed)

  const profile = useQuery({
    queryKey: ['dashboardProfile', patientId],
    queryFn: () => fetchPatientProfile(patientId),
    select: (r) => r?.data,
    enabled: isAuthed && !!patientId,
    refetchInterval: 60000, // picks up the move from NEW to ACTIVE when a doctor schedules their first appointment
  })
  const appointments = useQuery({
    queryKey: ['patientAppointments'],
    queryFn: () => fetchPatientAppointments(1, 100),
    select: (r) => r?.data || [],
    enabled: isAuthed,
    refetchInterval: 60000,
  })
  const requests = useQuery({
    queryKey: ['myRequests'],
    queryFn: fetchMyRequests,
    select: (r) => r?.data || [],
    enabled: isAuthed,
  })
  const saved = useQuery({
    queryKey: ['savedDoctors', patientId],
    queryFn: () => fetchSavedDoctors(patientId),
    select: (r) => r?.data || [],
    enabled: isAuthed && !!patientId,
  })

  return useMemo(() => {
    const appointmentList = appointments.data || []
    const requestList = requests.data || []
    const savedList = saved.data || []
    const loading = profile.isLoading || appointments.isLoading || requests.isLoading || saved.isLoading
    return {
      loading,
      profile: profile.data,
      // NEW until the first appointment; the menu and dashboard follow this
      stage: profile.data?.stage || 'NEW',
      appointments: appointmentList,
      requests: requestList,
      saved: savedList,
      hasAppointments: appointmentList.some((a) => a.status !== 'CANCELLED'),
      hasSaved: savedList.length > 0,
      hasActivity: appointmentList.length + requestList.length + savedList.length > 0,
    }
  }, [profile.data, profile.isLoading, appointments.data, appointments.isLoading, requests.data, requests.isLoading, saved.data, saved.isLoading])
}
