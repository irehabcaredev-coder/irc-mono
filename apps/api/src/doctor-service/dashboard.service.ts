import prisma from '../config/prisma';

export type ProgressRange = 'week' | 'month' | 'quarter' | 'all';

const DAY = 86_400_000;

/**
 * Where a period starts, in the doctor's own clock. `tzOffsetMin` is what the browser reports (minutes behind UTC, so
 * India is -330); without it, week and month boundaries would fall at the wrong hour for the doctor.
 */
export const rangeStart = (range: ProgressRange, now: Date, tzOffsetMin: number): Date | null => {
    if (range === 'all') return null;
    const local = new Date(now.getTime() - tzOffsetMin * 60_000); // read the UTC fields of this as the doctor's wall clock
    const y = local.getUTCFullYear();
    const m = local.getUTCMonth();
    const d = local.getUTCDate();
    let startLocal: number;
    if (range === 'week') {
        const sinceMonday = (local.getUTCDay() + 6) % 7;
        startLocal = Date.UTC(y, m, d - sinceMonday);
    } else if (range === 'month') {
        startLocal = Date.UTC(y, m, 1);
    } else {
        startLocal = Date.UTC(y, m - 2, 1); // this month and the two before it
    }
    return new Date(startLocal + tzOffsetMin * 60_000);
};

const WEEKS = 8;

/** Consultations held in each of the last 8 weeks (Monday to Sunday in the doctor's own clock), oldest first. */
const weeklySeries = async (doctorId: string, now: Date, tzOffsetMin: number) => {
    const thisWeek = rangeStart('week', now, tzOffsetMin)!;
    const first = new Date(thisWeek.getTime() - (WEEKS - 1) * 7 * DAY);
    const done = await prisma.appointment.findMany({
        where: { doctorId, status: { not: 'CANCELLED' }, scheduledEnd: { gte: first, lt: now } },
        select: { scheduledEnd: true, patientId: true },
    });
    return Array.from({ length: WEEKS }, (_, i) => {
        const start = new Date(first.getTime() + i * 7 * DAY);
        const end = new Date(start.getTime() + 7 * DAY);
        const inWeek = done.filter((a) => a.scheduledEnd >= start && a.scheduledEnd < end);
        return { weekStart: start, consultations: inWeek.length, patients: new Set(inWeek.map((a) => a.patientId)).size };
    });
};

const firstName = (name?: string | null) => (name || '').trim() || null;

/**
 * Everything the doctor's dashboard needs besides the appointment list:
 *  - attention: what is waiting for the doctor (requests, change requests, unread notes)
 *  - progress: consultations and patients for the chosen period
 *  - views: patients who looked at the profile. A name is given only where the patient agreed to share it.
 * A consultation counts as done once its end time has passed and it was not cancelled.
 */
