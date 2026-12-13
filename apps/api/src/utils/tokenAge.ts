/**
 * A login token (JWT) carries the second it was issued (`iat`). When a password is reset, every login issued before the
 * reset must stop working. Both sides are compared in whole seconds, so someone who logs in right after resetting (in the
 * same second) is not turned away.
 */
export const issuedBeforePasswordChange = (issuedAt: unknown, changedAt: Date | null | undefined): boolean => {
    if (!changedAt) return false;
    if (typeof issuedAt !== 'number') return true; // a token without an issue time cannot be proven newer than the reset
    return issuedAt < Math.floor(changedAt.getTime() / 1000);
};
