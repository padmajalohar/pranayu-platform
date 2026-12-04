import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { logAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requireRoles } from '../middleware/auth';
import { iotSimulator, SimulationScenario } from '../services/iotSimulator';
import { mqttAdapter } from '../services/cloudAdapters';

const router = Router();

router.get('/status', requireAuth, async (_req, res) => {
  try {
    const devices = await prisma.ioTDevice.findMany({
      include: {
        patient: {
          select: {
            id: true,
            patientCode: true,
            fullName: true,
            department: true,
            wardBed: true,
            status: true,
            riskCategory: true,
            currentHr: true,
            currentSpo2: true,
            currentTemp: true,
            currentSysBp: true,
            currentDiaBp: true,
            currentRespRate: true,
            lastSensorUpdate: true,
            simulationProfile: true,
          },
        },
      },
      orderBy: { deviceCode: 'asc' },
    });

    const recentEvents = await prisma.deviceEvent.findMany({
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        patient: { select: { fullName: true, patientCode: true } },
        device: { select: { deviceCode: true } },
      },
    });

    res.json({
      simulator: iotSimulator.getStatus(),
      devices: devices.map((d) => ({
        ...d,
        sensors: (() => {
          try {
            return JSON.parse(d.sensorsJson);
          } catch {
            return {};
          }
        })(),
      })),
      recentEvents,
      mqtt: {
        status: mqttAdapter.getStatus(),
        metadata: mqttAdapter.getMetadata(),
        recentMessages: mqttAdapter.getRecentMessages(15),
      },
    });
  } catch (err) {
    console.error('[IoT Status]', err);
    res.status(500).json({ error: 'Failed to load IoT gateway status.' });
  }
});

router.post('/simulator/control', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      action: z.enum(['START', 'STOP', 'SET_INTERVAL']),
      intervalMs: z.number().min(2000).max(10000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid simulator control request.' });
      return;
    }

    if (parsed.data.action === 'START') {
      iotSimulator.start(parsed.data.intervalMs);
    } else if (parsed.data.action === 'STOP') {
      iotSimulator.stop();
    } else if (parsed.data.action === 'SET_INTERVAL' && parsed.data.intervalMs) {
      iotSimulator.setIntervalMs(parsed.data.intervalMs);
    }

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: `SIMULATOR_${parsed.data.action}`,
      entityType: 'IOT_SIMULATOR',
      details: `Simulator control: ${parsed.data.action}${parsed.data.intervalMs ? ` (${parsed.data.intervalMs}ms)` : ''}.`,
      ipAddress: req.ip,
    });

    res.json({ simulator: iotSimulator.getStatus() });
  } catch (err) {
    console.error('[IoT Control]', err);
    res.status(500).json({ error: 'Failed to update simulator state.' });
  }
});

router.post('/device/:patientId/toggle-monitoring', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (req: AuthRequest, res) => {
  try {
    const patientId = String(req.params.patientId);
    const device = await prisma.ioTDevice.findUnique({ where: { patientId } });
    if (!device) {
      res.status(404).json({ error: 'IoT device not found for patient.' });
      return;
    }

    const nextActive = typeof req.body.active === 'boolean' ? req.body.active : !device.isMonitoringActive;
    const updated = await prisma.ioTDevice.update({
      where: { id: device.id },
      data: {
        isMonitoringActive: nextActive,
        transmissionStatus: nextActive && device.status === 'ONLINE' ? 'STREAMING' : 'PAUSED',
      },
    });

    await prisma.deviceEvent.create({
      data: {
        deviceId: device.id,
        patientId,
        eventType: nextActive ? 'MONITORING_STARTED' : 'MONITORING_STOPPED',
        details: `Remote telemetry monitoring ${nextActive ? 'started' : 'paused'} by ${req.user!.fullName}.`,
      },
    });

    res.json({ device: updated });
  } catch (err) {
    console.error('[Toggle Monitoring]', err);
    res.status(500).json({ error: 'Failed to toggle patient monitoring.' });
  }
});

