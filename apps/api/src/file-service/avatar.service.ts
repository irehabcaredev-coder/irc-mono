import crypto from 'crypto';
import path from 'path';
import multer from 'multer';
import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST, SERVICE_UNAVAILABLE } from '../utils/httpStatusCodes';
import { deleteObject, getObject, putObject, storageReady } from './storage';

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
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
                    err.code === 'LIMIT_FILE_SIZE' ? 'Photo must be 2 MB or smaller.' : err.message,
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

export function avatarUrlFor(role: 'doctor' | 'patient', id: string, key: string | null | undefined): string | null {
    if (!key) return null;
    const version = path.posix.basename(key);
    const prefix = role === 'doctor' ? 'doctors' : 'patients';
    return `/${prefix}/${id}/avatar?v=${encodeURIComponent(version)}`;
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
        throw new AppError('Photo must be 2 MB or smaller.', 413);
    }
    const detected = detectImageType(buffer);
    if (!detected) {
        throw new AppError('That file does not look like a valid JPG, PNG, or WebP photo.', BAD_REQUEST);
    }

    const key = `avatars/${role}/${id}/${crypto.randomUUID()}.${detected.ext}`;
    await putObject(key, buffer, detected.mime);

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
