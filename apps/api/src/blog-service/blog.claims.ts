/**
 * Finds every price in a post. This is deliberately a plain text scan, not a model: a price must never get past
 * review because the writer forgot to mention it. Each hit becomes a claim a person has to verify or remove.
 */
export type PriceHit = { amount: string; currency: 'INR' | 'USD' | null; text: string };

const NUM = String.raw`\d[\d,]*(?:\.\d+)?`;
const SCALE = String.raw`(?:\s?(?:lakhs?|lacs?|crores?|thousand|k|million)\b)?`;
const SYMBOL = String.raw`(?:₹|Rs\.?|INR|\$|US\$|USD)\s?`;
const WORD_AFTER = String.raw`\s?(?:rupees|rs\.?|inr|usd|dollars)\b`;

const AMOUNT = String.raw`(?:${SYMBOL}${NUM}${SCALE}|${NUM}${SCALE}${WORD_AFTER})`;
// "₹15,000 to ₹40,000", "$500-$900", "₹15,000 - 40,000"
const PRICE = new RegExp(String.raw`${AMOUNT}(?:\s?(?:-|–|—|to)\s?(?:${AMOUNT}|${NUM}${SCALE}))?`, 'gi');

const currencyOf = (s: string): 'INR' | 'USD' | null => {
    if (/₹|\brs\.?|\binr\b|rupee|lakh|lac|crore/i.test(s)) return 'INR';
    if (/\$|\busd\b|dollar/i.test(s)) return 'USD';
    return null;
};

const sentenceAround = (text: string, index: number): string => {
    const start = Math.max(text.lastIndexOf('\n', index), text.lastIndexOf('. ', index) + 1, 0);
    const endDot = text.indexOf('. ', index);
    const endNl = text.indexOf('\n', index);
    const ends = [endDot === -1 ? text.length : endDot + 1, endNl === -1 ? text.length : endNl];
    return text.slice(start, Math.min(...ends)).replace(/\s+/g, ' ').trim().slice(0, 400);
};

export const findPrices = (markdown: string): PriceHit[] => {
    const hits: PriceHit[] = [];
    const seen = new Set<string>();
    for (const m of markdown.matchAll(PRICE)) {
        const amount = m[0].trim();
        const text = sentenceAround(markdown, m.index ?? 0);
        const key = `${amount}|${text}`;
        if (seen.has(key)) continue;
        seen.add(key);
        hits.push({ amount, currency: currencyOf(amount), text });
    }
    return hits;
};
