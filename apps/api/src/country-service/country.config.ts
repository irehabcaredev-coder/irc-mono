import type { CountryCode } from './country.codes';

/**
 * What differs by country for a clinician: the clock, the credential they must hold, how the bank account is described
 * and checked. The website keeps the same list in apps/web/lib/countryConfig.js, with the labels. Add a country here and
 * there to support it.
 */
export const COUNTRY_CONFIG: Record<CountryCode, { name: string; currency: 'INR' | 'USD'; credential: 'RCI' | 'ASHA'; timezones: string[]; defaultTimezone: string; postalCodeRequired: boolean; stateRequired: boolean }> = {
    IND: {
        name: 'India',
        currency: 'INR',
        credential: 'RCI',
        timezones: ['Asia/Kolkata'],
        defaultTimezone: 'Asia/Kolkata',
        postalCodeRequired: false,
        stateRequired: false,
    },
    USA: {
        name: 'United States',
        currency: 'USD',
        credential: 'ASHA',
        timezones: ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu'],
        defaultTimezone: 'America/New_York',
        postalCodeRequired: true,
        stateRequired: true,
    },
};

export const timezoneAllowed = (country: CountryCode, timezone: string) => COUNTRY_CONFIG[country].timezones.includes(timezone);

/** The clock most of a US state uses; the doctor can change it. Used to suggest a timezone when they pick a city. */
export const US_STATE_TIMEZONE: Record<string, string> = {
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
};
