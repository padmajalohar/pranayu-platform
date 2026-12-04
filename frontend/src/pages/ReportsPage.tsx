import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileSpreadsheet, FileText, Plus, Printer } from 'lucide-react';
import { apiRequest, downloadFile, formatIndianDate, formatIndianDateTime } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Button, Card, PageLoader, SelectField } from '../components/ui';

const REPORT_TYPES = [
  { value: 'PATIENT_HEALTH_SUMMARY', label: 'Patient Health Summary' },
  { value: 'DAILY_VITALS', label: 'Daily Vital Signs Report' },
  { value: 'WEEKLY_TRENDS', label: 'Weekly Health Trends' },
  { value: 'MONTHLY_REPORT', label: 'Monthly Health Report' },
  { value: 'AI_ANALYSIS', label: 'MEDNEXUS AI Analysis Report' },
  { value: 'EMERGENCY_INCIDENT', label: 'Emergency Incident Report' },
  { value: 'DOCTOR_CONSULTATION', label: 'Doctor Consultation Report' },
];

export const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useSocket();
  const [reports, setReports] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const [patientId, setPatientId] = useState('');
  const [reportType, setReportType] = useState('PATIENT_HEALTH_SUMMARY');
  const [periodDays, setPeriodDays] = useState('7');

  const isClinician = user?.role !== 'PATIENT';

  const loadData = async () => {
    setLoading(true);
    try {
      const [repRes, patRes] = await Promise.all([
        apiRequest('/reports'),
        isClinician ? apiRequest('/patients?limit=100') : Promise.resolve({ patients: [] }),
      ]);
      setReports(repRes.reports || []);
      setPatients(patRes.patients || []);
      if (!patientId && patRes.patients?.length > 0) {
        setPatientId(patRes.patients[0].id);
      }
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed to load reports', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) return;
    setGenerating(true);
    try {
      const res = await apiRequest('/reports/generate', {
        method: 'POST',
        body: JSON.stringify({ patientId, reportType, periodDays: Number(periodDays) }),
      });
      pushToast({ type: 'success', title: 'Branded medical report ready', message: res.report.title });
      void loadData();
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Report generation failed', message: err.message });
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPdf = async (rep: any) => {
    try {
      await downloadFile(`/reports/${rep.id}/pdf`, `PRANAYU_${rep.patient.patientCode}_${rep.reportType}.pdf`);
      pushToast({ type: 'success', title: 'PDF Report downloaded' });
    } catch (err: any) {
      pushToast({ type: 'error', title: 'PDF download failed', message: err.message });
    }
  };

  const handleDownloadCsv = async (rep: any) => {
    try {
      await downloadFile(`/reports/${rep.id}/csv`, `PRANAYU_${rep.patient.patientCode}_vitals.csv`);
      pushToast({ type: 'success', title: 'CSV telemetry exported' });
    } catch (err: any) {
      pushToast({ type: 'error', title: 'CSV download failed', message: err.message });
    }
  };

  if (loading) return <PageLoader label="Loading medical documentation archive..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="h-6 w-6 text-navy-700 dark:text-cyan-400" /> Medical Reports &amp; Documentation
          </h1>
          <p className="text-sm text-slate-500">
            Generate branded PRANAYU / MEDNEXUS AI PDF &amp; CSV reports with synthetic telemetry disclaimers
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Print Summary View
        </Button>
      </div>

      {isClinician && (
        <Card className="p-5">
          <h3 className="text-sm font-bold mb-3">Generate New Clinical Report</h3>
          <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <SelectField label="Select Patient" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} ({p.patientCode}) — {p.department}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="md:col-span-4">
              <SelectField label="Report Category" value={reportType} onChange={(e) => setReportType(e.target.value)}>
                {REPORT_TYPES.map((rt) => (
                  <option key={rt.value} value={rt.value}>{rt.label}</option>
                ))}
              </SelectField>
            </div>
            <div className="md:col-span-2">
              <SelectField label="Period" value={periodDays} onChange={(e) => setPeriodDays(e.target.value)}>
                <option value="1">Last 24 Hours</option>
                <option value="7">Last 7 Days</option>
                <option value="30">Last 30 Days</option>
              </SelectField>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" className="w-full" loading={generating}>
                <Plus className="h-4 w-4" /> Generate
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold">Generated Report History ({reports.length})</h3>
          <span className="text-xs text-amber-600 font-semibold">All measurements labeled SIMULATED</span>
        </div>
        {reports.length === 0 ? (
          <p className="p-10 text-center text-xs text-slate-500">No reports generated yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Report Title</th>
                  <th className="px-3 py-3 text-left">Patient</th>
                  <th className="px-3 py-3 text-left">Period</th>
                  <th className="px-3 py-3 text-left">Generated By</th>
                  <th className="px-4 py-3 text-right">Downloads</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {reports.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900 dark:text-white">{r.title}</p>
                      <p className="text-xs text-slate-500">{r.reportType.replace(/_/g, ' ')}</p>
                    </td>
                    <td className="px-3 py-3">
                      <Link to={`/patients/${r.patient.id}`} className="font-semibold text-cyan-700 dark:text-cyan-400 hover:underline">
                        {r.patient.fullName}
                      </Link>
                      <p className="text-xs text-slate-500">{r.patient.patientCode} · {r.patient.department}</p>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {formatIndianDate(r.periodStart)} → {formatIndianDate(r.periodEnd)}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <p className="font-medium">{r.generatedBy}</p>
                      <p className="text-slate-400">{formatIndianDateTime(r.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button size="sm" onClick={() => void handleDownloadPdf(r)}>
                          <Download className="h-3.5 w-3.5" /> PDF
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => void handleDownloadCsv(r)}>
                          <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
