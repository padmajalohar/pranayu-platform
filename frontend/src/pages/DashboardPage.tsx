import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Cloud,
  Cpu,
  HeartPulse,
  RefreshCw,
  ShieldAlert,
  Stethoscope,
  Thermometer,
  Users,
  Wind,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, timeAgo } from '../lib/api';
import { useSocket } from '../context/SocketContext';
import { Button, Card, PageLoader, RiskBadge, StatusBadge } from '../components/ui';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { latestVitals, connected, pushToast } = useSocket();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadSummary = async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await apiRequest('/dashboard/summary');
      setData(res);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed to load dashboard', message: err.message });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadSummary();
    const timer = setInterval(() => void loadSummary(true), 12000);
    return () => clearInterval(timer);
  }, []);

  const handleAckAlert = async (alertId: string) => {
    try {
      await apiRequest(`/alerts/${alertId}/acknowledge`, { method: 'PATCH' });
      pushToast({ type: 'success', title: 'Alert acknowledged' });
      void loadSummary(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Could not acknowledge alert', message: err.message });
    }
  };

  if (loading || !data) return <PageLoader label="Loading PRANAYU hospital command centre..." />;

  const { kpis, riskDistribution, vitalTrends, departmentAdmissions, livePatients, recentAlerts, recentActivities, sensorSummary, aiSummary, cloudSummary } = data;

  const kpiCards = [
    {
      label: 'Total Registered Patients',
      value: kpis.totalPatients,
      sub: 'Synthetic profiles in DB',
      icon: Users,
      accent: 'text-navy-700 dark:text-cyan-400 bg-navy-50 dark:bg-navy-900/50',
      onClick: () => navigate('/patients'),
    },
    {
      label: 'Active Monitoring Patients',
      value: kpis.activeMonitoring,
      sub: 'Live ESP32 telemetry',
      icon: Activity,
      accent: 'text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/60',
      onClick: () => navigate('/patients?connectivity=ONLINE'),
    },
    {
      label: 'Critical Patients',
      value: kpis.criticalPatients,
      sub: 'Immediate review (RED)',
      icon: ShieldAlert,
      accent: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60',
      onClick: () => navigate('/patients?riskCategory=RED'),
    },
    {
      label: 'High-Risk Patients',
      value: kpis.highRiskPatients,
      sub: 'Elevated risk (ORANGE)',
      icon: AlertTriangle,
      accent: 'text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/60',
      onClick: () => navigate('/patients?riskCategory=ORANGE'),
    },
    {
      label: 'Normal Patients',
      value: kpis.normalPatients,
      sub: 'Stable baseline (GREEN)',
      icon: CheckCircle2,
      accent: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60',
      onClick: () => navigate('/patients?riskCategory=GREEN'),
    },
    {
      label: 'Doctors Available',
      value: `${kpis.doctorsAvailable}/${kpis.totalDoctors}`,
      sub: 'On-duty specialists',
      icon: Stethoscope,
      accent: 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60',
      onClick: () => navigate('/doctors'),
    },
    {
      label: 'Alerts Generated Today',
      value: kpis.alertsToday,
      sub: `${kpis.activeAlertsCount} active / escalated`,
      icon: HeartPulse,
      accent: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60',
      onClick: () => navigate('/alerts?today=true'),
    },
    {
      label: 'Avg Patient Health Score',
      value: `${kpis.avgHealthScore}%`,
      sub: 'MEDNEXUS AI index',
      icon: Brain,
      accent: 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60',
      onClick: () => navigate('/analytics'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Hospital Command Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time synthetic telemetry overview · Click any KPI card to drill down into filtered records
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => void loadSummary(true)} loading={refreshing}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => navigate('/patients')}>
            Manage Patients
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* 8 Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} onClick={kpi.onClick} className="p-4 flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">{kpi.value}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{kpi.sub}</p>
              </div>
              <div className={`rounded-xl p-2.5 ${kpi.accent}`}>
                <Icon className="h-5 w-5" />
              </div>
            </Card>
          );
        })}
      </div>

      {/* Charts Row 1: Real-time Heart Rate, SpO2, Risk Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-5 p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <HeartPulse className="h-4 w-4 text-rose-500" />
                Real-Time Fleet Heart Rate Trend
              </h3>
              <p className="text-xs text-slate-500">Average MAX30102 pulse (bpm) across active beds</p>
            </div>
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              {connected ? '● LIVE' : 'SYNCING'}
            </span>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={vitalTrends}>
                <defs>
                  <linearGradient id="hrGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Area type="monotone" dataKey="heartRate" name="Avg HR (bpm)" stroke="#06B6D4" strokeWidth={2.2} fill="url(#hrGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-4 p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Wind className="h-4 w-4 text-teal-500" />
              SpO2 Oxygen Saturation Trend
            </h3>
            <p className="text-xs text-slate-500">Continuous blood oxygen saturation (%)</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={vitalTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                <YAxis domain={[88, 100]} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Line type="monotone" dataKey="spo2" name="Avg SpO2 (%)" stroke="#0D9488" strokeWidth={2.4} dot={{ r: 2.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-3 p-5">
          <div className="mb-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Risk Distribution</h3>
            <p className="text-xs text-slate-500">Patients by AI risk tier</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={riskDistribution} dataKey="value" nameKey="name" cx="50%" cy="46%" innerRadius={42} outerRadius={68} paddingAngle={3}>
                  {riskDistribution.map((entry: any) => (
                    <Cell key={entry.category} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Charts Row 2: Body Temperature, Blood Pressure, Department Admissions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-1">
            <Thermometer className="h-4 w-4 text-amber-500" />
            Body Temperature Trends (°C)
          </h3>
          <p className="text-xs text-slate-500 mb-3">MAX30205 fleet thermal profile</p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={vitalTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                <YAxis domain={[36, 39.5]} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Line type="monotone" dataKey="temperature" name="Temp (°C)" stroke="#F59E0B" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Blood Pressure Overview (mmHg)</h3>
          <p className="text-xs text-slate-500 mb-3">Systolic vs Diastolic telemetry averages</p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={vitalTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                <YAxis domain={[60, 175]} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line type="monotone" dataKey="systolicBp" name="Systolic" stroke="#1E40AF" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="diastolicBp" name="Diastolic" stroke="#06B6D4" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Department Admission Statistics</h3>
          <p className="text-xs text-slate-500 mb-3">Total vs High-Risk/Critical patients per unit</p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentAdmissions}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey="department" tick={{ fontSize: 9 }} interval={0} angle={-15} textAnchor="end" height={40} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="normal" name="Stable/Obs" stackId="a" fill="#0F294A" radius={[0, 0, 0, 0]} />
                <Bar dataKey="critical" name="High/Critical" stackId="a" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Live Patient Monitoring Overview + Recent Emergency Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Card className="xl:col-span-8 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Live Patient Monitoring Overview</h3>
              <p className="text-xs text-slate-500">Highest-priority patients streaming synthetic ESP32 vitals</p>
            </div>
            <Link to="/patients" className="text-xs font-semibold text-cyan-600 hover:underline flex items-center gap-1">
              View All {kpis.totalPatients} Patients <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Patient</th>
                  <th className="px-3 py-3 text-left">HR</th>
                  <th className="px-3 py-3 text-left">SpO2</th>
                  <th className="px-3 py-3 text-left">Temp</th>
                  <th className="px-3 py-3 text-left">BP</th>
                  <th className="px-3 py-3 text-left">Risk</th>
                  <th className="px-3 py-3 text-left">Device</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {livePatients.map((p: any) => {
                  const live = latestVitals[p.id];
                  const hr = live?.heartRate ?? p.currentHr;
                  const spo2 = live?.spo2 ?? p.currentSpo2;
                  const temp = live?.temperature ?? p.currentTemp;
                  const sysBp = live?.systolicBp ?? p.currentSysBp;
                  const diaBp = live?.diastolicBp ?? p.currentDiaBp;
                  const riskCat = live?.riskCategory ?? p.riskCategory;
                  const riskScore = live?.riskScore ?? p.riskScore;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => navigate(`/patients/${p.id}`)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{p.fullName}</p>
                        <p className="text-xs text-slate-500">{p.patientCode} · {p.department}</p>
                      </td>
                      <td className="px-3 py-3 font-mono font-semibold text-rose-600 dark:text-rose-400">{hr} bpm</td>
                      <td className="px-3 py-3 font-mono font-semibold text-teal-600 dark:text-teal-400">{spo2}%</td>
                      <td className="px-3 py-3 font-mono">{temp}°C</td>
                      <td className="px-3 py-3 font-mono">{sysBp}/{diaBp}</td>
                      <td className="px-3 py-3"><RiskBadge category={riskCat} score={riskScore} /></td>
                      <td className="px-3 py-3"><StatusBadge status={p.deviceConnectivity} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Recent Emergency Alerts */}
        <Card className="xl:col-span-4 flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Emergency Alerts</h3>
              <p className="text-xs text-slate-500">Local simulated alert centre</p>
            </div>
            <Link to="/alerts" className="text-xs font-semibold text-cyan-600 hover:underline">
              Open Centre
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1 overflow-y-auto max-h-[430px]">
            {recentAlerts.map((a: any) => (
              <div key={a.id} className="p-4 space-y-2 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/patients/${a.patient.id}`} className="text-xs font-bold text-slate-900 dark:text-white hover:text-cyan-600">
                    {a.title}
                  </Link>
                  <StatusBadge status={a.severity} />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{a.explanation}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-400">
                    {timeAgo(a.createdAt)} · {a.status}
                  </span>
                  {a.status === 'ACTIVE' && (
                    <Button size="sm" variant="secondary" onClick={() => void handleAckAlert(a.id)}>
                      Acknowledge
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Bottom Status Widgets: Sensor Connectivity, Cloud Sync, AI Summary, Recent Activities */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card onClick={() => navigate('/iot-simulator')} className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold flex items-center gap-2"><Cpu className="h-4 w-4 text-cyan-600" /> Sensor Connectivity</h4>
            <StatusBadge status={sensorSummary.simulatorRunning ? 'SIMULATED' : 'DISCONNECTED'} />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-2.5">
              <p className="text-slate-500">Online ESP32</p>
              <p className="text-lg font-bold text-emerald-600">{sensorSummary.online}/{sensorSummary.totalDevices}</p>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-2.5">
              <p className="text-slate-500">Offline Nodes</p>
              <p className="text-lg font-bold text-rose-600">{sensorSummary.offline}</p>
            </div>
          </div>
          <p className="text-xs text-slate-500">Cycle interval: {(sensorSummary.intervalMs / 1000).toFixed(1)}s · {sensorSummary.streaming} active streams</p>
        </Card>

        <Card onClick={() => navigate('/cloud-status')} className="p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold flex items-center gap-2"><Cloud className="h-4 w-4 text-navy-600 dark:text-cyan-400" /> Cloud Sync Status</h4>
            <span className="text-[11px] text-slate-400">{timeAgo(cloudSummary.lastSynchronization)}</span>
          </div>
          <div className="space-y-1.5">
            {cloudSummary.services.slice(0, 5).map((s: any) => (
              <div key={s.id} className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300 truncate pr-2">{s.name.split(' ')[0]} {s.name.split(' ')[1]}</span>
                <StatusBadge status={s.status} />
              </div>
            ))}
          </div>
        </Card>

        <Card onClick={() => navigate('/analytics')} className="p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold flex items-center gap-2"><Brain className="h-4 w-4 text-indigo-600" /> AI Analytics Summary</h4>
            <span className="text-xs font-bold text-indigo-600">{aiSummary.totalAnalyses} runs</span>
          </div>
          <div className="space-y-2">
            {aiSummary.recentAnalyses.slice(0, 3).map((an: any) => (
              <div key={an.id} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold truncate">{an.patient?.fullName}</span>
                  <RiskBadge category={an.riskCategory} score={an.riskScore} />
                </div>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">{an.primaryAbnormality}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-2.5">
          <h4 className="text-sm font-bold">Recent Patient &amp; System Activities</h4>
          <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
            {recentActivities.slice(0, 6).map((act: any) => (
              <div key={act.id} className="text-xs border-l-2 border-cyan-500 pl-2.5 py-0.5">
                <p className="font-semibold text-slate-800 dark:text-slate-200">{act.action.replace(/_/g, ' ')}</p>
                <p className="text-[11px] text-slate-500 line-clamp-1">{act.details}</p>
                <p className="text-[10px] text-slate-400">{timeAgo(act.createdAt)}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
