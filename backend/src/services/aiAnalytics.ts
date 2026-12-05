import { prisma } from '../lib/prisma';

export interface AIThresholds {
  hrMinNormal: number;
  hrMaxNormal: number;
  hrCriticalLow: number;
  hrCriticalHigh: number;
  spo2NormalMin: number;
  spo2WarningMin: number;
  spo2CriticalMin: number;
  tempNormalMin: number;
  tempNormalMax: number;
  tempWarningMax: number;
  tempCriticalMax: number;
  sysBpNormalMax: number;
  sysBpWarningMax: number;
  sysBpCriticalMax: number;
  sysBpCriticalLow: number;
  diaBpNormalMax: number;
  diaBpCriticalMax: number;
  respMinNormal: number;
  respMaxNormal: number;
  respCriticalLow: number;
  respCriticalHigh: number;
}

export const DEFAULT_THRESHOLDS: AIThresholds = {
  hrMinNormal: 60,
  hrMaxNormal: 100,
  hrCriticalLow: 45,
  hrCriticalHigh: 130,
  spo2NormalMin: 95,
  spo2WarningMin: 92,
  spo2CriticalMin: 89,
  tempNormalMin: 36.1,
  tempNormalMax: 37.5,
  tempWarningMax: 38.4,
  tempCriticalMax: 39.2,
  sysBpNormalMax: 130,
  sysBpWarningMax: 150,
  sysBpCriticalMax: 170,
  sysBpCriticalLow: 85,
  diaBpNormalMax: 85,
  diaBpCriticalMax: 105,
  respMinNormal: 12,
  respMaxNormal: 20,
  respCriticalLow: 9,
  respCriticalHigh: 28,
};

let cachedThresholds: AIThresholds = { ...DEFAULT_THRESHOLDS };

export async function getAIThresholds(): Promise<AIThresholds> {
  try {
    const setting = await prisma.systemSetting.findUnique({ where: { key: 'ai_thresholds' } });
    if (setting) {
      cachedThresholds = { ...DEFAULT_THRESHOLDS, ...JSON.parse(setting.value) };
    }
  } catch {
    // fallback to defaults
  }
  return cachedThresholds;
}

export async function updateAIThresholds(partial: Partial<AIThresholds>): Promise<AIThresholds> {
  const current = await getAIThresholds();
  const merged: AIThresholds = { ...current, ...partial };
  await prisma.systemSetting.upsert({
    where: { key: 'ai_thresholds' },
    update: { value: JSON.stringify(merged) },
    create: { key: 'ai_thresholds', value: JSON.stringify(merged) },
  });
  cachedThresholds = merged;
  return merged;
}

export interface VitalsInput {
  heartRate: number;
  spo2: number;
  temperature: number;
  systolicBp: number;
  diastolicBp: number;
  respiratoryRate: number;
  fallDetected: boolean;
  movementActivity?: string;
}

export interface AbnormalityFinding {
  parameter: string;
  alertType: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  currentValue: string;
  thresholdValue: string;
  baselineValue: string;
  deviationNote: string;
  points: number;
}

export interface AIAnalysisResult {
  riskCategory: 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';
  riskScore: number;
  healthScore: number;
  healthTrend: 'IMPROVING' | 'STABLE' | 'DECLINING' | 'CRITICAL';
  recommendedStatus: 'NORMAL' | 'MONITORING' | 'WARNING' | 'CRITICAL';
  findings: AbnormalityFinding[];
  primaryAbnormality: string;
  explanation: string;
  recommendedAction: string;
  trendSummary: string;
  thresholdsUsed: AIThresholds;
  baselineUsed: Record<string, number>;
}

/**
 * Explainable Rule-Based & Baseline-Comparative Health Analytics Engine.
 * DISCLAIMER: Designed for educational / simulation decision-support only.
 * Not a clinically validated diagnostic AI system.
 */
