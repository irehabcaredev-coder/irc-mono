import { AppError } from '../utils/AppError';
import { SERVICE_UNAVAILABLE } from '../utils/httpStatusCodes';

const BAD_GATEWAY = 502;

const DEFAULT_TIMEOUT_MS = 60_000;

function getConfig() {
    const baseUrl = (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8100').replace(/\/$/, '');
    const apiKey =
        process.env.AI_SERVICE_API_KEY ||
        (process.env.NODE_ENV !== 'production' ? 'change-me-local-dev-key' : '');
    if (!apiKey) {
        throw new AppError('AI_SERVICE_API_KEY is not configured on the API server', SERVICE_UNAVAILABLE);
    }
    return { baseUrl, apiKey };
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<globalThis.Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
    try {
        return await fetch(url, { ...init, signal: controller.signal });
    } catch (err: any) {
        if (err?.name === 'AbortError') {
            throw new AppError('AI service timed out. Please try again.', 504);
        }
        throw new AppError('AI service is currently unreachable.', SERVICE_UNAVAILABLE);
    } finally {
        clearTimeout(timer);
    }
}

async function parseError(resp: globalThis.Response): Promise<never> {
    let detail = `AI service error (HTTP ${resp.status})`;
    try {
        const body: any = await resp.json();
        if (body?.detail) {
            detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
        } else if (body?.message) {
            detail = body.message;
        }
    } catch {
        // fallback to generic status message
    }
    const status = resp.status >= 400 && resp.status < 500 ? resp.status : BAD_GATEWAY;
    throw new AppError(detail, status);
}

export async function getHealth(): Promise<any> {
    const { baseUrl } = getConfig();
    const resp = await fetchWithTimeout(`${baseUrl}/health`, { method: 'GET' });
    if (!resp.ok) await parseError(resp);
    return resp.json();
}

export async function postJson<T = any>(path: string, payload: unknown): Promise<T> {
    const { baseUrl, apiKey } = getConfig();
    const resp = await fetchWithTimeout(`${baseUrl}${path}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Internal-Api-Key': apiKey,
        },
        body: JSON.stringify(payload),
    });
    if (!resp.ok) await parseError(resp);
    return resp.json() as Promise<T>;
}

export async function postPdf(
    path: string,
    payload: unknown
): Promise<{ buffer: Buffer; contentDisposition: string; model: string }> {
    const { baseUrl, apiKey } = getConfig();
    const resp = await fetchWithTimeout(`${baseUrl}${path}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Internal-Api-Key': apiKey,
        },
        body: JSON.stringify(payload),
    });
    if (!resp.ok) await parseError(resp);
    const arrayBuffer = await resp.arrayBuffer();
    return {
        buffer: Buffer.from(arrayBuffer),
        contentDisposition: resp.headers.get('content-disposition') || 'attachment; filename="progress-report.pdf"',
        model: resp.headers.get('x-ai-model') || '',
    };
}

export async function postMultipart<T = any>(
    path: string,
    fields: Record<string, string | undefined>,
    file?: { buffer: Buffer; originalname: string; mimetype: string }
): Promise<T> {
    const { baseUrl, apiKey } = getConfig();
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) {
        if (v !== undefined && v !== '') form.append(k, v);
    }
    if (file) {
        const blob = new Blob([new Uint8Array(file.buffer)], { type: file.mimetype });
        form.append('file', blob, file.originalname || 'report');
    }
    const resp = await fetchWithTimeout(`${baseUrl}${path}`, {
        method: 'POST',
        headers: {
            'X-Internal-Api-Key': apiKey,
        },
        body: form,
    });
    if (!resp.ok) await parseError(resp);
    return resp.json() as Promise<T>;
}
