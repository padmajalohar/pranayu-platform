import React, { useEffect, useState } from 'react';
import { Cloud, Database, Radio, RefreshCw, Server, Shield, Wifi } from 'lucide-react';
import { apiRequest, formatIndianDateTime } from '../lib/api';
import { useSocket } from '../context/SocketContext';
import { Button, Card, PageLoader, StatusBadge } from '../components/ui';

export const CloudStatusPage: React.FC = () => {
  const { pushToast } = useSocket();
  const [health, setHealth] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);

  const loadHealth = async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setChecking(true);
    try {
      const res = await apiRequest('/cloud/status');
      setHealth(res);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Health check failed', message: err.message });
    } finally {
      setLoading(false);
      setChecking(false);
    }
  };

  useEffect(() => {
    void loadHealth();
  }, []);

  if (loading || !health) return <PageLoader label="Inspecting cloud & integration adapters..." />;

  const iconFor = (id: string) => {
    if (id === 'database') return Database;
    if (id === 'api') return Server;
    if (id === 'websocket') return Wifi;
    if (id === 'mqtt') return Radio;
    if (id.includes('firebase')) return Cloud;
    return Shield;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Cloud className="h-6 w-6 text-cyan-600" /> Cloud Integration &amp; System Status
          </h1>
          <p className="text-sm text-slate-500">
            Live transparent status of local persistence, real-time bus, IoT simulation &amp; optional cloud adapters
          </p>
        </div>
        <Button size="sm" variant="secondary" loading={checking} onClick={() => void loadHealth(true)}>
          <RefreshCw className="h-4 w-4" /> Run Live Health Check
        </Button>
      </div>

      {/* Honest Architecture Banner */}
      <Card className="p-4 bg-navy-900 text-white border-navy-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">Environment: {health.environment}</p>
          <p className="text-sm font-semibold mt-0.5">
            Local SQLite + Express + Socket.IO are fully operational with zero external API keys required.
          </p>
          <p className="text-xs text-slate-300 mt-0.5">
            Optional external services (Firebase Firestore, Firebase Auth, Physical MQTT Broker) accurately display <strong>NOT CONFIGURED</strong> until credentials are provided in <code className="font-mono">.env</code>.
          </p>
        </div>
        <div className="text-right text-xs shrink-0">
          <p className="text-slate-400">Last Synchronization</p>
          <p className="font-mono font-bold text-cyan-300">{formatIndianDateTime(health.lastSynchronization)}</p>
        </div>
      </Card>

      {/* Integration Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {health.services.map((svc: any) => {
          const Icon = iconFor(svc.id);
          return (
            <Card key={svc.id} className="p-5 flex items-start gap-4">
              <div className="rounded-xl bg-slate-100 dark:bg-slate-800 p-3 text-navy-800 dark:text-cyan-400 shrink-0">
                <Icon className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{svc.name}</h3>
                  <StatusBadge status={svc.status} />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{svc.description}</p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-2 bg-slate-50 dark:bg-slate-800/60 rounded px-2.5 py-1.5">
                  {svc.details}
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Persistence Metrics */}
      <Card className="p-5">
        <h3 className="text-sm font-bold mb-3">Local Persistent Database Telemetry</h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
            <p className="text-xl font-extrabold text-navy-900 dark:text-white">{health.counts.patients}</p>
            <p className="text-xs text-slate-500">Patients</p>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
            <p className="text-xl font-extrabold text-cyan-600">{health.counts.readings.toLocaleString('en-IN')}</p>
            <p className="text-xs text-slate-500">Vital Readings</p>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
            <p className="text-xl font-extrabold text-indigo-600">{health.counts.analyses}</p>
            <p className="text-xs text-slate-500">AI Analyses</p>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
            <p className="text-xl font-extrabold text-rose-600">{health.counts.alerts}</p>
            <p className="text-xs text-slate-500">Alerts Logged</p>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
            <p className="text-xl font-extrabold text-emerald-600">{health.counts.onlineDevices}/{health.counts.devices}</p>
            <p className="text-xs text-slate-500">ESP32 Online</p>
          </div>
        </div>
      </Card>
    </div>
  );
};
