import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requireRoles } from '../middleware/auth';
import { evaluatePatientVitals, persistAIAnalysisAndAlerts } from '../services/aiAnalytics';
import { generateEcgWaveform } from '../services/iotSimulator';

const router = Router();

const patientSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  age: z.coerce.number().int().min(0).max(120),
  gender: z.enum(['Male', 'Female', 'Other']),
  dateOfBirth: z.string().min(4, 'Date of birth is required'),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  phone: z.string().min(8, 'Valid contact number required'),
  email: z.string().email('Valid email address required'),
  address: z.string().min(4, 'Address is required'),
  emergencyContactName: z.string().min(2, 'Emergency contact name is required'),
  emergencyContactRelation: z.string().min(2, 'Relation is required'),
  emergencyContactPhone: z.string().min(8, 'Emergency contact phone required'),
  medicalHistory: z.string().optional().default(''),
  existingConditions: z.array(z.string()).optional().default([]),
  allergies: z.array(z.string()).optional().default([]),
  currentMedications: z.array(z.string()).optional().default([]),
  previousSurgeries: z.array(z.string()).optional().default([]),
  familyMedicalHistory: z.string().optional().default(''),
  knownRiskFactors: z.array(z.string()).optional().default([]),
  department: z.string().min(2, 'Department is required'),
  wardBed: z.string().optional().default('General Ward - Bed 12'),
  status: z.enum(['NORMAL', 'MONITORING', 'WARNING', 'CRITICAL', 'DISCHARGED']).optional().default('MONITORING'),
  assignedDoctorId: z.string().nullable().optional(),
  baselineHr: z.coerce.number().min(40).max(130).optional().default(74),
  baselineSpo2: z.coerce.number().min(85).max(100).optional().default(98),
  baselineTemp: z.coerce.number().min(35).max(40).optional().default(36.8),
  baselineSysBp: z.coerce.number().int().min(80).max(180).optional().default(120),
  baselineDiaBp: z.coerce.number().int().min(50).max(115).optional().default(78),
  baselineRespRate: z.coerce.number().int().min(10).max(26).optional().default(16),
});

function parsePatientJson(p: Record<string, unknown>) {
  const safeParse = (val: unknown) => {
    if (Array.isArray(val)) return val;
    if (typeof val === 'string') {
      try {
        return JSON.parse(val);
      } catch {
        return [];
      }
    }
    return [];
  };
  return {
    ...p,
    existingConditions: safeParse(p.existingConditions),
    allergies: safeParse(p.allergies),
    currentMedications: safeParse(p.currentMedications),
    previousSurgeries: safeParse(p.previousSurgeries),
    knownRiskFactors: safeParse(p.knownRiskFactors),
  };
}

