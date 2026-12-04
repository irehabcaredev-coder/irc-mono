import crypto from 'crypto';
import prisma from '../config/prisma';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST, FORBIDDEN, NOT_FOUND, SERVICE_UNAVAILABLE } from '../utils/httpStatusCodes';
import { findThread, Party } from '../message-service/message.service';
import { deleteObject, putObject, signedDownloadUrl, storageReady } from './storage';

/** Anything larger is refused. The website compresses photos before sending, so real files are far smaller. */
export const MAX_FILE_BYTES = 30 * 1024 * 1024;
/** A thread holds this many files, so it cannot be used as free storage. */
const MAX_FILES_PER_THREAD = 30;
const SESSION_MINUTES = 10;

const sender = (party: Party) => (party.type === 'patient' ? ('PATIENT' as const) : ('DOCTOR' as const));

/** The file's real type, read from its first bytes. The name and the type the browser claims are not trusted. */
export const sniffType = (b: Buffer): { type: string; ext: string } | null => {
    if (b.length > 4 && b.subarray(0, 4).toString('latin1') === '%PDF') return { type: 'application/pdf', ext: 'pdf' };
    if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' };
    if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { type: 'image/png', ext: 'png' };
    if (b.length > 12 && b.subarray(4, 8).toString('latin1') === 'ftyp') {
        const brand = b.subarray(8, 12).toString('latin1');
        if (['heic', 'heix', 'hevc', 'mif1', 'msf1', 'heif'].includes(brand)) return { type: 'image/heic', ext: 'heic' };
    }
    return null;
};

const cleanName = (name: string, ext: string) => {
    const base = (name || 'file').split(/[\\/]/).pop()!.replace(/[^\w.\- ()]/g, '_').slice(0, 100) || 'file';
    return base.toLowerCase().endsWith(`.${ext}`) ? base : `${base.replace(/\.[^.]*$/, '')}.${ext}`;
};

const requireStorage = () => {
    if (!storageReady()) throw new AppError('File uploads are not available yet', SERVICE_UNAVAILABLE);
};

/** An appointment a file is filed under must belong to this conversation (this doctor and this patient). */
const checkAppointment = async (leadId: string, appointmentId?: string | null) => {
    if (!appointmentId) return null;
    const lead = await prisma.lead.findUnique({ where: { id: leadId }, select: { doctorId: true, patientId: true } });
    const ok = lead && (await prisma.appointment.findFirst({ where: { id: appointmentId, doctorId: lead.doctorId, patientId: lead.patientId }, select: { id: true } }));
    if (!ok) throw new AppError('That appointment is not part of this conversation', BAD_REQUEST);
    return appointmentId;
};

const store = async (leadId: string, party: Party, file: { originalname: string; buffer: Buffer }, appointmentId?: string | null) => {
    requireStorage();
    const sniffed = sniffType(file.buffer);
    if (!sniffed) throw new AppError('Only PDF, JPG, PNG or HEIC files are supported', BAD_REQUEST);
    if (await prisma.uploadedFile.count({ where: { leadId } }) >= MAX_FILES_PER_THREAD) {
        throw new AppError('This conversation has reached its file limit', BAD_REQUEST);
    }

    const storageKey = `leads/${leadId}/${crypto.randomUUID()}`;
    await putObject(storageKey, file.buffer, sniffed.type);
    try {
        const row = await prisma.uploadedFile.create({
            data: {
                leadId,
                appointmentId: await checkAppointment(leadId, appointmentId),
                uploadedBy: sender(party),
                kind: party.type === 'patient' ? 'REPORT' : 'PRESCRIPTION',
                name: cleanName(file.originalname, sniffed.ext),
                contentType: sniffed.type,
                sizeBytes: file.buffer.length,
                storageKey,
            },
        });
        return present(row, sender(party));
    } catch (error) {
        await deleteObject(storageKey).catch(() => undefined); // do not leave a file nobody can reach
        throw error;
    }
};

const present = (f: { id: string; uploadedBy: string; kind: string; name: string; contentType: string; sizeBytes: number; createdAt: Date; appointmentId?: string | null }, mine: 'PATIENT' | 'DOCTOR') => ({
    id: f.id,
    appointmentId: f.appointmentId ?? null,
    name: f.name,
    contentType: f.contentType,
    sizeBytes: f.sizeBytes,
    kind: f.kind,
    fromMe: f.uploadedBy === mine,
    createdAt: f.createdAt,
});

