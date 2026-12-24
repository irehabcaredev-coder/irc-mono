'use client'

import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Sparkles, X } from 'lucide-react'
import { fetchThread, sendThreadMessage } from '@/lib/messageApi'
import { assistMessaging } from '@/lib/ircAiApi'
import { ApiError } from '@/lib/apiClient'
import FilesPanel from '@/components/FilesPanel'
import BusyLabel from '@/components/ui/BusyLabel'

const LIMIT = 1000

const when = (iso) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/**
 * The follow-up notes between one patient and one doctor, as a dialog. Not live chat: nobody is expected to
 * answer at once. The same dialog serves both sides; `asPatient` says who is looking.
 */
export default function MessageThreadDialog({ otherId, otherName, asPatient, onClose, initialTab = 'notes' }) {
  const [tab, setTab] = useState(initialTab) // 'notes' | 'files'
  const queryClient = useQueryClient()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [suggesting, setSuggesting] = useState(false)
  const [suggestions, setSuggestions] = useState([])
  const closeRef = useRef(null)
  const listRef = useRef(null)

  const { data, isLoading, error: loadError } = useQuery({
    queryKey: ['thread', asPatient ? 'patient' : 'doctor', otherId],
    queryFn: () => fetchThread(otherId, { asPatient }),
    select: (r) => r?.data,
    enabled: !!otherId,
    refetchInterval: 20000,
    retry: false,
  })
  const messages = data?.messages || []

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // Opening the notes marks them read, so the "new" markers behind the dialog should clear
  useEffect(() => {
    if (data) queryClient.invalidateQueries({ queryKey: ['unreadNotes'] })
  }, [data, queryClient])

  // Newest at the bottom
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages.length])

  const send = async (e) => {
    e.preventDefault()
    const body = text.trim()
    if (!body || sending) return
    setSending(true)
    setError('')
    try {
      await sendThreadMessage(otherId, body, { asPatient })
      setText('')
      setSuggestions([])
      await queryClient.invalidateQueries({ queryKey: ['thread', asPatient ? 'patient' : 'doctor', otherId] })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setSending(false)
    }
  }

  const handleSuggestReplies = async () => {
    if (asPatient || messages.length === 0 || suggesting) return
    setSuggesting(true)
    setError('')
    try {
      const threadPayload = messages.slice(-15).map((m) => ({
        sender: m.fromMe ? 'doctor' : 'patient',
        content: m.body,
        sent_at: m.createdAt,
      }))
      const res = await assistMessaging({
        mode: 'suggest_replies',
        messages: threadPayload,
        patient_name: otherName || null,
        tone: 'warm',
      })
      const list = res?.data?.suggested_replies || res?.suggested_replies || []
      setSuggestions(list)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not suggest replies right now.')
    } finally {
      setSuggesting(false)
    }
  }

  const canSend = data ? data.canSend : false

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="thread-title">
      <div className="relative flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-dialog bg-surface shadow-elev-3 sm:rounded-dialog">
        <div className="flex items-start justify-between gap-3 border-b border-line p-5 pr-3">
          <div className="min-w-0">
            <h2 id="thread-title" className="truncate text-[20px] font-bold leading-[1.25] text-ink">
              {tab === 'files' ? 'Files with' : 'Notes with'} {otherName}
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">
              {tab === 'files'
                ? asPatient
                  ? 'Share reports with this specialist. Only this specialist can see them.'
                  : 'Files shared in this conversation. Only you and the patient can see them.'
                : asPatient
                  ? 'Ask a question or share an update. The specialist replies when they can.'
                  : 'Reply when it suits you. There is no live chat.'}
            </p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-ink" aria-label="Close">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div role="tablist" aria-label="Notes or files" className="flex gap-1 border-b border-line px-5 pt-2">
          {[['notes', 'Notes'], ['files', asPatient ? 'Reports' : 'Files']].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`min-h-[44px] border-b-2 px-3 text-[14px] font-semibold ${tab === id ? 'border-primary text-primary' : 'border-transparent text-body hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'files' ? (
          <div className="flex-1 overflow-y-auto p-5">
            <FilesPanel otherId={otherId} asPatient={asPatient} />
          </div>
        ) : (
        <>
        <div ref={listRef} className="min-h-[160px] flex-1 space-y-3 overflow-y-auto p-5" aria-live="polite">
          {isLoading ? (
            <p className="text-[14px] text-muted">Loading...</p>
          ) : loadError ? (
            <p role="alert" className="text-[14px] text-error">
              {loadError.message || 'Could not load the notes.'}
            </p>
          ) : messages.length === 0 ? (
            <p className="text-[14px] text-body">No notes yet. {asPatient ? 'Write the first one below.' : 'Waiting for the patient.'}</p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.fromMe ? 'items-end' : 'items-start'}`}>
                <p className={`max-w-[85%] whitespace-pre-wrap break-words rounded-card px-3.5 py-2.5 text-[15px] leading-[1.5] ${m.fromMe ? 'bg-primary-light text-ink' : 'bg-subtle text-ink'}`}>{m.body}</p>
                <span className="mt-1 text-[13px] text-muted tabular">{when(m.createdAt)}</span>
              </div>
            ))
          )}
        </div>

        <form onSubmit={send} className="border-t border-line p-5" noValidate>
          {data && !canSend ? (
            <p className="text-[14px] leading-[1.5] text-body">You have sent a few notes already. You can write again once the specialist replies.</p>
          ) : (
            <>
              {!asPatient && messages.length > 0 && (
                <div className="mb-2.5">
                  <button
                    type="button"
                    onClick={handleSuggestReplies}
                    disabled={suggesting || sending}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-line-strong bg-surface px-3 text-[13px] font-semibold text-ink transition-colors hover:bg-subtle disabled:opacity-50"
                  >
                    {suggesting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />}
                    {suggesting ? 'Drafting replies...' : 'Suggest reply'}
                  </button>
                  {suggestions.length > 0 && (
                    <div className="mt-2 space-y-1.5 rounded-control border border-line bg-subtle p-2.5">
                      <p className="text-[12px] font-medium text-muted">Click a draft to edit before sending:</p>
                      {suggestions.map((reply, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setText(reply.slice(0, LIMIT))
                            setSuggestions([])
                          }}
                          className="block w-full rounded-control border border-line bg-surface px-3 py-2 text-left text-[13px] leading-[1.45] text-ink transition-colors hover:bg-primary-light hover:text-primary"
                        >
                          {reply}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <label htmlFor="thread-text" className="sr-only">
                Your note
              </label>
              <textarea
                id="thread-text"
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, LIMIT))}
                rows={3}
                disabled={!data || sending}
                placeholder={asPatient ? 'For example: a question before the call, or how you are doing since.' : 'Write a reply'}
                className="w-full resize-none rounded-control border border-line-input bg-surface px-3 py-2.5 text-[16px] text-ink hover:border-muted disabled:bg-subtle"
              />
              {error && (
                <p role="alert" className="mt-2 text-[14px] text-error">
                  {error}
                </p>
              )}
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-[13px] text-muted tabular">
                  {text.length}/{LIMIT}
                </span>
                <button type="submit" disabled={!text.trim() || sending || !data} className="min-h-[44px] rounded-control bg-primary px-6 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text">
                  {sending ? <BusyLabel>Sending...</BusyLabel> : 'Send'}
                </button>
              </div>
            </>
          )}
          {asPatient && <p className="mt-3 text-[13px] leading-[1.5] text-muted">Not for emergencies. In an emergency, call your local emergency number.</p>}
        </form>
        </>
        )}
      </div>
    </div>
  )
}
