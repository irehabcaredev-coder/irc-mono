/**
 * The patient concern a post is about. The values are the same keys patients pick on the home page
 * ("How can we help you?", see apps/web/lib/patientConcerns.mjs), so a post can send readers to the matching
 * search and suggest the most experienced specialists for it.
 */
export const BLOG_CONCERNS = [
    'HEARING_LOSS', 'HEARING_TEST', 'HEARING_AIDS', 'TINNITUS', 'BALANCE', 'LANGUAGE_DELAY', 'SPEECH_CLARITY', 'STUTTERING',
    'VOICE_DIFFICULTIES', 'AUTISM_COMMUNICATION', 'NEURO_COMMUNICATION', 'SWALLOWING_FEEDING', 'AUDITORY_PROCESSING', 'OTHER_COMMUNICATION',
] as const;
export type BlogConcern = (typeof BLOG_CONCERNS)[number];

export const isBlogConcern = (v: unknown): v is BlogConcern => typeof v === 'string' && (BLOG_CONCERNS as readonly string[]).includes(v);

// Most specific first: the first rule that matches the post's title, category and keywords wins
const RULES: [RegExp, BlogConcern][] = [
    [/tinnitus|ringing in (the )?ears?/, 'TINNITUS'],
    [/cochlear|hearing aids?/, 'HEARING_AIDS'],
    [/auditory processing|\bapd\b/, 'AUDITORY_PROCESSING'],
    [/balance|dizz|vertigo|vestibular/, 'BALANCE'],
    [/swallow|dysphagia|feeding/, 'SWALLOWING_FEEDING'],
    [/stutter|stammer|fluency/, 'STUTTERING'],
    [/autis/, 'AUTISM_COMMUNICATION'],
    [/stroke|aphasia|brain injury|neuro/, 'NEURO_COMMUNICATION'],
    [/\bvoice\b|vocal|hoarse/, 'VOICE_DIFFICULTIES'],
    [/speech delay|language delay|late talk|delayed (speech|language)|developmental language/, 'LANGUAGE_DELAY'],
    [/articulation|pronunciation|speech sound|clarity/, 'SPEECH_CLARITY'],
    [/hearing (test|assessment|screening)|audiogram|audiometry/, 'HEARING_TEST'],
    [/hearing|deaf|audiolog/, 'HEARING_LOSS'],
    [/speech|language|communication/, 'OTHER_COMMUNICATION'],
];

export const concernFor = (text: string): BlogConcern | null => {
    const t = text.toLowerCase();
    for (const [re, concern] of RULES) if (re.test(t)) return concern;
    return null;
};
