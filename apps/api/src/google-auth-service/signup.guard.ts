import prisma from '../config/prisma';
import * as emailService from '../email-service/email.service';
import { checkCodeFor } from './recovery.service';
import type { Role } from './login.service';

/**
 * Signing up must not tell a stranger who already has an account: on a health site that alone says something about a
 * person. So the website always gets the same answer, "check your email", and the email says the rest, because only the
 * owner can read it.
 */

const SITE = { patient: '/login', doctor: '/auth' } as const;
// People see "specialist", the role is still called doctor in the code
const LABEL = { patient: 'a patient', doctor: 'a specialist' } as const;
const link = (role: Role, text: string) => `<a href="${(process.env.FRONTEND_URL || '').replace(/\/$/, '')}${SITE[role]}">${text}</a>`;

/** The email for someone who signs up again although their account is finished. Nothing about the account changes. */
export const sendAlreadyRegistered = (email: string, role: Role, hasPassword: boolean) =>
    emailService.sendEmail(
        email,
        'You already have an iRehabCare account',
        `<p>You already have ${LABEL[role]} account with this email, so you do not need a code or a new account.</p>
         <p>${
             hasPassword
                 ? `${link(role, 'Log in here')}. If you do not remember your password, choose "Forgot password" on that page.`
                 : `${link(role, 'Log in here')} and choose "Continue with Google". Your account signs in with Google.`
         }</p>
         <p>If you did not just try to sign up, you can ignore this email. Nothing has changed.</p>`,
    );

/**
 * The email with the sign-up code. Someone who already has the other kind of account has almost always picked the wrong
 * page, so the email also says where to log in.
 */
export const sendSignupCode = async (email: string, role: Role, code: string) => {
    const other: Role = role === 'patient' ? 'doctor' : 'patient';
    const hasOther = other === 'doctor' ? await prisma.doctor.findUnique({ where: { email }, select: { id: true } }) : await prisma.patient.findUnique({ where: { email }, select: { id: true } });
    const hint = hasOther
        ? `<p>You already have ${LABEL[other]} account with this email. If you wanted to open that one, do not use this code: ${link(other, `log in as ${LABEL[other]}`)}. Use the code only if you also want ${LABEL[role]} account.</p>`
        : '';
    await emailService.sendEmail(email, 'Your Verification Code', `<p>Your code is <strong>${code}</strong>. It works for 10 minutes.</p>${hint}`);
};

/**
 * Checks a sign-up code. Only an account that is still waiting for one counts, so a password reset code cannot be used
 * (or guessed) here. Wrong tries are counted the same way as for a password reset.
 */
export const checkSignupCode = async (email: string, role: Role, code: string) => {
    const where = { email, deletedAt: null, onboardingStep: 'EMAIL_VERIFIED' as const };
    const select = { id: true, otp: true, otpExpiry: true, otpAttempts: true };
    const account = role === 'patient' ? await prisma.patient.findFirst({ where, select }) : await prisma.doctor.findFirst({ where, select });
    await checkCodeFor(account ? [{ kind: role, ...account }] : [], code);
};
