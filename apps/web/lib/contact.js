// Company contact details shown across the site
export const CONTACT_EMAIL = 'Hello@irehabcare.com'
export const CONTACT_PHONE = '+1 (303) 901-2968'
export const CONTACT_PHONE_HREF = 'tel:+13039012968'
export const CONTACT_ADDRESS_LINES = ['1125 N Peoria St', 'Aurora, CO 80010']

// Page where doctors pick a time to talk to the team (for example a Google Calendar appointment schedule, with Meet).
// Set NEXT_PUBLIC_BOOKING_URL at build time. While it is empty, the "Talk to our team" button falls back to email.
export const BOOKING_URL = process.env.NEXT_PUBLIC_BOOKING_URL || ''
