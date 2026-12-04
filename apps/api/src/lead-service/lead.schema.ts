
import { z } from 'zod';

export const appointmentRequestSchema = z.object({
    params: z.object({
        id: z.string().uuid(), // Doctor ID
    }),
    body: z.object({
        note: z.string().trim().max(300, 'Keep the note under 300 characters').optional(),
    }),
});

export const viewProfileSchema = z.object({
    params: z.object({
        id: z.string().uuid(), // Doctor ID
    }),
    body: z.object({}).optional(),
});
