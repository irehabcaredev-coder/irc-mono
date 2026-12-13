import { BRAND_NAME } from '@/lib/brand'
// The browser tab title for this part of the site ("Find a specialist - iRehabCare")
export const metadata = { title: { default: 'Find a specialist', template: `%s - ${BRAND_NAME}` } }

export default function Layout({ children }) {
  return children
}
