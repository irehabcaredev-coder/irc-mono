import { RCI_REQUIRED } from './rci.service';
import { currencyOf } from './fees';
import { avatarUrlFor } from '../file-service/avatar.service';

// While RCI_REQUIRED is on, a doctor who has not verified with the RCI is not shown by name to anyone but themselves.
export const HIDDEN_NAME = 'Verification pending';

// Bank details live in their own record now; the old columns are never sent to anyone, not even the doctor
const SECRET_FIELDS = ['password', 'otp', 'otpExpiry', 'otpAttempts', 'passwordChangedAt', 'googleId', 'bankAccountNumber', 'bankIfsc', 'bankBeneficiaryName', 'profileImageKey'];
const PRIVATE_FIELDS = ['razorpayAccountId', 'certificationNumber', 'certificationType', 'stateLicenseNumber', 'postalCode', 'countrySelectedAt', 'email', 'contactConsentAt', 'privacyConsentAt', 'privacyConsentVersion', 'deletedAt'];

/**
 * Shapes a doctor record for a reader. Secrets never leave the server; payout details and
 * unverified names are only visible to the doctor themselves.
 */
/** Phone and WhatsApp numbers: never for guests or other clinicians. Only the owner and a signed-in patient get them. */
const CONTACT_FIELDS = ['contactNumber', 'whatsappNumber'];

export const presentDoctor = <T extends Record<string, any>>(doctor: T, viewerDoctorId?: string | null, opts: { contact?: boolean } = {}) => {
    const isOwner = !!viewerDoctorId && viewerDoctorId === doctor.id;
    const out: Record<string, any> = { ...doctor };
    const imageUrl = doctor.id ? avatarUrlFor('doctor', doctor.id, doctor.profileImageKey) : null;
    for (const f of SECRET_FIELDS) delete out[f];
    if (!isOwner) for (const f of PRIVATE_FIELDS) delete out[f];
    if (!isOwner && !opts.contact) for (const f of CONTACT_FIELDS) delete out[f];
    // Areas of expertise are shown on the public profile (they are also what search matches on)

    out.profileImageUrl = imageUrl;
    // The fee is in the smaller unit (paise, cents) of the clinician's own currency
    if ('consultationFee' in doctor) out.feeCurrency = currencyOf(doctor.country);

    if ('rciRegistrationId' in doctor) {
        const verified = !!doctor.rciRegistrationId || !!doctor.rciCardVerifiedAt || !!doctor.certificationVerifiedAt;
        out.rciVerified = verified;
        if (!isOwner) {
            delete out.rciRegistrationId;
            delete out.rciCardVerifiedAt;
            delete out.certificationVerifiedAt;
            delete out.complianceDeadline;
            if (RCI_REQUIRED && !verified) {
                out.name = HIDDEN_NAME;
                out.profileImageUrl = null;
                out.concerns = []; // nothing about a hidden clinician is shown
            }
        }
    }
    return out as Omit<T, 'password' | 'otp' | 'otpExpiry' | 'otpAttempts' | 'passwordChangedAt' | 'googleId' | 'profileImageKey'> & Record<string, any>;
};
