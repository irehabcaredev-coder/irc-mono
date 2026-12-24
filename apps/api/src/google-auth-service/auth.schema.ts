
import { z } from 'zod';

// Emails are compared in lower case everywhere, so "Name@Gmail.com" and "name@gmail.com" are the same person
export const emailField = z.string().trim().toLowerCase().email();

// The same rule for a new account and for a reset password
export const passwordField = z.string().min(8).regex(/[A-Z]/, "Must contain uppercase").regex(/[a-z]/, "Must contain lowercase").regex(/[0-9]/, "Must contain number");

export const loginSchema = z.object({
    body: z.object({
        email: emailField,
        password: z.string().min(1),
    }),
});

export const signupSchema = z.object({
    body: z.object({
        email: emailField,
        password: passwordField,
    }),
});

// Patients must tick the privacy notice; the server records when, and which version
export const patientSignupSchema = z.object({
    body: signupSchema.shape.body.extend({
        consent: z.literal(true, { message: 'Please accept the Privacy Policy to continue' }),
        // Sent again after the person was told this email already has a doctor account and chose to go on
        confirmOtherRole: z.boolean().optional(),
    }),
});

// Doctors accept the privacy notice and terms when they create an account, the same as patients
export const doctorSignupSchema = z.object({
    body: signupSchema.shape.body.extend({
        consent: z.literal(true, { message: 'Please accept the Privacy Policy to continue' }),
        confirmOtherRole: z.boolean().optional(),
    }),
});

export const verifyOtpSchema = z.object({
    body: z.object({
        email: emailField,
        otp: z.string().length(6),
    }),
});

export const forgotPasswordSchema = z.object({
    body: z.object({
        email: emailField,
    }),
});

export const resetPasswordSchema = z.object({
    body: z.object({
        email: emailField,
        otp: z.string().length(6),
        newPassword: passwordField,
    }),
});
