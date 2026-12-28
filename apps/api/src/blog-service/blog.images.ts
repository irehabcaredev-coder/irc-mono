import sharp from 'sharp';
import { randomUUID } from 'crypto';
import { putObject } from '../file-service/storage';

/**
 * Hero illustrations drawn in code, no text and no people, in the brand colours (DESIGN.md: navy, brand blue, light blue
 * tints; burgundy is reserved so it is not used). The scene says what the post is about and the slug seeds the layout,
 * so two posts on the same topic still look different.
 */
export const SCENES = ['hearing', 'speech', 'balance', 'children', 'voice', 'swallowing', 'general'] as const;
export type Scene = (typeof SCENES)[number];

const NAVY = '#001A4A';
const BLUE = '#285AE8';
const LIGHT = '#EAF0FF';
const MID = '#9DB5F5';
const SKY = '#C9D8FB';

/** Small, fast, repeatable random numbers from the slug */
const seeded = (text: string) => {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => {
        h = Math.imul(h ^ (h >>> 15), 2246822507);
        h = Math.imul(h ^ (h >>> 13), 3266489909);
        return ((h ^= h >>> 16) >>> 0) / 4294967296;
    };
};

const W = 1600;
const H = 900;

const arcs = (cx: number, cy: number, n: number, r0: number, step: number, from: number, to: number, color: string, width: number) =>
    Array.from({ length: n }, (_, i) => {
        const r = r0 + i * step;
        const a1 = (from * Math.PI) / 180, a2 = (to * Math.PI) / 180;
        const p = (a: number) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
        return `<path d="M ${p(a1)} A ${r} ${r} 0 0 1 ${p(a2)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${(1 - i / (n + 1)).toFixed(2)}"/>`;
    }).join('');

const bars = (x: number, y: number, n: number, gap: number, w: number, max: number, rnd: () => number, color: string) =>
    Array.from({ length: n }, (_, i) => {
        const hgt = 40 + rnd() * max;
        return `<rect x="${x + i * gap}" y="${y - hgt / 2}" width="${w}" height="${hgt.toFixed(0)}" rx="${w / 2}" fill="${color}"/>`;
    }).join('');

const dots = (rnd: () => number, n: number) =>
    Array.from({ length: n }, () => `<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * H).toFixed(0)}" r="${(6 + rnd() * 26).toFixed(0)}" fill="${rnd() > 0.5 ? SKY : MID}" opacity="${(0.25 + rnd() * 0.4).toFixed(2)}"/>`).join('');