// List patients with full search, filter, sort, pagination
router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      search = '',
      riskCategory,
      status,
      department,
      doctorId,
      connectivity,
      ageGroup,
      dateFrom,
      dateTo,
      sortBy = 'riskScore',
      sortOrder = 'desc',
      page = '1',
      limit = '50',
    } = req.query as Record<string, string>;

    const where: Record<string, unknown> = {};

    // Role restriction: PATIENT role only sees their linked patient profile
    if (req.user!.role === 'PATIENT') {
      if (!req.user!.linkedPatientId) {
        res.json({ patients: [], total: 0, page: 1, totalPages: 1 });
        return;
      }
      where.id = req.user!.linkedPatientId;
    }

    if (riskCategory && riskCategory !== 'ALL') where.riskCategory = riskCategory;
    if (status && status !== 'ALL') where.status = status;
    if (department && department !== 'ALL') where.department = department;
    if (doctorId && doctorId !== 'ALL') where.assignedDoctorId = doctorId;
    if (connectivity && connectivity !== 'ALL') where.deviceConnectivity = connectivity;

    if (ageGroup && ageGroup !== 'ALL') {
      if (ageGroup === '0-30') where.age = { gte: 0, lte: 30 };
      else if (ageGroup === '31-50') where.age = { gte: 31, lte: 50 };
      else if (ageGroup === '51-70') where.age = { gte: 51, lte: 70 };
      else if (ageGroup === '70+') where.age = { gte: 71 };
    }

    if (dateFrom || dateTo) {
      const admissionDate: Record<string, Date> = {};
      if (dateFrom) admissionDate.gte = new Date(dateFrom);
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        admissionDate.lte = end;
      }
      where.admissionDate = admissionDate;
    }

    const allowedSorts = ['fullName', 'age', 'riskScore', 'healthScore', 'lastSensorUpdate', 'admissionDate', 'patientCode'];
    const orderField = allowedSorts.includes(sortBy) ? sortBy : 'riskScore';
    const orderDir = sortOrder === 'asc' ? 'asc' : 'desc';

    const allMatched = await prisma.patient.findMany({
      where,
      include: {
        assignedDoctor: { select: { id: true, fullName: true, specialization: true, department: true } },
        device: { select: { id: true, deviceCode: true, status: true, batteryLevel: true, signalStrength: true, isMonitoringActive: true } },
        _count: { select: { alerts: { where: { status: { in: ['ACTIVE', 'ESCALATED'] } } } } },
      },
      orderBy: { [orderField]: orderDir },
    });

    const term = search.trim().toLowerCase();
    const filtered = term
      ? allMatched.filter(
          (p) =>
            p.fullName.toLowerCase().includes(term) ||
            p.patientCode.toLowerCase().includes(term) ||
            p.department.toLowerCase().includes(term) ||
            p.existingConditions.toLowerCase().includes(term) ||
            (p.assignedDoctor?.fullName.toLowerCase().includes(term) ?? false)
        )
      : allMatched;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));
    const paginated = filtered.slice((pageNum - 1) * limitNum, pageNum * limitNum).map((p) => parsePatientJson(p as unknown as Record<string, unknown>));

    res.json({ patients: paginated, total, page: pageNum, totalPages });
  } catch (err) {
    console.error('[Patients List]', err);
    res.status(500).json({ error: 'Failed to load patients.' });
  }
});

// Export filtered patients as CSV
router.get('/export/csv', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (_req, res) => {
  try {
    const patients = await prisma.patient.findMany({
      include: { assignedDoctor: { select: { fullName: true } } },
      orderBy: { patientCode: 'asc' },
    });

    const headers = [
      'PatientID',
      'FullName',
      'Age',
      'Gender',
      'BloodGroup',
      'Department',
      'WardBed',
      'Status',
      'RiskCategory',
      'RiskScore',
      'HealthScore',
      'HeartRate_bpm',
      'SpO2_pct',
      'Temp_C',
      'BP_mmHg',
      'RespRate',
      'DeviceStatus',
      'AssignedDoctor',
      'DataOrigin',
    ].join(',');

    const rows = patients.map((p) =>
      [
        p.patientCode,
        `"${p.fullName}"`,
        p.age,
        p.gender,
        p.bloodGroup,
        `"${p.department}"`,
        `"${p.wardBed}"`,
        p.status,
        p.riskCategory,
        p.riskScore,
        p.healthScore,
        p.currentHr,
        p.currentSpo2,
        p.currentTemp,
        `${p.currentSysBp}/${p.currentDiaBp}`,
        p.currentRespRate,
        p.deviceConnectivity,
        `"${p.assignedDoctor?.fullName || 'Unassigned'}"`,
        'SYNTHETIC_DEMO',
      ].join(',')
    );

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="pranayu-patients-synthetic.csv"');
    res.send([headers, ...rows].join('\n'));
  } catch (err) {
    console.error('[Patients CSV Export]', err);
    res.status(500).json({ error: 'Failed to export patient CSV.' });
  }
});

