import nodemailer, { Transporter } from 'nodemailer';
import { withoutEmails } from '../utils/logSafe';

// Sends through Gmail SMTP with an App Password (Google Account -> Security -> 2-Step Verification -> App passwords).
// EMAIL_USER is the Gmail address; Gmail sends as that account whatever the From header says.
// EMAIL_SMTP_HOST / EMAIL_SMTP_PORT / EMAIL_SMTP_SECURE exist only to point at another SMTP server (or a test sink).

let transporter: Transporter | null = null;

const createTransporter = (): Transporter | null => {
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_APP_PASSWORD;

    if (!user || !pass) {
        console.warn('⚠️  EMAIL_USER / EMAIL_APP_PASSWORD not configured. Email sending will be disabled.');
        return null;
    }

    const port = parseInt(process.env.EMAIL_SMTP_PORT || '465', 10);
    const secure = process.env.EMAIL_SMTP_SECURE ? process.env.EMAIL_SMTP_SECURE === 'true' : port === 465;

    const t = nodemailer.createTransport({
        host: process.env.EMAIL_SMTP_HOST || 'smtp.gmail.com',
        port,
        secure,
        auth: { user, pass },
        // Fail fast: if the host blocks outbound SMTP, a request must not hang for minutes waiting on a dead socket
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
    });

    // Check the credentials once at startup, in the background, so a bad App Password shows up in the logs
    t.verify()
        .then(() => console.log(`✅ Email ready (sending as ${user})`))
        .catch((err) => console.error(`❌ Email transport check failed: ${err.message}`));

    return t;
};

transporter = createTransporter();

const escapeAttr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * Puts every email in the same frame: the logo on top, the message, a short footer. The logo is the site's own image
 * (FRONTEND_URL/brand/email-logo.png). Mail apps may hide pictures, so the name is also written as the picture's alt text.
 */
export const wrapEmail = (htmlContent: string): string => {
    const site = (process.env.FRONTEND_URL || '').replace(/\/$/, '');
    const logo = /^https?:\/\//.test(site)
        ? `<a href="${escapeAttr(site)}" style="text-decoration:none"><img src="${escapeAttr(site)}/brand/email-logo.png" width="170" alt="iRehabCare" style="display:block;border:0;height:auto;font:700 20px Arial,sans-serif;color:#001A4A"></a>`
        : `<span style="font:700 20px Arial,sans-serif;color:#001A4A">iRehab<span style="color:#8A0A2D">Care</span></span>`;
    return `<div style="background:#F5F7FB;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #DDE3EE;border-radius:12px;overflow:hidden">
<div style="padding:20px 24px;border-bottom:1px solid #E6EBF3">${logo}</div>
<div style="padding:24px;color:#17243A;font-size:15px;line-height:1.55">${htmlContent}</div>
<div style="padding:16px 24px;background:#F5F7FB;color:#5B6B82;font-size:12px;line-height:1.5">iRehabCare connects people with audiologists and speech-language pathologists. Questions? Reply to this email or write to hello@irehabcare.com.</div>
</div></div>`;
};

export const sendEmail = async (to: string, subject: string, htmlContent: string) => {
    if (!transporter) {
        if (process.env.NODE_ENV !== 'production') {
            // The only place a dev sees an OTP now that APIs no longer return it
            console.log(`[DEV] Mock Email to ${to}: ${subject}\n${htmlContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}`);
            return true;
        }
        return false;
    }

    try {
        await transporter.sendMail({
            from: { name: 'iRehabCare', address: process.env.EMAIL_USER as string },
            to,
            subject,
            html: wrapEmail(htmlContent),
        });
        // Never who it went to: an address in the log says this person has an account on a health site
        console.log(`✅ Email sent: ${subject}`);
        return true;
    } catch (error: any) {
        console.error(`❌ Email send error (${subject}): ${withoutEmails(String(error.message))}`);
        return false;
    }
};
