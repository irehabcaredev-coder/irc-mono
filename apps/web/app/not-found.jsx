import Link from 'next/link'
import BrandWordmark from '@/components/BrandWordmark'
import HelpLink from '@/components/HelpLink'
import Art from '@/components/brand/BrandArt'

export const metadata = { title: 'Page not found' }

// Shown for any address that does not exist, with the logo and clear ways back
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-page px-4 py-10">
      <Link href="/" className="mb-8 rounded-control" aria-label="iRehabCare home">
        <BrandWordmark size="lg" />
      </Link>
      <div className="w-full max-w-[440px] rounded-card border border-line bg-surface p-6 text-center sm:p-8">
        <Art name="speech-ear" size={96} className="mx-auto mb-2" />
        <h1 className="text-[24px] font-bold leading-[1.2] text-ink">Page not found</h1>
        <p className="mt-3 text-[15px] leading-[1.5] text-body">
          We could not find this page. The link may be old or have a typing mistake.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center justify-center rounded-control bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed"
          >
            Go to home page
          </Link>
          <Link
            href="/patients"
            className="inline-flex min-h-[48px] items-center justify-center rounded-control border border-line-strong bg-surface px-5 text-[14px] font-semibold text-ink hover:bg-subtle"
          >
            Find a specialist
          </Link>
        </div>
      </div>
      <HelpLink />
    </main>
  )
}