// Create new patient + virtual ESP32 device + initial baseline reading
router.post('/', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (req: AuthRequest, res) => {
  try {
    const parsed = patientSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid patient form input' });
      return;
    }

    const d = parsed.data;
    const count = await prisma.patient.count();
    const seq = String(count + 101).padStart(4, '0');
    const patientCode = `PRN-2026-${seq}`;
    const deviceCode = `ESP32-PRN-${seq}`;

    const patient = await prisma.patient.create({
      data: {
        patientCode,
        fullName: d.fullName,
        age: d.age,
        gender: d.gender,
        dateOfBirth: d.dateOfBirth,
        bloodGroup: d.bloodGroup,
        phone: d.phone,
        email: d.email,
        address: d.address,
        emergencyContactName: d.emergencyContactName,
        emergencyContactRelation: d.emergencyContactRelation,
        emergencyContactPhone: d.emergencyContactPhone,
        medicalHistory: d.medicalHistory,
        existingConditions: JSON.stringify(d.existingConditions),
        allergies: JSON.stringify(d.allergies),
        currentMedications: JSON.stringify(d.currentMedications),
        previousSurgeries: JSON.stringify(d.previousSurgeries),
        familyMedicalHistory: d.familyMedicalHistory,
        knownRiskFactors: JSON.stringify(d.knownRiskFactors),
        department: d.department,
        wardBed: d.wardBed,
        status: d.status,
        assignedDoctorId: d.assignedDoctorId || null,
        baselineHr: d.baselineHr,
        baselineSpo2: d.baselineSpo2,
        baselineTemp: d.baselineTemp,
        baselineSysBp: d.baselineSysBp,
        baselineDiaBp: d.baselineDiaBp,
        baselineRespRate: d.baselineRespRate,
        currentHr: d.baselineHr,
        currentSpo2: d.baselineSpo2,
        currentTemp: d.baselineTemp,
        currentSysBp: d.baselineSysBp,
        currentDiaBp: d.baselineDiaBp,
        currentRespRate: d.baselineRespRate,
        deviceConnectivity: 'ONLINE',
        isSynthetic: true,
        device: {
          create: {
            deviceCode,
            status: 'ONLINE',
            isMonitoringActive: true,
            batteryLevel: 95,
            signalStrength: -48,
            transmissionStatus: 'STREAMING',
            sensorsJson: JSON.stringify({
              MAX30102: { label: 'Heart Rate & SpO2', status: 'ACTIVE' },
              MAX30205: { label: 'Body Temperature', status: 'ACTIVE' },
              AD8232: { label: 'Single-Lead ECG', status: 'ACTIVE' },
              MPU6050: { label: 'Motion & Fall Detection', status: 'ACTIVE' },
              RESP_MODULE: { label: 'Respiratory Rate', status: 'ACTIVE' },
              NIBP_CUFF: { label: 'Blood Pressure', status: 'ACTIVE' },
            }),
          },
        },
      },
      include: { device: true, assignedDoctor: { select: { id: true, fullName: true } } },
    });

    await prisma.vitalReading.create({
      data: {
        patientId: patient.id,
        deviceCode,
        heartRate: d.baselineHr,
        spo2: d.baselineSpo2,
        temperature: d.baselineTemp,
        systolicBp: d.baselineSysBp,
        diastolicBp: d.baselineDiaBp,
        respiratoryRate: d.baselineRespRate,
        ecgStatus: 'Normal Sinus Rhythm',
        ecgWaveform: JSON.stringify(generateEcgWaveform(d.baselineHr, 'Normal Sinus Rhythm')),
        movementActivity: 'RESTING',
        fallDetected: false,
        isSimulated: true,
      },
    });

    const evalRes = await evaluatePatientVitals(patient.id, {
      heartRate: d.baselineHr,
      spo2: d.baselineSpo2,
      temperature: d.baselineTemp,
      systolicBp: d.baselineSysBp,
      diastolicBp: d.baselineDiaBp,
      respiratoryRate: d.baselineRespRate,
      fallDetected: false,
    });
    await persistAIAnalysisAndAlerts(
      patient.id,
      {
        heartRate: d.baselineHr,
        spo2: d.baselineSpo2,
        temperature: d.baselineTemp,
        systolicBp: d.baselineSysBp,
        diastolicBp: d.baselineDiaBp,
        respiratoryRate: d.baselineRespRate,
        fallDetected: false,
      },
      evalRes,
      { forceSaveAnalysis: true }
    );

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'PATIENT_CREATED',
      entityType: 'PATIENT',
      entityId: patient.id,
      details: `Registered synthetic patient ${patient.fullName} (${patient.patientCode}) with device ${deviceCode}.`,
      ipAddress: req.ip,
    });

    res.status(201).json({ patient: parsePatientJson(patient as unknown as Record<string, unknown>) });
  } catch (err) {
    console.error('[Create Patient]', err);
    res.status(500).json({ error: 'Failed to register patient.' });
  }
});

