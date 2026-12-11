'use client'

import { useState, useRef, useEffect } from 'react'
import { Send, Paperclip, MessageSquare, Plus, PanelRightClose, PanelRightOpen, History, X, Loader2, Image as ImageIcon, FileText, Sparkles } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { useRehabAIChat } from '@/hooks/useRehabAIChat'
import BusyLabel from '@/components/ui/BusyLabel'

// Image/PDF analysis is switched off while the AI runs on text-only models; the code stays for when it returns.
const ATTACHMENTS_ENABLED = process.env.NEXT_PUBLIC_AI_ATTACHMENTS === 'true'

function formatChatDate(dateString) {
    if (!dateString) return ''
    const date = new Date(dateString)
    const now = new Date()
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24))

    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return 'Yesterday'
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

const PATIENT_COPY = {
    title: 'Ask about hearing, speech or voice',
    text: 'For example: what a hearing test involves, or what to expect at a first speech therapy visit.',
    disclaimer: 'AI gives general information, not medical advice or a diagnosis. In an emergency, call your local emergency number.',
}

/**
 * The Ask AI chat, shared by patients and doctors. `useChat` is the hook that talks to the right AI service for the
 * signed-in person (it must be the same hook on every render); `copy` is the wording for the empty screen and the
 * reminder under the box; `heightClass` sets how tall the chat is on that page.
 */
