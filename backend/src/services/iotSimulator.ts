import { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../lib/prisma';
import { evaluatePatientVitals, persistAIAnalysisAndAlerts } from './aiAnalytics';
import { markDatabaseSync, mqttAdapter } from './cloudAdapters';

export type SimulationScenario =
  | 'NORMAL'
  | 'TACHYCARDIA'
  | 'HYPOXIA'
  | 'HIGH_FEVER'
  | 'HYPERTENSION'
  | 'FALL_EVENT'
  | 'MULTI_CRITICAL';

interface ManualOverride {
  scenario: SimulationScenario;
  ticksRemaining: number;
}

/**
 * Generates a realistic synthetic AD8232 ECG waveform slice (48 points)
 * modeling P-QRS-T morphology scaled to the patient's current heart rate.
 */
export function generateEcgWaveform(heartRate: number, ecgStatus: string): number[] {
  const points: number[] = [];
  const totalPoints = 48;
  const freqScale = Math.max(0.7, Math.min(1.8, heartRate / 72));
  const noiseLevel = ecgStatus.includes('Arrhythmia') || ecgStatus.includes('Tachycardia') ? 0.08 : 0.025;

  for (let i = 0; i < totalPoints; i++) {
    const phase = ((i * freqScale) % 24) / 24;
    let val = 0;
    if (phase > 0.12 && phase < 0.22) {
      // P wave
      val = 0.18 * Math.sin(((phase - 0.12) / 0.1) * Math.PI);
    } else if (phase >= 0.28 && phase < 0.32) {
      // Q dip
      val = -0.18;
    } else if (phase >= 0.32 && phase < 0.37) {
      // R spike
      val = 1.05 * Math.sin(((phase - 0.32) / 0.05) * Math.PI);
    } else if (phase >= 0.37 && phase < 0.42) {
      // S dip
      val = -0.3;
    } else if (phase >= 0.52 && phase < 0.7) {
      // T wave
      val = 0.28 * Math.sin(((phase - 0.52) / 0.18) * Math.PI);
    }
    val += (Math.random() - 0.5) * noiseLevel;
    points.push(Number(val.toFixed(3)));
  }
  return points;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function drift(current: number, target: number, volatility: number): number {
  const pull = (target - current) * 0.22;
  const jitter = (Math.random() - 0.5) * volatility;
  return current + pull + jitter;
}

class IoTSensorSimulator {
  private io: SocketIOServer | null = null;
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private intervalMs = Number(process.env.SIMULATION_INTERVAL_MS || 3000);
  private tickCount = 0;
  private overrides = new Map<string, ManualOverride>();

  attachIO(io: SocketIOServer) {
    this.io = io;
  }

  getStatus() {
    return {
      running: this.running,
      intervalMs: this.intervalMs,
      tickCount: this.tickCount,
      activeOverrides: Array.from(this.overrides.entries()).map(([patientId, o]) => ({
        patientId,
        scenario: o.scenario,
        ticksRemaining: o.ticksRemaining,
      })),
    };
  }

  start(customIntervalMs?: number) {
    if (customIntervalMs && customIntervalMs >= 2000 && customIntervalMs <= 10000) {
      this.intervalMs = customIntervalMs;
    }
    if (this.timer) clearInterval(this.timer);
    this.running = true;
    this.timer = setInterval(() => {
      void this.runTick();
    }, this.intervalMs);
    this.io?.emit('simulator:status', this.getStatus());
    console.log(`[PRANAYU IoT Simulator] Started (interval: ${this.intervalMs}ms)`);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.running = false;
    this.io?.emit('simulator:status', this.getStatus());
    console.log('[PRANAYU IoT Simulator] Paused');
  }

  setIntervalMs(ms: number) {
    this.intervalMs = clamp(ms, 2000, 10000);
    if (this.running) {
      this.start(this.intervalMs);
    } else {
      this.io?.emit('simulator:status', this.getStatus());
    }
  }

  async injectScenario(patientId: string, scenario: SimulationScenario, durationTicks = 6) {
    if (scenario === 'NORMAL') {
      this.overrides.delete(patientId);
    } else {
      this.overrides.set(patientId, { scenario, ticksRemaining: durationTicks });
    }

    const device = await prisma.ioTDevice.findUnique({ where: { patientId } });
    if (device) {
      await prisma.deviceEvent.create({
        data: {
          deviceId: device.id,
          patientId,
          eventType: scenario === 'FALL_EVENT' ? 'FALL_TRIGGERED' : 'ANOMALY_INJECTED',
          details: `Manual simulation scenario "${scenario}" activated for ${durationTicks} cycles.`,
        },
      });
    }

    // Immediately trigger a tick for this patient so UI responds instantly
    await this.simulateSinglePatient(patientId, true);
  }

  async simulateSinglePatient(patientId: string, forceSaveAnalysis = false) {
    const patient = await prisma.patient.findUnique({
      where: { id: patientId },
      include: { device: true },
    });
    if (!patient || !patient.device) return null;
    if (patient.status === 'DISCHARGED') return null;
    if (patient.device.status !== 'ONLINE' || !patient.device.isMonitoringActive) return null;

    const override = this.overrides.get(patient.id);
    let targetHr = patient.baselineHr;
    let targetSpo2 = patient.baselineSpo2;
    let targetTemp = patient.baselineTemp;
    let targetSys = patient.baselineSysBp;
    let targetDia = patient.baselineDiaBp;
    let targetResp = patient.baselineRespRate;
    let fallDetected = false;
    let movementActivity = 'RESTING';
    let ecgStatus = 'Normal Sinus Rhythm';

    // Apply natural patient profile dynamics
    if (patient.simulationProfile === 'CRITICAL') {
      targetHr = patient.baselineHr + 34;
      targetSpo2 = Math.min(89.5, patient.baselineSpo2 - 6);
      targetTemp = Math.max(38.9, patient.baselineTemp + 1.8);
      targetSys = patient.baselineSysBp + 28;
      targetResp = 26;
      ecgStatus = 'Sinus Tachycardia (Simulated)';
    } else if (patient.simulationProfile === 'HIGH_RISK') {
      targetHr = patient.baselineHr + 22;
      targetSpo2 = 91.5;
      targetTemp = 38.3;
      targetSys = patient.baselineSysBp + 22;
      targetResp = 22;
      ecgStatus = 'Mild Sinus Tachycardia';
    } else if (patient.simulationProfile === 'MILD_ABNORMAL') {
      targetHr = patient.baselineHr + 12;
      targetSpo2 = 94.0;
      targetTemp = 37.8;
      targetSys = patient.baselineSysBp + 12;
      targetResp = 19;
    } else if (patient.simulationProfile === 'RECOVERING') {
      targetHr = patient.baselineHr + 3;
      targetSpo2 = Math.min(98.5, patient.baselineSpo2);
      targetTemp = 36.9;
      movementActivity = Math.random() > 0.6 ? 'WALKING' : 'RESTING';
    } else if (patient.simulationProfile === 'FALL_PRONE') {
      movementActivity = Math.random() > 0.7 ? 'WALKING' : 'RESTING';
    } else if (patient.simulationProfile === 'ACCIDENT_TRAUMA') {
      // Dynamic accident trauma profile: varying SpO2 (88-96%), BP (100-140 / 75-110), Temp (35.0-36.0 °C)
      const phase = this.tickCount * 0.55;
      const wave = Math.sin(phase);
      const wave2 = Math.cos(phase * 0.7);
      targetHr = 106 + wave * 12;
      targetSpo2 = 92.2 + wave * 3.8; // varies ~88.4% to 96.0%
      targetTemp = 35.5 + wave2 * 0.42; // varies 35.0 to 36.0 °C
      targetSys = Math.round(120 + wave * 18); // varies 100 to 140 mmHg
      targetDia = Math.round(92 + wave * 16); // varies 75 to 110 mmHg
      targetResp = Math.round(22 + wave * 3);
      movementActivity = 'IMMOBILE';
      ecgStatus = targetHr > 112 ? 'Sinus Tachycardia (Simulated)' : 'Mild Sinus Tachycardia';
    }

    // Apply manual override scenario if active
    if (override) {
      switch (override.scenario) {
        case 'TACHYCARDIA':
          targetHr = 142;
          targetResp = 24;
          ecgStatus = 'Sinus Tachycardia — Alert';
          movementActivity = 'AGITATED';
          break;
        case 'HYPOXIA':
          targetSpo2 = 86.5;
          targetHr = 118;
          targetResp = 27;
          break;
        case 'HIGH_FEVER':
          targetTemp = 39.6;
          targetHr = 114;
          break;
        case 'HYPERTENSION':
          targetSys = 182;
          targetDia = 112;
          targetHr = 104;
          break;
        case 'FALL_EVENT':
          fallDetected = true;
          movementActivity = 'FALL_DETECTED';
          targetHr = 128;
          targetResp = 25;
          break;
        case 'MULTI_CRITICAL':
          targetHr = 144;
          targetSpo2 = 86.2;
          targetTemp = 39.5;
          targetSys = 178;
          targetDia = 109;
          targetResp = 29;
          ecgStatus = 'Irregular Rhythm (Simulated)';
          movementActivity = 'AGITATED';
          break;
      }

      override.ticksRemaining -= 1;
      if (override.ticksRemaining <= 0) {
        this.overrides.delete(patient.id);
      }
    }

    const nextHr = Number(clamp(drift(patient.currentHr, targetHr, 4.2), 38, 175).toFixed(1));
    const nextSpo2 = Number(clamp(drift(patient.currentSpo2, targetSpo2, 0.9), 78, 100).toFixed(1));
    const nextTemp = Number(clamp(drift(patient.currentTemp, targetTemp, 0.18), 35.0, 41.2).toFixed(1));
    const nextSys = Math.round(clamp(drift(patient.currentSysBp, targetSys, 5), 72, 215));
    const nextDia = Math.round(clamp(drift(patient.currentDiaBp, targetDia, 3.5), 45, 135));
    const nextResp = Math.round(clamp(drift(patient.currentRespRate, targetResp, 1.8), 7, 36));

    // If override is active, snap closer to target immediately for demo responsiveness
    const heartRate = override && ['TACHYCARDIA', 'MULTI_CRITICAL'].includes(override.scenario) ? Math.max(nextHr, 134) : nextHr;
    let spo2 = override && ['HYPOXIA', 'MULTI_CRITICAL'].includes(override.scenario) ? Math.min(nextSpo2, 87.5) : nextSpo2;
    let temperature = override && ['HIGH_FEVER', 'MULTI_CRITICAL'].includes(override.scenario) ? Math.max(nextTemp, 39.4) : nextTemp;
    let systolicBp = override && ['HYPERTENSION', 'MULTI_CRITICAL'].includes(override.scenario) ? Math.max(nextSys, 175) : nextSys;
    let diastolicBp = override && ['HYPERTENSION', 'MULTI_CRITICAL'].includes(override.scenario) ? Math.max(nextDia, 107) : nextDia;
    const respiratoryRate = override && ['MULTI_CRITICAL'].includes(override.scenario) ? Math.max(nextResp, 29) : nextResp;

    // Enforce exact requested trauma ranges for ACCIDENT_TRAUMA when not overridden
    if (patient.simulationProfile === 'ACCIDENT_TRAUMA' && !override) {
      spo2 = Number(clamp(targetSpo2 + (Math.random() - 0.5) * 1.4, 88.0, 96.5).toFixed(1));
      temperature = Number(clamp(targetTemp + (Math.random() - 0.5) * 0.16, 35.0, 36.0).toFixed(1));
      systolicBp = Math.round(clamp(targetSys + (Math.random() - 0.5) * 6, 100, 140));
      diastolicBp = Math.round(clamp(targetDia + (Math.random() - 0.5) * 5, 75, Math.min(110, systolicBp - 12)));
    }

    if (heartRate >= 120 && ecgStatus === 'Normal Sinus Rhythm') {
      ecgStatus = 'Sinus Tachycardia (Simulated)';
    } else if (heartRate <= 52) {
      ecgStatus = 'Sinus Bradycardia (Simulated)';
    }

    const ecgWaveform = generateEcgWaveform(heartRate, ecgStatus);
    const now = new Date();

    // Evaluate with Explainable AI Rules Engine
    const evaluation = await evaluatePatientVitals(patient.id, {
      heartRate,
      spo2,
      temperature,
      systolicBp,
      diastolicBp,
      respiratoryRate,
      fallDetected,
      movementActivity,
    });

    // Save reading & update patient snapshot + device telemetry
    const nextBattery = Math.max(12, patient.device.batteryLevel - (Math.random() > 0.92 ? 1 : 0));
    const nextSignal = clamp(patient.device.signalStrength + Math.round((Math.random() - 0.5) * 4), -82, -38);

    const [reading] = await Promise.all([
      prisma.vitalReading.create({
        data: {
          patientId: patient.id,
          deviceCode: patient.device.deviceCode,
          heartRate,
          spo2,
          temperature,
          systolicBp,
          diastolicBp,
          respiratoryRate,
          ecgStatus,
          ecgWaveform: JSON.stringify(ecgWaveform),
          movementActivity,
          fallDetected,
          isSimulated: true,
          recordedAt: now,
        },
      }),
      prisma.patient.update({
        where: { id: patient.id },
        data: {
          currentHr: heartRate,
          currentSpo2: spo2,
          currentTemp: temperature,
          currentSysBp: systolicBp,
          currentDiaBp: diastolicBp,
          currentRespRate: respiratoryRate,
          ecgStatus,
          movementActivity,
          fallDetected,
          lastSensorUpdate: now,
          deviceConnectivity: 'ONLINE',
          riskCategory: evaluation.riskCategory,
          riskScore: evaluation.riskScore,
          healthScore: evaluation.healthScore,
          healthTrend: evaluation.healthTrend,
          status: patient.status === 'DISCHARGED' ? 'DISCHARGED' : evaluation.recommendedStatus,
        },
      }),
      prisma.ioTDevice.update({
        where: { id: patient.device.id },
        data: {
          batteryLevel: nextBattery,
          signalStrength: nextSignal,
          transmissionStatus: 'STREAMING',
          lastHeartbeat: now,
        },
      }),
    ]);

    await persistAIAnalysisAndAlerts(
      patient.id,
      {
        heartRate,
        spo2,
        temperature,
        systolicBp,
        diastolicBp,
        respiratoryRate,
        fallDetected,
        movementActivity,
      },
      evaluation,
      {
        forceSaveAnalysis,
        emitAlert: (alert) => {
          this.io?.emit('alert:new', alert);
        },
      }
    );

    // Log simulated MQTT telemetry frame
    mqttAdapter.publishSimulatedTelemetry(patient.device.deviceCode, patient.patientCode, {
      heartRate,
      spo2,
      temperature,
      systolicBp,
      diastolicBp,
      respiratoryRate,
      fallDetected,
    });

    markDatabaseSync();

    const payload = {
      patientId: patient.id,
      patientCode: patient.patientCode,
      fullName: patient.fullName,
      department: patient.department,
      deviceCode: patient.device.deviceCode,
      heartRate,
      spo2,
      temperature,
      systolicBp,
      diastolicBp,
      respiratoryRate,
      ecgStatus,
      ecgWaveform,
      movementActivity,
      fallDetected,
      riskCategory: evaluation.riskCategory,
      riskScore: evaluation.riskScore,
      healthScore: evaluation.healthScore,
      healthTrend: evaluation.healthTrend,
      status: evaluation.recommendedStatus,
      batteryLevel: nextBattery,
      signalStrength: nextSignal,
      recordedAt: now.toISOString(),
      readingId: reading.id,
    };

    this.io?.emit('vitals:update', payload);
    this.io?.to(`patient:${patient.id}`).emit('patient:vitals', payload);

    return payload;
  }

  private async runTick() {
    if (!this.running) return;
    this.tickCount += 1;

    try {
      // Simulate a rotating batch of online active patients each tick (6–8 patients + any overridden patients)
      // so every patient updates every few seconds while keeping SQLite fast and responsive.
      const onlinePatients = await prisma.patient.findMany({
        where: {
          status: { not: 'DISCHARGED' },
          device: { status: 'ONLINE', isMonitoringActive: true },
        },
        select: { id: true },
        orderBy: { lastSensorUpdate: 'asc' },
      });

      if (onlinePatients.length === 0) return;

      const overrideIds = new Set(this.overrides.keys());
      const batchIds = new Set<string>(overrideIds);
      for (const p of onlinePatients) {
        if (batchIds.size >= 8) break;
        batchIds.add(p.id);
      }

      const updates = [];
      for (const pid of batchIds) {
        const result = await this.simulateSinglePatient(pid, false);
        if (result) updates.push(result);
      }

      if (updates.length > 0) {
        this.io?.emit('vitals:batch', {
          tick: this.tickCount,
          timestamp: new Date().toISOString(),
          count: updates.length,
          updates,
        });
      }

      // Periodically prune very old live ticks only if readings exceed 25,000 rows to keep demo DB fast
      if (this.tickCount % 60 === 0) {
        const count = await prisma.vitalReading.count();
        if (count > 25000) {
          const cutoff = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
          await prisma.vitalReading.deleteMany({ where: { recordedAt: { lt: cutoff } } });
        }
      }
    } catch (err) {
      console.error('[PRANAYU IoT Simulator] Tick error:', err);
    }
  }
}

export const iotSimulator = new IoTSensorSimulator();