export const uploadFile = async (party: Party, otherId: string, file: { originalname: string; buffer: Buffer }, appointmentId?: string) => {
    const lead = await findThread(party, otherId);
    return store(lead.id, party, file, appointmentId);
};

export const listFiles = async (party: Party, otherId: string, appointmentId?: string) => {
    const lead = await findThread(party, otherId);
    const files = await prisma.uploadedFile.findMany({ where: { leadId: lead.id, ...(appointmentId ? { appointmentId } : {}) }, orderBy: { createdAt: 'desc' } });
    return files.map((f) => present(f, sender(party)));
};

/** Only the two people in the thread can open a file. Returns a link that works for about a minute. */
const loadAccessible = async (party: Party, fileId: string) => {
    const file = await prisma.uploadedFile.findUnique({ where: { id: fileId }, include: { lead: { select: { patientId: true, doctorId: true } } } });
    const owns = file && (party.type === 'patient' ? file.lead.patientId === party.id : file.lead.doctorId === party.id);
    if (!file || !owns) throw new AppError('File not found', NOT_FOUND);
    return file;
};

export const getDownloadLink = async (party: Party, fileId: string, apiBase: string) => {
    const file = await loadAccessible(party, fileId);
    return signedDownloadUrl(file.storageKey, file.name, file.contentType, apiBase);
};

export const removeFile = async (party: Party, fileId: string) => {
    const file = await loadAccessible(party, fileId);
    if (file.uploadedBy !== sender(party)) throw new AppError('Only the person who shared a file can remove it', FORBIDDEN);
    await deleteObject(file.storageKey);
    await prisma.uploadedFile.delete({ where: { id: file.id } });
};

/** Account deletion: the files go with the thread. Runs before the rows are deleted, so a storage failure stops the deletion. */
export const deleteFilesFor = async (where: { patientId?: string; doctorId?: string }) => {
    const files = await prisma.uploadedFile.findMany({ where: { lead: where }, select: { storageKey: true } });
    if (!files.length) return;
    requireStorage();
    for (const f of files) await deleteObject(f.storageKey);
};

// ---- Uploading from another device (the QR code) ----

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export const createSession = async (party: Party, otherId: string, appointmentId?: string) => {
    requireStorage();
    const lead = await findThread(party, otherId);
    const filedUnder = await checkAppointment(lead.id, appointmentId);
    const token = crypto.randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_MINUTES * 60_000);
    await prisma.uploadSession.create({ data: { tokenHash: hashToken(token), leadId: lead.id, appointmentId: filedUnder, uploader: sender(party), userId: party.id, expiresAt } });
    return { token, expiresAt };
};

/**
 * The phone checks the link before showing anything. It must be live, and the signed-in person must be the one
 * who started it: anyone else who photographs the QR code gets nothing but "this belongs to another account".
 */
const loadSession = async (party: Party, token: string) => {
    const session = await prisma.uploadSession.findUnique({
        where: { tokenHash: hashToken(token) },
        include: { lead: { select: { id: true, patient: { select: { name: true } }, doctor: { select: { name: true } } } } },
    });
    if (!session || session.closedAt || session.expiresAt < new Date()) throw new AppError('This upload link has expired. Start again on the other screen.', NOT_FOUND);
    if (session.uploader !== sender(party) || session.userId !== party.id) throw new AppError('This link belongs to another account', FORBIDDEN);
    return session;
};

export const getSession = async (party: Party, token: string) => {
    const session = await loadSession(party, token);
    const otherName = session.uploader === 'PATIENT' ? session.lead.doctor.name : session.lead.patient.name;
    return { otherName: otherName || 'the other person', expiresAt: session.expiresAt, files: await prisma.uploadedFile.count({ where: { leadId: session.leadId, uploadedBy: session.uploader } }) };
};

export const uploadViaSession = async (party: Party, token: string, file: { originalname: string; buffer: Buffer }) => {
    const session = await loadSession(party, token);
    return store(session.leadId, party, file, session.appointmentId);
};

export const closeSession = async (party: Party, token: string) => {
    const session = await loadSession(party, token);
    await prisma.uploadSession.update({ where: { id: session.id }, data: { closedAt: new Date() } });
};
