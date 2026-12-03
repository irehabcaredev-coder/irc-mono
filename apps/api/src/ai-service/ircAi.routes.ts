import express, { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import prisma from '../config/prisma';
import asyncHandler from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { BAD_REQUEST, FORBIDDEN } from '../utils/httpStatusCodes';
import { authenticateJWT, AuthenticatedRequest } from '../middlewares/auth.middleware';
import * as ircAi from './ircAi.client';

const router = express.Router();

const reportUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

const uploadMiddleware = (req: Request, res: Response, next: NextFunction) =>
    reportUpload.single('file')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
            return next(
                new AppError(
                    err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 5 MB)' : err.message,
                    err.code === 'LIMIT_FILE_SIZE' ? 413 : BAD_REQUEST
                )
            );
        }
        next(err);
    });

const requireDoctor = (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (req.user?.type !== 'doctor') {
        return next(new AppError('Doctor authentication required', FORBIDDEN));
    }
    next();
};

// Health check for the attached irc-ai microservice
router.get('/health', asyncHandler(async (_req, res) => {
    const data = await ircAi.getHealth();
    res.json({ success: true, data });
}));

// ---------------- Module A: Clinical & Post-Consultation (Doctor) ----------------

router.post('/clinical/soap-notes', authenticateJWT, requireDoctor, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const result = await ircAi.postJson('/v1/clinical/soap-notes', req.body);
    res.json({ success: true, ...result });
}));

router.post('/clinical/patient-summary', authenticateJWT, requireDoctor, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const doctorId = req.user.doctorId || req.user.id;
    const doctor = doctorId ? await prisma.doctor.findUnique({ where: { id: doctorId }, select: { name: true, specialty: true } }) : null;
    const payload = {
        ...req.body,
        doctor_name: req.body.doctor_name || doctor?.name || undefined,
        specialty: req.body.specialty || doctor?.specialty || 'Audiology & Speech Therapy',
    };
    const result = await ircAi.postJson('/v1/clinical/patient-summary', payload);
    res.json({ success: true, ...result });
}));

router.post('/clinical/follow-ups', authenticateJWT, requireDoctor, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const result = await ircAi.postJson('/v1/clinical/follow-ups', req.body);
    res.json({ success: true, ...result });
}));

router.post('/clinical/care-plan', authenticateJWT, requireDoctor, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const doctorId = req.user.doctorId || req.user.id;
    const doctor = doctorId
        ? await prisma.doctor.findUnique({ where: { id: doctorId }, select: { name: true, latestQualification: true } })
        : null;
    const payload = {
        ...req.body,
        doctor_name: req.body.doctor_name || doctor?.name || undefined,
        doctor_qualification: req.body.doctor_qualification || doctor?.latestQualification || undefined,
    };
    const result = await ircAi.postJson('/v1/clinical/care-plan', payload);
    res.json({ success: true, ...result });
}));

// ---------------- Module B: Reports & Multi-Session Progress PDF ----------------

router.post('/reports/explain', authenticateJWT, express.urlencoded({ extended: true }), uploadMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const defaultAudience = req.user?.type === 'doctor' ? 'both' : 'patient';
    const fields = {
        audience: req.body?.audience || defaultAudience,
        report_text: req.body?.report_text,
        patient_age: req.body?.patient_age ? String(req.body.patient_age) : undefined,
        preferred_language: req.body?.preferred_language || 'English',
        notes: req.body?.notes,
    };
    const result = await ircAi.postMultipart('/v1/reports/explain', fields, req.file);
    res.json({ success: true, ...result });
}));

router.post('/reports/progress-pdf', authenticateJWT, requireDoctor, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const format = req.query.format === 'json' ? 'json' : 'pdf';
    const doctorId = req.user.doctorId || req.user.id;
    const doctor = doctorId
        ? await prisma.doctor.findUnique({ where: { id: doctorId }, select: { name: true, latestQualification: true, specialty: true } })
        : null;

    const payload = {
        ...req.body,
        doctor_name: req.body.doctor_name || (doctor?.name ? `Dr. ${doctor.name}` : 'Clinician'),
        doctor_qualification: req.body.doctor_qualification || doctor?.latestQualification || undefined,
        specialty: req.body.specialty || doctor?.specialty || 'Audiology & Speech Therapy',
    };

    if (format === 'json') {
        const result = await ircAi.postJson('/v1/reports/progress-pdf?format=json', payload);
        return res.json({ success: true, ...result });
    }

    const { buffer, contentDisposition, model } = await ircAi.postPdf('/v1/reports/progress-pdf?format=pdf', payload);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', contentDisposition);
    if (model) res.setHeader('X-AI-Model', model);
    res.send(buffer);
}));