export async function evaluatePatientVitals(
  patientId: string,
  vitals: VitalsInput
): Promise<AIAnalysisResult> {
  const [patient, thresholds, recentReadings] = await Promise.all([
    prisma.patient.findUnique({ where: { id: patientId } }),
    getAIThresholds(),
    prisma.vitalReading.findMany({
      where: { patientId },
      orderBy: { recordedAt: 'desc' },
      take: 10,
    }),
  ]);

  const baseline = {
    heartRate: patient?.baselineHr ?? 74,
    spo2: patient?.baselineSpo2 ?? 98,
    temperature: patient?.baselineTemp ?? 36.8,
    systolicBp: patient?.baselineSysBp ?? 120,
    diastolicBp: patient?.baselineDiaBp ?? 78,
    respiratoryRate: patient?.baselineRespRate ?? 16,
  };

  const findings: AbnormalityFinding[] = [];
  let riskScore = 5; // Baseline nominal score

  // 1. Heart Rate check (Threshold + Personalized Baseline Deviation)
  const hrDelta = vitals.heartRate - baseline.heartRate;
  if (vitals.heartRate >= thresholds.hrCriticalHigh || vitals.heartRate <= thresholds.hrCriticalLow) {
    const isHigh = vitals.heartRate >= thresholds.hrCriticalHigh;
    findings.push({
      parameter: 'Heart Rate',
      alertType: 'CRITICAL_HEART_RATE',
      severity: 'CRITICAL',
      currentValue: `${vitals.heartRate.toFixed(0)} bpm`,
      thresholdValue: `${thresholds.hrCriticalLow}–${thresholds.hrCriticalHigh} bpm (critical bounds)`,
      baselineValue: `${baseline.heartRate.toFixed(0)} bpm`,
      deviationNote: `${hrDelta >= 0 ? '+' : ''}${hrDelta.toFixed(0)} bpm vs patient baseline (${isHigh ? 'severe tachycardia' : 'severe bradycardia'})`,
      points: 38,
    });
    riskScore += 38;
  } else if (vitals.heartRate > thresholds.hrMaxNormal || vitals.heartRate < thresholds.hrMinNormal) {
    const isHigh = vitals.heartRate > thresholds.hrMaxNormal;
    const isSevereWarn = vitals.heartRate > thresholds.hrMaxNormal + 15 || vitals.heartRate < thresholds.hrMinNormal - 10;
    findings.push({
      parameter: 'Heart Rate',
      alertType: 'CRITICAL_HEART_RATE',
      severity: isSevereWarn ? 'HIGH' : 'MEDIUM',
      currentValue: `${vitals.heartRate.toFixed(0)} bpm`,
      thresholdValue: `${thresholds.hrMinNormal}–${thresholds.hrMaxNormal} bpm`,
      baselineValue: `${baseline.heartRate.toFixed(0)} bpm`,
      deviationNote: `${hrDelta >= 0 ? '+' : ''}${hrDelta.toFixed(0)} bpm vs baseline (${isHigh ? 'elevated pulse' : 'low pulse'})`,
      points: isSevereWarn ? 24 : 14,
    });
    riskScore += isSevereWarn ? 24 : 14;
  } else if (Math.abs(hrDelta) >= 22) {
    findings.push({
      parameter: 'Heart Rate Baseline Shift',
      alertType: 'CRITICAL_HEART_RATE',
      severity: 'LOW',
      currentValue: `${vitals.heartRate.toFixed(0)} bpm`,
      thresholdValue: `Baseline ±20 bpm`,
      baselineValue: `${baseline.heartRate.toFixed(0)} bpm`,
      deviationNote: `Noticeable shift of ${hrDelta >= 0 ? '+' : ''}${hrDelta.toFixed(0)} bpm from personal baseline`,
      points: 10,
    });
    riskScore += 10;
  }

  // 2. SpO2 Oxygen Saturation check
  const spo2Delta = vitals.spo2 - baseline.spo2;
  if (vitals.spo2 <= thresholds.spo2CriticalMin) {
    findings.push({
      parameter: 'SpO2 Oxygen Saturation',
      alertType: 'LOW_SPO2',
      severity: 'CRITICAL',
      currentValue: `${vitals.spo2.toFixed(1)}%`,
      thresholdValue: `>= ${thresholds.spo2CriticalMin}% (critical floor)`,
      baselineValue: `${baseline.spo2.toFixed(1)}%`,
      deviationNote: `${spo2Delta.toFixed(1)}% below personal baseline (acute hypoxemia risk)`,
      points: 42,
    });
    riskScore += 42;
  } else if (vitals.spo2 < thresholds.spo2WarningMin) {
    findings.push({
      parameter: 'SpO2 Oxygen Saturation',
      alertType: 'LOW_SPO2',
      severity: 'HIGH',
      currentValue: `${vitals.spo2.toFixed(1)}%`,
      thresholdValue: `>= ${thresholds.spo2WarningMin}%`,
      baselineValue: `${baseline.spo2.toFixed(1)}%`,
      deviationNote: `${spo2Delta.toFixed(1)}% below baseline (reduced oxygenation)`,
      points: 26,
    });
    riskScore += 26;
  } else if (vitals.spo2 < thresholds.spo2NormalMin) {
    findings.push({
      parameter: 'SpO2 Oxygen Saturation',
      alertType: 'LOW_SPO2',
      severity: 'MEDIUM',
      currentValue: `${vitals.spo2.toFixed(1)}%`,
      thresholdValue: `>= ${thresholds.spo2NormalMin}%`,
      baselineValue: `${baseline.spo2.toFixed(1)}%`,
      deviationNote: `Mild dip of ${spo2Delta.toFixed(1)}% from personal baseline`,
      points: 14,
    });
    riskScore += 14;
  }

  // 3. Body Temperature check
  const tempDelta = vitals.temperature - baseline.temperature;
  if (vitals.temperature >= thresholds.tempCriticalMax || vitals.temperature < 35.0) {
    findings.push({
      parameter: 'Body Temperature',
      alertType: 'HIGH_TEMPERATURE',
      severity: 'CRITICAL',
      currentValue: `${vitals.temperature.toFixed(1)} °C`,
      thresholdValue: `${thresholds.tempNormalMin}–${thresholds.tempCriticalMax} °C`,
      baselineValue: `${baseline.temperature.toFixed(1)} °C`,
      deviationNote: `${tempDelta >= 0 ? '+' : ''}${tempDelta.toFixed(1)} °C vs baseline (${vitals.temperature >= thresholds.tempCriticalMax ? 'high-grade pyrexia' : 'hypothermia'})`,
      points: 32,
    });
    riskScore += 32;
  } else if (vitals.temperature >= thresholds.tempWarningMax) {
    findings.push({
      parameter: 'Body Temperature',
      alertType: 'HIGH_TEMPERATURE',
      severity: 'HIGH',
      currentValue: `${vitals.temperature.toFixed(1)} °C`,
      thresholdValue: `<= ${thresholds.tempWarningMax} °C`,
      baselineValue: `${baseline.temperature.toFixed(1)} °C`,
      deviationNote: `+${tempDelta.toFixed(1)} °C above personal baseline (moderate fever)`,
      points: 20,
    });
    riskScore += 20;
  } else if (vitals.temperature > thresholds.tempNormalMax) {
    findings.push({
      parameter: 'Body Temperature',
      alertType: 'HIGH_TEMPERATURE',
      severity: 'MEDIUM',
      currentValue: `${vitals.temperature.toFixed(1)} °C`,
      thresholdValue: `<= ${thresholds.tempNormalMax} °C`,
      baselineValue: `${baseline.temperature.toFixed(1)} °C`,
      deviationNote: `+${tempDelta.toFixed(1)} °C above baseline (low-grade fever)`,
      points: 11,
    });
    riskScore += 11;
  } else if (vitals.temperature < thresholds.tempNormalMin) {
    findings.push({
      parameter: 'Body Temperature (Hypothermia)',
      alertType: 'HIGH_TEMPERATURE',
      severity: vitals.temperature <= 35.3 ? 'HIGH' : 'MEDIUM',
      currentValue: `${vitals.temperature.toFixed(1)} °C`,
      thresholdValue: `>= ${thresholds.tempNormalMin} °C`,
      baselineValue: `${baseline.temperature.toFixed(1)} °C`,
      deviationNote: `${tempDelta.toFixed(1)} °C vs baseline (mild post-trauma hypothermia)`,
      points: vitals.temperature <= 35.3 ? 18 : 12,
    });
    riskScore += vitals.temperature <= 35.3 ? 18 : 12;
  }

  // 4. Blood Pressure check
  if (
    vitals.systolicBp >= thresholds.sysBpCriticalMax ||
    vitals.diastolicBp >= thresholds.diaBpCriticalMax ||
    vitals.systolicBp <= thresholds.sysBpCriticalLow
  ) {
    const isLow = vitals.systolicBp <= thresholds.sysBpCriticalLow;
    findings.push({
      parameter: 'Blood Pressure',
      alertType: 'ABNORMAL_BP',
      severity: 'CRITICAL',
      currentValue: `${vitals.systolicBp}/${vitals.diastolicBp} mmHg`,
      thresholdValue: `${thresholds.sysBpCriticalLow}–${thresholds.sysBpCriticalMax}/${thresholds.diaBpCriticalMax} mmHg`,
      baselineValue: `${baseline.systolicBp}/${baseline.diastolicBp} mmHg`,
      deviationNote: isLow
        ? `Critical hypotension (${vitals.systolicBp - baseline.systolicBp} mmHg systolic vs baseline)`
        : `Hypertensive spike (+${vitals.systolicBp - baseline.systolicBp} mmHg systolic vs baseline)`,
      points: 34,
    });
    riskScore += 34;
  } else if (vitals.systolicBp >= thresholds.sysBpWarningMax || vitals.diastolicBp > thresholds.diaBpNormalMax + 10) {
    findings.push({
      parameter: 'Blood Pressure',
      alertType: 'ABNORMAL_BP',
      severity: 'HIGH',
      currentValue: `${vitals.systolicBp}/${vitals.diastolicBp} mmHg`,
      thresholdValue: `<= ${thresholds.sysBpWarningMax}/${thresholds.diaBpNormalMax + 10} mmHg`,
      baselineValue: `${baseline.systolicBp}/${baseline.diastolicBp} mmHg`,
      deviationNote: `Elevated blood pressure (+${vitals.systolicBp - baseline.systolicBp} mmHg systolic vs baseline)`,
      points: 20,
    });
    riskScore += 20;
  } else if (vitals.systolicBp > thresholds.sysBpNormalMax || vitals.diastolicBp > thresholds.diaBpNormalMax) {
    findings.push({
      parameter: 'Blood Pressure',
      alertType: 'ABNORMAL_BP',
      severity: 'MEDIUM',
      currentValue: `${vitals.systolicBp}/${vitals.diastolicBp} mmHg`,
      thresholdValue: `<= ${thresholds.sysBpNormalMax}/${thresholds.diaBpNormalMax} mmHg`,
      baselineValue: `${baseline.systolicBp}/${baseline.diastolicBp} mmHg`,
      deviationNote: `Mildly elevated BP relative to reference threshold`,
      points: 10,
    });
    riskScore += 10;
  }

  // 5. Respiratory Rate check
  if (vitals.respiratoryRate >= thresholds.respCriticalHigh || vitals.respiratoryRate <= thresholds.respCriticalLow) {
    findings.push({
      parameter: 'Respiratory Rate',
      alertType: 'ABNORMAL_RESPIRATORY',
      severity: 'CRITICAL',
      currentValue: `${vitals.respiratoryRate} breaths/min`,
      thresholdValue: `${thresholds.respCriticalLow}–${thresholds.respCriticalHigh} breaths/min`,
      baselineValue: `${baseline.respiratoryRate} breaths/min`,
      deviationNote: `Marked respiratory distress compared to baseline (${baseline.respiratoryRate} bpm)`,
      points: 30,
    });
    riskScore += 30;
  } else if (vitals.respiratoryRate > thresholds.respMaxNormal || vitals.respiratoryRate < thresholds.respMinNormal) {
    findings.push({
      parameter: 'Respiratory Rate',
      alertType: 'ABNORMAL_RESPIRATORY',
      severity: 'MEDIUM',
      currentValue: `${vitals.respiratoryRate} breaths/min`,
      thresholdValue: `${thresholds.respMinNormal}–${thresholds.respMaxNormal} breaths/min`,
      baselineValue: `${baseline.respiratoryRate} breaths/min`,
      deviationNote: `Breathing rate outside normal interval`,
      points: 13,
    });
    riskScore += 13;
  }

  // 6. MPU6050 Fall Detection check
  if (vitals.fallDetected) {
    findings.push({
      parameter: 'MPU6050 Fall Detection',
      alertType: 'FALL_DETECTED',
      severity: 'CRITICAL',
      currentValue: 'Sudden impact + horizontal orientation',
      thresholdValue: 'No fall event',
      baselineValue: 'Normal posture / resting',
      deviationNote: 'Simulated accelerometer impact threshold breached',
      points: 45,
    });
    riskScore += 45;
  }

  // 7. Compound Multi-Parameter Penalty
  if (findings.length >= 2) {
    const compoundBonus = findings.length >= 3 ? 16 : 9;
    riskScore += compoundBonus;
  }

  // Historical trend calculation (comparing current vs average of recent readings)
  let trendSummary = 'Physiological trajectory is stable across recent simulated readings.';
  let healthTrend: 'IMPROVING' | 'STABLE' | 'DECLINING' | 'CRITICAL' = 'STABLE';

  if (recentReadings.length >= 3) {
    const avgHr = recentReadings.reduce((acc, r) => acc + r.heartRate, 0) / recentReadings.length;
    const avgSpo2 = recentReadings.reduce((acc, r) => acc + r.spo2, 0) / recentReadings.length;
    const avgTemp = recentReadings.reduce((acc, r) => acc + r.temperature, 0) / recentReadings.length;

    const hrSlope = vitals.heartRate - avgHr;
    const spo2Slope = vitals.spo2 - avgSpo2;
    const tempSlope = vitals.temperature - avgTemp;

    const trendParts: string[] = [];
    if (Math.abs(hrSlope) >= 6) trendParts.push(`HR ${hrSlope > 0 ? 'rising' : 'falling'} (${hrSlope > 0 ? '+' : ''}${hrSlope.toFixed(1)} bpm)`);
    if (Math.abs(spo2Slope) >= 1.5) trendParts.push(`SpO2 ${spo2Slope < 0 ? 'declining' : 'recovering'} (${spo2Slope > 0 ? '+' : ''}${spo2Slope.toFixed(1)}%)`);
    if (Math.abs(tempSlope) >= 0.4) trendParts.push(`Temp ${tempSlope > 0 ? 'climbing' : 'cooling'} (${tempSlope > 0 ? '+' : ''}${tempSlope.toFixed(1)}°C)`);

    if (trendParts.length > 0) {
      trendSummary = `Recent trend: ${trendParts.join('; ')}.`;
    }

    if (riskScore >= 75 || findings.some((f) => f.severity === 'CRITICAL')) {
      healthTrend = 'CRITICAL';
    } else if (spo2Slope <= -2 || hrSlope >= 12 || tempSlope >= 0.6) {
      healthTrend = 'DECLINING';
    } else if (spo2Slope >= 1.2 && vitals.spo2 >= 95 && Math.abs(vitals.heartRate - baseline.heartRate) < 10) {
      healthTrend = 'IMPROVING';
    }
  }

  riskScore = Math.min(99, Math.max(4, Math.round(riskScore)));
  const healthScore = Math.max(5, Math.min(98, Math.round(100 - riskScore * 0.92)));

  let riskCategory: 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED' = 'GREEN';
  let recommendedStatus: 'NORMAL' | 'MONITORING' | 'WARNING' | 'CRITICAL' = 'NORMAL';
  if (riskScore >= 70 || findings.some((f) => f.severity === 'CRITICAL')) {
    riskCategory = 'RED';
    recommendedStatus = 'CRITICAL';
  } else if (riskScore >= 45 || findings.some((f) => f.severity === 'HIGH')) {
    riskCategory = 'ORANGE';
    recommendedStatus = 'WARNING';
  } else if (riskScore >= 22 || findings.length > 0) {
    riskCategory = 'YELLOW';
    recommendedStatus = 'MONITORING';
  }

  const primaryAbnormality =
    findings.length === 0
      ? 'None — Vitals Within Reference Range'
      : findings.length >= 2 && riskCategory === 'RED'
      ? `Multiple Abnormalities (${findings.map((f) => f.parameter).slice(0, 3).join(', ')})`
      : `${findings[0].parameter}: ${findings[0].currentValue}`;

  const explanation =
    findings.length === 0
      ? `All monitored synthetic parameters (HR ${vitals.heartRate.toFixed(0)} bpm, SpO2 ${vitals.spo2.toFixed(1)}%, Temp ${vitals.temperature.toFixed(1)}°C, BP ${vitals.systolicBp}/${vitals.diastolicBp} mmHg, RR ${vitals.respiratoryRate}/min) align with configured thresholds and the patient's personalized baseline.`
      : `${findings.length} parameter deviation(s) identified: ${findings
          .map((f) => `${f.parameter} at ${f.currentValue} (ref ${f.thresholdValue}; ${f.deviationNote})`)
          .join(' | ')}. ${trendSummary}`;

  const recommendedAction =
    riskCategory === 'RED'
      ? 'Immediate clinician review recommended. Verify sensor placement and assess patient condition promptly (Simulated Advisory — not a clinical diagnosis).'
      : riskCategory === 'ORANGE'
      ? 'Assign doctor review within 15–30 minutes. Increase observation cadence and review current medication regimen.'
      : riskCategory === 'YELLOW'
      ? 'Continue routine remote telemetry monitoring and re-evaluate trend over the next 30 minutes.'
      : 'Maintain standard remote monitoring schedule. No abnormal intervention indicated.';

  return {
    riskCategory,
    riskScore,
    healthScore,
    healthTrend,
    recommendedStatus,
    findings,
    primaryAbnormality,
    explanation,
    recommendedAction,
    trendSummary,
    thresholdsUsed: thresholds,
    baselineUsed: baseline,
  };
}

