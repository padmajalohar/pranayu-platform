import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, Stethoscope, UserPlus, Users } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Button, Card, PageLoader, RiskBadge, SelectField, StatusBadge } from '../components/ui';

export const DoctorsPage: React.FC = () => {
  const { user } = useAuth();
  const { latestVitals, pushToast } = useSocket();
  const [doctors, setDoctors] = useState<any[]>([]);
  const [allPatients, setAllPatients] = useState<any[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [assignPatientId, setAssignPatientId] = useState('');
  const [assignDoctorId, setAssignDoctorId] = useState('');
  const [loading, setLoading] = useState(true);

  const canAssign = user?.role === 'ADMIN' || user?.role === 'DOCTOR';

  const loadData = async () => {
    setLoading(true);
    try {
      const [docRes, patRes] = await Promise.all([
        apiRequest('/doctors'),
        apiRequest('/patients?limit=100'),
      ]);
      setDoctors(docRes.doctors);
      setAllPatients(patRes.patients);
      if (!selectedDoctorId && docRes.doctors.length > 0) {
        const selfDoc = docRes.doctors.find((d: any) => d.id === user?.id);
        setSelectedDoctorId(selfDoc ? selfDoc.id : docRes.doctors[0].id);
      }
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed to load doctor portal', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const updateAvailability = async (doctorId: string, availability: string) => {
    try {
      await apiRequest(`/doctors/${doctorId}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ availability }),
      });
      pushToast({ type: 'success', title: `Availability updated to ${availability}` });
      void loadData();
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed to update status', message: err.message });
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignPatientId) return;
    try {
      await apiRequest('/doctors/assign-patient', {
        method: 'POST',
        body: JSON.stringify({ patientId: assignPatientId, doctorId: assignDoctorId || null }),
      });
      pushToast({ type: 'success', title: 'Doctor-patient assignment updated' });
      setAssignPatientId('');
      void loadData();
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Assignment failed', message: err.message });
    }
  };

  if (loading) return <PageLoader label="Loading PRANAYU Doctor Portal..." />;

  const selectedDoc = doctors.find((d) => d.id === selectedDoctorId) || doctors[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Stethoscope className="h-6 w-6 text-teal-600" /> Doctor Portal &amp; Care Assignments
          </h1>
          <p className="text-sm text-slate-500">
            {doctors.length} specialists · View assigned patient telemetry, manage availability &amp; care teams
          </p>
        </div>
      </div>

      {/* Doctor-Patient Assignment Bar */}
      {canAssign && (
        <Card className="p-4">
          <form onSubmit={handleAssign} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-5">
              <SelectField label="Select Patient to Reassign" value={assignPatientId} onChange={(e) => setAssignPatientId(e.target.value)}>
                <option value="">-- Choose Patient --</option>
                {allPatients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} ({p.patientCode}) — Currently: {p.assignedDoctor?.fullName || 'Unassigned'}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="md:col-span-5">
              <SelectField label="Assign to Specialist" value={assignDoctorId} onChange={(e) => setAssignDoctorId(e.target.value)}>
                <option value="">-- Unassigned --</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName} ({d.specialization})
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" className="w-full" disabled={!assignPatientId}>
                <UserPlus className="h-4 w-4" /> Assign
              </Button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Doctor Directory List */}
        <div className="lg:col-span-4 space-y-3">
          {doctors.map((doc) => (
            <Card
              key={doc.id}
              onClick={() => setSelectedDoctorId(doc.id)}
              className={`p-4 ${selectedDoc?.id === doc.id ? 'ring-2 ring-cyan-500 border-cyan-500' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-sm text-slate-900 dark:text-white">{doc.fullName}</p>
                  <p className="text-xs text-cyan-700 dark:text-cyan-400 font-medium">{doc.specialization}</p>
                  <p className="text-[11px] text-slate-500">{doc.doctorCode} · {doc.department}</p>
                </div>
                <StatusBadge status={doc.availability} />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 mt-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {doc.assignedPatients.length} patients</span>
                <span className="text-rose-600 font-semibold">{doc._count.assignedAlerts} open alerts</span>
              </div>
            </Card>
          ))}
        </div>

        {/* Selected Doctor Details & Assigned Patients */}
        {selectedDoc && (
          <div className="lg:col-span-8 space-y-4">
            <Card className="p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">{selectedDoc.fullName}</h2>
                  <p className="text-sm text-cyan-700 dark:text-cyan-400 font-medium">
                    {selectedDoc.specialization} · {selectedDoc.department} ({selectedDoc.doctorCode})
                  </p>
                  <div className="flex flex-wrap gap-4 text-xs text-slate-500 mt-2">
                    <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {selectedDoc.email}</span>
                    <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {selectedDoc.phone}</span>
                  </div>
                </div>
                {(user?.role === 'ADMIN' || user?.id === selectedDoc.id) && (
                  <div className="w-44">
                    <SelectField
                      label="Duty Availability"
                      value={selectedDoc.availability}
                      onChange={(e) => void updateAvailability(selectedDoc.id, e.target.value)}
                    >
                      <option value="AVAILABLE">Available</option>
                      <option value="ON_CALL">On Call</option>
                      <option value="BUSY">In Consultation / Busy</option>
                      <option value="OFF_DUTY">Off Duty</option>
                    </SelectField>
                  </div>
                )}
              </div>
            </Card>

            <Card className="overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-bold">Assigned Patients ({selectedDoc.assignedPatients.length})</h3>
              </div>
              {selectedDoc.assignedPatients.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-500">No patients currently assigned to this doctor.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedDoc.assignedPatients.map((p: any) => {
                    const live = latestVitals[p.id];
                    return (
                      <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <div>
                          <div className="flex items-center gap-2">
                            <Link to={`/patients/${p.id}`} className="font-bold text-sm hover:text-cyan-600">{p.fullName}</Link>
                            <RiskBadge category={live?.riskCategory ?? p.riskCategory} score={live?.riskScore ?? p.riskScore} />
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">{p.patientCode} · {p.age} yrs · {p.wardBed}</p>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="font-mono text-xs text-right">
                            <div>HR <strong>{live?.heartRate ?? p.currentHr}</strong> · SpO2 <strong>{live?.spo2 ?? p.currentSpo2}%</strong></div>
                            <div className="text-slate-500">BP {live?.systolicBp ?? p.currentSysBp}/{live?.diastolicBp ?? p.currentDiaBp} · {live?.temperature ?? p.currentTemp}°C</div>
                          </div>
                          <Link to={`/patients/${p.id}`}>
                            <Button size="sm" variant="secondary">Open Chart</Button>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};
