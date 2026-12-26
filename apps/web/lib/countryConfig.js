// What differs by country for a clinician: the labels, the languages, the clock, the credential and how a bank account is
// described. Keep in step with apps/api/src/country-service/country.config.ts (the server is the one that enforces it).
// To support another country, add it here and there.

import { zoneOption } from './timezones.mjs'

const US_ZONES = [
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Phoenix', label: 'Arizona (no daylight saving)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'America/Anchorage', label: 'Alaska Time (AKT)' },
  { value: 'Pacific/Honolulu', label: 'Hawaii Time (HST)' },
]

export const COUNTRIES = {
  IND: {
    code: 'IND',
    name: 'India',
    flag: '🇮🇳',
    blurb: 'Registered with the Rehabilitation Council of India (RCI).',
    currency: { code: 'INR', symbol: '₹' },
    phoneIso: 'IN',
    languages: ['English', 'Hindi', 'Bengali', 'Assamese', 'Tamil', 'Telugu', 'Marathi', 'Gujarati', 'Kannada', 'Malayalam', 'Punjabi', 'Urdu'],
    timezones: [{ value: 'Asia/Kolkata', label: 'India Standard Time (IST)' }],
    defaultTimezone: 'Asia/Kolkata',
    credential: 'RCI',
    stateLabel: 'State',
    postalRequired: false,
    bank: {
      codeLabel: 'IFSC code',
      codeHint: 'For example HDFC0001234',
      codeMax: 11,
      accountHint: '9 to 18 digits',
      accountType: false,
    },
  },
  USA: {
    code: 'USA',
    name: 'United States',
    flag: '🇺🇸',
    blurb: 'Certified by ASHA (CCC-SLP or CCC-A).',
    currency: { code: 'USD', symbol: '$' },
    phoneIso: 'US',
    languages: ['English', 'Spanish', 'Mandarin', 'Cantonese', 'Hindi', 'Tagalog', 'Vietnamese', 'Arabic', 'French', 'Korean', 'Russian', 'Portuguese', 'American Sign Language'],
    timezones: US_ZONES,
    defaultTimezone: 'America/New_York',
    credential: 'ASHA',
    stateLabel: 'State',
    postalRequired: true,
    bank: {
      codeLabel: 'Routing number',
      codeHint: '9 digits, at the bottom left of a cheque',
      codeMax: 9,
      accountHint: '4 to 17 digits',
      accountType: true,
    },
  },
}

export const COUNTRY_LIST = Object.values(COUNTRIES)

/** The settings for a country code, falling back to India for anything unknown (every doctor registered so far is in India). */
export const countryOf = (code) => COUNTRIES[code] || COUNTRIES.IND

/** The clock most of a US state uses, to suggest a time zone once the doctor picks a city. They can change it. */
export const US_STATE_TIMEZONE = {
  Alabama: 'America/Chicago', Alaska: 'America/Anchorage', Arizona: 'America/Phoenix', Arkansas: 'America/Chicago', California: 'America/Los_Angeles',
  Colorado: 'America/Denver', Connecticut: 'America/New_York', Delaware: 'America/New_York', 'District of Columbia': 'America/New_York', Florida: 'America/New_York',
  Georgia: 'America/New_York', Hawaii: 'Pacific/Honolulu', Idaho: 'America/Denver', Illinois: 'America/Chicago', Indiana: 'America/New_York', Iowa: 'America/Chicago',
  Kansas: 'America/Chicago', Kentucky: 'America/New_York', Louisiana: 'America/Chicago', Maine: 'America/New_York', Maryland: 'America/New_York',
  Massachusetts: 'America/New_York', Michigan: 'America/New_York', Minnesota: 'America/Chicago', Mississippi: 'America/Chicago', Missouri: 'America/Chicago',
  Montana: 'America/Denver', Nebraska: 'America/Chicago', Nevada: 'America/Los_Angeles', 'New Hampshire': 'America/New_York', 'New Jersey': 'America/New_York',
  'New Mexico': 'America/Denver', 'New York': 'America/New_York', 'North Carolina': 'America/New_York', 'North Dakota': 'America/Chicago', Ohio: 'America/New_York',
  Oklahoma: 'America/Chicago', Oregon: 'America/Los_Angeles', Pennsylvania: 'America/New_York', 'Rhode Island': 'America/New_York', 'South Carolina': 'America/New_York',
  'South Dakota': 'America/Chicago', Tennessee: 'America/Chicago', Texas: 'America/Chicago', Utah: 'America/Denver', Vermont: 'America/New_York',
  Virginia: 'America/New_York', Washington: 'America/Los_Angeles', 'West Virginia': 'America/New_York', Wisconsin: 'America/Chicago', Wyoming: 'America/Denver',
}

/** Cities on the other side of their state's usual clock line, "City|State". Keep in step with apps/api/src/country-service/timezones.ts. */
export const US_CITY_TIMEZONE = {
  'El Paso|Texas': 'America/Denver', 'Pensacola|Florida': 'America/Chicago', 'Panama City|Florida': 'America/Chicago', 'Destin|Florida': 'America/Chicago',
  'Fort Walton Beach|Florida': 'America/Chicago', 'Evansville|Indiana': 'America/Chicago', 'Gary|Indiana': 'America/Chicago', 'Hammond|Indiana': 'America/Chicago',
  'Valparaiso|Indiana': 'America/Chicago', 'Bowling Green|Kentucky': 'America/Chicago', 'Owensboro|Kentucky': 'America/Chicago', 'Paducah|Kentucky': 'America/Chicago',
  'Knoxville|Tennessee': 'America/New_York', 'Chattanooga|Tennessee': 'America/New_York', 'Johnson City|Tennessee': 'America/New_York', 'Kingsport|Tennessee': 'America/New_York',
  'Iron Mountain|Michigan': 'America/Chicago', 'Ironwood|Michigan': 'America/Chicago', 'Menominee|Michigan': 'America/Chicago', 'Scottsbluff|Nebraska': 'America/Denver',
  'Rapid City|South Dakota': 'America/Denver', 'Goodland|Kansas': 'America/Denver', "Coeur d'Alene|Idaho": 'America/Los_Angeles', 'Lewiston|Idaho': 'America/Los_Angeles',
  'Moscow|Idaho': 'America/Los_Angeles', 'Sandpoint|Idaho': 'America/Los_Angeles', 'Ontario|Oregon': 'America/Boise',
}

/** The clock to suggest for a place (the doctor can change it): India is one clock; the USA goes by city, then state. */
export const suggestTimezone = (countryCode, state, city) =>
  (countryCode === 'USA' ? US_CITY_TIMEZONE[`${(city || '').trim()}|${(state || '').trim()}`] || US_STATE_TIMEZONE[(state || '').trim()] : null) || countryOf(countryCode).defaultTimezone

/** "Central Time (CT)" for "America/Chicago", from the country's own list. */
export const timezoneLabel = (countryCode, zone) => countryOf(countryCode).timezones.find((z) => z.value === zone)?.label || (zone ? zoneOption(zone).label : '')

/** A short label for showing next to hours ("CT", "IST"), from the browser's own names for the zone. */
export function timezoneAbbreviation(zone, date = new Date()) {
  if (!zone) return ''
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' }).formatToParts(date).find((p) => p.type === 'timeZoneName')?.value || ''
  } catch {
    return ''
  }
}
