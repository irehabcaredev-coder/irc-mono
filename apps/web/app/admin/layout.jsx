import AdminNav from '@/components/admin/AdminNav'

// The browser tab title for this part of the site ("Admin - iRehabCare")
export const metadata = { title: 'Admin', robots: { index: false, follow: false } }

export default function Layout({ children }) {
  return (
    <>
      <AdminNav />
      {children}
    </>
  )
}
