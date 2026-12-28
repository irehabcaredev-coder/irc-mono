import prisma from '../config/prisma';
import { AppError } from '../utils/AppError';
import { FORBIDDEN, NOT_FOUND, TOO_MANY_REQUESTS } from '../utils/httpStatusCodes';
import * as emailService from '../email-service/email.service';
import { withDoctorTitle } from '../utils/names';

export type Party = { type: 'patient' | 'doctor'; id: string };

/** A patient may send this many notes in a row before the doctor has replied, so the thread cannot be used to pester. */
export const MAX_UNANSWERED = 3;

const escapeHtml = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * The thread between one patient and one doctor. It exists only once they have a reason to talk: the patient asked
 * for an appointment, or they have an appointment together. Anyone else is told it does not exist.
 */
export const findThread = async (party: Party, otherId: string) => {
    const patientId = party.type === 'patient' ? party.id : otherId;
    const doctorId = party.type === 'doctor' ? party.id : otherId;

    const lead = await prisma.lead.findUnique({
        where: { doctorId_patientId: { doctorId, patientId } },
        select: {
            id: true,
            requestedAt: true,
            patient: { select: { id: true, name: true, email: true, deletedAt: true } },
            doctor: { select: { id: true, name: true, email: true, deletedAt: true } },
        },
    });
    if (!lead || lead.patient.deletedAt || lead.doctor.deletedAt) throw new AppError('Conversation not found', NOT_FOUND);

    const hasReason = !!lead.requestedAt || !!(await prisma.appointment.findFirst({ where: { doctorId, patientId }, select: { id: true } }));
    if (!hasReason) throw new AppError('You can write to a specialist after you ask them for an appointment', FORBIDDEN);
    return lead;
};

const present = (m: { id: string; sender: string; body: string; createdAt: Date; readAt: Date | null }, mine: 'PATIENT' | 'DOCTOR') => ({
    id: m.id,
    fromMe: m.sender === mine,
    body: m.body,
    createdAt: m.createdAt,
});

export const getThread = async (party: Party, otherId: string) => {
    const lead = await findThread(party, otherId);
    const mine = party.type === 'patient' ? 'PATIENT' : 'DOCTOR';
    const theirs = mine === 'PATIENT' ? 'DOCTOR' : 'PATIENT';

    // Opening the thread marks the other side's notes as read
    await prisma.message.updateMany({ where: { leadId: lead.id, sender: theirs, readAt: null }, data: { readAt: new Date() } });
    const messages = await prisma.message.findMany({ where: { leadId: lead.id }, orderBy: { createdAt: 'asc' }, take: 200 });

    const trailing = unansweredCount(messages.map((m) => m.sender), 'PATIENT');
    return {
        messages: messages.map((m) => present(m, mine)),
        // The patient is told when they have used up their notes; the doctor is never limited
        canSend: party.type === 'doctor' || trailing < MAX_UNANSWERED,
        unanswered: party.type === 'patient' ? trailing : 0,
    };
};

/** How many of the newest messages in a row came from `sender` (stops at the first message from the other side). */
const unansweredCount = (senders: string[], sender: string) => {
    let n = 0;
    for (let i = senders.length - 1; i >= 0 && senders[i] === sender; i--) n++;
    return n;
};

export const sendMessage = async (party: Party, otherId: string, body: string) => {
    const lead = await findThread(party, otherId);
    const mine = party.type === 'patient' ? 'PATIENT' : 'DOCTOR';

    const recent = await prisma.message.findMany({ where: { leadId: lead.id }, orderBy: { createdAt: 'desc' }, take: MAX_UNANSWERED + 1, select: { sender: true } });
    const senders = recent.map((m) => m.sender).reverse();
    if (mine === 'PATIENT' && unansweredCount(senders, 'PATIENT') >= MAX_UNANSWERED) {
        throw new AppError('You have sent a few notes already. The specialist will reply when they can.', TOO_MANY_REQUESTS);
    }

    const message = await prisma.message.create({ data: { leadId: lead.id, sender: mine, body } });

    // One email per run of notes, not one per note: it goes out when the other side had spoken last (or nobody had)
    const lastBefore = senders[senders.length - 1];
    if (lastBefore !== mine) {
        const app = escapeHtml(process.env.FRONTEND_URL || '#');
        if (mine === 'PATIENT') {
            await emailService.sendEmail(
                lead.doctor.email,
                'A patient sent you a note',
                `<p>${escapeHtml(lead.patient.name ?? 'A patient')} sent you a note. You can reply when it suits you.</p>
                 <p><a href="${app}/dashboard/leads">Read it in your dashboard</a></p>`,
            );
        } else {
            await emailService.sendEmail(
                lead.patient.email,
                'Your specialist replied',
                `<p>${escapeHtml(withDoctorTitle(lead.doctor.name))} replied to your note.</p>
                 <p><a href="${app}/patients">Read it in your dashboard</a></p>`,
            );
        }
    }
    return present(message, mine);
};

/** Unread notes per conversation, for the badge next to each doctor or patient. */
export const unreadSummary = async (party: Party) => {
    const theirs = party.type === 'patient' ? 'DOCTOR' : 'PATIENT';
    const rows = await prisma.message.groupBy({
        by: ['leadId'],
        where: { sender: theirs, readAt: null, lead: party.type === 'patient' ? { patientId: party.id } : { doctorId: party.id } },
        _count: { _all: true },
    });
    if (!rows.length) return [];
    const leads = await prisma.lead.findMany({ where: { id: { in: rows.map((r) => r.leadId) } }, select: { id: true, doctorId: true, patientId: true } });
    return rows.map((r) => {
        const lead = leads.find((l) => l.id === r.leadId)!;
        return { otherId: party.type === 'patient' ? lead.doctorId : lead.patientId, unread: r._count._all };
    });
};
