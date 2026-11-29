'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { useDoctorStore } from '@/store/useDoctorStore'
import { CancelDialog, RescheduleDialog, SummaryDialog } from '@/components/doctor/AppointmentDialogs'
import MessageThreadDialog from '@/components/MessageThreadDialog'
import { declineChangeRequest } from '@/lib/appointmentApi'

/**
 * Everything a doctor can do to an appointment from a card: join, notes, reports, write it up, change the time, cancel,
 * answer a patient's request. The Appointments screen and each patient's page share this.
 *
 * `cardProps` is spread onto <DoctorAppointmentCard>; `host` is rendered once on the page (it holds the dialogs);
 * `openSummary` and `openThread` let the page open those directly; `error` is a message to show.
 */
export function useAppointmentActions() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const doctorId = useDoctorStore((state) => state.doctorAuth.doctorId)
  const [dialog, setDialog] = useState(null) // { kind: 'summary' | 'reschedule' | 'cancel', appointment }
  const [thread, setThread] = useState(null) // { id, name, tab }
  const [keeping, setKeeping] = useState('')
  const [error, setError] = useState('')

  const refresh = () => {
    for (const key of ['doctorAppointments', 'doctorDashboard', 'doctorPatients', 'doctorPatient']) queryClient.invalidateQueries({ queryKey: [key] })
  }
  const done = () => {
    setDialog(null)
    refresh()
  }

  const openThread = (patient, tab = 'notes') => patient?.id && setThread({ id: patient.id, name: patient.name || 'Patient', tab })

  const keepAsIs = async (a) => {
    setKeeping(a.id)
    setError('')
    try {
      await declineChangeRequest(a.id)
      refresh()
    } catch (e) {
      setError(e.message || 'Could not answer the request. Please try again.')
    } finally {
      setKeeping('')
    }
  }

  const cardProps = {
    keeping,
    onJoin: (id) => router.push(`/meeting/${id}`),
    onNotes: (a) => openThread(a.patient, 'notes'),
    onFiles: (a) => openThread(a.patient, 'files'),
    onSummary: (a) => setDialog({ kind: 'summary', appointment: a }),
    onReschedule: (a) => setDialog({ kind: 'reschedule', appointment: a }),
    onCancel: (a) => setDialog({ kind: 'cancel', appointment: a }),
    onKeep: keepAsIs,
  }

  const host = (
    <>
      {dialog?.kind === 'summary' && (
        <SummaryDialog
          appointment={dialog.appointment}
          onClose={() => setDialog(null)}
          onSaved={done}
          onAttachPdf={() => {
            const a = dialog.appointment
            setDialog(null)
            openThread(a.patient, 'files')
          }}
        />
      )}
      {dialog?.kind === 'reschedule' && <RescheduleDialog appointment={dialog.appointment} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'cancel' && <CancelDialog appointment={dialog.appointment} onClose={() => setDialog(null)} onDone={done} />}
      {thread && <MessageThreadDialog otherId={thread.id} otherName={thread.name} initialTab={thread.tab} asPatient={false} onClose={() => setThread(null)} />}
    </>
  )

  return { cardProps, host, error, openSummary: (a) => setDialog({ kind: 'summary', appointment: a }), openThread }
}
