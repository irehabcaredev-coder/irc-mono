import { z } from 'zod';

export const MESSAGE_LIMIT = 1000;

export const sendMessageSchema = z.object({
    params: z.object({ id: z.string().uuid() }),
    body: z.object({
        body: z.string().trim().min(1, 'Write a message first').max(MESSAGE_LIMIT, `Keep the message under ${MESSAGE_LIMIT} characters`),
    }),
});

export const threadParamsSchema = z.object({
    params: z.object({ id: z.string().uuid() }),
});
