import React, { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { Button, InputField, Modal, SelectField } from './ui';

interface DoctorOption {
  id: string;
  fullName: string;
  department: string;
}

interface PatientFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  patient?: any | null;
}

export const PatientFormModal: React.FC<PatientFormModalProps> = ({ open, onClose, onSaved, patient }) => {
  const isEdit = Boolean(patient);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [departments, setDepartments] = useState<string[]>([
    'Cardiology',
    'Critical Care / ICU',
    'Pulmonology',
    'Neurology',
    'Internal Medicine',
    'Endocrinology',
    'Geriatrics',
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    fullName: '',
    age: '45',
    gender: 'Male',
    dateOfBirth: '1981-04-15',
    bloodGroup: 'B+',
    phone: '+91-98200-00000',
    email: '',
    address: '',
    emergencyContactName: '',
    emergencyContactRelation: 'Spouse',
    emergencyContactPhone: '+91-98200-00001',
    department: 'Cardiology',
    wardBed: 'Ward A - Bed 14',
    status: 'MONITORING',
    assignedDoctorId: '',
    medicalHistory: '',
    existingConditions: '',
    allergies: '',
    currentMedications: '',
    previousSurgeries: '',
    familyMedicalHistory: '',
    knownRiskFactors: '',
    baselineHr: '74',
    baselineSpo2: '98',
    baselineTemp: '36.8',
    baselineSysBp: '122',
    baselineDiaBp: '78',
    baselineRespRate: '16',
  });

  useEffect(() => {
    if (!open) return;
    apiRequest<{ doctors: DoctorOption[] }>('/doctors')
      .then((res) => setDoctors(res.doctors))
      .catch(() => {});
    apiRequest<{ departments: Array<{ name: string }> }>('/admin/departments')
      .then((res) => {
        if (res.departments.length > 0) setDepartments(res.departments.map((d) => d.name));
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (patient) {
      const toCsv = (v: unknown) => (Array.isArray(v) ? v.join(', ') : '');
      setForm({
        fullName: patient.fullName || '',
        age: String(patient.age ?? 45),
        gender: patient.gender || 'Male',
        dateOfBirth: patient.dateOfBirth || '1980-01-01',
        bloodGroup: patient.bloodGroup || 'O+',
        phone: patient.phone || '',
        email: patient.email || '',
        address: patient.address || '',
        emergencyContactName: patient.emergencyContactName || '',
        emergencyContactRelation: patient.emergencyContactRelation || 'Spouse',
        emergencyContactPhone: patient.emergencyContactPhone || '',
        department: patient.department || 'Internal Medicine',
        wardBed: patient.wardBed || 'Ward A - Bed 10',
        status: patient.status || 'MONITORING',
        assignedDoctorId: patient.assignedDoctorId || '',
        medicalHistory: patient.medicalHistory || '',
        existingConditions: toCsv(patient.existingConditions),
        allergies: toCsv(patient.allergies),
        currentMedications: toCsv(patient.currentMedications),
        previousSurgeries: toCsv(patient.previousSurgeries),
        familyMedicalHistory: patient.familyMedicalHistory || '',
        knownRiskFactors: toCsv(patient.knownRiskFactors),
        baselineHr: String(patient.baselineHr ?? 74),
        baselineSpo2: String(patient.baselineSpo2 ?? 98),
        baselineTemp: String(patient.baselineTemp ?? 36.8),
        baselineSysBp: String(patient.baselineSysBp ?? 120),
        baselineDiaBp: String(patient.baselineDiaBp ?? 78),
        baselineRespRate: String(patient.baselineRespRate ?? 16),
      });
    } else {
      setForm({
        fullName: '',
        age: '45',
        gender: 'Male',
        dateOfBirth: '1981-04-15',
        bloodGroup: 'B+',
        phone: '+91-98201-55001',
        email: '',
        address: 'Pune, Maharashtra',
        emergencyContactName: '',
        emergencyContactRelation: 'Spouse',
        emergencyContactPhone: '+91-98201-55002',
        department: 'Cardiology',
        wardBed: 'Ward A - Bed 14',
        status: 'MONITORING',
        assignedDoctorId: '',
        medicalHistory: '',
        existingConditions: '',
        allergies: 'None Known',
        currentMedications: '',
        previousSurgeries: 'None',
        familyMedicalHistory: '',
        knownRiskFactors: '',
        baselineHr: '74',
        baselineSpo2: '98',
        baselineTemp: '36.8',
        baselineSysBp: '122',
        baselineDiaBp: '78',
        baselineRespRate: '16',
      });
    }
    setError('');
  }, [patient, open]);

  const splitList = (str: string) =>
    str
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.fullName.trim().length < 2) {
      setError('Please enter patient full name.');
      return;
    }
    if (!form.email.includes('@')) {
      setError('Please enter a valid synthetic email address.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        age: Number(form.age),
        gender: form.gender,
        dateOfBirth: form.dateOfBirth,
        bloodGroup: form.bloodGroup,
        phone: form.phone,
        email: form.email.trim(),
        address: form.address,
        emergencyContactName: form.emergencyContactName,
        emergencyContactRelation: form.emergencyContactRelation,
        emergencyContactPhone: form.emergencyContactPhone,
        department: form.department,
        wardBed: form.wardBed,
        status: form.status,
        assignedDoctorId: form.assignedDoctorId || null,
        medicalHistory: form.medicalHistory,
        existingConditions: splitList(form.existingConditions),
        allergies: splitList(form.allergies),
        currentMedications: splitList(form.currentMedications),
        previousSurgeries: splitList(form.previousSurgeries),
        familyMedicalHistory: form.familyMedicalHistory,
        knownRiskFactors: splitList(form.knownRiskFactors),
        baselineHr: Number(form.baselineHr),
        baselineSpo2: Number(form.baselineSpo2),
        baselineTemp: Number(form.baselineTemp),
        baselineSysBp: Number(form.baselineSysBp),
        baselineDiaBp: Number(form.baselineDiaBp),
        baselineRespRate: Number(form.baselineRespRate),
      };

      if (isEdit) {
        await apiRequest(`/patients/${patient.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/patients', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save patient record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={isEdit ? `Edit Patient — ${patient?.fullName}` : 'Register New Synthetic Patient'}
      subtitle="All records created in PRANAYU DEMO / SIMULATION are synthetic and automatically paired with a virtual ESP32 sensor gateway."
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* Section 1: Personal Details */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 mb-3">
            1. Personal &amp; Contact Information
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <InputField label="Full Name *" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="e.g., Rohan Deshmukh" />
            <InputField label="Age *" type="number" min={0} max={120} required value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />
            <SelectField label="Gender *" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </SelectField>
            <InputField label="Date of Birth *" type="date" required value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
            <SelectField label="Blood Group *" value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}>
              {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </SelectField>
            <InputField label="Contact Number *" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <InputField label="Email Address *" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="patient@synthetic.pranayu.demo" />
            <div className="sm:col-span-2">
              <InputField label="Residential Address *" required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
          </div>
        </div>

        {/* Section 2: Emergency Contact & Admission */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 mb-3">
            2. Emergency Contact &amp; Hospital Assignment
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <InputField label="Emergency Contact Name *" required value={form.emergencyContactName} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} />
            <InputField label="Relationship *" required value={form.emergencyContactRelation} onChange={(e) => setForm({ ...form, emergencyContactRelation: e.target.value })} />
            <InputField label="Emergency Contact Phone *" required value={form.emergencyContactPhone} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} />
            <SelectField label="Department *" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </SelectField>
            <InputField label="Ward / Bed *" required value={form.wardBed} onChange={(e) => setForm({ ...form, wardBed: e.target.value })} />
            <SelectField label="Assigned Doctor" value={form.assignedDoctorId} onChange={(e) => setForm({ ...form, assignedDoctorId: e.target.value })}>
              <option value="">-- Unassigned --</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>{d.fullName} ({d.department})</option>
              ))}
            </SelectField>
            <SelectField label="Patient Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="NORMAL">Normal</option>
              <option value="MONITORING">Monitoring</option>
              <option value="WARNING">Warning</option>
              <option value="CRITICAL">Critical</option>
              <option value="DISCHARGED">Discharged</option>
            </SelectField>
          </div>
        </div>

        {/* Section 3: Medical History */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 mb-3">
            3. Medical Profile (Comma-Separated Lists)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <InputField label="Existing Conditions" value={form.existingConditions} onChange={(e) => setForm({ ...form, existingConditions: e.target.value })} placeholder="Hypertension, Type 2 Diabetes" />
            <InputField label="Allergies" value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} placeholder="Penicillin, Dust" />
            <InputField label="Current Medications" value={form.currentMedications} onChange={(e) => setForm({ ...form, currentMedications: e.target.value })} placeholder="Amlodipine 5mg OD, Metformin 500mg" />
            <InputField label="Previous Surgeries" value={form.previousSurgeries} onChange={(e) => setForm({ ...form, previousSurgeries: e.target.value })} placeholder="Appendectomy (2015)" />
            <InputField label="Family Medical History" value={form.familyMedicalHistory} onChange={(e) => setForm({ ...form, familyMedicalHistory: e.target.value })} placeholder="Father had CVD" />
            <InputField label="Known Risk Factors" value={form.knownRiskFactors} onChange={(e) => setForm({ ...form, knownRiskFactors: e.target.value })} placeholder="Hypertension, Age > 60" />
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Clinical Summary / Medical History</label>
              <textarea
                rows={2}
                value={form.medicalHistory}
                onChange={(e) => setForm({ ...form, medicalHistory: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:border-cyan-500 focus:outline-none"
                placeholder="Reason for admission, telemetry observation notes..."
              />
            </div>
          </div>
        </div>

        {/* Section 4: Personalized AI Baseline Vitals */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 mb-3">
            4. Personalized Baseline Vitals (Used by AI Anomaly Engine)
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <InputField label="HR (bpm)" type="number" value={form.baselineHr} onChange={(e) => setForm({ ...form, baselineHr: e.target.value })} />
            <InputField label="SpO2 (%)" type="number" step="0.1" value={form.baselineSpo2} onChange={(e) => setForm({ ...form, baselineSpo2: e.target.value })} />
            <InputField label="Temp (°C)" type="number" step="0.1" value={form.baselineTemp} onChange={(e) => setForm({ ...form, baselineTemp: e.target.value })} />
            <InputField label="Sys BP" type="number" value={form.baselineSysBp} onChange={(e) => setForm({ ...form, baselineSysBp: e.target.value })} />
            <InputField label="Dia BP" type="number" value={form.baselineDiaBp} onChange={(e) => setForm({ ...form, baselineDiaBp: e.target.value })} />
            <InputField label="Resp (/m)" type="number" value={form.baselineRespRate} onChange={(e) => setForm({ ...form, baselineRespRate: e.target.value })} />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEdit ? 'Save Patient Changes' : 'Register Patient & Activate ESP32'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
