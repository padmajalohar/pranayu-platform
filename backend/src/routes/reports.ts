import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requireRoles } from '../middleware/auth';
import { buildPatientReportData, generateReportPDFStream, generateVitalsCSV } from '../services/reportGenerator';

const router = Router();

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const where: Record<string, unknown> = {};
    if (req.user!.role === 'PATIENT') {
      where.patientId = req.user!.linkedPatientId || '__none__';
    } else if (req.query.patientId) {
      where.patientId = String(req.query.patientId);
    }

    const reports = await prisma.medicalReport.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 60,
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true, department: true } },
      },
    });

    res.json({
      reports: reports.map((r) => ({
        ...r,
        summary: (() => {
          try {
            return JSON.parse(r.summaryJson);
          } catch {
            return {};
          }
        })(),
      })),
    });
  } catch (err) {
    console.error('[Reports List]', err);
    res.status(500).json({ error: 'Failed to fetch reports.' });
  }
});

router.post('/generate', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      patientId: z.string().min(1),
      reportType: z.enum([
        'PATIENT_HEALTH_SUMMARY',
        'DAILY_VITALS',
        'WEEKLY_TRENDS',
        'MONTHLY_REPORT',
        'AI_ANALYSIS',
        'EMERGENCY_INCIDENT',
        'DOCTOR_CONSULTATION',
      ]),
      periodDays: z.coerce.number().int().min(1).max(30).default(7),
      title: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid report generation parameters.' });
      return;
    }

    const periodEnd = new Date();
    const periodStart = new Date(Date.now() - parsed.data.periodDays * 24 * 60 * 60 * 1000);

    const reportData = await buildPatientReportData(parsed.data.patientId, parsed.data.reportType, periodStart, periodEnd);
    if (!reportData) {
      res.status(404).json({ error: 'Patient not found.' });
      return;
    }

    const title =
      parsed.data.title ||
      `${parsed.data.reportType.replace(/_/g, ' ')} — ${reportData.patient.fullName}`;

    const report = await prisma.medicalReport.create({
      data: {
        patientId: parsed.data.patientId,
        generatedBy: req.user!.fullName,
        reportType: parsed.data.reportType,
        title,
        periodStart,
        periodEnd,
        summaryJson: JSON.stringify({
          stats: reportData.stats,
          riskCategory: reportData.patient.riskCategory,
          riskScore: reportData.patient.riskScore,
          healthScore: reportData.patient.healthScore,
          alertCount: reportData.alerts.length,
          noteCount: reportData.notes.length,
        }),
        isSimulated: true,
      },
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true, department: true } },
      },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'REPORT_GENERATED',
      entityType: 'MEDICAL_REPORT',
      entityId: report.id,
      details: `Generated ${report.reportType} report for ${reportData.patient.fullName}.`,
      ipAddress: req.ip,
    });

    res.status(201).json({
      report: {
        ...report,
        summary: JSON.parse(report.summaryJson),
      },
    });
  } catch (err) {
    console.error('[Generate Report]', err);
    res.status(500).json({ error: 'Failed to generate medical report.' });
  }
});

router.get('/:id/pdf', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const report = await prisma.medicalReport.findUnique({ where: { id } });
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    if (req.user!.role === 'PATIENT' && req.user!.linkedPatientId !== report.patientId) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const data = await buildPatientReportData(report.patientId, report.reportType, report.periodStart, report.periodEnd);
    if (!data) {
      res.status(404).json({ error: 'Patient data not found.' });
      return;
    }

    const safeFilename = `PRANAYU_${data.patient.patientCode}_${report.reportType}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);

    const pdfDoc = generateReportPDFStream(data, report.title, report.generatedBy);
    pdfDoc.pipe(res);
  } catch (err) {
    console.error('[Download PDF]', err);
    res.status(500).json({ error: 'Failed to generate PDF.' });
  }
});

router.get('/:id/csv', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const report = await prisma.medicalReport.findUnique({ where: { id } });
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    if (req.user!.role === 'PATIENT' && req.user!.linkedPatientId !== report.patientId) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const data = await buildPatientReportData(report.patientId, report.reportType, report.periodStart, report.periodEnd);
    if (!data) {
      res.status(404).json({ error: 'Patient data not found.' });
      return;
    }

    const csv = generateVitalsCSV(data.patient.patientCode, data.patient.fullName, data.readings);
    const safeFilename = `PRANAYU_${data.patient.patientCode}_vitals.csv`;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.send(csv);
  } catch (err) {
    console.error('[Download CSV]', err);
    res.status(500).json({ error: 'Failed to generate CSV.' });
  }
});

export default router;