// Get comprehensive individual patient details
router.get('/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    if (req.user!.role === 'PATIENT' && req.user!.linkedPatientId !== id) {
      res.status(403).json({ error: 'Patients can only access their own health record.' });
      return;
    }

    const patient = await prisma.patient.findUnique({
      where: { id },
      include: {
        assignedDoctor: {
          select: { id: true, fullName: true, email: true, phone: true, specialization: true, department: true, doctorCode: true, availability: true },
        },
        device: {
          include: { events: { orderBy: { createdAt: 'desc' }, take: 20 } },
        },
        vitalReadings: { orderBy: { recordedAt: 'desc' }, take: 60 },
        aiAnalyses: { orderBy: { analyzedAt: 'desc' }, take: 15 },
        alerts: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          include: { assignedDoctor: { select: { id: true, fullName: true } } },
        },
        doctorNotes: {
          orderBy: { createdAt: 'desc' },
          include: { author: { select: { id: true, fullName: true, role: true, specialization: true } } },
        },
        prescriptions: {
          orderBy: { prescribedAt: 'desc' },
          include: { doctor: { select: { id: true, fullName: true, specialization: true } } },
        },
        consultations: {
          orderBy: { consultationDate: 'desc' },
          include: { doctor: { select: { id: true, fullName: true, specialization: true } } },
        },
        reports: { orderBy: { createdAt: 'desc' }, take: 15 },
      },
    });

    if (!patient) {
      res.status(404).json({ error: 'Patient not found.' });
      return;
    }

    // Build unified chronological patient timeline
    const timeline = [
      ...patient.alerts.slice(0, 8).map((a) => ({
        id: `alert-${a.id}`,
        type: 'ALERT',
        title: a.title,
        description: `${a.severity} · ${a.status} — ${a.triggerValue || a.alertType}`,
        timestamp: a.createdAt,
      })),
      ...patient.doctorNotes.slice(0, 8).map((n) => ({
        id: `note-${n.id}`,
        type: 'NOTE',
        title: `Clinical Note: ${n.title}`,
        description: `${n.author.fullName} — ${n.content.slice(0, 110)}`,
        timestamp: n.createdAt,
      })),
      ...patient.prescriptions.slice(0, 6).map((rx) => ({
        id: `rx-${rx.id}`,
        type: 'PRESCRIPTION',
        title: `Prescribed ${rx.medicationName} (${rx.dosage})`,
        description: `${rx.frequency} for ${rx.duration} by ${rx.doctor.fullName}`,
        timestamp: rx.prescribedAt,
      })),
      ...patient.consultations.slice(0, 6).map((c) => ({
        id: `consult-${c.id}`,
        type: 'CONSULTATION',
        title: `${c.consultationType} Consultation — ${c.diagnosis}`,
        description: `${c.doctor.fullName} · ${c.chiefComplaint}`,
        timestamp: c.consultationDate,
      })),
      ...(patient.device?.events.slice(0, 6).map((ev) => ({
        id: `dev-${ev.id}`,
        type: 'DEVICE',
        title: `Device Event: ${ev.eventType.replace(/_/g, ' ')}`,
        description: ev.details,
        timestamp: ev.createdAt,
      })) || []),
    ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    res.json({
      patient: parsePatientJson(patient as unknown as Record<string, unknown>),
      timeline: timeline.slice(0, 25),
    });
  } catch (err) {
    console.error('[Get Patient Detail]', err);
    res.status(500).json({ error: 'Failed to load patient details.' });
  }
});

