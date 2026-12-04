import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { getSystemIntegrationHealth } from '../services/cloudAdapters';
import { iotSimulator } from '../services/iotSimulator';

const router = Router();

router.get('/summary', requireAuth, async (req: AuthRequest, res) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      patients,
      doctorsAvailable,
      totalDoctors,
      alertsToday,
      activeAlertsCount,
      recentAlerts,
      recentActivities,
      recentReadings,
      recentAnalyses,
      devices,
      cloudHealth,
    ] = await Promise.all([
      prisma.patient.findMany({
        include: {
          assignedDoctor: { select: { id: true, fullName: true, specialization: true } },
          device: { select: { deviceCode: true, status: true, batteryLevel: true, signalStrength: true, isMonitoringActive: true } },
        },
        orderBy: [{ riskScore: 'desc' }, { updatedAt: 'desc' }],
      }),
      prisma.user.count({ where: { role: 'DOCTOR', isActive: true, availability: 'AVAILABLE' } }),
      prisma.user.count({ where: { role: 'DOCTOR', isActive: true } }),
      prisma.alert.count({ where: { createdAt: { gte: startOfToday } } }),
      prisma.alert.count({ where: { status: { in: ['ACTIVE', 'ESCALATED'] } } }),
      prisma.alert.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: {
          patient: { select: { id: true, patientCode: true, fullName: true, department: true, wardBed: true } },
          assignedDoctor: { select: { id: true, fullName: true } },
        },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      prisma.vitalReading.findMany({
        orderBy: { recordedAt: 'desc' },
        take: 240,
        select: {
          heartRate: true,
          spo2: true,
          temperature: true,
          systolicBp: true,
          diastolicBp: true,
          respiratoryRate: true,
          recordedAt: true,
        },
      }),
      prisma.aIAnalysis.findMany({
        orderBy: { analyzedAt: 'desc' },
        take: 6,
        include: {
          patient: { select: { id: true, patientCode: true, fullName: true } },
        },
      }),
      prisma.ioTDevice.findMany({
        select: { status: true, isMonitoringActive: true, batteryLevel: true, transmissionStatus: true },
      }),
      getSystemIntegrationHealth(iotSimulator.getStatus().running),
    ]);

    const totalPatients = patients.length;
    const activeMonitoring = patients.filter(
      (p) => p.status !== 'DISCHARGED' && p.deviceConnectivity === 'ONLINE' && p.device?.isMonitoringActive
    ).length;
    const criticalPatients = patients.filter((p) => p.status === 'CRITICAL' || p.riskCategory === 'RED').length;
    const highRiskPatients = patients.filter((p) => p.riskCategory === 'ORANGE').length;
    const normalPatients = patients.filter((p) => p.riskCategory === 'GREEN' && p.status !== 'DISCHARGED').length;
    const avgHealthScore = totalPatients
      ? Number((patients.reduce((sum, p) => sum + p.healthScore, 0) / totalPatients).toFixed(1))
      : 0;

    // Risk distribution for chart
    const riskDistribution = [
      { name: 'Normal (Green)', category: 'GREEN', value: patients.filter((p) => p.riskCategory === 'GREEN').length, color: '#10B981' },
      { name: 'Observation (Yellow)', category: 'YELLOW', value: patients.filter((p) => p.riskCategory === 'YELLOW').length, color: '#F59E0B' },
      { name: 'High Risk (Orange)', category: 'ORANGE', value: patients.filter((p) => p.riskCategory === 'ORANGE').length, color: '#F97316' },
      { name: 'Critical (Red)', category: 'RED', value: patients.filter((p) => p.riskCategory === 'RED').length, color: '#EF4444' },
    ];

    // Aggregate time-series buckets for vitals charts (last 14 points)
    const reversed = [...recentReadings].reverse();
    const bucketSize = Math.max(1, Math.floor(reversed.length / 14));
    const vitalTrends = [];
    for (let i = 0; i < reversed.length; i += bucketSize) {
      const slice = reversed.slice(i, i + bucketSize);
      if (slice.length === 0) continue;
      const avg = (fn: (r: (typeof slice)[0]) => number) =>
        Number((slice.reduce((acc, r) => acc + fn(r), 0) / slice.length).toFixed(1));
      const ts = slice[slice.length - 1].recordedAt;
      vitalTrends.push({
        time: ts.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
        heartRate: avg((r) => r.heartRate),
        spo2: avg((r) => r.spo2),
        temperature: avg((r) => r.temperature),
        systolicBp: Math.round(avg((r) => r.systolicBp)),
        diastolicBp: Math.round(avg((r) => r.diastolicBp)),
        respiratoryRate: Math.round(avg((r) => r.respiratoryRate)),
      });
    }

    // Admission stats by department
    const deptMap = new Map<string, { department: string; total: number; critical: number; normal: number }>();
    for (const p of patients) {
      const entry = deptMap.get(p.department) || { department: p.department, total: 0, critical: 0, normal: 0 };
      entry.total += 1;
      if (p.riskCategory === 'RED' || p.riskCategory === 'ORANGE') entry.critical += 1;
      else entry.normal += 1;
      deptMap.set(p.department, entry);
    }

    const sensorSummary = {
      totalDevices: devices.length,
      online: devices.filter((d) => d.status === 'ONLINE').length,
      offline: devices.filter((d) => d.status !== 'ONLINE').length,
      streaming: devices.filter((d) => d.status === 'ONLINE' && d.isMonitoringActive).length,
      lowBattery: devices.filter((d) => d.batteryLevel < 25).length,
      simulatorRunning: iotSimulator.getStatus().running,
      intervalMs: iotSimulator.getStatus().intervalMs,
    };

    const aiSummary = {
      totalAnalyses: cloudHealth.counts.analyses,
      redCount: criticalPatients,
      orangeCount: highRiskPatients,
      yellowCount: patients.filter((p) => p.riskCategory === 'YELLOW').length,
      greenCount: normalPatients,
      recentAnalyses,
    };

    res.json({
      kpis: {
        totalPatients,
        activeMonitoring,
        criticalPatients,
        highRiskPatients,
        normalPatients,
        doctorsAvailable,
        totalDoctors,
        alertsToday,
        activeAlertsCount,
        avgHealthScore,
      },
      riskDistribution,
      vitalTrends: vitalTrends.slice(-14),
      departmentAdmissions: Array.from(deptMap.values()),
      livePatients: patients.slice(0, 10),
      recentAlerts,
      recentActivities,
      sensorSummary,
      aiSummary,
      cloudSummary: {
        lastSynchronization: cloudHealth.lastSynchronization,
        services: cloudHealth.services.map((s) => ({ id: s.id, name: s.name, status: s.status })),
      },
    });
  } catch (err) {
    console.error('[Dashboard Summary]', err);
    res.status(500).json({ error: 'Failed to load dashboard summary.' });
  }
});

