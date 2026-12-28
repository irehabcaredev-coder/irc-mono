
import express from 'express';
import * as appointmentService from './appointment.service';
import { authenticateJWT } from '../middlewares/auth.middleware';
import asyncHandler from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST, FORBIDDEN } from '../utils/httpStatusCodes';
import { assertCompliant } from '../doctor-service/rci.service';
import { z } from 'zod';
import validate from '../middlewares/validateResource';
import { requestLimiter } from '../middlewares/rateLimit';

const router = express.Router();

router.post('/schedule', authenticateJWT, asyncHandler(async (req: any, res: any) => {
    if (req.user?.type !== 'doctor') {
        throw new AppError('Only specialists can schedule appointments', FORBIDDEN);
    }

    const { patientId, scheduledAt, scheduledEnd, meetingName } = req.body;
    const doctorId = req.user.id;
    await assertCompliant(doctorId);

    if (!patientId || !scheduledAt || !scheduledEnd || !meetingName) {
        throw new AppError('Missing required fields', BAD_REQUEST);
    }

    const appointment = await appointmentService.scheduleAppointment(doctorId, patientId, scheduledAt, scheduledEnd, meetingName);
    res.status(201).json({ success: true, data: appointment });
}));

router.get('/doctor/my-appointments', authenticateJWT, asyncHandler(async (req: any, res: any) => {
    if (req.user?.type !== 'doctor') {
        throw new AppError('Forbidden', FORBIDDEN);
    }
    await assertCompliant(req.user.id);
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const result = await appointmentService.getDoctorAppointments(req.user.id, page, limit);
    res.json({ success: true, ...result });
}));

router.get('/patient/my-appointments', authenticateJWT, asyncHandler(async (req: any, res: any) => {
    if (req.user?.type !== 'patient') {
        throw new AppError('Forbidden', FORBIDDEN);
    }
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const result = await appointmentService.getPatientAppointments(req.user.id, page, limit);
    res.json({ success: true, ...result });
}));

const changeRequestSchema = z.object({
    params: z.object({ id: z.string().uuid() }),
    body: z.object({
        type: z.enum(['CANCEL', 'RESCHEDULE']),
        note: z.string().trim().max(300, 'Keep the note under 300 characters').optional(),
    }),
});

// ---- The doctor's side ----
const doctorOnly = (req: any): string => {
    if (req.user?.type !== 'doctor') throw new AppError('Forbidden', FORBIDDEN);
    return req.user.id;
};
const idParam = z.object({ id: z.string().uuid() });
const text = (max: number) => z.string().max(max, `Keep this under ${max} characters`).optional();

const summarySchema = z.object({ params: idParam, body: z.object({ summary: text(4000), prescription: text(3000), medicines: text(3000) }) });
const cancelSchema = z.object({ params: idParam, body: z.object({ reason: text(300) }) });
const rescheduleSchema = z.object({ params: idParam, body: z.object({ scheduledAt: z.string().min(8), scheduledEnd: z.string().min(8) }) });
const idOnly = z.object({ params: idParam });

router.put('/:id/summary', authenticateJWT, validate(summarySchema), asyncHandler(async (req: any, res: any) => {
    const updated = await appointmentService.saveSummary(doctorOnly(req), req.params.id, req.body);
    res.json({ success: true, data: { id: updated.id, status: updated.status, summaryUpdatedAt: updated.summaryUpdatedAt } });
}));

router.put('/:id/draft', authenticateJWT, validate(summarySchema), asyncHandler(async (req: any, res: any) => {
    const saved = await appointmentService.saveDraft(doctorOnly(req), req.params.id, req.body);
    res.json({ success: true, data: { id: saved.id, savedAt: new Date() } });
}));

router.post('/:id/cancel', authenticateJWT, validate(cancelSchema), asyncHandler(async (req: any, res: any) => {
    const doctorId = doctorOnly(req);
    await assertCompliant(doctorId);
    await appointmentService.doctorCancel(doctorId, req.params.id, req.body.reason);
    res.json({ success: true });
}));

router.post('/:id/reschedule', authenticateJWT, validate(rescheduleSchema), asyncHandler(async (req: any, res: any) => {
    const doctorId = doctorOnly(req);
    await assertCompliant(doctorId);
    await appointmentService.doctorReschedule(doctorId, req.params.id, req.body.scheduledAt, req.body.scheduledEnd);
    res.json({ success: true });
}));

router.post('/:id/decline-change', authenticateJWT, validate(idOnly), asyncHandler(async (req: any, res: any) => {
    await appointmentService.declineChange(doctorOnly(req), req.params.id);
    res.json({ success: true });
}));

// The signed-in patient asks the doctor to cancel or reschedule; a patient id in the request is never trusted
router.post('/:id/change-request', authenticateJWT, requestLimiter, validate(changeRequestSchema), asyncHandler(async (req: any, res: any) => {
    if (req.user?.type !== 'patient') throw new AppError('Forbidden', FORBIDDEN);
    const updated = await appointmentService.requestChange(req.user.id, req.params.id, req.body.type, req.body.note);
    res.status(201).json({ success: true, data: { id: updated.id, changeRequestType: updated.changeRequestType, changeRequestedAt: updated.changeRequestedAt } });
}));

export default router;