// Get patient vitals history with range filter (1h, 24h, 7d, all)
router.get('/:id/vitals', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    if (req.user!.role === 'PATIENT' && req.user!.linkedPatientId !== id) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const range = String(req.query.range || '24h');
    const now = Date.now();
    let since: Date | undefined;
    if (range === '1h') since = new Date(now - 60 * 60 * 1000);
    else if (range === '24h') since = new Date(now - 24 * 60 * 60 * 1000);
    else if (range === '7d') since = new Date(now - 7 * 24 * 60 * 60 * 1000);

    const readings = await prisma.vitalReading.findMany({
      where: {
        patientId: id,
        ...(since ? { recordedAt: { gte: since } } : {}),
      },
      orderBy: { recordedAt: 'asc' },
      take: 350,
    });

    res.json({
      readings: readings.map((r) => ({
        ...r,
        ecgWaveform: (() => {
          try {
            return JSON.parse(r.ecgWaveform);
          } catch {
            return [];
          }
        })(),
      })),
    });
  } catch (err) {
    console.error('[Patient Vitals]', err);
    res.status(500).json({ error: 'Failed to load patient vital readings.' });
  }
});

// Update patient
router.put('/:id', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const parsed = patientSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update fields' });
      return;
    }

    const d = parsed.data;
    const updateData: Record<string, unknown> = { ...d };
    if (d.existingConditions) updateData.existingConditions = JSON.stringify(d.existingConditions);
    if (d.allergies) updateData.allergies = JSON.stringify(d.allergies);
    if (d.currentMedications) updateData.currentMedications = JSON.stringify(d.currentMedications);
    if (d.previousSurgeries) updateData.previousSurgeries = JSON.stringify(d.previousSurgeries);
    if (d.knownRiskFactors) updateData.knownRiskFactors = JSON.stringify(d.knownRiskFactors);

    const updated = await prisma.patient.update({
      where: { id },
      data: updateData,
      include: { assignedDoctor: { select: { id: true, fullName: true } }, device: true },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'PATIENT_UPDATED',
      entityType: 'PATIENT',
      entityId: updated.id,
      details: `Updated patient profile for ${updated.fullName} (${updated.patientCode}).`,
      ipAddress: req.ip,
    });

    res.json({ patient: parsePatientJson(updated as unknown as Record<string, unknown>) });
  } catch (err) {
    console.error('[Update Patient]', err);
    res.status(500).json({ error: 'Failed to update patient profile.' });
  }
});

// Delete patient
router.delete('/:id', requireAuth, requireRoles('ADMIN', 'DOCTOR'), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.patient.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Patient not found.' });
      return;
    }

    await prisma.patient.delete({ where: { id } });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'PATIENT_DELETED',
      entityType: 'PATIENT',
      entityId: id,
      details: `Deleted synthetic patient record ${existing.fullName} (${existing.patientCode}).`,
      ipAddress: req.ip,
    });

    res.json({ deleted: true, id });
  } catch (err) {
    console.error('[Delete Patient]', err);
    res.status(500).json({ error: 'Failed to delete patient.' });
  }
});

// Add Doctor Note
router.post('/:id/notes', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const schema = z.object({
      category: z.enum(['CLINICAL', 'OBSERVATION', 'FOLLOW_UP', 'EMERGENCY', 'DISCHARGE']).default('CLINICAL'),
      title: z.string().min(2, 'Note title is required'),
      content: z.string().min(5, 'Clinical note content is required'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid note data' });
      return;
    }

    const note = await prisma.doctorNote.create({
      data: {
        patientId: id,
        authorId: req.user!.id,
        category: parsed.data.category,
        title: parsed.data.title,
        content: parsed.data.content,
      },
      include: { author: { select: { id: true, fullName: true, role: true, specialization: true } } },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'NOTE_ADDED',
      entityType: 'DOCTOR_NOTE',
      entityId: note.id,
      details: `Added ${note.category} note "${note.title}" for patient ${id}.`,
      ipAddress: req.ip,
    });

    res.status(201).json({ note });
  } catch (err) {
    console.error('[Add Note]', err);
    res.status(500).json({ error: 'Failed to save doctor note.' });
  }
});

