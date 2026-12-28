import dotenv from 'dotenv';
dotenv.config();

import prisma from '../config/prisma';
import { isValidTimeZone, suggestTimezone } from '../country-service/timezones';

/**
 * Gives every clinician without a valid time zone one, from their country, state and city. Only missing or invalid
 * zones are touched: a zone a clinician chose is never changed. Safe to run again.
 *
 *   ts-node src/scripts/backfill-timezones.ts            shows what would change (changes nothing)
 *   ts-node src/scripts/backfill-timezones.ts --apply    saves it
 *
 * A US clinician with no state on file is matched to a state by their city when only one state has that city; otherwise
 * they get the Eastern clock and are listed as "unclear" so a person can check them.
 */
const apply = process.argv.includes('--apply');

const main = async () => {
    const doctors = await prisma.doctor.findMany({
        where: { deletedAt: null },
        select: { id: true, email: true, country: true, state: true, city: true, timezone: true, onboardingStep: true },
    });
    const needs = doctors.filter((d) => !d.timezone || !isValidTimeZone(d.timezone));

    const plan: { id: string; zone: string; unclear: boolean; note: string }[] = [];
    for (const d of needs) {
        let state = d.state?.trim() || null;
        let unclear = false;
        let note = '';
        if (d.country === 'USA' && !state) {
            const matches = d.city ? await prisma.city.findMany({ where: { country: 'USA', name: { equals: d.city.trim(), mode: 'insensitive' } }, select: { state: true } }) : [];
            const states = [...new Set(matches.map((m) => m.state))];
            if (states.length === 1) { state = states[0]!; note = `state ${state} found from the city`; }
            else { unclear = true; note = states.length > 1 ? `city "${d.city}" is in ${states.length} states` : 'no state or known city'; }
        }
        if (d.timezone && !isValidTimeZone(d.timezone)) note = `${note ? note + '; ' : ''}replacing invalid "${d.timezone}"`;
        plan.push({ id: d.id, zone: suggestTimezone(d.country, state, d.city), unclear, note });
    }

    const byZone = new Map<string, number>();
    for (const p of plan) byZone.set(p.zone, (byZone.get(p.zone) ?? 0) + 1);
    console.log(`${doctors.length} clinicians, ${doctors.length - needs.length} already have a valid time zone, ${needs.length} need one.`);
    for (const [zone, n] of [...byZone].sort()) console.log(`  ${zone}: ${n}`);
    const unclear = plan.filter((p) => p.unclear);
    if (unclear.length) {
        console.log(`${unclear.length} could not be placed with confidence (given the default for their country):`);
        for (const u of unclear) console.log(`  ${u.id}  ${u.note}`);
    }

    if (!apply) {
        console.log('Dry run: nothing was changed. Run again with --apply to save.');
        return;
    }
    let done = 0;
    for (const [zone] of byZone) {
        const ids = plan.filter((p) => p.zone === zone).map((p) => p.id);
        // The condition is repeated so a zone chosen since the check above is never overwritten
        const r = await prisma.doctor.updateMany({ where: { id: { in: ids }, OR: [{ timezone: null }, { timezone: '' }, { timezone: { in: needs.filter((d) => d.timezone).map((d) => d.timezone!) } }] }, data: { timezone: zone } });
        done += r.count;
    }
    console.log(`Saved: ${done} clinicians updated.`);
};

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
