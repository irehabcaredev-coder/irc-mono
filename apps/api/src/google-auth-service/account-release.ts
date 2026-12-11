import prisma from '../config/prisma';

/**
 * A deleted account must never be signed in to, or block someone from using the same email or Google account again.
 * The app's own account deletion already clears those fields, but an account that was only marked deleted (for example
 * hidden by hand to keep its records) still holds them. Before anything looks an account up by email or Google id, call
 * this: it takes the email and Google link off any deleted record, so it counts as "no account" from then on. The rest
 * of the record is left as it was.
 */
export const releaseDeletedAccounts = async (email: string, googleId?: string): Promise<number> => {
    const match: any[] = [{ email }];
    if (googleId) match.push({ googleId });
    const where = { deletedAt: { not: null }, OR: match } as any;

    let released = 0;
    for (const model of [prisma.doctor, prisma.patient] as any[]) {
        const rows: Array<{ id: string }> = await model.findMany({ where, select: { id: true } });
        for (const { id } of rows) {
            await model.update({ where: { id }, data: { email: `deleted-${id}@deleted.invalid`, googleId: null, password: null } });
            released++;
        }
    }
    return released;
};