// ---------------- Module C: Intake, Pre-Visit Brief & Lead Qualification ----------------

router.post('/intake/chat', asyncHandler(async (req: Request, res) => {
    // Automatically supply live onboarded doctors from DB if caller didn't pass candidate_doctors
    let candidateDoctors = req.body?.candidate_doctors;
    if (!Array.isArray(candidateDoctors) || candidateDoctors.length === 0) {
        const docs = await prisma.doctor.findMany({
            where: { onboardingStep: 'COMPLETE', deletedAt: null },
            take: 15,
            orderBy: { yearsOfExperience: 'desc' },
            select: {
                id: true,
                name: true,
                specialty: true,
                languages: true,
                city: true,
                country: true,
                yearsOfExperience: true,
            },
        });
        candidateDoctors = docs
            .filter((d) => d.name)
            .map((d) => ({
                id: d.id,
                name: d.name as string,
                specialty: d.specialty,
                concerns: [],
                languages: d.languages || [],
                city: d.city,
                country: d.country,
                years_of_experience: d.yearsOfExperience,
            }));
    }

    const result = await ircAi.postJson('/v1/intake/chat', {
        ...req.body,
        candidate_doctors: candidateDoctors,
    });
    res.json({ success: true, ...result });
}));

router.post('/intake/pre-visit-brief', authenticateJWT, requireDoctor, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const payload: Record<string, any> = { ...req.body };

    // Optional DB enrichment if patientId is provided
    if (req.body?.patientId) {
        const patient = await prisma.patient.findUnique({
            where: { id: req.body.patientId },
            select: { name: true, age: true, gender: true, city: true, issues: true },
        });
        if (patient) {
            payload.patient_name = payload.patient_name || patient.name;
            payload.patient_age = payload.patient_age ?? patient.age;
            payload.patient_gender = payload.patient_gender || patient.gender;
            payload.patient_city = payload.patient_city || patient.city;
            payload.patient_issues = payload.patient_issues?.length ? payload.patient_issues : patient.issues;
        }
        const priorAppts = await prisma.appointment.findMany({
            where: { patientId: req.body.patientId, status: 'COMPLETED' },
            orderBy: { scheduledAt: 'desc' },
            take: 5,
            select: { meetingName: true, scheduledAt: true },
        });
        if (!payload.prior_session_summaries?.length && priorAppts.length) {
            payload.prior_session_summaries = priorAppts.map(
                (a) => `${a.scheduledAt.toISOString().slice(0, 10)}: ${a.meetingName || 'Completed consultation'}`
            );
        }
    }

    const result = await ircAi.postJson('/v1/intake/pre-visit-brief', payload);
    res.json({ success: true, ...result });
}));

router.post('/leads/qualify', authenticateJWT, requireDoctor, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const doctorId = req.user.doctorId || req.user.id;
    const doctor = doctorId
        ? await prisma.doctor.findUnique({
              where: { id: doctorId },
              select: { id: true, name: true, specialty: true, languages: true, city: true, country: true, yearsOfExperience: true },
          })
        : null;

    const payload = {
        ...req.body,
        doctor: req.body.doctor || (doctor
            ? {
                  id: doctor.id,
                  name: doctor.name || 'Doctor',
                  specialty: doctor.specialty,
                  concerns: [],
                  languages: doctor.languages || [],
                  city: doctor.city,
                  country: doctor.country,
                  years_of_experience: doctor.yearsOfExperience,
              }
            : { id: doctorId || 'doc', name: 'Doctor' }),
    };

    const result = await ircAi.postJson('/v1/leads/qualify', payload);

    // Persist upgraded score back to Lead if leadId was supplied
    if (req.body?.leadId && result?.data?.score) {
        await prisma.lead
            .updateMany({
                where: { id: req.body.leadId, doctorId },
                data: {
                    aiScore: result.data.score,
                    aiSummary: result.data.summary,
                    aiQualifiedAt: new Date(),
                },
            })
            .catch(() => {});
    }

    res.json({ success: true, ...result });
}));

// ---------------- Module D: Home Practice Assistant & Messaging Assist ----------------

router.post('/care/practice-assistant', authenticateJWT, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const result = await ircAi.postJson('/v1/care/practice-assistant', req.body);
    res.json({ success: true, ...result });
}));

router.post('/messaging/assist', authenticateJWT, requireDoctor, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const result = await ircAi.postJson('/v1/messaging/assist', req.body);
    res.json({ success: true, ...result });
}));

// ---------------- Module E: Non-Diagnostic Screening (v2) ----------------

router.post('/screening/evaluate', asyncHandler(async (req: Request, res) => {
    const result = await ircAi.postJson('/v1/screening/evaluate', req.body);
    res.json({ success: true, ...result });
}));

export default router;
