import { COUNTRY_CONFIG } from '../country-service/country.config';
import type { CountryCode } from '../country-service/country.codes';

/**
 * The consultation fee is typed in whole units of the clinician's own currency (rupees in India, dollars in the United
 * States) and stored in the smaller unit (paise, cents). These are the limits and the checks, in one place.
 */
export const FEE_LIMITS: Record<'INR' | 'USD', { min: number; max: number }> = {
    INR: { min: 1, max: 100_000 },
    USD: { min: 1, max: 5_000 },
};

export const currencyOf = (country: string | null | undefined): 'INR' | 'USD' => COUNTRY_CONFIG[country as CountryCode]?.currency ?? 'INR';

/** At most two decimal places, and a real number (not NaN, not Infinity). */
export const hasAtMostTwoDecimals = (n: number) => Number.isFinite(n) && Math.abs(Math.round(n * 100) - n * 100) < 1e-6;

/** The message to show when the fee is not acceptable for this country, or null when it is. */
export const feeProblem = (country: string | null | undefined, amount: unknown): string | null => {
    const currency = currencyOf(country);
    const { min, max } = FEE_LIMITS[currency];
    const symbol = currency === 'USD' ? '$' : '₹';
    if (typeof amount !== 'number' || !Number.isFinite(amount)) return 'Enter your consultation fee as a number';
    if (!hasAtMostTwoDecimals(amount)) return 'Use at most two decimal places in your fee';
    if (amount < min) return `Your fee must be at least ${symbol}${min}`;
    if (amount > max) return `Your fee cannot be more than ${symbol}${max.toLocaleString('en-US')}`;
    return null;
};

/** 499.5 rupees -> 49950 paise. Only call after feeProblem returned null. */
export const toMinorUnits = (amount: number) => Math.round(amount * 100);