// Delete Doctor Note
router.delete('/:id/notes/:noteId', requireAuth, requireRoles('ADMIN', 'DOCTOR'), async (req: AuthRequest, res) => {
  try {
    const noteId = String(req.params.noteId);
    await prisma.doctorNote.delete({ where: { id: noteId } });
    res.json({ deleted: true });
  } catch (err) {
    console.error('[Delete Note]', err);
    res.status(500).json({ error: 'Failed to delete note.' });
  }
});

// Add Prescription
router.post('/:id/prescriptions', requireAuth, requireRoles('ADMIN', 'DOCTOR'), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const schema = z.object({
      medicationName: z.string().min(2, 'Medication name is required'),
      dosage: z.string().min(1, 'Dosage is required'),
      frequency: z.string().min(2, 'Frequency is required'),
      route: z.string().default('Oral'),
      duration: z.string().min(2, 'Duration is required'),
      instructions: z.string().optional().default(''),
      costInr: z.coerce.number().min(0).default(250),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid prescription data' });
      return;
    }

    const prescription = await prisma.prescription.create({
      data: {
        patientId: id,
        doctorId: req.user!.id,
        ...parsed.data,
        status: 'ACTIVE',
      },
      include: { doctor: { select: { id: true, fullName: true, specialization: true } } },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'PRESCRIPTION_ADDED',
      entityType: 'PRESCRIPTION',
      entityId: prescription.id,
      details: `Prescribed ${prescription.medicationName} ${prescription.dosage} for patient ${id}.`,
      ipAddress: req.ip,
    });

    res.status(201).json({ prescription });
  } catch (err) {
    console.error('[Add Prescription]', err);
    res.status(500).json({ error: 'Failed to save prescription.' });
  }
});

// Update Prescription status
router.patch('/:id/prescriptions/:rxId', requireAuth, requireRoles('ADMIN', 'DOCTOR'), async (req: AuthRequest, res) => {
  try {
    const rxId = String(req.params.rxId);
    const status = z.enum(['ACTIVE', 'COMPLETED', 'DISCONTINUED']).parse(req.body.status);
    const updated = await prisma.prescription.update({
      where: { id: rxId },
      data: { status },
      include: { doctor: { select: { id: true, fullName: true, specialization: true } } },
    });
    res.json({ prescription: updated });
  } catch (err) {
    console.error('[Update Prescription]', err);
    res.status(500).json({ error: 'Failed to update prescription status.' });
  }
});

// Add Consultation Record
router.post('/:id/consultations', requireAuth, requireRoles('ADMIN', 'DOCTOR'), async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const schema = z.object({
      consultationType: z.enum(['TELEHEALTH', 'IN_PERSON', 'EMERGENCY_REVIEW', 'FOLLOW_UP']).default('TELEHEALTH'),
      chiefComplaint: z.string().min(3, 'Chief complaint is required'),
      diagnosis: z.string().min(2, 'Diagnosis / assessment is required'),
      summary: z.string().min(5, 'Summary is required'),
      recommendations: z.string().min(3, 'Recommendations required'),
      feeInr: z.coerce.number().min(0).default(800),
      durationMins: z.coerce.number().int().min(5).max(180).default(20),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid consultation input' });
      return;
    }

    const consultation = await prisma.consultation.create({
      data: {
        patientId: id,
        doctorId: req.user!.id,
        ...parsed.data,
      },
      include: { doctor: { select: { id: true, fullName: true, specialization: true } } },
    });

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'CONSULTATION_LOGGED',
      entityType: 'CONSULTATION',
      entityId: consultation.id,
      details: `Logged ${consultation.consultationType} consultation for patient ${id}.`,
      ipAddress: req.ip,
    });

    res.status(201).json({ consultation });
  } catch (err) {
    console.error('[Add Consultation]', err);
    res.status(500).json({ error: 'Failed to create consultation record.' });
  }
});

export default router;
