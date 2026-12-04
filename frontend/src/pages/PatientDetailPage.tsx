import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Battery,
  Brain,
  CheckCircle2,
  ClipboardList,
  Cpu,
  Download,
  Edit2,
  FileText,
  HeartPulse,
  Pause,
  Pill,
  Play,
  Plus,
  Printer,
  RefreshCw,
  ShieldAlert,
  Stethoscope,
  Thermometer,
  Trash2,
  Wifi,
  WifiOff,
  Wind,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { clsx } from 'clsx';
import { apiRequest, downloadFile, formatINR, formatIndianDate, formatIndianDateTime, timeAgo } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Button, Card, InputField, PageLoader, RiskBadge, SelectField, StatusBadge } from '../components/ui';
import { PatientFormModal } from '../components/PatientFormModal';

type TabKey =
  | 'overview'
  | 'vitals'
  | 'history'
  | 'ai'
  | 'reports'
  | 'prescriptions'
  | 'notes'
  | 'alerts'
  | 'device';

export const PatientDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket, latestVitals, pushToast } = useSocket();

  const [tab, setTab] = useState<TabKey>('overview');
  const [patient, setPatient] = useState<any>(null);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [vitalsHistory, setVitalsHistory] = useState<any[]>([]);
  const [vitalsRange, setVitalsRange] = useState<'1h' | '24h' | '7d' | 'all'>('24h');
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Sub-forms
  const [noteForm, setNoteForm] = useState({ category: 'CLINICAL', title: '', content: '' });
  const [rxForm, setRxForm] = useState({
    medicationName: '',
    dosage: '',
    frequency: 'Twice Daily (BD)',
    route: 'Oral',
    duration: '7 Days',
    instructions: '',
    costInr: '350',
  });
  const [consultForm, setConsultForm] = useState({
    consultationType: 'TELEHEALTH',
    chiefComplaint: '',
    diagnosis: '',
    summary: '',
    recommendations: '',
    feeInr: '800',
    durationMins: '20',
  });
  const [reportType, setReportType] = useState('PATIENT_HEALTH_SUMMARY');
  const [reportDays, setReportDays] = useState('7');

  const isClinician = user?.role === 'ADMIN' || user?.role === 'DOCTOR' || user?.role === 'NURSE';
  const isDoctorOrAdmin = user?.role === 'ADMIN' || user?.role === 'DOCTOR';

  const loadPatient = async (silent = false) => {
    if (!id) return;
    if (!silent) setLoading(true);
    try {
      const res = await apiRequest(`/patients/${id}`);
      setPatient(res.patient);
      setTimeline(res.timeline || []);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed to load patient profile', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const loadVitals = async (range = vitalsRange) => {
    if (!id) return;
    try {
      const res = await apiRequest(`/patients/${id}/vitals?range=${range}`);
      setVitalsHistory(res.readings || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadPatient();
    void loadVitals(vitalsRange);
  }, [id]);

  useEffect(() => {
    void loadVitals(vitalsRange);
  }, [vitalsRange]);

  // Subscribe to this patient's live Socket.IO room
  useEffect(() => {
    if (!socket || !id) return;
    socket.emit('patient:subscribe', id);
    const handler = (update: any) => {
      if (update.patientId !== id) return;
      setVitalsHistory((prev) => {
        const next = [
          ...prev,
          {
            id: update.readingId,
            heartRate: update.heartRate,
            spo2: update.spo2,
            temperature: update.temperature,
            systolicBp: update.systolicBp,
            diastolicBp: update.diastolicBp,
            respiratoryRate: update.respiratoryRate,
            ecgStatus: update.ecgStatus,
            ecgWaveform: update.ecgWaveform,
            movementActivity: update.movementActivity,
            fallDetected: update.fallDetected,
            recordedAt: update.recordedAt,
          },
        ];
        return next.slice(-120);
      });
    };
    socket.on('patient:vitals', handler);
    return () => {
      socket.emit('patient:unsubscribe', id);
      socket.off('patient:vitals', handler);
    };
  }, [socket, id]);

  const live = id ? latestVitals[id] : undefined;

  const chartData = useMemo(() => {
    return vitalsHistory.slice(-45).map((r) => ({
      time: new Date(r.recordedAt).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        ...(vitalsRange === '1h' ? { second: '2-digit' } : {}),
        hour12: false,
      }),
      hr: r.heartRate,
      spo2: r.spo2,
      temp: r.temperature,
      sysBp: r.systolicBp,
      diaBp: r.diastolicBp,
      resp: r.respiratoryRate,
    }));
  }, [vitalsHistory, vitalsRange]);

  const ecgPoints = useMemo(() => {
    const raw = live?.ecgWaveform || vitalsHistory[vitalsHistory.length - 1]?.ecgWaveform || [];
    const arr: number[] = Array.isArray(raw) ? raw : [];
    return arr.map((v, idx) => ({ t: idx, mv: v }));
  }, [live, vitalsHistory]);

  if (loading || !patient) return <PageLoader label="Loading individual patient dashboard..." />;

  const curHr = live?.heartRate ?? patient.currentHr;
  const curSpo2 = live?.spo2 ?? patient.currentSpo2;
  const curTemp = live?.temperature ?? patient.currentTemp;
  const curSys = live?.systolicBp ?? patient.currentSysBp;
  const curDia = live?.diastolicBp ?? patient.currentDiaBp;
  const curResp = live?.respiratoryRate ?? patient.currentRespRate;
  const curRiskCat = live?.riskCategory ?? patient.riskCategory;
  const curRiskScore = live?.riskScore ?? patient.riskScore;
  const curHealthScore = live?.healthScore ?? patient.healthScore;
  const curEcgStatus = live?.ecgStatus ?? patient.ecgStatus;
  const curMovement = live?.movementActivity ?? patient.movementActivity;
  const curFall = live?.fallDetected ?? patient.fallDetected;
  const lastUpdate = live?.recordedAt ?? patient.lastSensorUpdate;

  // Action Handlers
  const toggleMonitoring = async () => {
    setBusyAction('monitor');
    try {
      const next = !patient.device?.isMonitoringActive;
      await apiRequest(`/iot/device/${patient.id}/toggle-monitoring`, {
        method: 'POST',
        body: JSON.stringify({ active: next }),
      });
      pushToast({ type: 'success', title: next ? 'Live monitoring resumed' : 'Live monitoring paused' });
      void loadPatient(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Action failed', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const toggleConnectivity = async (action: 'DISCONNECT' | 'RECONNECT') => {
    setBusyAction('connectivity');
    try {
      await apiRequest(`/iot/device/${patient.id}/connectivity`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      pushToast({
        type: action === 'RECONNECT' ? 'success' : 'info',
        title: action === 'RECONNECT' ? 'ESP32 sensor reconnected' : 'Simulated sensor disconnect triggered',
      });
      void loadPatient(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const injectScenario = async (scenario: string) => {
    setBusyAction(scenario);
    try {
      await apiRequest(`/iot/device/${patient.id}/inject`, {
        method: 'POST',
        body: JSON.stringify({ scenario }),
      });
      pushToast({ type: 'info', title: `Scenario "${scenario}" injected`, message: 'Watch vitals, AI risk & alerts update live.' });
      void loadPatient(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Scenario failed', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const runAIAnalysis = async () => {
    setBusyAction('ai');
    try {
      await apiRequest(`/analytics/evaluate/${patient.id}`, { method: 'POST' });
      pushToast({ type: 'success', title: 'MEDNEXUS AI analysis completed' });
      void loadPatient(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'AI evaluation failed', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const ackAI = async (analysisId: string) => {
    try {
      await apiRequest(`/analytics/${analysisId}/acknowledge`, { method: 'PATCH' });
      pushToast({ type: 'success', title: 'AI finding acknowledged' });
      void loadPatient(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed', message: err.message });
    }
  };

  const updateAlert = async (alertId: string, action: 'acknowledge' | 'escalate' | 'resolve') => {
    try {
      await apiRequest(`/alerts/${alertId}/${action}`, { method: 'PATCH', body: JSON.stringify({ resolutionNotes: 'Reviewed from patient profile.' }) });
      pushToast({ type: 'success', title: `Alert ${action}d` });
      void loadPatient(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Alert update failed', message: err.message });
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('note');
    try {
      await apiRequest(`/patients/${patient.id}/notes`, { method: 'POST', body: JSON.stringify(noteForm) });
      setNoteForm({ category: 'CLINICAL', title: '', content: '' });
      pushToast({ type: 'success', title: 'Clinical note saved' });
      void loadPatient(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Could not save note', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      await apiRequest(`/patients/${patient.id}/notes/${noteId}`, { method: 'DELETE' });
      pushToast({ type: 'info', title: 'Note removed' });
      void loadPatient(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Delete failed', message: err.message });
    }
  };

  const handleAddRx = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('rx');
    try {
      await apiRequest(`/patients/${patient.id}/prescriptions`, {
        method: 'POST',
        body: JSON.stringify({ ...rxForm, costInr: Number(rxForm.costInr) }),
      });
      setRxForm({ medicationName: '', dosage: '', frequency: 'Twice Daily (BD)', route: 'Oral', duration: '7 Days', instructions: '', costInr: '350' });
      pushToast({ type: 'success', title: 'Prescription saved' });
      void loadPatient(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Could not save prescription', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateRxStatus = async (rxId: string, status: string) => {
    try {
      await apiRequest(`/patients/${patient.id}/prescriptions/${rxId}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      pushToast({ type: 'success', title: `Prescription marked ${status}` });
      void loadPatient(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Update failed', message: err.message });
    }
  };

  const handleAddConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('consult');
    try {
      await apiRequest(`/patients/${patient.id}/consultations`, {
        method: 'POST',
        body: JSON.stringify({ ...consultForm, feeInr: Number(consultForm.feeInr), durationMins: Number(consultForm.durationMins) }),
      });
      setConsultForm({ consultationType: 'TELEHEALTH', chiefComplaint: '', diagnosis: '', summary: '', recommendations: '', feeInr: '800', durationMins: '20' });
      pushToast({ type: 'success', title: 'Consultation record logged' });
      void loadPatient(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed to log consultation', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateReport = async () => {
    setBusyAction('report');
    try {
      const res = await apiRequest('/reports/generate', {
        method: 'POST',
        body: JSON.stringify({ patientId: patient.id, reportType, periodDays: Number(reportDays) }),
      });
      pushToast({ type: 'success', title: 'Medical report generated', message: res.report.title });
      void loadPatient(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Report generation failed', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const tabs: Array<{ key: TabKey; label: string; icon: React.ElementType; count?: number }> = [
    { key: 'overview', label: 'Overview', icon: ClipboardList },
    { key: 'vitals', label: 'Live Vitals', icon: Activity },
    { key: 'history', label: 'Medical History', icon: Stethoscope },
    { key: 'ai', label: 'AI Analysis', icon: Brain, count: patient.aiAnalyses?.length },
    { key: 'reports', label: 'Reports', icon: FileText, count: patient.reports?.length },
    { key: 'prescriptions', label: 'Prescriptions', icon: Pill, count: patient.prescriptions?.length },
    { key: 'notes', label: 'Doctor Notes', icon: ClipboardList, count: patient.doctorNotes?.length },
    { key: 'alerts', label: 'Alerts', icon: AlertTriangle, count: patient.alerts?.filter((a: any) => a.status !== 'RESOLVED').length },
    { key: 'device', label: 'Device Info', icon: Cpu },
  ];

  const sensors = (() => {
    try {
      return JSON.parse(patient.device?.sensorsJson || '{}');
    } catch {
      return {};
    }
  })();

  return (
    <div className="space-y-5">
      {/* Top Patient Banner */}
      <Card className="p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            {user?.role !== 'PATIENT' && (
              <button
                onClick={() => navigate('/patients')}
                className="mt-1 rounded-lg border border-slate-200 dark:border-slate-700 p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-navy-900 to-cyan-700 text-white font-display font-extrabold text-xl flex items-center justify-center shadow-md shrink-0">
              {patient.fullName.split(' ').map((n: string) => n[0]).slice(0, 2).join('')}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">{patient.fullName}</h1>
                <RiskBadge category={curRiskCat} score={curRiskScore} />
                <StatusBadge status={live?.status || patient.status} />
                {curFall && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 text-white px-2.5 py-0.5 text-xs font-bold animate-pulse">
                    <ShieldAlert className="h-3.5 w-3.5" /> FALL DETECTED
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                <strong className="text-slate-700 dark:text-slate-200">{patient.patientCode}</strong> · {patient.age} yrs · {patient.gender} · Blood {patient.bloodGroup} · {patient.department} ({patient.wardBed})
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Doctor: <span className="text-slate-600 dark:text-slate-300 font-medium">{patient.assignedDoctor?.fullName || 'Unassigned'}</span> · Last ESP32 update: {timeAgo(lastUpdate)} · Synthetic Demo Record
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            {isClinician && (
              <>
                <Button
                  size="sm"
                  variant={patient.device?.isMonitoringActive ? 'secondary' : 'teal'}
                  loading={busyAction === 'monitor'}
                  onClick={() => void toggleMonitoring()}
                >
                  {patient.device?.isMonitoringActive ? <><Pause className="h-3.5 w-3.5" /> Pause Telemetry</> : <><Play className="h-3.5 w-3.5" /> Start Telemetry</>}
                </Button>
                <Button size="sm" variant="secondary" loading={busyAction === 'ai'} onClick={() => void runAIAnalysis()}>
                  <Brain className="h-3.5 w-3.5" /> Run AI Check
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>
                  <Edit2 className="h-3.5 w-3.5" /> Edit
                </Button>
              </>
            )}
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          </div>
        </div>

        {/* Live Vitals Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900 p-3">
            <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1"><HeartPulse className="h-3.5 w-3.5" /> Heart Rate</p>
            <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{curHr} <span className="text-xs font-normal">bpm</span></p>
            <p className="text-[10px] text-slate-500">Baseline: {patient.baselineHr} bpm</p>
          </div>
          <div className="rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-900 p-3">
            <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300 flex items-center gap-1"><Wind className="h-3.5 w-3.5" /> SpO2</p>
            <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{curSpo2}<span className="text-xs font-normal">%</span></p>
            <p className="text-[10px] text-slate-500">Baseline: {patient.baselineSpo2}%</p>
          </div>
          <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900 p-3">
            <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1"><Thermometer className="h-3.5 w-3.5" /> Temperature</p>
            <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{curTemp} <span className="text-xs font-normal">°C</span></p>
            <p className="text-[10px] text-slate-500">Baseline: {patient.baselineTemp}°C</p>
          </div>
          <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900 p-3">
            <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">Blood Pressure</p>
            <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{curSys}/{curDia}</p>
            <p className="text-[10px] text-slate-500">mmHg · Base {patient.baselineSysBp}/{patient.baselineDiaBp}</p>
          </div>
          <div className="rounded-xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200/70 dark:border-cyan-900 p-3">
            <p className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-300">Resp Rate</p>
            <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{curResp} <span className="text-xs font-normal">/min</span></p>
            <p className="text-[10px] text-slate-500">Activity: {curMovement}</p>
          </div>
          <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900 p-3">
            <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">AI Health Score</p>
            <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">{Math.round(curHealthScore)}<span className="text-xs font-normal">/100</span></p>
            <p className="text-[10px] text-slate-500">Trend: {live?.healthTrend || patient.healthTrend}</p>
          </div>
        </div>
      </Card>

      {/* 9 Navigation Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-print">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={clsx(
                'flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap border transition-colors',
                tab === t.key
                  ? 'bg-navy-900 text-white border-navy-900 dark:bg-cyan-600 dark:border-cyan-600'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
              {t.count !== undefined && t.count > 0 && (
                <span className={clsx('ml-0.5 rounded-full px-1.5 py-0.2 text-[10px]', tab === t.key ? 'bg-white/20' : 'bg-slate-100 dark:bg-slate-800')}>
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-5">
            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Personal &amp; Emergency Details</h3>
              <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs">
                <div><dt className="text-slate-400">Date of Birth</dt><dd className="font-semibold">{patient.dateOfBirth}</dd></div>
                <div><dt className="text-slate-400">Blood Group</dt><dd className="font-semibold text-rose-600">{patient.bloodGroup}</dd></div>
                <div><dt className="text-slate-400">Contact Phone</dt><dd className="font-semibold">{patient.phone}</dd></div>
                <div><dt className="text-slate-400">Admission Date</dt><dd className="font-semibold">{formatIndianDate(patient.admissionDate)}</dd></div>
                <div className="col-span-2"><dt className="text-slate-400">Email</dt><dd className="font-semibold">{patient.email}</dd></div>
                <div className="col-span-2"><dt className="text-slate-400">Address</dt><dd className="font-semibold">{patient.address}</dd></div>
                <div className="col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <dt className="text-slate-400">Emergency Contact</dt>
                  <dd className="font-semibold">{patient.emergencyContactName} ({patient.emergencyContactRelation}) · {patient.emergencyContactPhone}</dd>
                </div>
              </dl>
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Assigned Clinician &amp; ECG</h3>
              {patient.assignedDoctor ? (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs space-y-1">
                  <p className="font-bold text-sm text-navy-900 dark:text-cyan-300">{patient.assignedDoctor.fullName}</p>
                  <p className="text-slate-500">{patient.assignedDoctor.specialization} · {patient.assignedDoctor.department}</p>
                  <p className="text-slate-500">{patient.assignedDoctor.phone} · <StatusBadge status={patient.assignedDoctor.availability} /></p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">No clinician currently assigned.</p>
              )}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs">
                <p className="text-slate-400">AD8232 ECG Rhythm Status (Simulated)</p>
                <p className="font-bold text-slate-800 dark:text-slate-100 mt-0.5">{curEcgStatus}</p>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-7 space-y-5">
            {patient.aiAnalyses?.[0] && (
              <Card className="p-5 border-l-4 border-l-cyan-500 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold flex items-center gap-2"><Brain className="h-4 w-4 text-cyan-600" /> Latest Explainable AI Observation</h3>
                  <RiskBadge category={patient.aiAnalyses[0].riskCategory} score={patient.aiAnalyses[0].riskScore} />
                </div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{patient.aiAnalyses[0].primaryAbnormality}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400">{patient.aiAnalyses[0].explanation}</p>
                <p className="text-xs text-teal-700 dark:text-teal-400 font-medium">Recommended Review: {patient.aiAnalyses[0].recommendedAction}</p>
              </Card>
            )}

            <Card className="p-5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Patient Activity &amp; Clinical Timeline</h3>
              <div className="space-y-3.5 max-h-[380px] overflow-y-auto pr-2">
                {timeline.length === 0 ? (
                  <p className="text-xs text-slate-500">No timeline events yet.</p>
                ) : (
                  timeline.map((item) => (
                    <div key={item.id} className="flex gap-3 text-xs border-l-2 border-slate-200 dark:border-slate-700 pl-3.5 pb-1">
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800 dark:text-slate-100">{item.title}</span>
                          <span className="text-[10px] text-slate-400 whitespace-nowrap">{formatIndianDateTime(item.timestamp)}</span>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 mt-0.5">{item.description}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: LIVE VITALS & AD8232 ECG */}
      {tab === 'vitals' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Streaming simulated ESP32 sensors (MAX30102, MAX30205, AD8232, MPU6050) · {vitalsHistory.length} data points in window
            </p>
            <div className="flex items-center gap-1.5">
              {(['1h', '24h', '7d', 'all'] as const).map((r) => (
                <Button key={r} size="sm" variant={vitalsRange === r ? 'primary' : 'secondary'} onClick={() => setVitalsRange(r)}>
                  {r.toUpperCase()}
                </Button>
              ))}
            </div>
          </div>

          {/* AD8232 Live ECG Waveform */}
          <Card className="p-5 bg-slate-950 text-emerald-400 border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-sm font-bold text-emerald-300 flex items-center gap-2">
                  <Activity className="h-4 w-4 animate-pulse" />
                  AD8232 Single-Lead ECG Monitor (Simulated Waveform)
                </h3>
                <p className="text-xs text-slate-400">Rhythm: {curEcgStatus} · HR {curHr} bpm</p>
              </div>
              <span className="text-xs font-mono text-emerald-400">25 mm/s · 10 mm/mV</span>
            </div>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={ecgPoints}>
                  <CartesianGrid stroke="#064e3b" strokeDasharray="3 3" opacity={0.45} />
                  <XAxis dataKey="t" hide />
                  <YAxis domain={[-0.6, 1.3]} hide />
                  <Line type="monotone" dataKey="mv" stroke="#10B981" strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-5">
              <h4 className="text-sm font-bold mb-3">Heart Rate (bpm) &amp; Respiratory Rate (/min)</h4>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Area type="monotone" dataKey="hr" name="Heart Rate (bpm)" stroke="#E11D48" fill="#E11D48" fillOpacity={0.14} strokeWidth={2} />
                    <Line type="monotone" dataKey="resp" name="Resp Rate (/min)" stroke="#06B6D4" strokeWidth={2} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h4 className="text-sm font-bold mb-3">SpO2 Oxygen Saturation (%)</h4>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                    <YAxis domain={[82, 100]} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="spo2" name="SpO2 (%)" stroke="#0D9488" strokeWidth={2.4} dot={{ r: 2 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h4 className="text-sm font-bold mb-3">Blood Pressure (Systolic / Diastolic mmHg)</h4>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                    <YAxis domain={[50, 200]} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line type="monotone" dataKey="sysBp" name="Systolic BP" stroke="#1D4ED8" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="diaBp" name="Diastolic BP" stroke="#38BDF8" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h4 className="text-sm font-bold mb-3">Body Temperature (°C)</h4>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                    <YAxis domain={[35.5, 40.5]} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="temp" name="Temperature (°C)" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.15} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 3: MEDICAL HISTORY & CONSULTATIONS */}
      {tab === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 space-y-4">
            <Card className="p-5 space-y-4">
              <h3 className="text-sm font-bold">Clinical Background &amp; Risk Profile</h3>
              <div className="text-xs space-y-3">
                <div>
                  <p className="text-slate-400 font-semibold uppercase mb-1">Admission &amp; Medical History</p>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{patient.medicalHistory || 'No narrative recorded.'}</p>
                </div>
                <div>
                  <p className="text-slate-400 font-semibold uppercase mb-1">Existing Conditions</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(patient.existingConditions || []).map((c: string) => (
                      <span key={c} className="rounded-md bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 px-2 py-0.5 font-medium text-sky-800 dark:text-sky-300">{c}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-slate-400 font-semibold uppercase mb-1">Allergies</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(patient.allergies || []).map((a: string) => (
                      <span key={a} className="rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-2 py-0.5 font-medium text-rose-700 dark:text-rose-300">{a}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-slate-400 font-semibold uppercase mb-1">Current Medications</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                    {(patient.currentMedications || []).map((m: string) => <li key={m}>{m}</li>)}
                  </ul>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <p className="text-slate-400 font-semibold uppercase mb-1">Previous Surgeries</p>
                    <p>{(patient.previousSurgeries || []).join(', ') || 'None'}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-semibold uppercase mb-1">Family History</p>
                    <p>{patient.familyMedicalHistory || 'Non-contributory'}</p>
                  </div>
                </div>
                <div>
                  <p className="text-slate-400 font-semibold uppercase mb-1">Known Risk Factors</p>
                  <p>{(patient.knownRiskFactors || []).join(' · ') || 'None documented'}</p>
                </div>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-6 space-y-4">
            {isDoctorOrAdmin && (
              <Card className="p-5">
                <h3 className="text-sm font-bold mb-3">Log New Consultation Record</h3>
                <form onSubmit={handleAddConsultation} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <SelectField label="Type" value={consultForm.consultationType} onChange={(e) => setConsultForm({ ...consultForm, consultationType: e.target.value })}>
                      <option value="TELEHEALTH">Telehealth</option>
                      <option value="IN_PERSON">In-Person Rounds</option>
                      <option value="EMERGENCY_REVIEW">Emergency Review</option>
                      <option value="FOLLOW_UP">Follow-Up</option>
                    </SelectField>
                    <InputField label="Consultation Fee (INR)" type="number" value={consultForm.feeInr} onChange={(e) => setConsultForm({ ...consultForm, feeInr: e.target.value })} />
                  </div>
                  <InputField label="Chief Complaint *" required value={consultForm.chiefComplaint} onChange={(e) => setConsultForm({ ...consultForm, chiefComplaint: e.target.value })} />
                  <InputField label="Assessment / Diagnosis *" required value={consultForm.diagnosis} onChange={(e) => setConsultForm({ ...consultForm, diagnosis: e.target.value })} />
                  <InputField label="Clinical Summary *" required value={consultForm.summary} onChange={(e) => setConsultForm({ ...consultForm, summary: e.target.value })} />
                  <InputField label="Recommendations *" required value={consultForm.recommendations} onChange={(e) => setConsultForm({ ...consultForm, recommendations: e.target.value })} />
                  <Button type="submit" size="sm" loading={busyAction === 'consult'}>Save Consultation</Button>
                </form>
              </Card>
            )}

            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-bold">Previous Consultations ({patient.consultations?.length || 0})</h3>
              <div className="space-y-3">
                {(patient.consultations || []).map((c: any) => (
                  <div key={c.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white">{c.diagnosis}</span>
                      <span className="font-semibold text-teal-600">{formatINR(c.feeInr)}</span>
                    </div>
                    <p className="text-slate-500">{c.consultationType} · {c.doctor?.fullName} · {formatIndianDateTime(c.consultationDate)}</p>
                    <p className="text-slate-700 dark:text-slate-300">{c.summary}</p>
                    <p className="text-cyan-700 dark:text-cyan-400 font-medium">Plan: {c.recommendations}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 4: EXPLAINABLE AI ANALYSIS */}
      {tab === 'ai' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-amber-800 dark:text-amber-300">
              <strong>Advisory Disclaimer:</strong> MEDNEXUS AI uses transparent rule-based threshold &amp; personalized baseline comparisons on synthetic data. It is <strong>not</strong> a clinically validated diagnostic AI.
            </p>
            {isClinician && (
              <Button size="sm" loading={busyAction === 'ai'} onClick={() => void runAIAnalysis()}>
                <RefreshCw className="h-3.5 w-3.5" /> Run AI Analysis Now
              </Button>
            )}
          </div>

          <div className="space-y-3">
            {(patient.aiAnalyses || []).map((an: any) => {
              const findings = (() => {
                try { return JSON.parse(an.detectedAbnormalities || '[]'); } catch { return []; }
              })();
              const cur = (() => {
                try { return JSON.parse(an.currentMeasurements || '{}'); } catch { return {}; }
              })();
              const base = (() => {
                try { return JSON.parse(an.historicalBaseline || '{}'); } catch { return {}; }
              })();
              return (
                <Card key={an.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <RiskBadge category={an.riskCategory} score={an.riskScore} />
                        <span className="text-sm font-bold">{an.primaryAbnormality}</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Patient ID: {patient.patientCode} · Analyzed: {formatIndianDateTime(an.analyzedAt)}
                      </p>
                    </div>
                    {isClinician && (
                      an.acknowledged ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                          <CheckCircle2 className="h-4 w-4" /> Acknowledged by {an.acknowledgedBy}
                        </span>
                      ) : (
                        <Button size="sm" variant="secondary" onClick={() => void ackAI(an.id)}>
                          Acknowledge AI Alert
                        </Button>
                      )
                    )}
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{an.explanation}</p>

                  {findings.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {findings.map((f: any, i: number) => (
                        <div key={i} className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3 text-xs border border-slate-200/70 dark:border-slate-700">
                          <div className="flex items-center justify-between">
                            <span className="font-bold">{f.parameter}</span>
                            <StatusBadge status={f.severity} />
                          </div>
                          <p className="mt-1">Current: <strong>{f.currentValue}</strong> · Ref: {f.thresholdValue}</p>
                          <p className="text-slate-500">Baseline: {f.baselineValue} · {f.deviationNote}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] bg-slate-50 dark:bg-slate-800/40 rounded-lg p-2.5">
                    <div>HR: <strong>{cur.heartRate}</strong> (Base {base.heartRate})</div>
                    <div>SpO2: <strong>{cur.spo2}%</strong> (Base {base.spo2}%)</div>
                    <div>Temp: <strong>{cur.temperature}°C</strong> (Base {base.temperature}°C)</div>
                    <div>BP: <strong>{cur.systolicBp}/{cur.diastolicBp}</strong> (Base {base.systolicBp}/{base.diastolicBp})</div>
                  </div>

                  <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                    Recommended Clinician Action: {an.recommendedAction}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: MEDICAL REPORTS */}
      {tab === 'reports' && (
        <div className="space-y-4">
          {isClinician && (
            <Card className="p-5">
              <h3 className="text-sm font-bold mb-3">Generate New Branded Medical Report (PRANAYU · MEDNEXUS AI)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <SelectField label="Report Type" value={reportType} onChange={(e) => setReportType(e.target.value)}>
                  <option value="PATIENT_HEALTH_SUMMARY">Patient Health Summary</option>
                  <option value="DAILY_VITALS">Daily Vital Signs</option>
                  <option value="WEEKLY_TRENDS">Weekly Health Trends</option>
                  <option value="MONTHLY_REPORT">Monthly Health Report</option>
                  <option value="AI_ANALYSIS">AI Analysis Report</option>
                  <option value="EMERGENCY_INCIDENT">Emergency Incident Report</option>
                  <option value="DOCTOR_CONSULTATION">Doctor Consultation Report</option>
                </SelectField>
                <SelectField label="Reporting Window" value={reportDays} onChange={(e) => setReportDays(e.target.value)}>
                  <option value="1">Last 24 Hours</option>
                  <option value="7">Last 7 Days</option>
                  <option value="30">Last 30 Days</option>
                </SelectField>
                <Button loading={busyAction === 'report'} onClick={() => void handleGenerateReport()}>
                  <Plus className="h-4 w-4" /> Generate Report
                </Button>
              </div>
            </Card>
          )}

          <Card className="divide-y divide-slate-100 dark:divide-slate-800">
            {(patient.reports || []).length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No reports generated yet for this patient.</p>
            ) : (
              patient.reports.map((rep: any) => (
                <div key={rep.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{rep.title}</p>
                    <p className="text-xs text-slate-500">
                      {rep.reportType.replace(/_/g, ' ')} · By {rep.generatedBy} · {formatIndianDateTime(rep.createdAt)} · Synthetic Data
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => void downloadFile(`/reports/${rep.id}/pdf`, `PRANAYU_${patient.patientCode}_${rep.reportType}.pdf`)}
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void downloadFile(`/reports/${rep.id}/csv`, `PRANAYU_${patient.patientCode}_vitals.csv`)}
                    >
                      CSV
                    </Button>
                  </div>
                </div>
              ))
            )}
          </Card>
        </div>
      )}

      {/* TAB 6: PRESCRIPTIONS */}
      {tab === 'prescriptions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {isDoctorOrAdmin && (
            <Card className="lg:col-span-4 p-5 h-fit">
              <h3 className="text-sm font-bold mb-3">Add Prescription</h3>
              <form onSubmit={handleAddRx} className="space-y-3">
                <InputField label="Medication Name *" required value={rxForm.medicationName} onChange={(e) => setRxForm({ ...rxForm, medicationName: e.target.value })} placeholder="e.g., Metoprolol Succinate" />
                <div className="grid grid-cols-2 gap-2.5">
                  <InputField label="Dosage *" required value={rxForm.dosage} onChange={(e) => setRxForm({ ...rxForm, dosage: e.target.value })} placeholder="25 mg" />
                  <InputField label="Frequency *" required value={rxForm.frequency} onChange={(e) => setRxForm({ ...rxForm, frequency: e.target.value })} />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <InputField label="Route" value={rxForm.route} onChange={(e) => setRxForm({ ...rxForm, route: e.target.value })} />
                  <InputField label="Duration *" required value={rxForm.duration} onChange={(e) => setRxForm({ ...rxForm, duration: e.target.value })} />
                  <InputField label="Est. INR" type="number" value={rxForm.costInr} onChange={(e) => setRxForm({ ...rxForm, costInr: e.target.value })} />
                </div>
                <InputField label="Instructions" value={rxForm.instructions} onChange={(e) => setRxForm({ ...rxForm, instructions: e.target.value })} placeholder="After breakfast, monitor pulse" />
                <Button type="submit" className="w-full" loading={busyAction === 'rx'}>Save Prescription</Button>
              </form>
            </Card>
          )}
          <div className={isDoctorOrAdmin ? 'lg:col-span-8 space-y-3' : 'lg:col-span-12 space-y-3'}>
            {(patient.prescriptions || []).map((rx: any) => (
              <Card key={rx.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">{rx.medicationName} ({rx.dosage})</span>
                    <StatusBadge status={rx.status} />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    {rx.frequency} · {rx.route} · {rx.duration} · Est. {formatINR(rx.costInr)}
                  </p>
                  {rx.instructions && <p className="text-xs text-slate-500 mt-0.5">{rx.instructions}</p>}
                  <p className="text-[11px] text-slate-400 mt-1">Prescribed by {rx.doctor?.fullName} on {formatIndianDateTime(rx.prescribedAt)}</p>
                </div>
                {isDoctorOrAdmin && rx.status === 'ACTIVE' && (
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => void handleUpdateRxStatus(rx.id, 'COMPLETED')}>Complete</Button>
                    <Button size="sm" variant="ghost" onClick={() => void handleUpdateRxStatus(rx.id, 'DISCONTINUED')}>Stop</Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: DOCTOR NOTES */}
      {tab === 'notes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {isClinician && (
            <Card className="lg:col-span-4 p-5 h-fit">
              <h3 className="text-sm font-bold mb-3">Add Clinical Note</h3>
              <form onSubmit={handleAddNote} className="space-y-3">
                <SelectField label="Category" value={noteForm.category} onChange={(e) => setNoteForm({ ...noteForm, category: e.target.value })}>
                  <option value="CLINICAL">Clinical Assessment</option>
                  <option value="OBSERVATION">Telemetry Observation</option>
                  <option value="FOLLOW_UP">Follow-Up Plan</option>
                  <option value="EMERGENCY">Emergency Note</option>
                  <option value="DISCHARGE">Discharge Planning</option>
                </SelectField>
                <InputField label="Note Title *" required value={noteForm.title} onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })} placeholder="Morning telemetry round" />
                <div>
                  <label className="block text-xs font-semibold mb-1">Clinical Notes *</label>
                  <textarea
                    rows={4}
                    required
                    value={noteForm.content}
                    onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-sm focus:border-cyan-500 focus:outline-none"
                    placeholder="Document vital trends, interventions, and follow-up plan..."
                  />
                </div>
                <Button type="submit" className="w-full" loading={busyAction === 'note'}>Save Clinical Note</Button>
              </form>
            </Card>
          )}
          <div className={isClinician ? 'lg:col-span-8 space-y-3' : 'lg:col-span-12 space-y-3'}>
            {(patient.doctorNotes || []).map((n: any) => (
              <Card key={n.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-navy-50 dark:bg-navy-900 text-navy-700 dark:text-cyan-300 mr-2">
                      {n.category}
                    </span>
                    <span className="font-bold text-sm">{n.title}</span>
                  </div>
                  {isDoctorOrAdmin && (
                    <button onClick={() => void handleDeleteNote(n.id)} className="text-slate-400 hover:text-rose-500">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{n.content}</p>
                <p className="text-[11px] text-slate-400">
                  {n.author?.fullName} ({n.author?.role}) · {formatIndianDateTime(n.createdAt)}
                </p>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 8: PATIENT ALERTS */}
      {tab === 'alerts' && (
        <div className="space-y-3">
          {(patient.alerts || []).length === 0 ? (
            <Card className="p-8 text-center text-xs text-slate-500">No emergency alerts recorded for this patient.</Card>
          ) : (
            patient.alerts.map((a: any) => (
              <Card key={a.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={a.severity} />
                    <StatusBadge status={a.status} />
                    <span className="text-sm font-bold">{a.title}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{a.explanation}</p>
                  <p className="text-[11px] text-slate-400">
                    {formatIndianDateTime(a.createdAt)} · Trigger: {a.triggerValue || a.alertType}
                  </p>
                </div>
                {isClinician && a.status !== 'RESOLVED' && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {a.status === 'ACTIVE' && (
                      <Button size="sm" variant="secondary" onClick={() => void updateAlert(a.id, 'acknowledge')}>Acknowledge</Button>
                    )}
                    <Button size="sm" variant="danger" onClick={() => void updateAlert(a.id, 'escalate')}>Escalate</Button>
                    <Button size="sm" variant="teal" onClick={() => void updateAlert(a.id, 'resolve')}>Resolve</Button>
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 9: DEVICE INFORMATION & ESP32 SIMULATOR CONTROLS */}
      {tab === 'device' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-5 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2"><Cpu className="h-4 w-4 text-cyan-600" /> ESP32 Sensor Gateway</h3>
              <StatusBadge status={patient.device?.status || 'OFFLINE'} />
            </div>
            {patient.device && (
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3">
                  <dt className="text-slate-400">Device ID</dt>
                  <dd className="font-mono font-bold mt-0.5">{patient.device.deviceCode}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3">
                  <dt className="text-slate-400">Firmware</dt>
                  <dd className="font-mono font-bold mt-0.5">{patient.device.firmwareVersion}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3">
                  <dt className="text-slate-400 flex items-center gap-1"><Battery className="h-3.5 w-3.5" /> Battery</dt>
                  <dd className="font-bold text-base mt-0.5">{live?.batteryLevel ?? patient.device.batteryLevel}%</dd>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3">
                  <dt className="text-slate-400 flex items-center gap-1"><Wifi className="h-3.5 w-3.5" /> Signal</dt>
                  <dd className="font-bold text-base mt-0.5">{live?.signalStrength ?? patient.device.signalStrength} dBm</dd>
                </div>
                <div className="col-span-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3">
                  <dt className="text-slate-400">Network / Transmission</dt>
                  <dd className="font-semibold mt-0.5">{patient.device.networkType} · {patient.device.transmissionStatus}</dd>
                </div>
              </dl>
            )}

            <div>
              <p className="text-xs font-bold uppercase text-slate-400 mb-2">Connected Sensor Modules</p>
              <div className="space-y-1.5">
                {Object.entries(sensors).map(([key, val]: [string, any]) => (
                  <div key={key} className="flex items-center justify-between text-xs rounded-lg border border-slate-100 dark:border-slate-800 px-3 py-2">
                    <div>
                      <span className="font-mono font-bold">{key}</span>
                      <span className="text-slate-500 ml-2">{val.label}</span>
                    </div>
                    <StatusBadge status={patient.device?.status === 'ONLINE' ? 'ONLINE' : 'OFFLINE'} />
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <div className="lg:col-span-7 space-y-4">
            {isClinician && (
              <Card className="p-5 space-y-4">
                <h3 className="text-sm font-bold flex items-center gap-2"><Zap className="h-4 w-4 text-amber-500" /> Manual Sensor Simulation Controls</h3>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" loading={busyAction === 'monitor'} onClick={() => void toggleMonitoring()}>
                    {patient.device?.isMonitoringActive ? 'Stop Monitoring' : 'Start Monitoring'}
                  </Button>
                  <Button size="sm" variant="danger" loading={busyAction === 'connectivity'} onClick={() => void toggleConnectivity('DISCONNECT')}>
                    <WifiOff className="h-3.5 w-3.5" /> Simulate Disconnect
                  </Button>
                  <Button size="sm" variant="teal" loading={busyAction === 'connectivity'} onClick={() => void toggleConnectivity('RECONNECT')}>
                    <Wifi className="h-3.5 w-3.5" /> Simulate Reconnect
                  </Button>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-2">Inject Synthetic Physiological Scenarios (Triggers AI Rules &amp; Live Alerts)</p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'TACHYCARDIA', label: 'Tachycardia (HR >140)' },
                      { id: 'HYPOXIA', label: 'Low SpO2 (<88%)' },
                      { id: 'HIGH_FEVER', label: 'High Fever (39.6°C)' },
                      { id: 'HYPERTENSION', label: 'Hypertensive Spike' },
                      { id: 'FALL_EVENT', label: 'MPU6050 Fall Event' },
                      { id: 'MULTI_CRITICAL', label: 'Multi-Parameter Critical' },
                      { id: 'NORMAL', label: 'Recover to Normal' },
                    ].map((sc) => (
                      <Button
                        key={sc.id}
                        size="sm"
                        variant={sc.id === 'NORMAL' ? 'teal' : 'secondary'}
                        loading={busyAction === sc.id}
                        onClick={() => void injectScenario(sc.id)}
                      >
                        {sc.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </Card>
            )}

            <Card className="p-5">
              <h3 className="text-sm font-bold mb-3">Device Event Log</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {(patient.device?.events || []).map((ev: any) => (
                  <div key={ev.id} className="text-xs flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{ev.eventType.replace(/_/g, ' ')}</span>
                      <p className="text-slate-500">{ev.details}</p>
                    </div>
                    <span className="text-[10px] text-slate-400 whitespace-nowrap">{formatIndianDateTime(ev.createdAt)}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      <PatientFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        patient={patient}
        onSaved={() => {
          pushToast({ type: 'success', title: 'Patient profile updated' });
          void loadPatient(true);
        }}
      />
    </div>
  );
};
