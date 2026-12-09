import crypto from 'crypto';
import path from 'path';
import multer from 'multer';
import sharp from 'sharp';
import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { sessionSecret } from '../config/secrets';
import { BAD_REQUEST, SERVICE_UNAVAILABLE } from '../utils/httpStatusCodes';
import { deleteObject, getObject, putObject, storageReady } from './storage';

// Photos are accepted up to 30 MB (a big phone photo) and always shrunk before they are stored (see compressAvatar)
export const AVATAR_MAX_BYTES = 30 * 1024 * 1024;
const AVATAR_MAX_SIDE = 512; // px, longest side. The biggest place a photo is shown is 80 px, so this is sharp on any screen
const AVATAR_QUALITY = 80;
const AVATAR_MAX_PIXELS = 120_000_000; // refuse decompression bombs: a small file that unpacks into a huge image
const PATIENT_LINK_HOURS = 1;
const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp'];

const MIME_BY_EXT: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
};

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: AVATAR_MAX_BYTES, files: 1 },
    fileFilter: (_req, file, cb) =>
        ALLOWED_MIMES.includes(file.mimetype)
            ? cb(null, true)
            : cb(new AppError('Please choose a JPG, PNG, or WebP photo.', BAD_REQUEST)),
});

export const uploadAvatarMiddleware = (req: Request, res: Response, next: NextFunction) =>
    upload.single('avatar')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
            return next(
                new AppError(
                    err.code === 'LIMIT_FILE_SIZE' ? 'Photo must be 30 MB or smaller.' : err.message,
                    err.code === 'LIMIT_FILE_SIZE' ? 413 : BAD_REQUEST
                )
            );
        }
        next(err);
    });

export function detectImageType(buf: Buffer): { ext: string; mime: string } | null {
    if (buf.length < 12) return null;
    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
        return { ext: 'jpg', mime: 'image/jpeg' };
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
    ) {
        return { ext: 'png', mime: 'image/png' };
    }
    // WebP: RIFF....WEBP
    if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
        return { ext: 'webp', mime: 'image/webp' };
    }
    return null;
}

const signLink = (role: string, id: string, file: string, expires: number) =>
    crypto.createHmac('sha256', sessionSecret()).update(`avatar|${role}|${id}|${file}|${expires}`).digest('base64url').slice(0, 32);

/**
 * Where a photo can be fetched. A doctor's link carries the file name, which only comes out of presentDoctor (it is left out
 * for doctors who are hidden), so knowing a doctor's id is not enough. A patient's link also expires and is signed, so it
 * stops working on its own after one to two hours and cannot be reused or passed around for long.
 */
export function avatarUrlFor(role: 'doctor' | 'patient', id: string, key: string | null | undefined): string | null {
    if (!key) return null;
    const file = path.posix.basename(key);
    const prefix = role === 'doctor' ? 'doctors' : 'patients';
    const base = `/${prefix}/${id}/avatar?v=${encodeURIComponent(file)}`;
    if (role === 'doctor') return base;
    // Rounded to the hour so the link stays the same within the hour and the browser can reuse its copy
    const expires = (Math.floor(Date.now() / 3_600_000) + 1 + PATIENT_LINK_HOURS) * 3_600;
    return `${base}&e=${expires}&s=${signLink(role, id, file, expires)}`;
}

/** True when a patient photo link is signed by us and has not expired */
export function patientLinkValid(id: string, key: string | null | undefined, query: { v?: unknown; e?: unknown; s?: unknown }): boolean {
    if (!key || typeof query.v !== 'string' || typeof query.e !== 'string' || typeof query.s !== 'string') return false;
    const file = path.posix.basename(key);
    const expires = Number(query.e);
    if (!Number.isFinite(expires) || expires * 1000 < Date.now()) return false;
    const want = Buffer.from(signLink('patient', id, file, expires));
    const got = Buffer.from(query.s);
    return query.v === file && want.length === got.length && crypto.timingSafeEqual(want, got);
}

/** Shrinks a photo before it is stored: upright, at most 512 px, WebP, with the camera's metadata (including location) removed */
export async function compressAvatar(input: Buffer): Promise<Buffer> {
    try {
        return await sharp(input, { limitInputPixels: AVATAR_MAX_PIXELS, failOn: 'error' })
            .rotate() // apply the camera's orientation, then drop it
            .resize(AVATAR_MAX_SIDE, AVATAR_MAX_SIDE, { fit: 'inside', withoutEnlargement: true })
            .webp({ quality: AVATAR_QUALITY })
            .toBuffer(); // no withMetadata(): EXIF, GPS and colour profiles are not copied over
    } catch {
        throw new AppError('That photo could not be read. Please try a different JPG, PNG, or WebP photo.', BAD_REQUEST);
    }
}

/**
 * Stores a new photo under a fresh key. It does not touch the current photo: the caller points the record at the new key
 * first and only then removes the old one (see replaceAvatar), so a failed save never leaves a record without its file.
 */
export async function saveAvatar(
    role: 'doctor' | 'patient',
    id: string,
    buffer: Buffer
): Promise<{ key: string; url: string }> {
    if (!storageReady()) {
        throw new AppError('Photo uploads are not configured on this server yet.', SERVICE_UNAVAILABLE);
    }
    if (!buffer || buffer.length === 0) {
        throw new AppError('Please choose a photo to upload.', BAD_REQUEST);
    }
    if (buffer.length > AVATAR_MAX_BYTES) {
        throw new AppError('Photo must be 30 MB or smaller.', 413);
    }
    const detected = detectImageType(buffer);
    if (!detected) {
        throw new AppError('That file does not look like a valid JPG, PNG, or WebP photo.', BAD_REQUEST);
    }

    // Only the shrunk WebP copy is kept, never the original upload
    const small = await compressAvatar(buffer);
    const key = `avatars/${role}/${id}/${crypto.randomUUID()}.webp`;
    await putObject(key, small, 'image/webp');

    return { key, url: avatarUrlFor(role, id, key)! };
}

/**
 * Saves a new photo, records its key with `setKey`, and only then deletes the previous file. If recording the key fails,
 * the new file is deleted and the previous photo stays in place.
 */
export async function replaceAvatar(
    role: 'doctor' | 'patient',
    id: string,
    buffer: Buffer,
    previousKey: string | null | undefined,
    setKey: (key: string) => Promise<unknown>
): Promise<{ key: string; url: string }> {
    const saved = await saveAvatar(role, id, buffer);
    try {
        await setKey(saved.key);
    } catch (err) {
        await removeAvatar(saved.key);
        throw err;
    }
    if (previousKey && previousKey !== saved.key) await removeAvatar(previousKey);
    return saved;
}

export async function removeAvatar(previousKey?: string | null): Promise<void> {
    if (!previousKey || !storageReady()) return;
    await deleteObject(previousKey).catch(() => {});
}

export async function readAvatar(
    key: string | null | undefined,
    requiredVersion?: string
): Promise<{ body: Buffer; contentType: string } | null> {
    if (!key) return null;
    const basename = path.posix.basename(key);
    if (requiredVersion !== undefined) {
        if (!requiredVersion || requiredVersion.length !== basename.length) return null;
        if (!crypto.timingSafeEqual(Buffer.from(requiredVersion), Buffer.from(basename))) return null;
    }

    const obj = await getObject(key);
    if (!obj) return null;
    const ext = basename.split('.').pop()?.toLowerCase() || '';
    const contentType = obj.contentType || MIME_BY_EXT[ext] || 'image/jpeg';
    return { body: obj.body, contentType };
}
