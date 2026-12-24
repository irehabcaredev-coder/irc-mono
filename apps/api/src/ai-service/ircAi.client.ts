import { AppError } from '../utils/AppError';
import { SERVICE_UNAVAILABLE } from '../utils/httpStatusCodes';

const BAD_GATEWAY = 502;
const DEFAULT_TIMEOUT_MS = 60_000;

function getAiServiceConfig() {
    const baseUrl = (process.env.IRC_AI_SERVICE_URL || 'http://127.0.0.1:8100').replace(/\/$/, '');
    const apiKey = process.env.IRC_AI_INTERNAL_API_KEY || 'dev-internal-key';
    const timeoutMs = Number(process.env.IRC_AI_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);
    return { baseUrl, apiKey, timeoutMs };
}

function buildError(status: number, bodyText: string): AppError {
    let message = 'AI service returned an unexpected error.';
    if (bodyText) {
        try {
            const parsed = JSON.parse(bodyText);
            if (typeof parsed?.detail === 'string') {
                message = parsed.detail;
            } else if (Array.isArray(parsed?.detail) && parsed.detail[0]?.msg) {
                message = parsed.detail[0].msg;
            } else if (typeof parsed?.message === 'string') {
                message = parsed.message;
            }
        } catch {
            message = bodyText.slice(0, 200);
        }
    }
    const mappedStatus = status >= 400 && status < 500 ? status : BAD_GATEWAY;
    return new AppError(message, mappedStatus);
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { ...init, signal: controller.signal });
    } catch (err: any) {
        if (err?.name === 'AbortError') {
            throw new AppError('AI service timed out. Please try again.', SERVICE_UNAVAILABLE);
        }
        throw new AppError('AI service is currently unavailable. Please try again shortly.', SERVICE_UNAVAILABLE);
    } finally {
        clearTimeout(timer);
    }
}

export async function postJsonToIrcAi<T = unknown>(path: string, body: unknown): Promise<T> {
    const { baseUrl, apiKey, timeoutMs } = getAiServiceConfig();
    const res = await fetchWithTimeout(
        `${baseUrl}${path}`,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Internal-Api-Key': apiKey,
            },
            body: JSON.stringify(body),
        },
        timeoutMs
    );

    const text = await res.text();
    if (!res.ok) {
        throw buildError(res.status, text);
    }
    return text ? (JSON.parse(text) as T) : ({} as T);
}

export async function postMultipartToIrcAi<T = unknown>(
    path: string,
    fields: Record<string, string | undefined>,
    file?: { buffer: Buffer; originalname: string; mimetype: string }
): Promise<T> {
    const { baseUrl, apiKey, timeoutMs } = getAiServiceConfig();
    const form = new FormData();

    for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined && value !== null && value !== '') {
            form.append(key, value);
        }
    }

    if (file) {
        const blob = new Blob([new Uint8Array(file.buffer)], { type: file.mimetype || 'application/octet-stream' });
        form.append('file', blob, file.originalname || 'report');
    }

    const res = await fetchWithTimeout(
        `${baseUrl}${path}`,
        {
            method: 'POST',
            headers: {
                'X-Internal-Api-Key': apiKey,
            },
            body: form,
        },
        timeoutMs
    );

    const text = await res.text();
    if (!res.ok) {
        throw buildError(res.status, text);
    }
    return text ? (JSON.parse(text) as T) : ({} as T);
}

export async function postBinaryToIrcAi(
    path: string,
    body: unknown
): Promise<{ buffer: Buffer; contentType: string; contentDisposition: string | null }> {
    const { baseUrl, apiKey, timeoutMs } = getAiServiceConfig();
    const res = await fetchWithTimeout(
        `${baseUrl}${path}`,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Internal-Api-Key': apiKey,
            },
            body: JSON.stringify(body),
        },
        timeoutMs
    );

    if (!res.ok) {
        const text = await res.text();
        throw buildError(res.status, text);
    }

    const arrayBuf = await res.arrayBuffer();
    return {
        buffer: Buffer.from(arrayBuf),
        contentType: res.headers.get('content-type') || 'application/pdf',
        contentDisposition: res.headers.get('content-disposition'),
    };
}
