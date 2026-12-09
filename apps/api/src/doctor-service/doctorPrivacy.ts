import { RCI_REQUIRED } from './rci.service';
import { avatarUrlFor } from '../file-service/avatar.service';

// While RCI_REQUIRED is on, a doctor who has not verified with the RCI is not shown by name to anyone but themselves.
export const HIDDEN_NAME = 'Verification pending';

// Bank details live in their own record now; the old columns are never sent to anyone, not even the doctor
const SECRET_FIELDS = ['password', 'otp', 'otpExpiry', 'googleId', 'bankAccountNumber', 'bankIfsc', 'bankBeneficiaryName', 'profileImageKey'];
const PRIVATE_FIELDS = ['razorpayAccountId', 'certificationNumber', 'certificationType', 'stateLicenseNumber', 'postalCode', 'countrySelectedAt'];

const isRciVerified = (doctor: Record<string, any>) =>
    !!doctor.rciRegistrationId || !!doctor.rciCardVerifiedAt || !!doctor.certificationVerifiedAt;

// The same rule as the hidden name: only the doctor themselves may see an unverified doctor's photo
export const isHiddenFromPublic = (doctor: Record<string, any>) => RCI_REQUIRED && !isRciVerified(doctor);

/**
 * Shapes a doctor record for a reader. Secrets never leave the server; payout details and
 * unverified names are only visible to the doctor themselves.
 */
export const presentDoctor = <T extends Record<string, any>>(doctor: T, viewerDoctorId?: string | null) => {
    const isOwner = !!viewerDoctorId && viewerDoctorId === doctor.id;
    const out: Record<string, any> = { ...doctor };
    const imageUrl = doctor.id ? avatarUrlFor('doctor', doctor.id, doctor.profileImageKey) : null;
    for (const f of SECRET_FIELDS) delete out[f];
    if (!isOwner) for (const f of PRIVATE_FIELDS) delete out[f];
    // What a doctor treats is for matching only; only the doctor sees it
    if (!isOwner) delete out.concerns;

    out.profileImageUrl = imageUrl;

    if ('rciRegistrationId' in doctor) {
        const verified = isRciVerified(doctor);
        out.rciVerified = verified;
        if (!isOwner) {
            delete out.rciRegistrationId;
            delete out.rciCardVerifiedAt;
            delete out.certificationVerifiedAt;
            delete out.complianceDeadline;
            if (RCI_REQUIRED && !verified) {
                out.name = HIDDEN_NAME;
                out.profileImageUrl = null;
            }
        }
    }
    return out as Omit<T, 'password' | 'otp' | 'otpExpiry' | 'googleId' | 'profileImageKey'> & Record<string, any>;
};