/**
 * Persists an AIAnalysis record and creates/updates Alert if warranted (with deduplication cooldown).
 */
export async function persistAIAnalysisAndAlerts(
  patientId: string,
  vitals: VitalsInput,
  evaluation: AIAnalysisResult,
  options: { forceSaveAnalysis?: boolean; emitAlert?: (alert: unknown) => void } = {}
) {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    include: { assignedDoctor: { select: { id: true, fullName: true } } },
  });
  if (!patient) return null;

  const shouldSaveAnalysis =
    options.forceSaveAnalysis ||
    evaluation.riskCategory === 'RED' ||
    evaluation.riskCategory === 'ORANGE' ||
    patient.riskCategory !== evaluation.riskCategory;

  let savedAnalysis = null;
  if (shouldSaveAnalysis) {
    savedAnalysis = await prisma.aIAnalysis.create({
      data: {
        patientId,
        detectedAbnormalities: JSON.stringify(evaluation.findings),
        primaryAbnormality: evaluation.primaryAbnormality,
        currentMeasurements: JSON.stringify(vitals),
        referenceThresholds: JSON.stringify(evaluation.thresholdsUsed),
        historicalBaseline: JSON.stringify(evaluation.baselineUsed),
        riskCategory: evaluation.riskCategory,
        riskScore: evaluation.riskScore,
        explanation: evaluation.explanation,
        recommendedAction: evaluation.recommendedAction,
        trendSummary: evaluation.trendSummary,
        isSimulated: true,
      },
    });
  }

  // Generate an alert for ORANGE or RED findings if no identical ACTIVE alert exists within last 90 seconds
  let createdAlert = null;
  if ((evaluation.riskCategory === 'RED' || evaluation.riskCategory === 'ORANGE') && evaluation.findings.length > 0) {
    const alertType =
      evaluation.findings.some((f) => f.alertType === 'FALL_DETECTED')
        ? 'FALL_DETECTED'
        : evaluation.findings.length >= 2 && evaluation.riskCategory === 'RED'
        ? 'MULTIPLE_ABNORMALITIES'
        : evaluation.findings[0].alertType;

    const cooldownCutoff = new Date(Date.now() - 90_000);
    const existingRecent = await prisma.alert.findFirst({
      where: {
        patientId,
        alertType,
        status: { in: ['ACTIVE', 'ESCALATED'] },
        createdAt: { gte: cooldownCutoff },
      },
    });

    if (!existingRecent) {
      const topFinding = evaluation.findings[0];
      const severity = evaluation.riskCategory === 'RED' ? 'CRITICAL' : 'HIGH';
      createdAlert = await prisma.alert.create({
        data: {
          patientId,
          assignedDoctorId: patient.assignedDoctorId,
          alertType,
          severity,
          status: 'ACTIVE',
          title:
            alertType === 'FALL_DETECTED'
              ? `Fall Detected — ${patient.fullName}`
              : alertType === 'MULTIPLE_ABNORMALITIES'
              ? `Multiple Abnormal Vitals — ${patient.fullName}`
              : `${topFinding.parameter} Alert — ${patient.fullName}`,
          explanation: evaluation.explanation,
          triggerValue: topFinding.currentValue,
          thresholdValue: topFinding.thresholdValue,
          riskScore: evaluation.riskScore,
          isSimulated: true,
        },
        include: {
          patient: { select: { id: true, patientCode: true, fullName: true, department: true, wardBed: true } },
          assignedDoctor: { select: { id: true, fullName: true, specialization: true } },
        },
      });

      if (options.emitAlert) {
        options.emitAlert(createdAlert);
      }
    }
  }

  return { savedAnalysis, createdAlert };
}
