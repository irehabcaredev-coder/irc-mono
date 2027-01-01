/** For someone who opens the Ask AI address while the AI is off (an old link or bookmark). */
export default function AiOffNotice({ children }) {
  return (
    <div className="px-4 pt-8">
      <section className="mx-auto max-w-[560px] rounded-card border border-line bg-surface p-6 text-center">
        <h1 className="text-[22px] font-bold leading-[1.25] text-ink">Ask AI is switched off for now</h1>
        <p className="mt-2 text-[15px] leading-[1.55] text-body">{children}</p>
      </section>
    </div>
  )
}