export const getDashboard = async (doctorId: string, range: ProgressRange, tzOffsetMin: number) => {
    const now = new Date();
    const from = rangeStart(range, now, tzOffsetMin);
    const inRange = (field: 'scheduledEnd' | 'requestedAt' | 'viewedAt') => (from ? { [field]: { gte: from, ...(field === 'scheduledEnd' ? { lt: now } : {}) } } : field === 'scheduledEnd' ? { [field]: { lt: now } } : {});
    const patientAlive = { patient: { deletedAt: null } };

    const pendingSummaries = await prisma.appointment.findMany({
        where: { doctorId, status: { not: 'CANCELLED' }, summaryUpdatedAt: null, scheduledEnd: { lt: now, gte: new Date(now.getTime() - 14 * DAY) }, ...patientAlive },
        orderBy: { scheduledAt: 'desc' },
        select: { id: true, scheduledAt: true, patient: { select: { name: true } } },
    });

    const [requests, appointmentsAll, changeRequests, unread, doneInRange, doneBefore, requestsInRange, viewsInRange, recentViews, weekViews] = await Promise.all([
        // Asked for an appointment and not answered with one yet
        prisma.lead.findMany({
            where: { doctorId, requestedAt: { not: null }, ...patientAlive },
            orderBy: { requestedAt: 'desc' },
            select: { id: true, patientId: true, requestedAt: true, requestNote: true, patient: { select: { name: true, phone: true } } },
        }),
        prisma.appointment.findMany({ where: { doctorId }, select: { patientId: true, createdAt: true } }),
        prisma.appointment.findMany({
            where: { doctorId, changeRequestType: { not: null }, status: { in: ['PENDING', 'CONFIRMED'] }, scheduledEnd: { gt: now }, ...patientAlive },
            orderBy: { scheduledAt: 'asc' },
            select: { id: true, scheduledAt: true, changeRequestType: true, changeRequestNote: true, changeRequestedAt: true, patient: { select: { name: true } } },
        }),
        prisma.message.groupBy({
            by: ['leadId'],
            where: { sender: 'PATIENT', readAt: null, lead: { doctorId, ...patientAlive } },
            _count: { _all: true },
        }),
        prisma.appointment.findMany({
            where: { doctorId, status: { not: 'CANCELLED' }, ...inRange('scheduledEnd') },
            select: { patientId: true },
        }),
        // Earliest finished consultation per patient, to tell new patients from returning ones
        prisma.appointment.groupBy({
            by: ['patientId'],
            where: { doctorId, status: { not: 'CANCELLED' }, scheduledEnd: { lt: now } },
            _min: { scheduledEnd: true },
        }),
        prisma.lead.count({ where: { doctorId, requestedAt: from ? { gte: from } : { not: null }, ...patientAlive } }),
        prisma.lead.count({ where: { doctorId, ...inRange('viewedAt'), ...patientAlive } }),
        prisma.lead.findMany({
            where: { doctorId, ...patientAlive },
            orderBy: { viewedAt: 'desc' },
            take: 5,
            select: { viewedAt: true, patient: { select: { name: true, shareContactWithDoctors: true } } },
        }),
        prisma.lead.count({ where: { doctorId, viewedAt: { gte: new Date(now.getTime() - 7 * DAY) }, ...patientAlive } }),
    ]);

    const weekly = await weeklySeries(doctorId, now, tzOffsetMin);

    const waiting = requests.filter((r) => !appointmentsAll.some((a) => a.patientId === r.patientId && a.createdAt >= r.requestedAt!));

    const unreadLeads = unread.length
        ? await prisma.lead.findMany({ where: { id: { in: unread.map((u) => u.leadId) } }, select: { id: true, patientId: true, patient: { select: { name: true } } } })
        : [];

    const seenIds = new Set(doneInRange.map((a) => a.patientId));
    const newPatients = doneBefore.filter((p) => {
        const first = p._min.scheduledEnd;
        return first && (!from || first >= from);
    }).length;

    return {
        attention: {
            requests: waiting.map((r) => ({ leadId: r.id, patientId: r.patientId, patientName: firstName(r.patient.name), note: r.requestNote, requestedAt: r.requestedAt })),
            changeRequests: changeRequests.map((c) => ({
                appointmentId: c.id,
                type: c.changeRequestType,
                note: c.changeRequestNote,
                requestedAt: c.changeRequestedAt,
                scheduledAt: c.scheduledAt,
                patientName: firstName(c.patient.name),
            })),
            pendingSummaries: pendingSummaries.map((a) => ({ appointmentId: a.id, scheduledAt: a.scheduledAt, patientName: firstName(a.patient.name) })),
            unreadNotes: unread.map((u) => {
                const lead = unreadLeads.find((l) => l.id === u.leadId);
                return { patientId: lead?.patientId, patientName: firstName(lead?.patient.name), count: u._count._all };
            }),
        },
        progress: {
            range,
            consultations: doneInRange.length,
            patientsSeen: seenIds.size,
            newPatients,
            requests: requestsInRange,
            profileViews: viewsInRange,
        },
        weekly,
        views: {
            last7Days: weekViews,
            // A name only where the patient chose to share it; otherwise just that a patient looked
            recent: recentViews.map((v) => ({ viewedAt: v.viewedAt, patientName: v.patient.shareContactWithDoctors ? firstName(v.patient.name) : null })),
        },
    };
};
