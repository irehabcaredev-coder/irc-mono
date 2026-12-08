import prisma from '../config/prisma';
import { AppError } from '../utils/AppError';
import { NOT_FOUND } from '../utils/httpStatusCodes';
import { avatarUrlFor } from '../file-service/avatar.service';

/**
 * A doctor's patients: people who asked this doctor for an appointment or have an appointment with them. Someone who only
 * looked at the profile is not a patient. Name and phone are shown only because the patient asked this doctor or
 * agreed to be contacted, which is the same rule that already lets the doctor schedule them.
 */
const phoneVisible = (lead: { requestedAt: Date | null }, patient: { shareContactWithDoctors: boolean | null }) => !!lead.requestedAt || patient.shareContactWithDoctors === true;

const PATIENT_FIELDS = { id: true, name: true, profileImageKey: true, phone: true, age: true, gender: true, city: true, state: true, issues: true, shareContactWithDoctors: true, deletedAt: true } as const;

export const listPatients = async (doctorId: string) => {
    const now = new Date();
    const appointments = await prisma.appointment.findMany({
        where: { doctorId, patient: { deletedAt: null } },
        select: { patientId: true, scheduledAt: true, scheduledEnd: true, status: true, createdAt: true, summaryUpdatedAt: true },
    });
    const leads = await prisma.lead.findMany({
        where: { doctorId, patient: { deletedAt: null }, OR: [{ requestedAt: { not: null } }, { patient: { appointments: { some: { doctorId } } } }] },
        select: {
            id: true,
            requestedAt: true,
            requestNote: true,
            patient: { select: PATIENT_FIELDS },
            messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } },
            _count: { select: { messages: true } },
        },
    });
    const unread = await prisma.message.groupBy({ by: ['leadId'], where: { sender: 'PATIENT', readAt: null, lead: { doctorId } }, _count: { _all: true } });

    return leads.map((l) => {
        const mine = appointments.filter((a) => a.patientId === l.patient.id && a.status !== 'CANCELLED');
        const ended = mine.filter((a) => a.scheduledEnd < now);
        const upcoming = mine.filter((a) => a.scheduledEnd >= now).sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
        const lastVisit = ended.sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime())[0];
        const waiting = !!l.requestedAt && !appointments.some((a) => a.patientId === l.patient.id && a.createdAt >= l.requestedAt!);
        const lastMessageAt = l.messages[0]?.createdAt ?? null;
        const showPhone = phoneVisible(l, l.patient);
        return {
            patientId: l.patient.id,
            name: l.patient.name,
            profileImageUrl: avatarUrlFor('patient', l.patient.id, l.patient.profileImageKey),
            phone: showPhone ? l.patient.phone : null,
            age: l.patient.age,
            gender: l.patient.gender,
            city: l.patient.city,
            issues: l.patient.issues,
            requestedAt: l.requestedAt,
            requestNote: l.requestNote,
            waiting,
            visits: ended.length,
            lastVisit: lastVisit?.scheduledAt ?? null,
            nextAppointment: upcoming[0]?.scheduledAt ?? null,
            needsSummary: ended.filter((a) => !a.summaryUpdatedAt).length,
            hasNotes: l._count.messages > 0,
            unreadNotes: unread.find((u) => u.leadId === l.id)?._count._all ?? 0,
            lastMessageAt,
            // For ordering the "All" list: the latest thing that happened with this patient
            lastActivity: [l.requestedAt, lastMessageAt, lastVisit?.scheduledAt, upcoming[0]?.scheduledAt].filter(Boolean).sort((a, b) => b!.getTime() - a!.getTime())[0] ?? null,
        };
    });
};

export const getPatient = async (doctorId: string, patientId: string) => {
    const lead = await prisma.lead.findUnique({
        where: { doctorId_patientId: { doctorId, patientId } },
        select: { id: true, requestedAt: true, requestNote: true, patient: { select: PATIENT_FIELDS } },
    });
    const appointments = lead
        ? await prisma.appointment.findMany({ where: { doctorId, patientId }, orderBy: { scheduledAt: 'desc' } })
        : [];
    // Not a patient of this doctor (never asked, no appointment), or deleted: the same answer as an unknown id
    if (!lead || lead.patient.deletedAt || (!lead.requestedAt && appointments.length === 0)) throw new AppError('Patient not found', NOT_FOUND);

    const p = lead.patient;
    const shown = {
        id: p.id,
        name: p.name,
        profileImageUrl: avatarUrlFor('patient', p.id, p.profileImageKey),
        age: p.age,
        gender: p.gender,
        city: p.city,
        state: p.state,
        issues: p.issues,
    };
    return {
        patient: { ...shown, phone: phoneVisible(lead, p) ? p.phone : null },
        request: lead.requestedAt
            ? { requestedAt: lead.requestedAt, note: lead.requestNote, waiting: !appointments.some((a) => a.createdAt >= lead.requestedAt!) }
            : null,
        // Same shape as the appointments list, so the same cards can show them
        appointments: appointments.map((a) => ({ ...a, patient: shown })),
    };
};
