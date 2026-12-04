import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';

export interface LiveVitalUpdate {
  patientId: string;
  patientCode: string;
  fullName: string;
  department: string;
  deviceCode: string;
  heartRate: number;
  spo2: number;
  temperature: number;
  systolicBp: number;
  diastolicBp: number;
  respiratoryRate: number;
  ecgStatus: string;
  ecgWaveform: number[];
  movementActivity: string;
  fallDetected: boolean;
  riskCategory: 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';
  riskScore: number;
  healthScore: number;
  healthTrend: string;
  status: string;
  batteryLevel: number;
  signalStrength: number;
  recordedAt: string;
}

export interface LiveAlertEvent {
  id: string;
  patientId: string;
  title: string;
  severity: string;
  alertType: string;
  status: string;
  explanation: string;
  triggerValue?: string;
  createdAt: string;
  patient?: { id: string; patientCode: string; fullName: string; department: string };
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info' | 'alert';
  title: string;
  message?: string;
}

interface SocketContextValue {
  socket: Socket | null;
  connected: boolean;
  simulatorRunning: boolean;
  latestVitals: Record<string, LiveVitalUpdate>;
  recentLiveAlerts: LiveAlertEvent[];
  soundEnabled: boolean;
  toggleSound: () => void;
  browserNotifEnabled: boolean;
  requestBrowserNotif: () => Promise<void>;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const SocketContext = createContext<SocketContextValue | null>(null);

function playAlertTone(critical: boolean) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = critical ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(critical ? 880 : 620, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore autoplay restrictions
  }
}

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [simulatorRunning, setSimulatorRunning] = useState(true);
  const [latestVitals, setLatestVitals] = useState<Record<string, LiveVitalUpdate>>({});
  const [recentLiveAlerts, setRecentLiveAlerts] = useState<LiveAlertEvent[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('pranayu_sound') === 'true');
  const [browserNotifEnabled, setBrowserNotifEnabled] = useState(
    () => typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const pushToast = (toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 4));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('pranayu_sound', String(next));
      if (next) playAlertTone(false);
      return next;
    });
  };

  const requestBrowserNotif = async () => {
    if (typeof Notification === 'undefined') {
      pushToast({ type: 'info', title: 'Browser notifications unavailable in this browser.' });
      return;
    }
    const perm = await Notification.requestPermission();
    setBrowserNotifEnabled(perm === 'granted');
    pushToast({
      type: perm === 'granted' ? 'success' : 'info',
      title: perm === 'granted' ? 'Browser notifications enabled' : 'Browser notifications blocked',
      message: perm === 'granted' ? 'Simulated emergency alerts will appear locally.' : undefined,
    });
  };

  useEffect(() => {
    if (!user) return;
    const socketUrl = import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, '') || '/';
    const sock = io(socketUrl, { transports: ['websocket', 'polling'] });
    setSocket(sock);

    sock.on('connect', () => setConnected(true));
    sock.on('disconnect', () => setConnected(false));

    sock.on('simulator:status', (status: { running: boolean }) => {
      setSimulatorRunning(status.running);
    });

    sock.on('vitals:update', (update: LiveVitalUpdate) => {
      setLatestVitals((prev) => ({ ...prev, [update.patientId]: update }));
    });

    sock.on('alert:new', (alert: LiveAlertEvent) => {
      setRecentLiveAlerts((prev) => [alert, ...prev].slice(0, 15));
      if (soundRef.current) {
        playAlertTone(alert.severity === 'CRITICAL');
      }
      pushToast({
        type: 'alert',
        title: `[${alert.severity}] ${alert.title}`,
        message: alert.triggerValue || 'Simulated telemetry anomaly detected',
      });
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification(`PRANAYU Alert (${alert.severity})`, {
            body: `${alert.title} — ${alert.triggerValue || 'Review recommended (Simulated)'}`,
          });
        } catch {
          // ignore
        }
      }
    });

    return () => {
      sock.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [user]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        simulatorRunning,
        latestVitals,
        recentLiveAlerts,
        soundEnabled,
        toggleSound,
        browserNotifEnabled,
        requestBrowserNotif,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
