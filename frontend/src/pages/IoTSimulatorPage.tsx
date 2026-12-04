import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Battery,
  Cpu,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { apiRequest, formatIndianDateTime, timeAgo } from '../lib/api';
import { useSocket } from '../context/SocketContext';
import { Button, Card, PageLoader, RiskBadge, StatusBadge } from '../components/ui';

export const IoTSimulatorPage: React.FC = () => {
  const { latestVitals, pushToast } = useSocket();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [selectedScenario, setSelectedScenario] = useState<Record<string, string>>({});

  const loadStatus = async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const res = await apiRequest('/iot/status');
      setData(res);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed to load IoT status', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStatus();
    const timer = setInterval(() => void loadStatus(true), 7000);
    return () => clearInterval(timer);
  }, []);

  const controlSimulator = async (action: 'START' | 'STOP' | 'SET_INTERVAL', intervalMs?: number) => {
    setBusy(action);
    try {
      await apiRequest('/iot/simulator/control', {
        method: 'POST',
        body: JSON.stringify({ action, intervalMs }),
      });
      pushToast({ type: 'success', title: `IoT Simulator: ${action}` });
      void loadStatus(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Control failed', message: err.message });
    } finally {
      setBusy(null);
    }
  };

  const toggleMonitoring = async (patientId: string, active: boolean) => {
    setBusy(`mon-${patientId}`);
    try {
      await apiRequest(`/iot/device/${patientId}/toggle-monitoring`, {
        method: 'POST',
        body: JSON.stringify({ active }),
      });
      pushToast({ type: 'info', title: active ? 'Patient telemetry started' : 'Patient telemetry paused' });
      void loadStatus(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed', message: err.message });
    } finally {
      setBusy(null);
    }
  };

  const toggleConnect = async (patientId: string, action: 'DISCONNECT' | 'RECONNECT') => {
    setBusy(`conn-${patientId}`);
    try {
      await apiRequest(`/iot/device/${patientId}/connectivity`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      pushToast({ type: action === 'RECONNECT' ? 'success' : 'info', title: `Device ${action.toLowerCase()}ed` });
      void loadStatus(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed', message: err.message });
    } finally {
      setBusy(null);
    }
  };

  const inject = async (patientId: string) => {
    const scenario = selectedScenario[patientId] || 'TACHYCARDIA';
    setBusy(`inj-${patientId}`);
    try {
      await apiRequest(`/iot/device/${patientId}/inject`, {
        method: 'POST',
        body: JSON.stringify({ scenario }),
      });
      pushToast({ type: 'info', title: `Injected ${scenario}`, message: 'Synthetic vitals & AI evaluation updated immediately.' });
      void loadStatus(true);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Injection failed', message: err.message });
    } finally {
      setBusy(null);
    }
  };

  if (loading || !data) return <PageLoader label="Connecting to simulated ESP32 IoT gateway..." />;

  const { simulator, devices, recentEvents, mqtt } = data;
  const onlineCount = devices.filter((d: any) => d.status === 'ONLINE').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Cpu className="h-6 w-6 text-cyan-600" /> ESP32 IoT Sensor Simulation Gateway
          </h1>
          <p className="text-sm text-slate-500">
            Simulating MAX30102 (HR/SpO2), MAX30205 (Temp), AD8232 (ECG), MPU6050 (Fall), Resp &amp; NIBP across {devices.length} virtual devices
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={simulator.running ? 'danger' : 'teal'}
            size="sm"
            loading={busy === 'START' || busy === 'STOP'}
            onClick={() => void controlSimulator(simulator.running ? 'STOP' : 'START')}
          >
            {simulator.running ? <><Pause className="h-4 w-4" /> Pause Simulator</> : <><Play className="h-4 w-4" /> Start Simulator</>}
          </Button>
          <select
            value={simulator.intervalMs}
            onChange={(e) => void controlSimulator('SET_INTERVAL', Number(e.target.value))}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold"
          >
            <option value={2000}>Interval: 2.0 sec</option>
            <option value={3000}>Interval: 3.0 sec</option>
            <option value={4000}>Interval: 4.0 sec</option>
            <option value={5000}>Interval: 5.0 sec</option>
          </select>
          <Button variant="secondary" size="sm" onClick={() => void loadStatus(true)}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
      </div>

      {/* Fleet KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs text-slate-500">Engine State</p>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xl font-extrabold">{simulator.running ? 'RUNNING' : 'PAUSED'}</p>
            <StatusBadge status={simulator.running ? 'SIMULATED' : 'DISCONNECTED'} />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Ticks processed: {simulator.tickCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Virtual ESP32 Nodes</p>
          <p className="text-xl font-extrabold text-emerald-600 mt-1">{onlineCount} / {devices.length} Online</p>
          <p className="text-[11px] text-slate-400 mt-1">{devices.length - onlineCount} disconnected / offline</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">MQTT Hardware Broker</p>
          <div className="mt-1.5"><StatusBadge status={mqtt.status} /></div>
          <p className="text-[11px] text-slate-400 mt-1 font-mono truncate">{mqtt.metadata.topicPrefix}/+/telemetry</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Active Manual Scenarios</p>
          <p className="text-xl font-extrabold text-amber-600 mt-1">{simulator.activeOverrides.length}</p>
          <p className="text-[11px] text-slate-400 mt-1">Injected anomaly / fall tests</p>
        </Card>
      </div>

      {/* ESP32 Device Fleet Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold">ESP32 Patient Device Fleet &amp; Manual Scenario Controls</h3>
          <span className="text-xs text-slate-400">All measurements synthetic</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Device / Patient</th>
                <th className="px-3 py-3 text-left">Telemetry</th>
                <th className="px-3 py-3 text-left">Gateway Health</th>
                <th className="px-3 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Controls &amp; Scenario Injection</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {devices.map((d: any) => {
                const live = latestVitals[d.patientId];
                const isOnline = d.status === 'ONLINE';
                return (
                  <tr key={d.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-bold text-navy-800 dark:text-cyan-300">{d.deviceCode}</p>
                      <Link to={`/patients/${d.patientId}`} className="font-semibold text-sm hover:text-cyan-600">
                        {d.patient.fullName}
                      </Link>
                      <p className="text-[11px] text-slate-400">{d.patient.patientCode} · {d.patient.department}</p>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs">
                      <div>
                        HR <strong>{live?.heartRate ?? d.patient.currentHr}</strong> · SpO2 <strong>{live?.spo2 ?? d.patient.currentSpo2}%</strong>
                      </div>
                      <div className="text-slate-500">
                        T {live?.temperature ?? d.patient.currentTemp}°C · BP {live?.systolicBp ?? d.patient.currentSysBp}/{live?.diastolicBp ?? d.patient.currentDiaBp}
                      </div>
                      <div className="mt-1"><RiskBadge category={live?.riskCategory ?? d.patient.riskCategory} /></div>
                    </td>
                    <td className="px-3 py-3 text-xs space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <Battery className="h-3.5 w-3.5 text-emerald-500" /> {live?.batteryLevel ?? d.batteryLevel}%
                        <span className="text-slate-400">·</span>
                        {isOnline ? <Wifi className="h-3.5 w-3.5 text-cyan-500" /> : <WifiOff className="h-3.5 w-3.5 text-rose-500" />}
                        {live?.signalStrength ?? d.signalStrength} dBm
                      </div>
                      <p className="text-[11px] text-slate-400">{d.networkType} · {timeAgo(live?.recordedAt ?? d.lastHeartbeat)}</p>
                    </td>
                    <td className="px-3 py-3 space-y-1">
                      <div><StatusBadge status={d.status} /></div>
                      <p className="text-[11px] text-slate-500">{d.transmissionStatus}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={busy === `mon-${d.patientId}`}
                          onClick={() => void toggleMonitoring(d.patientId, !d.isMonitoringActive)}
                        >
                          {d.isMonitoringActive ? 'Pause' : 'Start'}
                        </Button>
                        <Button
                          size="sm"
                          variant={isOnline ? 'danger' : 'teal'}
                          loading={busy === `conn-${d.patientId}`}
                          onClick={() => void toggleConnect(d.patientId, isOnline ? 'DISCONNECT' : 'RECONNECT')}
                        >
                          {isOnline ? 'Disconnect' : 'Reconnect'}
                        </Button>
                        <select
                          value={selectedScenario[d.patientId] || 'TACHYCARDIA'}
                          onChange={(e) => setSelectedScenario({ ...selectedScenario, [d.patientId]: e.target.value })}
                          className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                        >
                          <option value="TACHYCARDIA">Tachycardia</option>
                          <option value="HYPOXIA">Low SpO2</option>
                          <option value="HIGH_FEVER">High Fever</option>
                          <option value="HYPERTENSION">Hypertension</option>
                          <option value="FALL_EVENT">Fall Event</option>
                          <option value="MULTI_CRITICAL">Multi-Critical</option>
                          <option value="NORMAL">Recover Normal</option>
                        </select>
                        <Button
                          size="sm"
                          variant="primary"
                          loading={busy === `inj-${d.patientId}`}
                          onClick={() => void inject(d.patientId)}
                        >
                          <Zap className="h-3 w-3" /> Inject
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Bottom: MQTT Simulated Stream & Device Event Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold flex items-center gap-2"><Radio className="h-4 w-4 text-teal-600" /> MQTT Telemetry Bus (Simulated Preview)</h3>
            <StatusBadge status={mqtt.status} />
          </div>
          <p className="text-xs text-slate-500 mb-3">
            Configure <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 rounded">MQTT_BROKER_URL</code> in <code className="font-mono">.env</code> to bridge real physical ESP32 microcontrollers.
          </p>
          <div className="rounded-xl bg-slate-950 text-cyan-300 font-mono text-[11px] p-3.5 max-h-60 overflow-y-auto space-y-1.5">
            {mqtt.recentMessages.length === 0 ? (
              <p className="text-slate-500">Waiting for next simulation cycle...</p>
            ) : (
              mqtt.recentMessages.map((m: any, idx: number) => (
                <div key={idx} className="border-b border-slate-800/80 pb-1">
                  <span className="text-emerald-400">[{m.mode}]</span> <span className="text-amber-300">{m.topic}</span> → {m.payloadSummary}
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-bold mb-3">Recent Gateway &amp; Sensor Events</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {recentEvents.map((ev: any) => (
              <div key={ev.id} className="text-xs flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                <div>
                  <span className="font-bold">{ev.eventType.replace(/_/g, ' ')}</span> · <span className="font-mono text-cyan-600">{ev.device?.deviceCode}</span> ({ev.patient?.fullName})
                  <p className="text-slate-500">{ev.details}</p>
                </div>
                <span className="text-[10px] text-slate-400 whitespace-nowrap">{formatIndianDateTime(ev.createdAt)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