const scene = (name: Scene, rnd: () => number): string => {
    const ox = 760 + rnd() * 80, oy = 400 + rnd() * 60;
    switch (name) {
        case 'hearing': {
            // an ear shape with sound waves arriving
            return `${arcs(ox - 360, oy, 5, 150, 62, -50, 50, BLUE, 16)}
<path d="M ${ox} ${oy - 230} C ${ox + 190} ${oy - 250} ${ox + 300} ${oy - 90} ${ox + 230} ${oy + 40} C ${ox + 190} ${oy + 120} ${ox + 110} ${oy + 130} ${ox + 120} ${oy + 230} C ${ox + 125} ${oy + 300} ${ox + 20} ${oy + 330} ${ox - 40} ${oy + 250}" fill="none" stroke="${NAVY}" stroke-width="30" stroke-linecap="round"/>
<path d="M ${ox + 40} ${oy - 120} C ${ox + 130} ${oy - 130} ${ox + 170} ${oy - 40} ${ox + 120} ${oy + 20} C ${ox + 90} ${oy + 55} ${ox + 60} ${oy + 70} ${ox + 70} ${oy + 120}" fill="none" stroke="${BLUE}" stroke-width="22" stroke-linecap="round"/>`;
        }
        case 'speech':
            return `<g transform="translate(${ox - 330} ${oy - 250})"><rect width="420" height="250" rx="60" fill="${NAVY}"/><path d="M 90 250 L 60 340 L 180 250 Z" fill="${NAVY}"/>${bars(80, 125, 11, 28, 14, 120, rnd, LIGHT)}</g>
<g transform="translate(${ox - 30} ${oy - 40})"><rect width="380" height="220" rx="56" fill="${BLUE}"/><path d="M 300 220 L 340 300 L 220 220 Z" fill="${BLUE}"/><circle cx="110" cy="110" r="18" fill="${LIGHT}"/><circle cx="190" cy="110" r="18" fill="${LIGHT}"/><circle cx="270" cy="110" r="18" fill="${LIGHT}"/></g>`;
        case 'balance': {
            const tilt = -6 + rnd() * 12;
            return `<g transform="translate(${ox} ${oy + 120}) rotate(${tilt})"><rect x="-340" y="0" width="680" height="26" rx="13" fill="${NAVY}"/><circle cx="-210" cy="-70" r="70" fill="${BLUE}"/><rect x="60" y="-150" width="150" height="150" rx="26" fill="${MID}"/></g>
<path d="M ${ox - 70} ${oy + 270} L ${ox} ${oy + 150} L ${ox + 70} ${oy + 270} Z" fill="${NAVY}"/>${arcs(ox, oy - 130, 3, 120, 60, 200, 340, SKY, 14)}`;
        }
        case 'children':
            return `<rect x="${ox - 300}" y="${oy + 40}" width="190" height="190" rx="28" fill="${BLUE}"/><circle cx="${ox + 20}" cy="${oy + 135}" r="95" fill="${NAVY}"/><path d="M ${ox + 150} ${oy + 230} L ${ox + 245} ${oy + 40} L ${ox + 340} ${oy + 230} Z" fill="${MID}"/><rect x="${ox - 190}" y="${oy - 150}" width="180" height="180" rx="26" fill="${SKY}"/><circle cx="${ox + 120}" cy="${oy - 60}" r="70" fill="${BLUE}" opacity="0.85"/>`;
        case 'voice':
            return `${bars(ox - 460, oy, 24, 32, 18, 330, rnd, NAVY)}<circle cx="${ox + 400}" cy="${oy}" r="46" fill="${BLUE}"/>${arcs(ox + 400, oy, 3, 90, 50, -60, 60, MID, 12)}`;
        case 'swallowing':
            return `<path d="M ${ox - 130} ${oy - 200} L ${ox + 130} ${oy - 200} L ${ox + 95} ${oy + 190} Q ${ox + 90} ${oy + 230} ${ox + 50} ${oy + 230} L ${ox - 50} ${oy + 230} Q ${ox - 90} ${oy + 230} ${ox - 95} ${oy + 190} Z" fill="${LIGHT}" stroke="${NAVY}" stroke-width="26" stroke-linejoin="round"/><path d="M ${ox - 108} ${oy - 20} L ${ox + 108} ${oy - 20} L ${ox + 95} ${oy + 190} Q ${ox + 90} ${oy + 214} ${ox + 50} ${oy + 214} L ${ox - 50} ${oy + 214} Q ${ox - 90} ${oy + 214} ${ox - 95} ${oy + 190} Z" fill="${BLUE}"/><path d="M ${ox + 250} ${oy - 120} q 40 70 0 110 q -40 -40 0 -110 Z" fill="${MID}"/>`;
        default:
            return `<circle cx="${ox}" cy="${oy}" r="210" fill="${NAVY}"/><circle cx="${ox + 70}" cy="${oy - 40}" r="130" fill="${BLUE}"/><circle cx="${ox + 120}" cy="${oy - 70}" r="64" fill="${LIGHT}"/>${arcs(ox, oy, 3, 260, 56, 20, 160, SKY, 12)}`;
    }
};

export const heroSvg = (slug: string, name: Scene, width = W, height = H): string => {
    const rnd = seeded(`${slug}:${name}`);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${LIGHT}"/><stop offset="1" stop-color="#F8FAFF"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>${dots(rnd, 9)}${scene(name, rnd)}</svg>`;
};

export const isScene = (v: unknown): v is Scene => typeof v === 'string' && (SCENES as readonly string[]).includes(v);

/** Draws the post's hero, stores the 16:9 image and a 1200x630 social copy, and returns the storage keys */
export const createHero = async (slug: string, name: Scene): Promise<{ heroKey: string; socialKey: string }> => {
    const id = randomUUID();
    const [hero, social] = await Promise.all([
        sharp(Buffer.from(heroSvg(slug, name))).resize(1600, 900).webp({ quality: 86 }).toBuffer(),
        sharp(Buffer.from(heroSvg(slug, name, 1200, 630))).resize(1200, 630).webp({ quality: 86 }).toBuffer(),
    ]);
    const heroKey = `blog/${id}.webp`;
    const socialKey = `blog/${id}-social.webp`;
    await Promise.all([putObject(heroKey, hero, 'image/webp'), putObject(socialKey, social, 'image/webp')]);
    return { heroKey, socialKey };
};

/** A scene from a post's category and keywords, so imports that do not name one still get a fitting picture */
export const sceneFor = (text: string): Scene => {
    const t = text.toLowerCase();
    if (/hearing|tinnitus|cochlear|audio|ear\b|deaf/.test(t)) return 'hearing';
    if (/balance|dizz|vertigo|vestibular/.test(t)) return 'balance';
    if (/swallow|feeding|dysphagia/.test(t)) return 'swallowing';
    if (/voice|vocal|hoarse/.test(t)) return 'voice';
    if (/child|toddler|infant|autism|delay|development|school/.test(t)) return 'children';
    if (/speech|stutter|stammer|language|aphasia|stroke|articulation/.test(t)) return 'speech';
    return 'general';
};
