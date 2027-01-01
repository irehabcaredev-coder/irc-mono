/**
 * What may be written to the server log. Logs are read by more people and kept longer than the database, so they never
 * carry a person's name, email address or health information.
 */

const EMAIL = /[^\s<>"'`(),:;=]+@[^\s<>"'`(),:;=]+/g;

export const withoutEmails = (text: string): string => text.replace(EMAIL, '<email>');

/**
 * An error, cut down to what is needed to find the fault. A database error quotes the values that were being saved (a
 * patient's name, phone or note), so only what we were doing ("Error fetching doctors:"), its last line, which says what
 * went wrong, and the places in the code are kept.
 */
export const errorForLog = (err: any): string => {
    if (!err || typeof err !== 'object') return withoutEmails(String(err)).slice(0, 300);
    const lines = String(err.message ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
    const doing = lines.length > 1 && /^[A-Z][A-Za-z ]+:$/.test(lines[0]!) ? lines[0] : '';
    const reason = withoutEmails(lines[lines.length - 1] ?? '')
        .replace(/detail: Some\("(?:[^"\\]|\\.)*"\)/g, 'detail: <hidden>')
        .slice(0, 400);
    const where = String(err.stack ?? '').split('\n').filter((l) => /^\s+at /.test(l)).slice(0, 6).join('\n');
    return [[err.name, err.code, doing, reason].filter(Boolean).join(' '), where].filter(Boolean).join('\n');
};
