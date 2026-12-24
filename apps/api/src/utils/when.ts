import type { CountryCode } from '../country-service/country.codes';
import { COUNTRY_CONFIG, US_STATE_TIMEZONE } from '../country-service/country.config';

/**
 * Times in emails are written in the reader's own clock, and always say which clock that is: a patient in Chicago and a
 * clinician in Kolkata each read their own time. (On the site the browser does this by itself.)
 */
type Reader = { country?: string | null; state?: string | null; timezone?: string | null };

const FALLBACK = COUNTRY_CONFIG.IND.defaultTimezone;

/** The clock of a clinician (they choose it) or a patient (worked out from their state in the USA, or their country). */
export const zoneOf = (who: Reader): string => {
    if (who.timezone) return who.timezone;
    const state = (who.state ?? '').trim();
    if (who.country === 'USA' && US_STATE_TIMEZONE[state]) return US_STATE_TIMEZONE[state]!;
    return COUNTRY_CONFIG[who.country as CountryCode]?.defaultTimezone ?? FALLBACK;
};

const part = (date: Date, zone: string, options: Intl.DateTimeFormatOptions, locale = 'en-IN') => new Intl.DateTimeFormat(locale, { ...options, timeZone: zone }).format(date);
const day = (date: Date, zone: string) => part(date, zone, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const time = (date: Date, zone: string) => part(date, zone, { hour: 'numeric', minute: '2-digit', hour12: true });
// "India Standard Time", "Central Standard Time": the full name, because few people know what CST is
const zoneName = (date: Date, zone: string) =>
    new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'long' }).formatToParts(date).find((p) => p.type === 'timeZoneName')?.value ?? zone;

const known = (zone: string) => {
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: zone });
        return zone;
    } catch {
        return FALLBACK;
    }
};

/** "Thursday, 24 December 2026, 12:47 pm (India Standard Time)", or with an end "12:47 pm to 1:17 pm (...)" */
export const whenFor = (who: Reader, start: Date, end?: Date): string => {
    const zone = known(zoneOf(who));
    return `${day(start, zone)}, ${time(start, zone)}${end ? ` to ${time(end, zone)}` : ''} (${zoneName(start, zone)})`;
};
