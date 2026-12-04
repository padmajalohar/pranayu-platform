import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requireRoles } from '../middleware/auth';

const router = Router();

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { status, severity, alertType, today, search = '', patientId } = req.query as Record<string, string>;
    const where: Record<string, unknown> = {};

    if (req.user!.role === 'PATIENT') {
      where.patientId = req.user!.linkedPatientId || '__none__';
    } else if (patientId) {
      where.patientId = patientId;
    }

    if (status && status !== 'ALL') where.status = status;
    if (severity && severity !== 'ALL') where.severity = severity;
    if (alertType && alertType !== 'ALL') where.alertType = alertType;
    if (today === 'true') {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      where.createdAt = { gte: start };
    }

    const alerts = await prisma.alert.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 150,
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true, department: true, wardBed: true } },
        assignedDoctor: { select: { id: true, fullName: true, specialization: true } },
      },
    });

    const term = search.trim().toLowerCase();
    const filtered = term
      ? alerts.filter(
          (a) =>
            a.title.toLowerCase().includes(term) ||
            a.explanation.toLowerCase().includes(term) ||
            a.patient.fullName.toLowerCase().includes(term) ||
            a.patient.patientCode.toLowerCase().includes(term)
        )
      : alerts;

    const counts = {
      total: alerts.length,
      active: alerts.filter((a) => a.status === 'ACTIVE').length,
      escalated: alerts.filter((a) => a.status === 'ESCALATED').length,
      acknowledged: alerts.filter((a) => a.status === 'ACKNOWLEDGED').length,
      resolved: alerts.filter((a) => a.status === 'RESOLVED').length,
      critical: alerts.filter((a) => a.severity === 'CRITICAL' && a.status !== 'RESOLVED').length,
    };

    res.json({ alerts: filtered, counts });
  } catch (err) {
    console.error('[Alerts List]', err);
    res.status(500).json({ error: 'Failed to load alerts.' });
  }
});

router.patch('/:id/acknowledge', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const updated = await prisma.alert.update({
      where: { id },
      data: {
        status: 'ACKNOWLEDGED',
        acknowledgedBy: req.user!.fullName,
        acknowledgedAt: new Date(),
      },
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true, department: true } },
        assignedDoctor: { select: { id: true, fullName: true } },
      },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'ALERT_ACKNOWLEDGED',
      entityType: 'ALERT',
      entityId: updated.id,
      details: `Acknowledged alert "${updated.title}".`,
      ipAddress: req.ip,
    });

    req.app.get('io')?.emit('alert:updated', updated);
    res.json({ alert: updated });
  } catch (err) {
    console.error('[Acknowledge Alert]', err);
    res.status(500).json({ error: 'Failed to acknowledge alert.' });
  }
});

router.patch('/:id/escalate', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const updated = await prisma.alert.update({
      where: { id },
      data: {
        status: 'ESCALATED',
        severity: 'CRITICAL',
        escalatedAt: new Date(),
      },
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true, department: true } },
        assignedDoctor: { select: { id: true, fullName: true } },
      },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'ALERT_ESCALATED',
      entityType: 'ALERT',
      entityId: updated.id,
      details: `Escalated alert "${updated.title}" to CRITICAL priority.`,
      ipAddress: req.ip,
    });

    req.app.get('io')?.emit('alert:updated', updated);
    res.json({ alert: updated });
  } catch (err) {
    console.error('[Escalate Alert]', err);
    res.status(500).json({ error: 'Failed to escalate alert.' });
  }
});

router.patch('/:id/resolve', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const resolutionNotes = typeof req.body.resolutionNotes === 'string' ? req.body.resolutionNotes : 'Reviewed and stabilized.';
    const updated = await prisma.alert.update({
      where: { id },
      data: {
        status: 'RESOLVED',
        resolvedBy: req.user!.fullName,
        resolvedAt: new Date(),
        resolutionNotes,
      },
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true, department: true } },
        assignedDoctor: { select: { id: true, fullName: true } },
      },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'ALERT_RESOLVED',
      entityType: 'ALERT',
      entityId: updated.id,
      details: `Resolved alert "${updated.title}" (${resolutionNotes}).`,
      ipAddress: req.ip,
    });

    req.app.get('io')?.emit('alert:updated', updated);
    res.json({ alert: updated });
  } catch (err) {
    console.error('[Resolve Alert]', err);
    res.status(500).json({ error: 'Failed to resolve alert.' });
  }
});

export default router;
