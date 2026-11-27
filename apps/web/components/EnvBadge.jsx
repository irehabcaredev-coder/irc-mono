// Small corner badge on the pre-prod site so testers never mistake it for the real one.
// Shown only when the image is built with NEXT_PUBLIC_APP_ENV=preprod; production builds render nothing.
export default function EnvBadge() {
  if (process.env.NEXT_PUBLIC_APP_ENV !== 'preprod') return null
  return (
    <div
      className="pointer-events-none fixed bottom-3 left-3 z-[70] rounded-md bg-amber-500 px-2.5 py-1 text-xs font-bold tracking-wide text-black shadow-lg"
      title="Test site. It uses live data, so test carefully."
    >
      PRE-PROD
    </div>
  )
}
