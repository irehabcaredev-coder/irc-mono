import { AppError } from '../utils/AppError';
import { SERVICE_UNAVAILABLE } from '../utils/httpStatusCodes';

// Everything sent to a model here is patient information: what people type about their health, and their pictures. It may
// only go to companies that signed a HIPAA agreement (BAA) with us.

/** Z.ai's own terms forbid HIPAA health information and healthcare services, so it stays refused even if someone approves it. */
const NEVER_APPROVED = ['z.ai', 'bigmodel.cn'];

export const aiBaseUrl = () => process.env.AI_BASE_URL || 'https://api.z.ai/api/paas/v4';

/**
 * AI_APPROVED_HOSTS: the host names of the approved companies, comma separated. Empty = the AI is off.
 * AI_TEST_WITH_MADE_UP_PATIENTS=true allows any company on a developer's own computer; it is ignored in production.
 */
export const mayReceivePatientInfo = (baseUrl: string): boolean => {
    if (process.env.AI_TEST_WITH_MADE_UP_PATIENTS === 'true' && process.env.NODE_ENV !== 'production') return true;
    let url: URL;
    try {
        url = new URL(baseUrl);
    } catch {
        return false;
    }
    if (url.protocol !== 'https:' || NEVER_APPROVED.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))) return false;
    return (process.env.AI_APPROVED_HOSTS || '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean).includes(url.hostname);
};

export const chatIsOn = () => !!process.env.GLM_KEY && mayReceivePatientInfo(aiBaseUrl());

export const assertChatIsOn = () => {
    if (!chatIsOn()) throw new AppError('Ask AI is switched off for now.', SERVICE_UNAVAILABLE, 'AI_OFF');
};
