import { ALL_CONCERNS } from './concerns';
import { experienceFitsGraduation } from './experience';
import { AGE_GROUPS } from './practice';

import { z } from 'zod';
import { SUPPORTED_COUNTRY_CODES } from '../country-service/country.codes';
import { isValidInternationalPhone, PHONE_ERROR } from '../utils/phone';
import { Gender, DayOfWeek, CertificationType } from '@prisma/client';
import { isValidTimeZone } from '../country-service/timezones';
import { hasAtMostTwoDecimals } from './fees';

// The limits depend on the country, so the route checks them (see fees.ts); here it must be a real number with at most two decimals
const feeNumber = z.number({ message: 'Enter your consultation fee as a number' }).finite().refine(hasAtMostTwoDecimals, 'Use at most two decimal places in your fee');
const timezoneField = z.string().trim().refine(isValidTimeZone, 'Choose a valid time zone');

export const onboardingPersonalInfoSchema = z.object({
    body: z.object({
        doctorId: z.string().uuid(),
        name: z.string().min(2),
        age: z.number().min(18).max(100),
        gender: z.nativeEnum(Gender),
        languages: z.array(z.string()).min(1),
        contactNumber: z.string().refine(isValidInternationalPhone, PHONE_ERROR),
        whatsappNumber: z.string().refine(isValidInternationalPhone, PHONE_ERROR),
        // The doctor agrees these numbers are shown on their public profile
        contactConsent: z.literal(true, { message: 'Please agree to show your contact numbers on your profile' }),
    }),
});

export const CERTIFICATION_NUMBER = /^[A-Za-z0-9-]{4,20}$/;

const EXPERIENCE_TOO_HIGH = 'Your years of experience cannot be more than the years since you graduated. Please check both.';
export const US_POSTAL_CODE = /^\d{5}(-\d{4})?$/;

export const onboardingProfessionalInfoSchema = z.object({
    body: z.object({
        doctorId: z.string().uuid(),
        specialty: z.string().min(2),
        yearsOfExperience: z.number().min(0).max(50),
        latestQualification: z.string().min(2),
        concerns: z.array(z.enum(ALL_CONCERNS)).min(1, 'Choose at least one thing you treat').max(ALL_CONCERNS.length),
        // Optional here so a website that has not been updated yet can still finish registering; the new screens require it
        ageGroups: z.array(z.enum(AGE_GROUPS)).min(1, 'Choose at least one age group').max(AGE_GROUPS.length).optional(),
        // United States: the ASHA certification. Whether it is required is decided from the doctor's country in the route.
        certificationType: z.nativeEnum(CertificationType).optional(),
        certificationNumber: z.string().trim().regex(CERTIFICATION_NUMBER, 'Enter the certification number as shown on your ASHA certificate').optional(),
        stateLicenseNumber: z.string().trim().max(40).optional(),
    }).refine((b) => experienceFitsGraduation(b.yearsOfExperience, b.latestQualification), { message: EXPERIENCE_TOO_HIGH, path: ['yearsOfExperience'] }),
});

export const concernsSchema = z.object({
    body: z.object({
        concerns: z.array(z.enum(ALL_CONCERNS)).min(1, 'Choose at least one thing you treat').max(ALL_CONCERNS.length),
    }),
});

export const onboardingAvailabilitySchema = z.object({
    body: z.object({
        doctorId: z.string().uuid(),
        address: z.string().min(5),
        city: z.string().min(2),
        locality: z.string().optional().nullable(),
        state: z.string().optional().nullable(),
        postalCode: z.string().trim().regex(US_POSTAL_CODE, 'Enter a ZIP code like 60601').optional().nullable(),
        timezone: timezoneField.optional(),
        availableDays: z.array(z.nativeEnum(DayOfWeek)).min(1),
        availableTiming: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]-([0-1][0-9]|2[0-3]):[0-5][0-9]$/),
        // In whole units of the doctor's currency (rupees or dollars); stored in the smaller unit
        consultationFee: feeNumber,
    }),
});

export const countrySchema = z.object({
    body: z.object({ country: z.enum(SUPPORTED_COUNTRY_CODES) }),
});

export const rciVerifySchema = z.object({
    body: z.object({
        registrationNo: z.string().trim().min(3).max(30),
    }),
});

/** Editing the profile after registration: any of these fields, one section at a time. */
export const profileUpdateSchema = z.object({
    body: z
        .object({
            name: z.string().trim().min(2).max(100),
            age: z.number().int().min(18).max(100),
            gender: z.nativeEnum(Gender),
            languages: z.array(z.string().max(40)).min(1).max(20),
            contactNumber: z.string().refine(isValidInternationalPhone, PHONE_ERROR),
            whatsappNumber: z.string().refine(isValidInternationalPhone, PHONE_ERROR),
            specialty: z.enum(['Audiologist', 'Speech Therapist', 'Both']),
            yearsOfExperience: z.number().int().min(0).max(50),
            latestQualification: z.string().trim().min(2).max(200),
            address: z.string().trim().min(5).max(300),
            city: z.string().trim().min(2).max(80),
            locality: z.string().trim().max(80).nullable(),
            state: z.string().trim().max(80).nullable(),
            availableDays: z.array(z.nativeEnum(DayOfWeek)).min(1),
            availableTiming: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]-([0-1][0-9]|2[0-3]):[0-5][0-9]$/),
            postalCode: z.string().trim().regex(US_POSTAL_CODE, 'Enter a ZIP code like 60601').nullable(),
            timezone: timezoneField,
            consultationFee: feeNumber,
            ageGroups: z.array(z.enum(AGE_GROUPS)).min(1, 'Choose at least one age group').max(AGE_GROUPS.length),
            certificationType: z.nativeEnum(CertificationType),
            certificationNumber: z.string().trim().regex(CERTIFICATION_NUMBER, 'Enter the certification number as shown on your ASHA certificate'),
            stateLicenseNumber: z.string().trim().max(40).nullable(),
        })
        .partial()
        .strict() // nothing outside this list can be changed from here (no verification, payout or consent fields)
        .refine((b) => experienceFitsGraduation(b.yearsOfExperience, b.latestQualification), { message: EXPERIENCE_TOO_HIGH, path: ['yearsOfExperience'] }),
});
