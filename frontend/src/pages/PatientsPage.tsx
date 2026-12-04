import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Download,
  Edit2,
  Eye,
  Filter,
  Plus,
  Search,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { apiRequest, downloadFile, formatIndianDate, timeAgo } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Button, Card, Modal, PageLoader, RiskBadge, SelectField, StatusBadge } from '../components/ui';
import { PatientFormModal } from '../components/PatientFormModal';

export const PatientsPage: React.FC = () => {
  const { user } = useAuth();
  const { latestVitals, pushToast } = useSocket();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [patients, setPatients] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);

  // Filters initialized from query string so Dashboard KPI clicks work seamlessly!
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [riskCategory, setRiskCategory] = useState(searchParams.get('riskCategory') || 'ALL');
  const [status, setStatus] = useState(searchParams.get('status') || 'ALL');
  const [department, setDepartment] = useState(searchParams.get('department') || 'ALL');
  const [doctorId, setDoctorId] = useState(searchParams.get('doctorId') || 'ALL');
  const [connectivity, setConnectivity] = useState(searchParams.get('connectivity') || 'ALL');
  const [ageGroup, setAgeGroup] = useState(searchParams.get('ageGroup') || 'ALL');
  const [sortBy, setSortBy] = useState('riskScore');
  const [sortOrder, setSortOrder] = useState('desc');

  const [formOpen, setFormOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<any | null>(null);
  const [deletingPatient, setDeletingPatient] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canManage = user?.role === 'ADMIN' || user?.role === 'DOCTOR' || user?.role === 'NURSE';
  const canDelete = user?.role === 'ADMIN' || user?.role === 'DOCTOR';

  const loadPatients = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '12',
        sortBy,
        sortOrder,
        ...(search ? { search } : {}),
        ...(riskCategory !== 'ALL' ? { riskCategory } : {}),
        ...(status !== 'ALL' ? { status } : {}),
        ...(department !== 'ALL' ? { department } : {}),
        ...(doctorId !== 'ALL' ? { doctorId } : {}),
        ...(connectivity !== 'ALL' ? { connectivity } : {}),
        ...(ageGroup !== 'ALL' ? { ageGroup } : {}),
      });
      const res = await apiRequest(`/patients?${qs.toString()}`);
      setPatients(res.patients);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed to load patients', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    apiRequest<{ doctors: any[] }>('/doctors').then((r) => setDoctors(r.doctors)).catch(() => {});
    apiRequest<{ departments: any[] }>('/admin/departments')
      .then((r) => setDepartments(r.departments.map((d) => d.name)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    void loadPatients();
  }, [page, riskCategory, status, department, doctorId, connectivity, ageGroup, sortBy, sortOrder]);

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      void loadPatients();
    }, 260);
    return () => clearTimeout(t);
  }, [search]);

  const handleResetFilters = () => {
    setSearch('');
    setRiskCategory('ALL');
    setStatus('ALL');
    setDepartment('ALL');
    setDoctorId('ALL');
    setConnectivity('ALL');
    setAgeGroup('ALL');
    setPage(1);
    setSearchParams({});
  };

  const handleDelete = async () => {
    if (!deletingPatient) return;
    setDeleting(true);
    try {
      await apiRequest(`/patients/${deletingPatient.id}`, { method: 'DELETE' });
      pushToast({ type: 'success', title: 'Patient record deleted', message: deletingPatient.fullName });
      setDeletingPatient(null);
      void loadPatients();
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Delete failed', message: err.message });
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      await downloadFile('/patients/export/csv', 'pranayu-patients-synthetic.csv');
      pushToast({ type: 'success', title: 'Patient CSV exported' });
    } catch (err: any) {
      pushToast({ type: 'error', title: 'CSV export failed', message: err.message });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Patient Management System</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Showing {patients.length} of {total} synthetic patient profiles · Real-time ESP32 monitoring linked
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canManage && (
            <>
              <Button variant="secondary" size="sm" onClick={() => void handleExportCsv()}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setEditingPatient(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Register Patient
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, PRN ID, condition, doctor..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-sm focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <SelectField value={riskCategory} onChange={(e) => { setRiskCategory(e.target.value); setPage(1); }}>
              <option value="ALL">All Risk Tiers</option>
              <option value="RED">Critical (Red)</option>
              <option value="ORANGE">High Risk (Orange)</option>
              <option value="YELLOW">Observation (Yellow)</option>
              <option value="GREEN">Normal (Green)</option>
            </SelectField>
          </div>

          <div className="md:col-span-2">
            <SelectField value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="ALL">All Statuses</option>
              <option value="CRITICAL">Critical</option>
              <option value="WARNING">Warning</option>
              <option value="MONITORING">Monitoring</option>
              <option value="NORMAL">Normal</option>
              <option value="DISCHARGED">Discharged</option>
            </SelectField>
          </div>

          <div className="md:col-span-2">
            <SelectField value={department} onChange={(e) => { setDepartment(e.target.value); setPage(1); }}>
              <option value="ALL">All Departments</option>
              {departments.map((d) => <option key={d} value={d}>{d}</option>)}
            </SelectField>
          </div>

          <div className="md:col-span-2">
            <SelectField value={connectivity} onChange={(e) => { setConnectivity(e.target.value); setPage(1); }}>
              <option value="ALL">All Sensors</option>
              <option value="ONLINE">Online ESP32</option>
              <option value="OFFLINE">Offline / Disconnected</option>
            </SelectField>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
              <Filter className="h-3.5 w-3.5" /> Extra Filters:
            </span>
            <select
              value={doctorId}
              onChange={(e) => { setDoctorId(e.target.value); setPage(1); }}
              className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs"
            >
              <option value="ALL">All Doctors</option>
              {doctors.map((d) => <option key={d.id} value={d.id}>{d.fullName}</option>)}
            </select>
            <select
              value={ageGroup}
              onChange={(e) => { setAgeGroup(e.target.value); setPage(1); }}
              className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs"
            >
              <option value="ALL">All Ages</option>
              <option value="0-30">0–30 yrs</option>
              <option value="31-50">31–50 yrs</option>
              <option value="51-70">51–70 yrs</option>
              <option value="70+">70+ yrs</option>
            </select>
            <select
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [f, o] = e.target.value.split(':');
                setSortBy(f);
                setSortOrder(o);
              }}
              className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs"
            >
              <option value="riskScore:desc">Sort: Highest Risk</option>
              <option value="healthScore:asc">Sort: Lowest Health Score</option>
              <option value="fullName:asc">Sort: Name (A–Z)</option>
              <option value="age:desc">Sort: Age (Oldest)</option>
              <option value="admissionDate:desc">Sort: Recently Admitted</option>
            </select>
          </div>
          <Button variant="ghost" size="sm" onClick={handleResetFilters}>
            Reset Filters
          </Button>
        </div>
      </Card>

      {/* Patient Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <PageLoader label="Fetching synthetic patient records..." />
        ) : patients.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            <p className="text-sm font-semibold">No patients match your current filters.</p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={handleResetFilters}>
              Clear Filters
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Patient &amp; ID</th>
                  <th className="px-3 py-3 text-left">Department / Doctor</th>
                  <th className="px-3 py-3 text-left">Live Vitals (Simulated)</th>
                  <th className="px-3 py-3 text-left">Status &amp; Risk</th>
                  <th className="px-3 py-3 text-left">Sensor</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {patients.map((p) => {
                  const live = latestVitals[p.id];
                  const hr = live?.heartRate ?? p.currentHr;
                  const spo2 = live?.spo2 ?? p.currentSpo2;
                  const temp = live?.temperature ?? p.currentTemp;
                  const sysBp = live?.systolicBp ?? p.currentSysBp;
                  const diaBp = live?.diastolicBp ?? p.currentDiaBp;
                  const riskCat = live?.riskCategory ?? p.riskCategory;
                  const riskScore = live?.riskScore ?? p.riskScore;
                  const statusVal = live?.status ?? p.status;

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3.5">
                        <button onClick={() => navigate(`/patients/${p.id}`)} className="text-left group">
                          <div className="flex items-center gap-2.5">
                            <div className="h-9 w-9 rounded-full bg-navy-100 dark:bg-navy-800 text-navy-800 dark:text-cyan-300 font-bold text-xs flex items-center justify-center shrink-0">
                              {p.fullName.split(' ').map((n: string) => n[0]).slice(0, 2).join('')}
                            </div>
                            <div>
                              <p className="font-bold text-slate-900 dark:text-white group-hover:text-cyan-600">{p.fullName}</p>
                              <p className="text-xs text-slate-500">
                                {p.patientCode} · {p.age}y {p.gender} · {p.bloodGroup}
                              </p>
                            </div>
                          </div>
                        </button>
                      </td>
                      <td className="px-3 py-3.5">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{p.department}</p>
                        <p className="text-xs text-slate-500">{p.assignedDoctor?.fullName || 'Unassigned'}</p>
                        <p className="text-[11px] text-slate-400">Admitted {formatIndianDate(p.admissionDate)}</p>
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs">
                          <span className="font-semibold text-rose-600 dark:text-rose-400">HR {hr}</span>
                          <span className="font-semibold text-teal-600 dark:text-teal-400">SpO2 {spo2}%</span>
                          <span>{temp}°C</span>
                          <span>BP {sysBp}/{diaBp}</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">Updated {timeAgo(live?.recordedAt || p.lastSensorUpdate)}</p>
                      </td>
                      <td className="px-3 py-3.5 space-y-1">
                        <div><RiskBadge category={riskCat} score={riskScore} /></div>
                        <div><StatusBadge status={statusVal} /></div>
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-1.5 text-xs">
                          {p.deviceConnectivity === 'ONLINE' ? (
                            <Wifi className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <WifiOff className="h-3.5 w-3.5 text-rose-500" />
                          )}
                          <span className="font-mono text-xs">{p.device?.deviceCode || '—'}</span>
                        </div>
                        {p.device && (
                          <p className="text-[11px] text-slate-400">Batt {live?.batteryLevel ?? p.device.batteryLevel}%</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button size="sm" variant="secondary" onClick={() => navigate(`/patients/${p.id}`)}>
                            <Eye className="h-3.5 w-3.5" /> View
                          </Button>
                          {canManage && (
                            <button
                              title="Edit Patient"
                              onClick={() => {
                                setEditingPatient(p);
                                setFormOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-cyan-600"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              title="Delete Patient"
                              onClick={() => setDeletingPatient(p)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 px-4 py-3 text-xs">
            <span className="text-slate-500">
              Page {page} of {totalPages} ({total} patients)
            </span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Register / Edit Patient Modal */}
      <PatientFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        patient={editingPatient}
        onSaved={() => {
          pushToast({
            type: 'success',
            title: editingPatient ? 'Patient profile updated' : 'Synthetic patient registered & ESP32 linked',
          });
          void loadPatients();
        }}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingPatient)}
        onClose={() => setDeletingPatient(null)}
        size="md"
        title="Confirm Patient Deletion"
        subtitle="This permanently removes the synthetic patient profile and linked telemetry history."
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Are you sure you want to delete <strong>{deletingPatient?.fullName}</strong> ({deletingPatient?.patientCode})?
        </p>
        <div className="flex justify-end gap-2 mt-6">
          <Button variant="secondary" onClick={() => setDeletingPatient(null)}>Cancel</Button>
          <Button variant="danger" loading={deleting} onClick={() => void handleDelete()}>
            Delete Permanently
          </Button>
        </div>
      </Modal>
    </div>
  );
};
