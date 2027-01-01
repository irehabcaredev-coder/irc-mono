/**
 * When a patient deletes their account, the specialist's notes of past visits are kept, because medical records may have
 * to be kept by law. What is taken out is who they were about: the name, phone number and email typed into that text.
 */
type Identity = { name?: string | null; email?: string | null; phone?: string | null };

// Names that are also everyday words. On their own they stay, or "she may return in May" would lose its meaning in a
// medical note; as part of the full name ("May Thomas") they are still removed.
const EVERYDAY = new Set(
    ('may june april august summer autumn dawn sunday monday friday will mark bill frank rich drew sue pat art ray rob grace hope joy faith rose lily ' +
        'daisy iris ivy violet olive ginger pearl ruby amber jade amen sunny stormy sky star river rain day night king prince price page young old long ' +
        'short little small strong hardy good best love bliss hand head foot bone heart back chest ear ears skin lane hill wood stone field brook west ' +
        'east north south white black brown green gray grey gold silver baker cook carter mason miller smith taylor walker hunter fisher potter bishop ' +
        'case cash chance chase clay cole cruz dale dean dell drake earl forest glen grant guy hale lance miles nick piers reed rusty ward wade the and ' +
        'for not one two she her his him kumar kumari devi bai lal').split(' '),
);

const escape = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A whole word in any script: "Asha" is not found inside "Ashaben"
const word = (pattern: string) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${pattern})(?![\\p{L}\\p{M}\\p{N}])`, 'giu');

const patterns = ({ name, email, phone }: Identity): Array<[RegExp, string]> => {
    const out: Array<[RegExp, string]> = [];
    if (email?.trim()) out.push([new RegExp(escape(email.trim()), 'gi'), '[email removed]']);

    const digits = (phone ?? '').replace(/\D/g, '');
    if (digits.length >= 7) {
        // With or without the country code, and however it was spaced
        const local = digits.slice(-10).split('').join('[\\s().-]*');
        out.push([new RegExp(`(?<!\\d)(?:\\+?\\d{1,3}[\\s().-]*|0)?(?:\\((?=\\d{2,4}\\)))?${local}(?!\\d)`, 'g'), '[phone removed]']);
    }

    const parts = (name ?? '').trim().split(/[\s.,]+/).filter(Boolean);
    if (parts.length > 1) out.push([word(parts.map(escape).join('[\\s.,]+')), '[name removed]']);
    for (const part of parts) {
        if ([...part].length >= 3 && !EVERYDAY.has(part.toLowerCase())) out.push([word(escape(part)), '[name removed]']);
    }
    return out;
};

/** A function that takes one patient's name, phone and email out of a text. */
export const identityRemover = (who: Identity) => {
    const rules = patterns(who);
    return (text: string | null): string | null => {
        if (!text) return text;
        const cleaned = rules.reduce((t, [find, replacement]) => t.replace(find, replacement), text);
        return cleaned.replace(/\[name removed\](?:\s+\[name removed\])+/g, '[name removed]');
    };
};
