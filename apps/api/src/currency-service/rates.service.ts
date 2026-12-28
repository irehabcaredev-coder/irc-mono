import prisma from '../config/prisma';
import { SOURCES, agree, type ParsedRate } from './rates.parse';

const BASE = 'USD';
const QUOTE = 'INR';
/** The sources publish once a day; checking every 3 hours keeps the rate within hours of the newest one. */
export const REFRESH_MS = 3 * 60 * 60 * 1000;
/** Past this age we still show the last rate, but say it is old. */
export const STALE_MS = 3 * 24 * 60 * 60 * 1000;

export type Rate = { base: 'USD'; quote: 'INR'; rate: number; asOf: string; source: string; stale: boolean };

type Row = { rate: number; source: string; asOf: Date; fetchedAt: Date };
let memory: Row | null = null;
let inflight: Promise<Row | null> | null = null;

const fetchOne = async (url: string): Promise<any> => {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
};

/**
 * Asks every source. The newest answer wins, but only when a second source agrees with it (within 3%) or is the only one
 * that answered. A single outlier is never trusted over the others.
 */
export const fetchFreshRate = async (): Promise<{ rate: number; source: string; asOf: Date } | null> => {
    const answers = (
        await Promise.all(
            SOURCES.map(async (s) => {
                try {
                    const parsed = s.parse(await fetchOne(s.url));
                    return parsed ? { ...parsed, source: s.name } : null;
                } catch {
                    return null;
                }
            }),
        )
    ).filter((a): a is ParsedRate & { source: string } => !!a);
    return pickRate(answers);
};

export const pickRate = (answers: (ParsedRate & { source: string })[]): { rate: number; source: string; asOf: Date } | null => {
    if (answers.length === 0) return null;
    if (answers.length === 1) return answers[0]!;
    const sorted = [...answers].sort((a, b) => b.asOf.getTime() - a.asOf.getTime());
    // The newest answer that at least one other source agrees with
    const trusted = sorted.find((a) => answers.some((b) => b !== a && agree(a.rate, b.rate)));
    return trusted ?? null;
};

const toRate = (row: Row, now: number): Rate => ({
    base: BASE,
    quote: QUOTE,
    rate: row.rate,
    asOf: row.asOf.toISOString(),
    source: row.source,
    stale: now - row.asOf.getTime() > STALE_MS,
});

const refresh = async (): Promise<Row | null> => {
    const fresh = await fetchFreshRate();
    if (!fresh) return null;
    const saved = await prisma.exchangeRate.upsert({
        where: { base_quote: { base: BASE, quote: QUOTE } },
        create: { base: BASE, quote: QUOTE, ...fresh },
        update: { ...fresh, fetchedAt: new Date() },
    });
    return { rate: saved.rate, source: saved.source, asOf: saved.asOf, fetchedAt: saved.fetchedAt };
};

/** The dollar-to-rupee rate, or null when no source has ever answered. Never throws. */
export const getUsdInr = async (now = Date.now()): Promise<Rate | null> => {
    try {
        if (!memory) {
            const row = await prisma.exchangeRate.findUnique({ where: { base_quote: { base: BASE, quote: QUOTE } } });
            if (row) memory = { rate: row.rate, source: row.source, asOf: row.asOf, fetchedAt: row.fetchedAt };
        }
        if (!memory || now - memory.fetchedAt.getTime() > REFRESH_MS) {
            // One refresh at a time, however many patients ask at once
            inflight ??= refresh().finally(() => { inflight = null; });
            const fresh = await inflight;
            if (fresh) memory = fresh;
            else if (memory) memory = { ...memory, fetchedAt: new Date(now - REFRESH_MS + 10 * 60 * 1000) }; // try again in ten minutes
        }
        return memory ? toRate(memory, now) : null;
    } catch {
        return memory ? toRate(memory, now) : null;
    }
};

/** For tests: forget what is cached in memory. */
export const resetRateMemory = () => { memory = null; inflight = null; };
