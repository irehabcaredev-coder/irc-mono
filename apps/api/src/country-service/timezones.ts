import type { CountryCode } from './country.codes';
import { COUNTRY_CONFIG, US_STATE_TIMEZONE } from './country.config';

/**
 * Time zones. A clinician may choose any real zone (they can practise from one place and keep hours on another clock),
 * so a zone is checked for being a real IANA name, not for fitting their country. The country only gives the suggestion.
 */
const SHAPE = /^[A-Z][A-Za-z0-9_+-]*(\/[A-Z][A-Za-z0-9_+-]*){1,2}$/;

export const isValidTimeZone = (zone: unknown): zone is string => {
    if (typeof zone !== 'string' || zone.length < 3 || zone.length > 60 || !SHAPE.test(zone)) return false;
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: zone });
        return true;
    } catch {
        return false;
    }
};

/** Any real time zone is allowed; the country's own list is only what the form offers first. */
export const timezoneAllowed = (_country: CountryCode, timezone: string) => isValidTimeZone(timezone);

/** Cities on the other side of a state's usual clock line. Keyed "City|State". */
export const US_CITY_TIMEZONE: Record<string, string> = {
    'El Paso|Texas': 'America/Denver',
    'Pensacola|Florida': 'America/Chicago',
    'Panama City|Florida': 'America/Chicago',
    'Destin|Florida': 'America/Chicago',
    'Fort Walton Beach|Florida': 'America/Chicago',
    'Evansville|Indiana': 'America/Chicago',
    'Gary|Indiana': 'America/Chicago',
    'Hammond|Indiana': 'America/Chicago',
    'Valparaiso|Indiana': 'America/Chicago',
    'Bowling Green|Kentucky': 'America/Chicago',
    'Owensboro|Kentucky': 'America/Chicago',
    'Paducah|Kentucky': 'America/Chicago',
    'Knoxville|Tennessee': 'America/New_York',
    'Chattanooga|Tennessee': 'America/New_York',
    'Johnson City|Tennessee': 'America/New_York',
    'Kingsport|Tennessee': 'America/New_York',
    'Iron Mountain|Michigan': 'America/Chicago',
    'Ironwood|Michigan': 'America/Chicago',
    'Menominee|Michigan': 'America/Chicago',
    'Scottsbluff|Nebraska': 'America/Denver',
    'Rapid City|South Dakota': 'America/Denver',
    'Goodland|Kansas': 'America/Denver',
    'Coeur d\'Alene|Idaho': 'America/Los_Angeles',
    'Lewiston|Idaho': 'America/Los_Angeles',
    'Moscow|Idaho': 'America/Los_Angeles',
    'Sandpoint|Idaho': 'America/Los_Angeles',
    'Ontario|Oregon': 'America/Boise',
};

/** The clock to suggest for a place. Always a real zone; the doctor can change it. */
export const suggestTimezone = (country: string | null | undefined, state?: string | null, city?: string | null): string => {
    const code = (country && country in COUNTRY_CONFIG ? country : 'IND') as CountryCode;
    if (code === 'USA') {
        const s = (state ?? '').trim();
        return US_CITY_TIMEZONE[`${(city ?? '').trim()}|${s}`] ?? US_STATE_TIMEZONE[s] ?? COUNTRY_CONFIG.USA.defaultTimezone;
    }
    return COUNTRY_CONFIG[code].defaultTimezone;
};
