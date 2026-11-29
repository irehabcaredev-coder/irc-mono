import { z } from 'zod';

const holder = z.string().trim().min(2, 'Enter the name on the account').max(100).regex(/^[A-Za-z .,'-]+$/, 'Use letters only for the name on the account');

/** Valid ABA routing number: nine digits and the checksum that catches a mistyped digit. */
export const abaChecksumOk = (n: string) => {
    if (!/^\d{9}$/.test(n)) return false;
    const d = n.split('').map(Number);
    return (3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8])) % 10 === 0;
};

export const indiaBankSchema = z.object({
    holderName: holder,
    accountNumber: z.string().regex(/^\d{9,18}$/, 'The account number is 9 to 18 digits'),
    bankCode: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter a valid IFSC code, such as HDFC0001234'),
});

export const usaBankSchema = z.object({
    holderName: holder,
    accountNumber: z.string().regex(/^\d{4,17}$/, 'The account number is 4 to 17 digits'),
    bankCode: z.string().regex(/^\d{9}$/, 'The routing number is 9 digits').refine(abaChecksumOk, 'That routing number does not look right. Check each digit.'),
    accountType: z.enum(['CHECKING', 'SAVINGS']),
});

export const unlockSchema = z.object({
    body: z.object({ password: z.string().min(1).max(200).optional(), code: z.string().regex(/^\d{6}$/).optional() }).refine((b) => !!b.password || !!b.code, { message: 'Enter your password' }),
});

// The shape is checked per country in the service, because the country is the doctor's own, never the request's
export const saveBankSchema = z.object({
    body: z.object({
        holderName: z.string(),
        accountNumber: z.string(),
        bankCode: z.string(),
        accountType: z.string().optional(),
    }),
});
