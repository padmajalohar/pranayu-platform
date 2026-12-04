import React, { useEffect, useState } from 'react';
import { Building2, ClipboardList, Plus, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { apiRequest, formatIndianDateTime } from '../lib/api';
import { useSocket } from '../context/SocketContext';
import { Button, Card, InputField, PageLoader, SelectField, StatusBadge } from '../components/ui';

export const AdminPage: React.FC = () => {
  const { pushToast } = useSocket();
  const [tab, setTab] = useState<'users' | 'departments' | 'audit'>('users');
  const [users, setUsers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [newUser, setNewUser] = useState({
    fullName: '',
    email: '',
    password: 'User@123',
    role: 'DOCTOR',
    department: 'Cardiology',
    specialization: '',
    phone: '+91-98201-99001',
  });
  const [newDept, setNewDept] = useState({
    name: '',
    code: '',
    floor: 'Floor 2 - West Wing',
    headDoctor: '',
    bedCapacity: '20',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [uRes, dRes, aRes] = await Promise.all([
        apiRequest('/admin/users'),
        apiRequest('/admin/departments'),
        apiRequest(`/admin/audit-logs?page=${auditPage}&limit=20`),
      ]);
      setUsers(uRes.users);
      setDepartments(dRes.departments);
      setAuditLogs(aRes.logs);
      setAuditTotalPages(aRes.totalPages);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Admin load failed', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [auditPage]);

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/admin/users', { method: 'POST', body: JSON.stringify(newUser) });
      pushToast({ type: 'success', title: `Registered ${newUser.role} account`, message: newUser.fullName });
      setNewUser({ fullName: '', email: '', password: 'User@123', role: 'DOCTOR', department: 'Cardiology', specialization: '', phone: '+91-98201-99001' });
      void loadAll();
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Could not register user', message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleUserActive = async (id: string, isActive: boolean) => {
    try {
      await apiRequest(`/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive }) });
      pushToast({ type: 'info', title: `Account ${isActive ? 'activated' : 'deactivated'}` });
      void loadAll();
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Update failed', message: err.message });
    }
  };

  const createDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/admin/departments', {
        method: 'POST',
        body: JSON.stringify({ ...newDept, bedCapacity: Number(newDept.bedCapacity) }),
      });
      pushToast({ type: 'success', title: 'Department added', message: newDept.name });
      setNewDept({ name: '', code: '', floor: 'Floor 2 - West Wing', headDoctor: '', bedCapacity: '20', description: '' });
      void loadAll();
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed to create department', message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <PageLoader label="Loading PRANAYU Admin Portal..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-indigo-600" /> Hospital Administrator Portal
        </h1>
        <p className="text-sm text-slate-500">
          Manage doctors, clinical staff, hospital departments, access control &amp; system audit logs
        </p>
      </div>

      <div className="flex gap-2">
        <Button variant={tab === 'users' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('users')}>
          <Users className="h-4 w-4" /> Users &amp; Doctors ({users.length})
        </Button>
        <Button variant={tab === 'departments' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('departments')}>
          <Building2 className="h-4 w-4" /> Departments ({departments.length})
        </Button>
        <Button variant={tab === 'audit' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('audit')}>
          <ClipboardList className="h-4 w-4" /> Audit Logs
        </Button>
      </div>

      {/* USERS TAB */}
      {tab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-4 p-5 h-fit">
            <h3 className="text-sm font-bold flex items-center gap-2 mb-3"><UserPlus className="h-4 w-4 text-cyan-600" /> Register Doctor / Staff Account</h3>
            <form onSubmit={createUser} className="space-y-3">
              <InputField label="Full Name *" required value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} placeholder="Dr. Arvind Mehta" />
              <InputField label="Email Address *" type="email" required value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} placeholder="arvind.mehta@pranayu.demo" />
              <InputField label="Initial Password *" required value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
              <div className="grid grid-cols-2 gap-2.5">
                <SelectField label="Role" value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
                  <option value="DOCTOR">Doctor</option>
                  <option value="NURSE">Nurse</option>
                  <option value="ADMIN">Administrator</option>
                  <option value="PATIENT">Patient</option>
                </SelectField>
                <InputField label="Department" value={newUser.department} onChange={(e) => setNewUser({ ...newUser, department: e.target.value })} />
              </div>
              <InputField label="Specialization" value={newUser.specialization} onChange={(e) => setNewUser({ ...newUser, specialization: e.target.value })} placeholder="Cardiology / ICU" />
              <InputField label="Contact Phone" value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} />
              <Button type="submit" className="w-full" loading={submitting}>Register Account</Button>
            </form>
          </Card>

          <Card className="lg:col-span-8 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 text-left">User</th>
                    <th className="px-3 py-3 text-left">Role &amp; Dept</th>
                    <th className="px-3 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900 dark:text-white">{u.fullName}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <span className="font-bold text-navy-800 dark:text-cyan-300">{u.role}</span> · {u.department || '—'}
                        {u.doctorCode && <p className="text-slate-400">{u.doctorCode} · {u._count.assignedPatients} patients</p>}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={u.isActive ? 'ONLINE' : 'OFFLINE'} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button size="sm" variant="secondary" onClick={() => void toggleUserActive(u.id, !u.isActive)}>
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* DEPARTMENTS TAB */}
      {tab === 'departments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-4 p-5 h-fit">
            <h3 className="text-sm font-bold flex items-center gap-2 mb-3"><Plus className="h-4 w-4" /> Add Hospital Department</h3>
            <form onSubmit={createDept} className="space-y-3">
              <InputField label="Department Name *" required value={newDept.name} onChange={(e) => setNewDept({ ...newDept, name: e.target.value })} placeholder="e.g., Oncology Telemetry" />
              <div className="grid grid-cols-2 gap-2.5">
                <InputField label="Code *" required value={newDept.code} onChange={(e) => setNewDept({ ...newDept, code: e.target.value })} placeholder="ONCO" />
                <InputField label="Bed Capacity" type="number" value={newDept.bedCapacity} onChange={(e) => setNewDept({ ...newDept, bedCapacity: e.target.value })} />
              </div>
              <InputField label="Floor / Wing *" required value={newDept.floor} onChange={(e) => setNewDept({ ...newDept, floor: e.target.value })} />
              <InputField label="Head of Department" value={newDept.headDoctor} onChange={(e) => setNewDept({ ...newDept, headDoctor: e.target.value })} />
              <InputField label="Description" value={newDept.description} onChange={(e) => setNewDept({ ...newDept, description: e.target.value })} />
              <Button type="submit" className="w-full" loading={submitting}>Create Department</Button>
            </form>
          </Card>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {departments.map((d) => (
              <Card key={d.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm">{d.name}</h4>
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-navy-50 dark:bg-navy-900 text-navy-700 dark:text-cyan-300">{d.code}</span>
                </div>
                <p className="text-xs text-slate-500">{d.floor} · Head: {d.headDoctor || 'TBD'}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400">{d.description}</p>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span>Occupied: <strong>{d.occupiedBeds}/{d.bedCapacity}</strong> beds</span>
                  <span className="text-rose-600 font-semibold">{d.criticalCount} Critical</span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* AUDIT LOGS TAB */}
      {tab === 'audit' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Timestamp (IST)</th>
                  <th className="px-3 py-3 text-left">Actor</th>
                  <th className="px-3 py-3 text-left">Action</th>
                  <th className="px-3 py-3 text-left">Entity</th>
                  <th className="px-4 py-3 text-left">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">{formatIndianDateTime(log.createdAt)}</td>
                    <td className="px-3 py-2.5">
                      <span className="font-semibold">{log.userEmail}</span>
                      <span className="ml-1 text-[10px] text-slate-400">({log.userRole})</span>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-navy-800 dark:text-cyan-300">{log.action}</td>
                    <td className="px-3 py-2.5">{log.entityType}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 text-xs">
            <span>Page {auditPage} of {auditTotalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={auditPage <= 1} onClick={() => setAuditPage((p) => p - 1)}>Prev</Button>
              <Button size="sm" variant="secondary" disabled={auditPage >= auditTotalPages} onClick={() => setAuditPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};
