import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

/**
 * Private object storage for shared files. In production it is a Cloudflare R2 bucket (R2_* settings).
 * For local testing only, STORAGE_DRIVER=local keeps files in a folder instead; it is refused in production.
 * Nothing is ever public: files are opened through short-lived links handed out after an access check.
 */
const LINK_SECONDS = 60;

const r2Configured = () => !!(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET);
const localAllowed = () => process.env.STORAGE_DRIVER === 'local' && process.env.NODE_ENV !== 'production';
const localDir = () => path.resolve(process.env.LOCAL_STORAGE_DIR || '.uploads');

export const storageReady = () => r2Configured() || localAllowed();

let client: S3Client | undefined;
const r2 = () =>
    (client ??= new S3Client({
        region: 'auto',
        endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! },
    }));

export const putObject = async (key: string, body: Buffer, contentType: string) => {
    if (r2Configured()) {
        await r2().send(new PutObjectCommand({ Bucket: process.env.R2_BUCKET!, Key: key, Body: body, ContentType: contentType }));
        return;
    }
    const file = path.join(localDir(), key);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, body);
};

export const deleteObject = async (key: string) => {
    if (r2Configured()) {
        await r2().send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET!, Key: key }));
        return;
    }
    await fs.rm(path.join(localDir(), key), { force: true });
};

export const getObject = async (key: string): Promise<{ body: Buffer; contentType?: string } | null> => {
    if (r2Configured()) {
        try {
            const out = await r2().send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET!, Key: key }));
            if (!out.Body) return null;
            const bytes = await out.Body.transformToByteArray();
            return { body: Buffer.from(bytes), contentType: out.ContentType };
        } catch {
            return null;
        }
    }
    if (!localAllowed()) return null;
    try {
        const body = await fs.readFile(path.join(localDir(), key));
        return { body };
    } catch {
        return null;
    }
};

const localSecret = () => process.env.JWT_SECRET || 'local';
const sign = (payload: string) => crypto.createHmac('sha256', localSecret()).update(payload).digest('base64url');

/** A link that opens the file for about a minute. `apiBase` is only used by the local driver. */
export const signedDownloadUrl = async (key: string, filename: string, contentType: string, apiBase: string) => {
    const disposition = `inline; filename="${filename.replace(/["\\\r\n]/g, '_')}"`;
    if (r2Configured()) {
        return getSignedUrl(
            r2(),
            new GetObjectCommand({ Bucket: process.env.R2_BUCKET!, Key: key, ResponseContentDisposition: disposition, ResponseContentType: contentType }),
            { expiresIn: LINK_SECONDS },
        );
    }
    const payload = Buffer.from(JSON.stringify({ key, filename, contentType, exp: Date.now() + LINK_SECONDS * 1000 })).toString('base64url');
    return `${apiBase}/files/local/${payload}.${sign(payload)}`;
};

/** Local driver only: checks a link made by signedDownloadUrl and returns the file to send. */
export const readLocalFromLink = async (link: string) => {
    if (!localAllowed()) return null;
    const [payload, signature] = link.split('.');
    if (!payload || !signature) return null;
    const expected = sign(payload);
    if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
    const { key, filename, contentType, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (Date.now() > exp) return null;
    return { body: await fs.readFile(path.join(localDir(), key)), filename: filename as string, contentType: contentType as string };
};
