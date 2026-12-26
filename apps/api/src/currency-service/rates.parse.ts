/**
 * Reading a rate out of each free source's answer. Pure functions, so they can be tested without the network.
 * Each returns { rate, asOf } for 1 USD in INR, or null when the answer is not usable.
 */
export type ParsedRate = { rate: number; asOf: Date };

/** A US dollar has been worth roughly 40 to 150 rupees for decades; anything outside this range is a bad answer, not a rate. */
export const PLAUSIBLE = { min: 20, max: 300 };

export const plausible = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= PLAUSIBLE.min && n <= PLAUSIBLE.max;

const validDate = (d: Date) => (Number.isNaN(d.getTime()) ? null : d);

/** open.er-api.com: { result: 'success', time_last_update_unix, rates: { INR } } */
export const parseOpenEr = (json: any): ParsedRate | null => {
    if (!json || json.result !== 'success') return null;
    const rate = json.rates?.INR;
    const asOf = validDate(new Date(Number(json.time_last_update_unix) * 1000));
    return plausible(rate) && asOf ? { rate, asOf } : null;
};

/** api.frankfurter.dev (European Central Bank reference rates): { date: 'YYYY-MM-DD', rates: { INR } } */
export const parseFrankfurter = (json: any): ParsedRate | null => {
    const rate = json?.rates?.INR;
    const asOf = typeof json?.date === 'string' ? validDate(new Date(`${json.date}T00:00:00Z`)) : null;
    return plausible(rate) && asOf ? { rate, asOf } : null;
};

/** fawazahmed0 currency-api: { date: 'YYYY-MM-DD', usd: { inr } } */
export const parseFawaz = (json: any): ParsedRate | null => {
    const rate = json?.usd?.inr;
    const asOf = typeof json?.date === 'string' ? validDate(new Date(`${json.date}T00:00:00Z`)) : null;
    return plausible(rate) && asOf ? { rate, asOf } : null;
};

export const SOURCES: { name: string; url: string; parse: (json: any) => ParsedRate | null }[] = [
    { name: 'open.er-api.com', url: 'https://open.er-api.com/v6/latest/USD', parse: parseOpenEr },
    { name: 'frankfurter.dev', url: 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR', parse: parseFrankfurter },
    { name: 'currency-api', url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', parse: parseFawaz },
];

/** Two answers agree when they are within this share of each other. */
export const AGREE_WITHIN = 0.03;
export const agree = (a: number, b: number) => Math.abs(a - b) / Math.max(a, b) <= AGREE_WITHIN;