router.post('/device/:patientId/connectivity', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (req: AuthRequest, res) => {
  try {
    const patientId = String(req.params.patientId);
    const action = z.enum(['DISCONNECT', 'RECONNECT']).parse(req.body.action);
    const device = await prisma.ioTDevice.findUnique({
      where: { patientId },
      include: { patient: true },
    });
    if (!device) {
      res.status(404).json({ error: 'Device not found.' });
      return;
    }

    const isOnline = action === 'RECONNECT';
    const updated = await prisma.ioTDevice.update({
      where: { id: device.id },
      data: {
        status: isOnline ? 'ONLINE' : 'OFFLINE',
        transmissionStatus: isOnline && device.isMonitoringActive ? 'STREAMING' : 'OFFLINE',
        signalStrength: isOnline ? -50 : -99,
        lastHeartbeat: isOnline ? new Date() : device.lastHeartbeat,
      },
    });

    await prisma.patient.update({
      where: { id: patientId },
      data: { deviceConnectivity: isOnline ? 'ONLINE' : 'OFFLINE' },
    });

    await prisma.deviceEvent.create({
      data: {
        deviceId: device.id,
        patientId,
        eventType: isOnline ? 'RECONNECTED' : 'DISCONNECTED',
        details: isOnline
          ? `ESP32 gateway ${device.deviceCode} reconnected to PRANAYU telemetry bus.`
          : `Simulated sensor disconnection triggered on ${device.deviceCode}.`,
      },
    });

    // Generate a SENSOR_DISCONNECTED alert when disconnecting
    if (!isOnline) {
      const alert = await prisma.alert.create({
        data: {
          patientId,
          assignedDoctorId: device.patient.assignedDoctorId,
          alertType: 'SENSOR_DISCONNECTED',
          severity: 'HIGH',
          status: 'ACTIVE',
          title: `Sensor Disconnected — ${device.patient.fullName}`,
          explanation: `Simulated ESP32 telemetry device ${device.deviceCode} lost network heartbeat. Check battery, Wi-Fi gateway, or sensor leads.`,
          triggerValue: 'OFFLINE (-99 dBm)',
          thresholdValue: 'Heartbeat < 15s',
          riskScore: 55,
          isSimulated: true,
        },
        include: {
          patient: { select: { id: true, patientCode: true, fullName: true, department: true } },
          assignedDoctor: { select: { id: true, fullName: true } },
        },
      });
      req.app.get('io')?.emit('alert:new', alert);
    }

    req.app.get('io')?.emit('device:connectivity', { patientId, deviceCode: device.deviceCode, status: updated.status });

    res.json({ device: updated });
  } catch (err) {
    console.error('[Device Connectivity]', err);
    res.status(500).json({ error: 'Failed to change sensor connectivity.' });
  }
});

router.post('/device/:patientId/inject', requireAuth, requireRoles('ADMIN', 'DOCTOR', 'NURSE'), async (req: AuthRequest, res) => {
  try {
    const patientId = String(req.params.patientId);
    const scenario = z
      .enum(['NORMAL', 'TACHYCARDIA', 'HYPOXIA', 'HIGH_FEVER', 'HYPERTENSION', 'FALL_EVENT', 'MULTI_CRITICAL'])
      .parse(req.body.scenario) as SimulationScenario;

    // Ensure device is online before injecting
    await prisma.ioTDevice.updateMany({
      where: { patientId },
      data: { status: 'ONLINE', isMonitoringActive: true, transmissionStatus: 'STREAMING' },
    });
    await prisma.patient.update({
      where: { id: patientId },
      data: { deviceConnectivity: 'ONLINE' },
    });

    await iotSimulator.injectScenario(patientId, scenario, 8);

    await logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      userRole: req.user!.role,
      action: 'SCENARIO_INJECTED',
      entityType: 'IOT_DEVICE',
      entityId: patientId,
      details: `Injected synthetic telemetry scenario "${scenario}" for patient ${patientId}.`,
      ipAddress: req.ip,
    });

    res.json({ injected: true, patientId, scenario });
  } catch (err) {
    console.error('[Inject Scenario]', err);
    res.status(500).json({ error: 'Failed to inject simulation scenario.' });
  }
});

export default router;
