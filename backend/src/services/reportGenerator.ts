import PDFDocument from 'pdfkit';
import { prisma } from '../lib/prisma';

export function formatIndianDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

export async function buildPatientReportData(
  patientId: string,
  reportType: string,
  periodStart: Date,
  periodEnd: Date
) {
  const [patient, readings, analyses, alerts, notes, prescriptions, consultations] = await Promise.all([
    prisma.patient.findUnique({
      where: { id: patientId },
      include: {
        assignedDoctor: { select: { fullName: true, specialization: true, department: true, doctorCode: true } },
        device: true,
      },
    }),
    prisma.vitalReading.findMany({
      where: { patientId, recordedAt: { gte: periodStart, lte: periodEnd } },
      orderBy: { recordedAt: 'desc' },
      take: 300,
    }),
    prisma.aIAnalysis.findMany({
      where: { patientId },
      orderBy: { analyzedAt: 'desc' },
      take: 8,
    }),
    prisma.alert.findMany({
      where: { patientId },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
    prisma.doctorNote.findMany({
      where: { patientId },
      include: { author: { select: { fullName: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 8,
    }),
    prisma.prescription.findMany({
      where: { patientId },
      include: { doctor: { select: { fullName: true } } },
      orderBy: { prescribedAt: 'desc' },
      take: 10,
    }),
    prisma.consultation.findMany({
      where: { patientId },
      include: { doctor: { select: { fullName: true } } },
      orderBy: { consultationDate: 'desc' },
      take: 5,
    }),
  ]);

  if (!patient) return null;

  const avg = (arr: number[]) => (arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : 0);
  const min = (arr: number[]) => (arr.length ? Number(Math.min(...arr).toFixed(1)) : 0);
  const max = (arr: number[]) => (arr.length ? Number(Math.max(...arr).toFixed(1)) : 0);

  const hrs = readings.map((r) => r.heartRate);
  const spo2s = readings.map((r) => r.spo2);
  const temps = readings.map((r) => r.temperature);
  const sysBps = readings.map((r) => r.systolicBp);
  const diaBps = readings.map((r) => r.diastolicBp);
  const resps = readings.map((r) => r.respiratoryRate);

  const stats = {
    sampleCount: readings.length,
    heartRate: { avg: avg(hrs) || patient.currentHr, min: min(hrs) || patient.currentHr, max: max(hrs) || patient.currentHr },
    spo2: { avg: avg(spo2s) || patient.currentSpo2, min: min(spo2s) || patient.currentSpo2, max: max(spo2s) || patient.currentSpo2 },
    temperature: { avg: avg(temps) || patient.currentTemp, min: min(temps) || patient.currentTemp, max: max(temps) || patient.currentTemp },
    systolicBp: { avg: avg(sysBps) || patient.currentSysBp, min: min(sysBps) || patient.currentSysBp, max: max(sysBps) || patient.currentSysBp },
    diastolicBp: { avg: avg(diaBps) || patient.currentDiaBp, min: min(diaBps) || patient.currentDiaBp, max: max(diaBps) || patient.currentDiaBp },
    respiratoryRate: { avg: avg(resps) || patient.currentRespRate, min: min(resps) || patient.currentRespRate, max: max(resps) || patient.currentRespRate },
  };

  return {
    reportType,
    periodStart,
    periodEnd,
    patient,
    stats,
    readings,
    analyses,
    alerts,
    notes,
    prescriptions,
    consultations,
  };
}

export function generateReportPDFStream(
  data: NonNullable<Awaited<ReturnType<typeof buildPatientReportData>>>,
  reportTitle: string,
  generatedBy: string
): PDFKit.PDFDocument {
  const doc = new PDFDocument({ margin: 45, size: 'A4' });
  const { patient, stats, analyses, alerts, notes, prescriptions } = data;

  // Header Banner
  doc.rect(0, 0, doc.page.width, 92).fill('#0F294A');
  doc.fillColor('#FFFFFF').fontSize(22).font('Helvetica-Bold').text('PRANAYU', 45, 22);
  doc
    .fillColor('#38BDF8')
    .fontSize(10)
    .font('Helvetica-Bold')
    .text('MEDNEXUS AI  |  INTELLIGENT PATIENT MONITORING & TELEHEALTH', 45, 48);
  doc
    .fillColor('#CBD5E1')
    .fontSize(8.5)
    .font('Helvetica')
    .text('Intelligent Healthcare. Connected Care. Better Outcomes.', 45, 64);

  // Demo disclaimer badge top right
  doc.roundedRect(390, 22, 160, 44, 4).fill('#1E3A5F');
  doc.fillColor('#FCD34D').fontSize(8).font('Helvetica-Bold').text('DEMO / SIMULATION DATA', 400, 30, { width: 140, align: 'center' });
  doc.fillColor('#E2E8F0').fontSize(7).font('Helvetica').text('Synthetic records only. Not real clinical measurements.', 400, 43, { width: 140, align: 'center' });

  doc.moveDown(3);
  doc.fillColor('#0F172A').fontSize(15).font('Helvetica-Bold').text(reportTitle, 45, 110);
  doc
    .fillColor('#475569')
    .fontSize(9)
    .font('Helvetica')
    .text(
      `Report Type: ${data.reportType.replace(/_/g, ' ')}  |  Reporting Period: ${formatIndianDate(data.periodStart)} to ${formatIndianDate(data.periodEnd)}`,
      45,
      130
    );
  doc.text(`Generated On: ${formatIndianDate(new Date())}  |  Generated By: ${generatedBy}`, 45, 144);

  // Divider
  doc.moveTo(45, 162).lineTo(550, 162).strokeColor('#CBD5E1').lineWidth(1).stroke();

  // Patient Information Box
  doc.roundedRect(45, 172, 505, 84, 6).fill('#F8FAFC').stroke('#E2E8F0');
  doc.fillColor('#0F294A').fontSize(11).font('Helvetica-Bold').text('PATIENT INFORMATION', 58, 182);
  doc.fillColor('#1E293B').fontSize(9).font('Helvetica');
  doc.text(`Full Name: ${patient.fullName}`, 58, 200);
  doc.text(`Patient ID: ${patient.patientCode}`, 250, 200);
  doc.text(`Age / Gender: ${patient.age} yrs / ${patient.gender}`, 415, 200);

  doc.text(`Blood Group: ${patient.bloodGroup}`, 58, 216);
  doc.text(`Department: ${patient.department} (${patient.wardBed})`, 250, 216);
  doc.text(`Status: ${patient.status}`, 415, 216);

  doc.text(`Assigned Doctor: ${patient.assignedDoctor?.fullName || 'Unassigned'}`, 58, 232);
  doc.text(`Risk Category: ${patient.riskCategory} (Score: ${patient.riskScore}/100)`, 250, 232);
  doc.text(`Health Score: ${patient.healthScore}/100`, 415, 232);

  // Vital Sign Statistics Table
  let y = 272;
  doc.fillColor('#0F294A').fontSize(11).font('Helvetica-Bold').text('VITAL SIGN STATISTICS (SIMULATED IOT TELEMETRY)', 45, y);
  y += 18;

  const headers = ['Parameter', 'Current', 'Period Avg', 'Min', 'Max', 'Baseline'];
  const colX = [45, 175, 250, 330, 395, 465];
  doc.rect(45, y, 505, 20).fill('#0F294A');
  doc.fillColor('#FFFFFF').fontSize(8.5).font('Helvetica-Bold');
  headers.forEach((h, i) => doc.text(h, colX[i] + 6, y + 6));
  y += 20;

  const rows = [
    ['Heart Rate (bpm)', `${patient.currentHr}`, `${stats.heartRate.avg}`, `${stats.heartRate.min}`, `${stats.heartRate.max}`, `${patient.baselineHr}`],
    ['SpO2 (%)', `${patient.currentSpo2}%`, `${stats.spo2.avg}%`, `${stats.spo2.min}%`, `${stats.spo2.max}%`, `${patient.baselineSpo2}%`],
    ['Temperature (°C)', `${patient.currentTemp}`, `${stats.temperature.avg}`, `${stats.temperature.min}`, `${stats.temperature.max}`, `${patient.baselineTemp}`],
    ['Blood Pressure (mmHg)', `${patient.currentSysBp}/${patient.currentDiaBp}`, `${stats.systolicBp.avg}/${stats.diastolicBp.avg}`, `${stats.systolicBp.min}/${stats.diastolicBp.min}`, `${stats.systolicBp.max}/${stats.diastolicBp.max}`, `${patient.baselineSysBp}/${patient.baselineDiaBp}`],
    ['Respiratory Rate (/min)', `${patient.currentRespRate}`, `${stats.respiratoryRate.avg}`, `${stats.respiratoryRate.min}`, `${stats.respiratoryRate.max}`, `${patient.baselineRespRate}`],
  ];

  rows.forEach((row, idx) => {
    doc.rect(45, y, 505, 19).fill(idx % 2 === 0 ? '#FFFFFF' : '#F1F5F9');
    doc.fillColor('#1E293B').fontSize(8.5).font('Helvetica');
    row.forEach((cell, i) => doc.text(cell, colX[i] + 6, y + 5));
    y += 19;
  });

  doc.fillColor('#64748B').fontSize(8).text(`Total simulated telemetry samples in reporting window: ${stats.sampleCount} · Health Trend: ${patient.healthTrend}`, 45, y + 6);
  y += 28;

  // AI Health Analytics Observations
  doc.fillColor('#0F294A').fontSize(11).font('Helvetica-Bold').text('MEDNEXUS AI — EXPLAINABLE ANALYTICS OBSERVATIONS', 45, y);
  y += 16;
  if (analyses.length === 0) {
    doc.fillColor('#475569').fontSize(9).font('Helvetica').text('No AI analysis logs recorded for this patient yet.', 45, y);
    y += 18;
  } else {
    const latest = analyses[0];
    doc.roundedRect(45, y, 505, 72, 5).fill('#F0F9FF').stroke('#BAE6FD');
    doc.fillColor('#0369A1').fontSize(9).font('Helvetica-Bold').text(
      `Latest Risk: ${latest.riskCategory} (${latest.riskScore}/100) · Primary Finding: ${latest.primaryAbnormality}`,
      55,
      y + 8,
      { width: 485 }
    );
    doc.fillColor('#1E293B').fontSize(8.5).font('Helvetica').text(`Explanation: ${latest.explanation}`, 55, y + 24, { width: 485, height: 26 });
    doc.fillColor('#0F766E').fontSize(8.5).font('Helvetica-Bold').text(`Recommended Review: ${latest.recommendedAction}`, 55, y + 52, { width: 485 });
    y += 84;
  }

  // Emergency Alerts Summary
  if (y > 680) {
    doc.addPage();
    y = 50;
  }
  doc.fillColor('#0F294A').fontSize(11).font('Helvetica-Bold').text(`RECENT ALERTS (${alerts.length})`, 45, y);
  y += 16;
  if (alerts.length === 0) {
    doc.fillColor('#475569').fontSize(9).font('Helvetica').text('No emergency alerts recorded.', 45, y);
    y += 18;
  } else {
    for (const a of alerts.slice(0, 4)) {
      doc.fillColor('#1E293B').fontSize(8.5).font('Helvetica-Bold').text(`[${a.severity}] ${a.title} (${a.status})`, 45, y);
      doc.fillColor('#64748B').fontSize(8).font('Helvetica').text(`${formatIndianDate(a.createdAt)} — ${a.triggerValue || ''}`, 45, y + 11);
      y += 26;
    }
  }

  // Doctor Clinical Notes
  if (y > 670) {
    doc.addPage();
    y = 50;
  }
  doc.fillColor('#0F294A').fontSize(11).font('Helvetica-Bold').text(`DOCTOR CLINICAL NOTES (${notes.length})`, 45, y);
  y += 16;
  if (notes.length === 0) {
    doc.fillColor('#475569').fontSize(9).font('Helvetica').text('No clinical notes documented.', 45, y);
    y += 18;
  } else {
    for (const n of notes.slice(0, 3)) {
      doc.fillColor('#1E293B').fontSize(8.5).font('Helvetica-Bold').text(`${n.title} [${n.category}] — ${n.author.fullName}`, 45, y);
      doc.fillColor('#334155').fontSize(8).font('Helvetica').text(n.content, 45, y + 12, { width: 505 });
      y += 34;
    }
  }

  // Active Prescriptions
  if (prescriptions.length > 0) {
    if (y > 690) {
      doc.addPage();
      y = 50;
    }
    doc.fillColor('#0F294A').fontSize(11).font('Helvetica-Bold').text('ACTIVE PRESCRIPTIONS', 45, y);
    y += 16;
    for (const rx of prescriptions.slice(0, 4)) {
      doc.fillColor('#1E293B').fontSize(8.5).font('Helvetica').text(
        `• ${rx.medicationName} ${rx.dosage} — ${rx.frequency} (${rx.duration}) · Est. ₹${rx.costInr.toLocaleString('en-IN')} [${rx.status}]`,
        45,
        y
      );
      y += 14;
    }
  }

  // Footer Disclaimer
  const footerY = doc.page.height - 48;
  doc.moveTo(45, footerY - 6).lineTo(550, footerY - 6).strokeColor('#CBD5E1').stroke();
  doc
    .fillColor('#64748B')
    .fontSize(7.5)
    .font('Helvetica')
    .text(
      'PRANAYU · Powered by MEDNEXUS AI | ENVIRONMENT: DEMO / SIMULATION — All patient profiles, vital readings, AI scores, and medical records in this report are synthetic and intended solely for demonstration. Not for clinical diagnosis.',
      45,
      footerY,
      { width: 505, align: 'center' }
    );

  doc.end();
  return doc;
}

export function generateVitalsCSV(
  patientCode: string,
  patientName: string,
  readings: Array<{
    recordedAt: Date;
    heartRate: number;
    spo2: number;
    temperature: number;
    systolicBp: number;
    diastolicBp: number;
    respiratoryRate: number;
    ecgStatus: string;
    movementActivity: string;
    fallDetected: boolean;
  }>
): string {
  const header = [
    'PatientCode',
    'PatientName',
    'TimestampIST',
    'HeartRate_bpm',
    'SpO2_pct',
    'Temperature_C',
    'SystolicBP_mmHg',
    'DiastolicBP_mmHg',
    'RespiratoryRate_bpm',
    'ECGStatus',
    'MovementActivity',
    'FallDetected',
    'DataSource',
  ].join(',');

  const lines = readings.map((r) =>
    [
      patientCode,
      `"${patientName.replace(/"/g, '""')}"`,
      `"${formatIndianDate(r.recordedAt)}"`,
      r.heartRate,
      r.spo2,
      r.temperature,
      r.systolicBp,
      r.diastolicBp,
      r.respiratoryRate,
      `"${r.ecgStatus}"`,
      r.movementActivity,
      r.fallDetected ? 'YES' : 'NO',
      'SIMULATED_IOT_ESP32',
    ].join(',')
  );

  return [header, ...lines].join('\n');
}
