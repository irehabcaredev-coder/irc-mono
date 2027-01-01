
import prisma from '../config/prisma';
import { avatarUrlFor } from '../file-service/avatar.service';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST, CONFLICT, FORBIDDEN, NOT_FOUND, INTERNAL_SERVER_ERROR } from '../utils/httpStatusCodes';
import * as emailService from '../email-service/email.service';
import { AppointmentStatus } from '@prisma/client';
import { presentDoctor } from '../doctor-service/doctorPrivacy';
import { withDoctorTitle } from '../utils/names';
import { whenFor } from '../utils/when';

const escapeHtml = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const scheduleAppointment = async (doctorId: string, patientId: string, scheduledAt: string, scheduledEnd: string, meetingName: string) => {
    try {
        const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
        const patient = await prisma.patient.findUnique({ where: { id: patientId } });

        if (!doctor || !patient) {
            throw new AppError('Doctor or Patient not found', NOT_FOUND);
        }

        // A doctor can only book patients who have looked at their profile, never an arbitrary account
        const lead = await prisma.lead.findUnique({ where: { doctorId_patientId: { doctorId, patientId } }, select: { id: true, requestedAt: true } });
        if (!lead) throw new AppError('This patient has not contacted you', FORBIDDEN);
        if (!lead.requestedAt && patient.shareContactWithDoctors !== true) throw new AppError('This patient has not agreed to be contacted by specialists', FORBIDDEN);

        const appointmentStart = new Date(scheduledAt);
        const appointmentEnd = new Date(scheduledEnd);

        if (isNaN(appointmentStart.getTime()) || isNaN(appointmentEnd.getTime()) || appointmentEnd <= appointmentStart) {
            throw new AppError('Invalid date format', BAD_REQUEST);
        }

        const appointment = await prisma.appointment.create({
            data: {
                doctorId,
                patientId,
                scheduledAt: appointmentStart, // Ensure these match schema exactly
                scheduledEnd: appointmentEnd,
                meetingName,
                status: AppointmentStatus.PENDING
            }
        });

        // The patient's first appointment moves them from NEW to ACTIVE, which changes what the app shows them
        await prisma.patient.update({ where: { id: patientId }, data: { stage: 'ACTIVE' } });

        // Send confirmation emails, each with the link to the call. Emails say when, and no more: who the patient is and
        // what the visit is about (the title often says) are only shown after logging in.
        const app = escapeHtml(process.env.FRONTEND_URL || '#');
        const joinHtml = `<p>This is a video call. <a href="${escapeHtml(process.env.FRONTEND_URL || '#')}/meeting/${appointment.id}">Join the call</a> from 10 minutes before it starts. There is nothing to install.</p>`;
        const doctorHtml = `
            <p>You have a new appointment.</p>
            <p>When: ${escapeHtml(whenFor(doctor, appointmentStart, appointmentEnd))}</p>
            <p><a href="${app}/dashboard">Log in to see who it is with</a></p>
            ${joinHtml}
        `;
        await emailService.sendEmail(doctor.email, 'New Appointment Scheduled', doctorHtml);

        const patientHtml = `
            <p>Your appointment with ${escapeHtml(withDoctorTitle(doctor.name))} has been scheduled.</p>
            <p>When: ${escapeHtml(whenFor(patient, appointmentStart, appointmentEnd))}</p>
            ${joinHtml}
        `;
        await emailService.sendEmail(patient.email, 'Appointment Confirmation', patientHtml);

        return appointment;
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError('Error scheduling appointment: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const getDoctorAppointments = async (doctorId: string, page: number = 1, limit: number = 10) => {
    try {
        const skip = (page - 1) * limit;
        const [appointments, total] = await Promise.all([
            prisma.appointment.findMany({
                where: { doctorId },
                include: {
                    patient: { select: { id: true, name: true, profileImageKey: true, phone: true, age: true, gender: true, city: true, state: true, issues: true } },
                    files: { select: { id: true, name: true, contentType: true, sizeBytes: true, uploadedBy: true, kind: true, createdAt: true }, orderBy: { createdAt: 'desc' } },
                },
                orderBy: { scheduledAt: 'asc' },
                skip,
                take: limit
            }),
            prisma.appointment.count({ where: { doctorId } })
        ]);

        return {
            data: appointments.map((a) => {
                if (!a.patient) return a;
                const { profileImageKey, ...rest } = a.patient;
                return {
                    ...a,
                    patient: {
                        ...rest,
                        profileImageUrl: avatarUrlFor('patient', rest.id, profileImageKey),
                    },
                };
            }),
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit)
            }
        };
    } catch (error: any) {
        throw new AppError('Error fetching appointments: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

export const getPatientAppointments = async (patientId: string, page: number = 1, limit: number = 10) => {
    try {
        const skip = (page - 1) * limit;
        const [appointments, total] = await Promise.all([
            prisma.appointment.findMany({
                where: { patientId },
                include: { doctor: true },
                orderBy: { scheduledAt: 'asc' },
                skip,
                take: limit
            }),
            prisma.appointment.count({ where: { patientId } })
        ]);

        return {
            // What the doctor typed during the call is a draft until they save it; the patient only ever sees the saved write-up
            data: appointments.map((a) => ({
                ...a,
                doctor: presentDoctor(a.doctor, null, { contact: true }),
                ...(a.summaryUpdatedAt ? {} : { summary: null, prescription: null, medicines: null }),
            })),
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit)
            }
        };
    } catch (error: any) {
        throw new AppError('Error fetching appointments: ' + error.message, INTERNAL_SERVER_ERROR);
    }
};

/**
 * A patient asks the doctor to cancel or reschedule. It is a request: nothing changes until the doctor acts.
 * One request at a time per appointment, and only for appointments still to come.
 */
export const requestChange = async (patientId: string, appointmentId: string, type: 'CANCEL' | 'RESCHEDULE', note?: string) => {
    const appointment = await prisma.appointment.findUnique({
        where: { id: appointmentId },
        include: { doctor: { select: { name: true, email: true, country: true, state: true, timezone: true } }, patient: { select: { name: true, email: true, country: true, state: true } } },
    });
    // Someone else's appointment looks the same as one that does not exist
    if (!appointment || appointment.patientId !== patientId) throw new AppError('Appointment not found', NOT_FOUND);
    if (appointment.status === 'CANCELLED' || appointment.status === 'COMPLETED' || appointment.scheduledEnd < new Date()) {
        throw new AppError('This appointment can no longer be changed', BAD_REQUEST);
    }
    if (appointment.changeRequestType) throw new AppError('You have already asked the specialist about this appointment', CONFLICT);

    const updated = await prisma.appointment.update({
        where: { id: appointmentId },
        data: { changeRequestType: type, changeRequestedAt: new Date(), changeRequestNote: note || null },
    });

    const verb = type === 'CANCEL' ? 'cancel' : 'reschedule';
    const app = escapeHtml(process.env.FRONTEND_URL || '#');

    await emailService.sendEmail(
        appointment.doctor.email,
        `A patient asked to ${verb} an appointment`,
        `<p>A patient asked to ${verb} the appointment on ${whenText(appointment.doctor, appointment.scheduledAt)}.</p>
         <p>Nothing has changed yet. <a href="${app}/dashboard">Log in to see who asked and answer them</a>.</p>`,
    );
    await emailService.sendEmail(
        appointment.patient.email,
        `You asked to ${verb} your appointment`,
        `<p>We have told ${escapeHtml(withDoctorTitle(appointment.doctor.name))} that you would like to ${verb} your appointment on ${whenText(appointment.patient, appointment.scheduledAt)}.</p>
         <p>Nothing changes until the specialist confirms. They may contact you to agree a new time.</p>`,
    );
    return updated;
};

// ---- The doctor's side: write up a finished call, and cancel or reschedule ----

const ownAppointment = async (doctorId: string, appointmentId: string) => {
    const appointment = await prisma.appointment.findUnique({
        where: { id: appointmentId },
        include: { doctor: { select: { name: true } }, patient: { select: { name: true, email: true, country: true, state: true } } },
    });
    // Another doctor's appointment looks the same as one that does not exist
    if (!appointment || appointment.doctorId !== doctorId) throw new AppError('Appointment not found', NOT_FOUND);
    return appointment;
};

const clearChange = { changeRequestType: null, changeRequestedAt: null, changeRequestNote: null };
const whenText = (who: Parameters<typeof whenFor>[0], d: Date) => escapeHtml(whenFor(who, d));

/** The summary, prescription and medicines for a finished call, as the doctor typed them. Saving marks the appointment completed. */
export const saveSummary = async (doctorId: string, appointmentId: string, data: { summary?: string; prescription?: string; medicines?: string }) => {
    const appointment = await ownAppointment(doctorId, appointmentId);
    if (appointment.status === 'CANCELLED') throw new AppError('This appointment was cancelled', BAD_REQUEST);
    // From ten minutes before the start, the same window in which the call can be joined
    if (appointment.scheduledAt.getTime() - 10 * 60_000 > Date.now()) throw new AppError('You can write this up once the call has started', BAD_REQUEST);

    const clean = (v?: string) => (v && v.trim() ? v.trim() : null);
    const first = !appointment.summaryUpdatedAt;
    const updated = await prisma.appointment.update({
        where: { id: appointmentId },
        data: { summary: clean(data.summary), prescription: clean(data.prescription), medicines: clean(data.medicines), summaryUpdatedAt: new Date(), status: 'COMPLETED', ...clearChange },
    });

    if (first && (updated.summary || updated.prescription || updated.medicines)) {
        const app = escapeHtml(process.env.FRONTEND_URL || '#');
        await emailService.sendEmail(
            appointment.patient.email,
            'Your specialist added notes from your appointment',
            `<p>${escapeHtml(withDoctorTitle(appointment.doctor.name))} wrote up your appointment on ${whenText(appointment.patient, appointment.scheduledAt)}.</p>
             <p><a href="${app}/patients">Read it in your account</a></p>`,
        );
    }
    return updated;
};

/** The doctor cancels an appointment still to come (their own choice, or accepting the patient's request). The patient is told. */
export const doctorCancel = async (doctorId: string, appointmentId: string, reason?: string) => {
    const appointment = await ownAppointment(doctorId, appointmentId);
    if (appointment.status === 'CANCELLED' || appointment.status === 'COMPLETED' || appointment.scheduledEnd < new Date()) {
        throw new AppError('This appointment can no longer be cancelled', BAD_REQUEST);
    }
    const updated = await prisma.appointment.update({ where: { id: appointmentId }, data: { status: 'CANCELLED', ...clearChange } });
    // The reason can be about the patient's health, so it goes to their notes in the app, not into the email
    const note = reason?.trim();
    const thread = note ? await prisma.lead.findUnique({ where: { doctorId_patientId: { doctorId, patientId: appointment.patientId } }, select: { id: true } }) : null;
    if (note && thread) await prisma.message.create({ data: { leadId: thread.id, sender: 'DOCTOR', body: note } });
    const app = escapeHtml(process.env.FRONTEND_URL || '#');
    await emailService.sendEmail(
        appointment.patient.email,
        'Your appointment was cancelled',
        `<p>${escapeHtml(withDoctorTitle(appointment.doctor.name))} cancelled your appointment on ${whenText(appointment.patient, appointment.scheduledAt)}.</p>${thread ? `<p>They left you a note. <a href="${app}/patients">Log in to read it</a>.</p>` : ''}
         <p>You can ask for a new appointment from your account.</p>`,
    );
    return updated;
};

/** The doctor moves an appointment to a new time (their own choice, or answering the patient's request). The patient is told. */
export const doctorReschedule = async (doctorId: string, appointmentId: string, scheduledAt: string, scheduledEnd: string) => {
    const appointment = await ownAppointment(doctorId, appointmentId);
    if (appointment.status === 'CANCELLED' || appointment.status === 'COMPLETED' || appointment.scheduledEnd < new Date()) {
        throw new AppError('This appointment can no longer be moved', BAD_REQUEST);
    }
    const start = new Date(scheduledAt);
    const end = new Date(scheduledEnd);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) throw new AppError('Invalid date format', BAD_REQUEST);
    if (start <= new Date()) throw new AppError('Choose a time in the future', BAD_REQUEST);

    const updated = await prisma.appointment.update({ where: { id: appointmentId }, data: { scheduledAt: start, scheduledEnd: end, status: 'CONFIRMED', ...clearChange } });
    await emailService.sendEmail(
        appointment.patient.email,
        'Your appointment time changed',
        `<p>${escapeHtml(withDoctorTitle(appointment.doctor.name))} moved your appointment.</p>
         <p>Was: ${whenText(appointment.patient, appointment.scheduledAt)}<br>Now: ${whenText(appointment.patient, start)}</p>`,
    );
    return updated;
};

