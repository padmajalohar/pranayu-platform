import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCircle2,
  Search,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { clsx } from 'clsx';
import { apiRequest, formatIndianDateTime, timeAgo } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Button, Card, Modal, PageLoader, SelectField, StatusBadge } from '../components/ui';

export const AlertsPage: React.FC = () => {
  const { user } = useAuth();
  const { soundEnabled, toggleSound, browserNotifEnabled, requestBrowserNotif, recentLiveAlerts, pushToast } = useSocket();
  const [searchParams] = useSearchParams();

  const [alerts, setAlerts] = useState<any[]>([]);
  const [counts, setCounts] = useState<any>({ total: 0, active: 0, escalated: 0, acknowledged: 0, resolved: 0, critical: 0 });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [todayOnly, setTodayOnly] = useState(searchParams.get('today') === 'true');
  const [search, setSearch] = useState('');

  const [resolvingAlert, setResolvingAlert] = useState<any | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('Clinician reviewed vitals and verified patient stability.');

  const isClinician = user?.role !== 'PATIENT';

  const loadAlerts = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        status: statusFilter,
        severity: severityFilter,
        alertType: typeFilter,
        ...(todayOnly ? { today: 'true' } : {}),
        ...(search ? { search } : {}),
      });
      const res = await apiRequest(`/alerts?${qs.toString()}`);
      setAlerts(res.alerts);
      setCounts(res.counts);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed to load alerts', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAlerts();
  }, [statusFilter, severityFilter, typeFilter, todayOnly, recentLiveAlerts.length]);

  const act = async (id: string, action: 'acknowledge' | 'escalate' | 'resolve', notes?: string) => {
    try {
      await apiRequest(`/alerts/${id}/${action}`, {
        method: 'PATCH',
        body: notes ? JSON.stringify({ resolutionNotes: notes }) : undefined,
      });
      pushToast({ type: 'success', title: `Alert ${action}d` });
      setResolvingAlert(null);
      void loadAlerts();
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Action failed', message: err.message });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-rose-600" /> Emergency Alert Centre
          </h1>
          <p className="text-sm text-slate-500">
            Real-time simulated clinical alerts · Local browser notifications &amp; audio chimes only (no external SMS/email sent)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant={soundEnabled ? 'primary' : 'secondary'} onClick={toggleSound}>
            {soundEnabled ? <><Volume2 className="h-4 w-4" /> Alert Sound ON</> : <><VolumeX className="h-4 w-4" /> Sound Muted</>}
          </Button>
          <Button size="sm" variant={browserNotifEnabled ? 'teal' : 'secondary'} onClick={() => void requestBrowserNotif()}>
            {browserNotifEnabled ? <><BellRing className="h-4 w-4" /> Browser Alerts ON</> : <><Bell className="h-4 w-4" /> Enable Browser Alerts</>}
          </Button>
        </div>
      </div>

      {/* Severity Hierarchy Summary */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card className="p-3.5 border-l-4 border-l-rose-600">
          <p className="text-xs text-slate-500">Open Critical</p>
          <p className="text-2xl font-extrabold text-rose-600">{counts.critical}</p>
        </Card>
        <Card className="p-3.5 border-l-4 border-l-orange-500">
          <p className="text-xs text-slate-500">Active</p>
          <p className="text-2xl font-extrabold text-orange-600">{counts.active}</p>
        </Card>
        <Card className="p-3.5 border-l-4 border-l-purple-600">
          <p className="text-xs text-slate-500">Escalated</p>
          <p className="text-2xl font-extrabold text-purple-600">{counts.escalated}</p>
        </Card>
        <Card className="p-3.5 border-l-4 border-l-amber-500">
          <p className="text-xs text-slate-500">Acknowledged</p>
          <p className="text-2xl font-extrabold text-amber-600">{counts.acknowledged}</p>
        </Card>
        <Card className="p-3.5 border-l-4 border-l-emerald-500">
          <p className="text-xs text-slate-500">Resolved</p>
          <p className="text-2xl font-extrabold text-emerald-600">{counts.resolved}</p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void loadAlerts()}
            placeholder="Search alert or patient..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <SelectField value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="ESCALATED">Escalated</option>
          <option value="ACKNOWLEDGED">Acknowledged</option>
          <option value="RESOLVED">Resolved</option>
        </SelectField>
        <SelectField value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}>
          <option value="ALL">All Severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </SelectField>
        <SelectField value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="ALL">All Alert Types</option>
          <option value="CRITICAL_HEART_RATE">Critical Heart Rate</option>
          <option value="LOW_SPO2">Low SpO2</option>
          <option value="HIGH_TEMPERATURE">High Temperature</option>
          <option value="ABNORMAL_BP">Abnormal BP</option>
          <option value="FALL_DETECTED">Fall Detected</option>
          <option value="SENSOR_DISCONNECTED">Sensor Disconnected</option>
          <option value="MULTIPLE_ABNORMALITIES">Multiple Abnormalities</option>
        </SelectField>
        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" checked={todayOnly} onChange={(e) => setTodayOnly(e.target.checked)} className="rounded" />
          Generated Today Only
        </label>
      </Card>

      {/* Alerts List */}
      {loading ? (
        <PageLoader label="Loading alert queue..." />
      ) : alerts.length === 0 ? (
        <Card className="p-12 text-center text-slate-500">
          <CheckCircle2 className="h-8 w-8 mx-auto text-emerald-500 mb-2" />
          <p className="text-sm font-semibold">No alerts matching your selected filters.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {alerts.map((a) => (
            <Card
              key={a.id}
              className={clsx('p-4 border-l-4', {
                'border-l-rose-600 bg-rose-50/30 dark:bg-rose-950/15': a.severity === 'CRITICAL' && a.status !== 'RESOLVED',
                'border-l-orange-500': a.severity === 'HIGH' && a.status !== 'RESOLVED',
                'border-l-amber-400': a.severity === 'MEDIUM' && a.status !== 'RESOLVED',
                'border-l-emerald-500 opacity-80': a.status === 'RESOLVED',
              })}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertTriangle className={clsx('h-4 w-4', a.severity === 'CRITICAL' ? 'text-rose-600' : 'text-orange-500')} />
                    <StatusBadge status={a.severity} />
                    <StatusBadge status={a.status} />
                    <span className="text-xs font-mono text-slate-500">{a.alertType.replace(/_/g, ' ')}</span>
                    <span className="text-xs text-slate-400">· {timeAgo(a.createdAt)}</span>
                  </div>
                  <Link to={`/patients/${a.patient.id}`} className="text-base font-bold text-slate-900 dark:text-white hover:text-cyan-600 block">
                    {a.title}
                  </Link>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{a.explanation}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                    <span>Patient: <strong>{a.patient.patientCode}</strong> ({a.patient.department})</span>
                    <span>Assigned Doctor: <strong>{a.assignedDoctor?.fullName || 'Unassigned'}</strong></span>
                    <span>Measured: <strong>{a.triggerValue || '—'}</strong></span>
                    <span>Time: {formatIndianDateTime(a.createdAt)}</span>
                  </div>
                  {a.resolutionNotes && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">
                      Resolution ({a.resolvedBy}): {a.resolutionNotes}
                    </p>
                  )}
                </div>

                {isClinician && a.status !== 'RESOLVED' && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {a.status === 'ACTIVE' && (
                      <Button size="sm" variant="secondary" onClick={() => void act(a.id, 'acknowledge')}>
                        Acknowledge
                      </Button>
                    )}
                    {a.status !== 'ESCALATED' && (
                      <Button size="sm" variant="danger" onClick={() => void act(a.id, 'escalate')}>
                        Escalate
                      </Button>
                    )}
                    <Button size="sm" variant="teal" onClick={() => setResolvingAlert(a)}>
                      Resolve
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(resolvingAlert)}
        onClose={() => setResolvingAlert(null)}
        size="md"
        title="Resolve Emergency Alert"
        subtitle={resolvingAlert?.title}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Clinical Resolution Notes</label>
            <textarea
              rows={3}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setResolvingAlert(null)}>Cancel</Button>
            <Button variant="teal" onClick={() => void act(resolvingAlert.id, 'resolve', resolutionNotes)}>
              Mark Resolved
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