export default function ChatInterface({ useChat = useRehabAIChat, copy = PATIENT_COPY, heightClass = 'h-[calc(100dvh-11.5rem)] lg:h-[calc(100dvh-6rem)]' }) {
    const {
        sessionId,
        currentChatId,
        messages,
        chatHistory,
        isSessionLoading,
        isStreaming,
        isLoadingMessages,
        isChatHistoryLoading,
        error,
        isAuthed,
        sendMessage,
        loadChat,
        startNewChat,
        cancelStreaming,
        clearError,
    } = useChat()

    const [inputText, setInputText] = useState('')
    const [showHistory, setShowHistory] = useState(true) // Desktop sidebar state
    const [showMobileHistory, setShowMobileHistory] = useState(false) // Mobile overlay state
    const [attachedFile, setAttachedFile] = useState(null)
    const [attachmentPreview, setAttachmentPreview] = useState(null)
    const [attachmentType, setAttachmentType] = useState(null)
    const [isCreatingNewChat, setIsCreatingNewChat] = useState(false) // New chat creation state
    const [fileError, setFileError] = useState('')
    const messagesBoxRef = useRef(null)
    const fileInputRef = useRef(null)

    // Auto-scroll to bottom on new messages
    useEffect(() => {
        // Scroll the message list itself, not the whole page
        const box = messagesBoxRef.current
        if (box) box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' })
    }, [messages])

    const handleSendMessage = async () => {
        if (!inputText.trim() || isStreaming || isSessionLoading) return

        const text = inputText
        const attachment = attachedFile ? { file: attachedFile, previewUrl: attachmentPreview, type: attachmentType } : null

        setInputText('')
        setAttachedFile(null)
        setAttachmentPreview(null)
        setAttachmentType(null)

        await sendMessage(text, attachment)
    }

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            handleSendMessage()
        }
    }

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0]
        if (!file) return

        // Supported types per API: jpg, jpeg, png, pdf
        const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf']
        if (!allowedTypes.includes(file.type)) {
            setFileError('Please select a JPG, PNG, or PDF file')
            e.target.value = ''
            return
        }

        setFileError('')
        const isImage = file.type.startsWith('image/')
        const isPdf = file.type === 'application/pdf'

        // Validate file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            setFileError('File must be less than 5MB')
            e.target.value = ''
            return
        }

        if (attachmentPreview) {
            URL.revokeObjectURL(attachmentPreview)
        }

        setAttachedFile(file)
        setAttachmentType(file.type)

        if (isImage) {
            setAttachmentPreview(URL.createObjectURL(file))
        } else {
            setAttachmentPreview(null)
        }

        // Reset input
        e.target.value = ''
    }

    const removeAttachment = () => {
        setAttachedFile(null)
        setAttachmentType(null)
        if (attachmentPreview) {
            URL.revokeObjectURL(attachmentPreview)
            setAttachmentPreview(null)
        }
    }

    const handleChatSelect = async (chatId) => {
        await loadChat(chatId)
        setShowMobileHistory(false)
    }

    const handleNewChat = async () => {
        setIsCreatingNewChat(true)
        try {
            await startNewChat()
        } finally {
            setIsCreatingNewChat(false)
        }
        setShowMobileHistory(false)
    }

    const shell = `relative mx-auto my-4 flex ${heightClass} max-w-7xl overflow-hidden rounded-card border border-line bg-surface sm:my-6 lg:my-4`

    // Loading state - only show full-page loader on initial mount, not on new chat creation
    if (isSessionLoading && !isCreatingNewChat) {
        return (
            <div className={`${shell} items-center justify-center`}>
                <div className="text-center" role="status">
                    <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-primary" aria-hidden="true" />
                    <p className="text-[15px] text-body">Getting ready...</p>
                </div>
            </div>
        )
    }

    const historyList = (
        <ul className="space-y-1">
            {isChatHistoryLoading ? (
                <li className="flex justify-center py-4">
                    <Loader2 className="h-5 w-5 animate-spin text-muted" aria-label="Loading" />
                </li>
            ) : chatHistory.length === 0 ? (
                <li className="py-4 text-center text-[14px] text-muted">No chats yet.</li>
            ) : (
                chatHistory.map((chat) => {
                    const current = currentChatId === chat.chat_id
                    return (
                        <li key={chat.chat_id}>
                            <button
                                type="button"
                                onClick={() => handleChatSelect(chat.chat_id)}
                                aria-current={current ? 'true' : undefined}
                                className={`flex min-h-[48px] w-full items-center gap-3 rounded-control px-3 text-left transition-colors ${current ? 'bg-primary-light' : 'hover:bg-subtle'}`}
                            >
                                <MessageSquare className={`h-4 w-4 shrink-0 ${current ? 'text-primary' : 'text-muted'}`} aria-hidden="true" />
                                <span className="min-w-0 flex-1">
                                    <span className={`block truncate text-[14px] ${current ? 'font-semibold text-primary' : 'font-medium text-ink'}`}>{chat.title || 'Untitled chat'}</span>
                                    <span className="block text-[12px] text-muted">{formatChatDate(chat.updated_at || chat.created_at)}</span>
                                </span>
                            </button>
                        </li>
                    )
                })
            )}
        </ul>
    )

    const newChatButton = (
        <button
            type="button"
            onClick={handleNewChat}
            disabled={isCreatingNewChat}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60"
        >
            {isCreatingNewChat ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
            {isCreatingNewChat ? <BusyLabel>Creating...</BusyLabel> : 'New chat'}
        </button>
    )

    const iconButton = 'flex h-11 w-11 items-center justify-center rounded-control text-muted transition-colors hover:bg-subtle hover:text-ink'

    return (
        <div className={shell}>
            {/* Main chat area */}
            <div className="flex w-full min-w-0 flex-1 flex-col">
                <div className="flex min-h-[64px] items-center justify-between border-b border-line px-4 sm:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                        <button type="button" onClick={() => setShowMobileHistory(true)} className={`${iconButton} -ml-2 md:hidden`} aria-label="Chat history">
                            <History className="h-5 w-5" aria-hidden="true" />
                        </button>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary" aria-hidden="true">
                            <Sparkles className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                            <h2 className="truncate text-[16px] font-semibold leading-[1.3] text-ink">Ask AI</h2>
                            <p className="flex items-center gap-1.5 text-[12px] text-muted">
                                <span className={`h-2 w-2 rounded-full ${sessionId ? 'bg-success' : 'bg-warning'}`} aria-hidden="true" />
                                {sessionId ? 'Ready' : 'Connecting...'}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowHistory(!showHistory)}
                        className={`${iconButton} hidden md:flex`}
                        aria-label={showHistory ? 'Hide chat history' : 'Show chat history'}
                        aria-expanded={showHistory}
                    >
                        {showHistory ? <PanelRightClose className="h-5 w-5" aria-hidden="true" /> : <PanelRightOpen className="h-5 w-5" aria-hidden="true" />}
                    </button>
                </div>

                {error && (
                    <div role="alert" className="flex items-center justify-between gap-3 bg-error-light px-4 py-2.5">
                        <p className="text-[14px] text-error">{error}</p>
                        <button type="button" onClick={clearError} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-error hover:bg-surface/60" aria-label="Dismiss">
                            <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                    </div>
                )}

                {/* Messages */}
                <div ref={messagesBoxRef} className="flex-1 space-y-5 overflow-y-auto bg-page p-4 sm:p-6" aria-live="polite">
                    {isLoadingMessages ? (
                        <div className="flex h-full items-center justify-center">
                            <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading" />
                        </div>
                    ) : (
                        <>
                            {messages.length === 0 && (
                                <div className="mx-auto max-w-md pt-6 text-center">
                                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-light text-primary" aria-hidden="true">
                                        <Sparkles className="h-6 w-6" />
                                    </span>
                                    <h3 className="mt-4 text-[20px] font-semibold text-ink">{copy.title}</h3>
                                    <p className="mt-2 text-[15px] leading-[1.55] text-body">{copy.text}</p>
                                </div>
                            )}
                            {messages.map((msg) => (
                                <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <div className="max-w-[88%] sm:max-w-[70%]">
                                        {msg.attachment && (
                                            <div className="mb-2">
                                                {msg.attachment.type?.startsWith('image/') && msg.attachment.previewUrl ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img src={msg.attachment.previewUrl} alt="Attached" className="max-h-48 max-w-full rounded-control" />
                                                ) : (
                                                    <div className="inline-flex items-center gap-2 rounded-control border border-line bg-surface px-3 py-2 text-[14px] text-body">
                                                        <FileText className="h-4 w-4 text-muted" aria-hidden="true" />
                                                        <span className="max-w-[220px] truncate">{msg.attachment.name || 'Attached file'}</span>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                        <div
                                            className={`rounded-card px-4 py-3 text-[15px] leading-[1.55] ${
                                                msg.sender === 'user'
                                                    ? 'bg-primary text-white'
                                                    : msg.isError
                                                      ? 'bg-error-light text-error'
                                                      : 'border border-line bg-surface text-ink'
                                            }`}
                                        >
                                            {msg.isStreaming && !msg.text ? (
                                                <span className="inline-flex items-center gap-1" role="status" aria-label="Thinking">
                                                    {[0, 150, 300].map((d) => (
                                                        <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d}ms` }} />
                                                    ))}
                                                </span>
                                            ) : msg.sender === 'ai' && msg.text ? (
                                                <ReactMarkdown
                                                    components={{
                                                        h1: ({ children }) => <h1 className="mb-2 mt-1 text-[18px] font-bold">{children}</h1>,
                                                        h2: ({ children }) => <h2 className="mb-2 mt-3 text-[16px] font-bold">{children}</h2>,
                                                        h3: ({ children }) => <h3 className="mb-1 mt-3 text-[15px] font-bold">{children}</h3>,
                                                        p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                                                        ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-5">{children}</ul>,
                                                        ol: ({ children }) => <ol className="mb-2 list-decimal space-y-1 pl-5">{children}</ol>,
                                                        li: ({ children }) => <li>{children}</li>,
                                                        strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                                                        em: ({ children }) => <em className="italic">{children}</em>,
                                                        hr: () => <hr className="my-3 border-line" />,
                                                        blockquote: ({ children }) => <blockquote className="my-2 border-l-4 border-line-strong pl-3 text-body">{children}</blockquote>,
                                                        code: ({ inline, children }) =>
                                                            inline ? (
                                                                <code className="rounded-sm bg-subtle px-1 py-0.5 font-mono text-[13px]">{children}</code>
                                                            ) : (
                                                                <pre className="my-2 overflow-x-auto rounded-control bg-subtle p-3 font-mono text-[13px]"><code>{children}</code></pre>
                                                            ),
                                                    }}
                                                >
                                                    {msg.text}
                                                </ReactMarkdown>
                                            ) : (
                                                msg.text
                                            )}
                                        </div>
                                        <p className={`mt-1 text-[12px] text-muted tabular ${msg.sender === 'user' ? 'text-right' : 'text-left'}`}>{msg.time}</p>
                                    </div>
                                </div>
                            ))}
                        </>
                    )}
                </div>

                {/* Attachment preview */}
                {(attachmentPreview || attachedFile) && (
                    <div className="border-t border-line bg-surface px-4 pt-3">
                        {attachmentPreview ? (
                            <div className="relative inline-block">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={attachmentPreview} alt="Preview" className="h-20 rounded-control border border-line" />
                                <button type="button" onClick={removeAttachment} className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white" aria-label="Remove attachment">
                                    <X className="h-3 w-3" aria-hidden="true" />
                                </button>
                            </div>
                        ) : (
                            <div className="inline-flex items-center gap-2 rounded-control border border-line bg-surface px-3 py-2 text-[14px] text-body">
                                <FileText className="h-4 w-4 text-muted" aria-hidden="true" />
                                <span className="max-w-[220px] truncate">{attachedFile?.name || 'Attached file'}</span>
                                <button type="button" onClick={removeAttachment} className="ml-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white" aria-label="Remove attachment">
                                    <X className="h-3 w-3" aria-hidden="true" />
                                </button>
                            </div>
                        )}
                    </div>
                )}
                {fileError && (
                    <p role="alert" className="border-t border-line bg-surface px-4 pt-3 text-[14px] text-error">
                        {fileError}
                    </p>
                )}

                {/* Input */}
                <div className="border-t border-line bg-surface p-3 sm:p-4">
                    <div className="mx-auto flex max-w-4xl items-center gap-2">
                        {ATTACHMENTS_ENABLED && isAuthed !== false && (
                            <>
                                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,application/pdf" onChange={handleFileSelect} className="hidden" />
                                <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isStreaming} className={`${iconButton} disabled:opacity-50`} aria-label="Attach an image or PDF">
                                    {attachedFile ? (
                                        attachmentType?.startsWith('image/') ? <ImageIcon className="h-5 w-5 text-primary" aria-hidden="true" /> : <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
                                    ) : (
                                        <Paperclip className="h-5 w-5" aria-hidden="true" />
                                    )}
                                </button>
                            </>
                        )}
                        <label htmlFor="ask-ai-input" className="sr-only">
                            Your message
                        </label>
                        <input
                            id="ask-ai-input"
                            type="text"
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder={attachedFile ? 'What would you like to know about this file?' : 'Type your question'}
                            disabled={isStreaming || !sessionId}
                            className="min-h-[48px] min-w-0 flex-1 rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted disabled:bg-subtle"
                        />
                        {isStreaming ? (
                            <button type="button" onClick={cancelStreaming} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-error text-white transition-colors hover:opacity-90" aria-label="Stop">
                                <X className="h-5 w-5" aria-hidden="true" />
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={handleSendMessage}
                                disabled={!inputText.trim() || !sessionId}
                                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-primary text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text"
                                aria-label="Send"
                            >
                                <Send className="h-5 w-5" aria-hidden="true" />
                            </button>
                        )}
                    </div>
                    <p className="mx-auto mt-2 max-w-4xl text-[12px] leading-[1.5] text-muted">{copy.disclaimer}</p>
                </div>
            </div>

            {/* Chat history: right side on large screens */}
            <aside
                aria-label="Chat history"
                className={`hidden flex-col border-l border-line bg-surface transition-all duration-300 ease-in-out md:flex ${showHistory ? 'w-80' : 'w-0 overflow-hidden border-l-0'}`}
            >
                <div className="min-w-[20rem] border-b border-line p-4">{newChatButton}</div>
                <div className="min-w-[20rem] flex-1 overflow-y-auto p-4">
                    <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Recent</h3>
                    {historyList}
                </div>
            </aside>

            {/* Chat history: over the chat on phones */}
            {showMobileHistory && (
                <div className="absolute inset-0 z-20 flex flex-col bg-surface md:hidden" role="dialog" aria-modal="true" aria-label="Chat history">
                    <div className="flex min-h-[64px] items-center justify-between border-b border-line px-4">
                        <h3 className="text-[16px] font-semibold text-ink">Chat history</h3>
                        <button type="button" onClick={() => setShowMobileHistory(false)} className={iconButton} aria-label="Close">
                            <X className="h-5 w-5" aria-hidden="true" />
                        </button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4">
                        <div className="mb-4">{newChatButton}</div>
                        <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Recent</h3>
                        {historyList}
                    </div>
                </div>
            )}
        </div>
    )
}