/** The doctor keeps the appointment as it is and tells the patient, clearing their request. */
export const declineChange = async (doctorId: string, appointmentId: string) => {
    const appointment = await ownAppointment(doctorId, appointmentId);
    if (!appointment.changeRequestType) throw new AppError('There is no request on this appointment', BAD_REQUEST);
    const updated = await prisma.appointment.update({ where: { id: appointmentId }, data: { ...clearChange } });
    await emailService.sendEmail(
        appointment.patient.email,
        'Your appointment stays as it is',
        `<p>${escapeHtml(withDoctorTitle(appointment.doctor.name))} kept your appointment on ${whenText(appointment.patient, appointment.scheduledAt)}. You can message them from your account if you need to talk about it.</p>`,
    );
    return updated;
};

/**
 * Notes typed during the call are saved as they go. They are a draft: the appointment is not marked completed, the
 * patient is not emailed and cannot see them. Saving the write-up afterwards (saveSummary) makes it final.
 */
export const saveDraft = async (doctorId: string, appointmentId: string, data: { summary?: string; prescription?: string; medicines?: string }) => {
    const appointment = await ownAppointment(doctorId, appointmentId);
    if (appointment.status === 'CANCELLED') throw new AppError('This appointment was cancelled', BAD_REQUEST);
    if (appointment.scheduledAt.getTime() - 10 * 60_000 > Date.now()) throw new AppError('Notes can be taken once the call has started', BAD_REQUEST);
    const clean = (v?: string) => (v && v.trim() ? v : null);
    return prisma.appointment.update({
        where: { id: appointmentId },
        // Already written up: later edits keep the text current without emailing the patient again
        data: { summary: clean(data.summary), prescription: clean(data.prescription), medicines: clean(data.medicines), ...(appointment.summaryUpdatedAt ? { summaryUpdatedAt: new Date() } : {}) },
        select: { id: true, summaryUpdatedAt: true },
    });
};