// Global Search across Patients, Doctors, Departments, Alerts
router.get('/search', requireAuth, async (req: AuthRequest, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q || q.length < 2) {
      res.json({ patients: [], doctors: [], departments: [], alerts: [] });
      return;
    }

    const lower = q.toLowerCase();

    const [allPatients, allDoctors, allDepartments, allAlerts] = await Promise.all([
      prisma.patient.findMany({
        select: {
          id: true,
          patientCode: true,
          fullName: true,
          department: true,
          status: true,
          riskCategory: true,
          existingConditions: true,
          assignedDoctor: { select: { fullName: true } },
        },
      }),
      prisma.user.findMany({
        where: { role: 'DOCTOR' },
        select: { id: true, fullName: true, doctorCode: true, department: true, specialization: true, availability: true },
      }),
      prisma.department.findMany(),
      prisma.alert.findMany({
        orderBy: { createdAt: 'desc' },
        take: 40,
        include: { patient: { select: { id: true, fullName: true, patientCode: true } } },
      }),
    ]);

    const patients = allPatients
      .filter(
        (p) =>
          p.fullName.toLowerCase().includes(lower) ||
          p.patientCode.toLowerCase().includes(lower) ||
          p.department.toLowerCase().includes(lower) ||
          p.existingConditions.toLowerCase().includes(lower) ||
          (p.assignedDoctor?.fullName.toLowerCase().includes(lower) ?? false)
      )
      .slice(0, 8);

    const doctors = allDoctors
      .filter(
        (d) =>
          d.fullName.toLowerCase().includes(lower) ||
          (d.department?.toLowerCase().includes(lower) ?? false) ||
          (d.specialization?.toLowerCase().includes(lower) ?? false) ||
          (d.doctorCode?.toLowerCase().includes(lower) ?? false)
      )
      .slice(0, 5);

    const departments = allDepartments
      .filter((dept) => dept.name.toLowerCase().includes(lower) || dept.code.toLowerCase().includes(lower))
      .slice(0, 5);

    const alerts = allAlerts
      .filter(
        (a) =>
          a.title.toLowerCase().includes(lower) ||
          a.alertType.toLowerCase().includes(lower) ||
          a.patient.fullName.toLowerCase().includes(lower)
      )
      .slice(0, 5);

    res.json({ patients, doctors, departments, alerts });
  } catch (err) {
    console.error('[Global Search]', err);
    res.status(500).json({ error: 'Search failed.' });
  }
});

export default router;
