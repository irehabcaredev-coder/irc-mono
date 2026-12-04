'use client'

import ChatInterface from '@/components/patients/ChatInterface'
import { useDoctorAIChat } from '@/hooks/useDoctorAIChat'

const DOCTOR_COPY = {
  title: 'Ask anything about your practice',
  text: 'For example: a draft reply to a patient, how to explain a result in plain words, or a summary of a session you want to write up.',
  disclaimer: 'AI can be wrong. Check anything clinical yourself before relying on it, and do not share patient names or phone numbers here.',
}

/** The doctor's Ask AI: the shared chat screen, talking to the doctor's AI service. */
export default function DoctorChatInterface() {
  // The chat fills the space under the phone's top bar and above its bottom bar; on a computer it fills the page
  return <ChatInterface useChat={useDoctorAIChat} copy={DOCTOR_COPY} heightClass="h-[calc(100dvh-10.5rem)] lg:h-[calc(100dvh-4rem)]" />
}
