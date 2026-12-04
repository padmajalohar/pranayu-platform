import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requireRoles } from '../middleware/auth';

const router = Router();

router.get('/', requireAuth, async (_req, res) => {
  try {
    const doctors = await prisma.user.findMany({
      where: { role: 'DOCTOR' },
      select: {
        id: true,
        doctorCode: true,
        fullName: true,
        email: true,
        phone: true,
        department: true,
        specialization: true,
        availability: true,
        isActive: true,
        assignedPatients: {
          select: {
            id: true,
            patientCode: true,
            fullName: true,
            age: true,
            status: true,
            riskCategory: true,
            riskScore: true,
            healthScore: true,
            currentHr: true,
            currentSpo2: true,
            currentTemp: true,
            currentSysBp: true,
            currentDiaBp: true,
            department: true,
            wardBed: true,
            deviceConnectivity: true,
          },
          orderBy: { riskScore: 'desc' },
        },
        _count: {
          select: {
            assignedAlerts: { where: { status: { in: ['ACTIVE', 'ESCALATED'] } } },
            consultations: true,
            prescriptions: true,
          },
        },
      },
      orderBy: { fullName: 'asc' },
    });

    res.json({ doctors });
  } catch (err) {
    console.error('[Doctors List]', err);
    res.status(500).json({ error: 'Failed to load doctors.' });
  }
});

router.patch('/:id/availability', requireAuth, requireRoles('ADMIN', 'DOCTOR'), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    if (req.user!.role === 'DOCTOR' && req.user!.id !== id) {
      res.status(403).json({ error: 'Doctors can only update their own availability status.' });
      return;
    }

    const availability = z.enum(['AVAILABLE', 'BUSY', 'ON_CALL', 'OFF_DUTY']).parse(req.body.availability);
    const updated = await prisma.user.update({
      where: { id },
      data: { availability },
      select: { id: true, fullName: true, availability: true },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'DOCTOR_AVAILABILITY_UPDATED',
      entityType: 'USER',
      entityId: id,
      details: `${updated.fullName} availability changed to ${availability}.`,
      ipAddress: req.ip,
    });

    res.json({ doctor: updated });
  } catch (err) {
    console.error('[Update Availability]', err);
    res.status(500).json({ error: 'Failed to update doctor availability.' });
  }
});

router.post('/assign-patient', requireAuth, requireRoles('ADMIN', 'DOCTOR'), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      patientId: z.string().min(1),
      doctorId: z.string().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid patientId and doctorId are required.' });
      return;
    }

    const patient = await prisma.patient.update({
      where: { id: parsed.data.patientId },
      data: { assignedDoctorId: parsed.data.doctorId },
      include: { assignedDoctor: { select: { id: true, fullName: true } } },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'DOCTOR_ASSIGNED',
      entityType: 'PATIENT',
      entityId: patient.id,
      details: `Assigned ${patient.assignedDoctor?.fullName || 'Unassigned'} to patient ${patient.fullName} (${patient.patientCode}).`,
      ipAddress: req.ip,
    });

    res.json({ patient });
  } catch (err) {
    console.error('[Assign Patient]', err);
    res.status(500).json({ error: 'Failed to assign doctor to patient.' });
  }
});

export default router;
