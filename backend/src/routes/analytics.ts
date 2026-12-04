import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requireRoles } from '../middleware/auth';
import {
  evaluatePatientVitals,
  getAIThresholds,
  persistAIAnalysisAndAlerts,
  updateAIThresholds,
} from '../services/aiAnalytics';

const router = Router();

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { riskCategory, patientId } = req.query as Record<string, string>;
    const where: Record<string, unknown> = {};
    if (req.user!.role === 'PATIENT') {
      where.patientId = req.user!.linkedPatientId || '__none__';
    } else if (patientId) {
      where.patientId = patientId;
    }
    if (riskCategory && riskCategory !== 'ALL') where.riskCategory = riskCategory;

    const [analyses, thresholds, patients] = await Promise.all([
      prisma.aIAnalysis.findMany({
        where,
        orderBy: { analyzedAt: 'desc' },
        take: 60,
        include: {
          patient: {
            select: {
              id: true,
              patientCode: true,
              fullName: true,
              department: true,
              status: true,
              assignedDoctor: { select: { fullName: true } },
            },
          },
        },
      }),
      getAIThresholds(),
      prisma.patient.findMany({
        select: { riskCategory: true, riskScore: true, healthScore: true },
      }),
    ]);

    const parsed = analyses.map((a) => ({
      ...a,
      detectedAbnormalities: JSON.parse(a.detectedAbnormalities || '[]'),
      currentMeasurements: JSON.parse(a.currentMeasurements || '{}'),
      referenceThresholds: JSON.parse(a.referenceThresholds || '{}'),
      historicalBaseline: JSON.parse(a.historicalBaseline || '{}'),
    }));

    const summary = {
      green: patients.filter((p) => p.riskCategory === 'GREEN').length,
      yellow: patients.filter((p) => p.riskCategory === 'YELLOW').length,
      orange: patients.filter((p) => p.riskCategory === 'ORANGE').length,
      red: patients.filter((p) => p.riskCategory === 'RED').length,
      avgRiskScore: patients.length
        ? Number((patients.reduce((s, p) => s + p.riskScore, 0) / patients.length).toFixed(1))
        : 0,
      avgHealthScore: patients.length
        ? Number((patients.reduce((s, p) => s + p.healthScore, 0) / patients.length).toFixed(1))
        : 0,
    };

    res.json({ analyses: parsed, thresholds, summary });
  } catch (err) {
    console.error('[Analytics List]', err);
    res.status(500).json({ error: 'Failed to load AI analytics.' });
  }
});

// Run on-demand AI evaluation for one patient
router.post('/evaluate/:patientId', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (req: AuthRequest, res) => {
  try {
    const patientId = String(req.params.patientId);
    const patient = await prisma.patient.findUnique({ where: { id: patientId } });
    if (!patient) {
      res.status(404).json({ error: 'Patient not found.' });
      return;
    }

    const vitals = {
      heartRate: patient.currentHr,
      spo2: patient.currentSpo2,
      temperature: patient.currentTemp,
      systolicBp: patient.currentSysBp,
      diastolicBp: patient.currentDiaBp,
      respiratoryRate: patient.currentRespRate,
      fallDetected: patient.fallDetected,
      movementActivity: patient.movementActivity,
    };

    const evaluation = await evaluatePatientVitals(patient.id, vitals);
    await prisma.patient.update({
      where: { id: patient.id },
      data: {
        riskCategory: evaluation.riskCategory,
        riskScore: evaluation.riskScore,
        healthScore: evaluation.healthScore,
        healthTrend: evaluation.healthTrend,
      },
    });

    const saved = await persistAIAnalysisAndAlerts(patient.id, vitals, evaluation, {
      forceSaveAnalysis: true,
      emitAlert: (alert) => req.app.get('io')?.emit('alert:new', alert),
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'AI_ANALYSIS_TRIGGERED',
      entityType: 'AI_ANALYSIS',
      entityId: saved?.savedAnalysis?.id || patient.id,
      details: `Ran on-demand explainable AI evaluation for ${patient.fullName} (${evaluation.riskCategory}, score ${evaluation.riskScore}).`,
      ipAddress: req.ip,
    });

    res.json({ evaluation, analysis: saved?.savedAnalysis, alert: saved?.createdAlert });
  } catch (err) {
    console.error('[AI Evaluate]', err);
    res.status(500).json({ error: 'Failed to run AI evaluation.' });
  }
});

// Acknowledge an AI analysis finding
router.patch('/:id/acknowledge', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const updated = await prisma.aIAnalysis.update({
      where: { id },
      data: {
        acknowledged: true,
        acknowledgedBy: req.user!.fullName,
        acknowledgedAt: new Date(),
      },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'AI_FINDING_ACKNOWLEDGED',
      entityType: 'AI_ANALYSIS',
      entityId: id,
      details: `Acknowledged AI analysis #${id}.`,
      ipAddress: req.ip,
    });

    res.json({ analysis: updated });
  } catch (err) {
    console.error('[AI Acknowledge]', err);
    res.status(500).json({ error: 'Failed to acknowledge AI analysis.' });
  }
});

// Update configurable AI threshold rules
router.put('/thresholds', requireAuth, requireRoles('ADMIN', 'DOCTOR'), async (req: AuthRequest, res) => {
  try {
    const updated = await updateAIThresholds(req.body);
    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'AI_THRESHOLDS_UPDATED',
      entityType: 'SYSTEM_SETTING',
      entityId: 'ai_thresholds',
      details: 'Updated configurable AI vital sign thresholds.',
      ipAddress: req.ip,
    });
    res.json({ thresholds: updated });
  } catch (err) {
    console.error('[AI Thresholds Update]', err);
    res.status(500).json({ error: 'Failed to save AI thresholds.' });
  }
});

export default router;
