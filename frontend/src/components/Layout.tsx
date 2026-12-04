import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bell,
  Brain,
  Cloud,
  Cpu,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  Sun,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSocket } from '../context/SocketContext';
import { apiRequest } from '../lib/api';
import { RiskBadge, StatusBadge } from './ui';

interface GlobalSearchResult {
  patients: Array<{ id: string; patientCode: string; fullName: string; department: string; riskCategory: string }>;
  doctors: Array<{ id: string; fullName: string; department: string; specialization: string }>;
  departments: Array<{ id: string; name: string; code: string }>;
  alerts: Array<{ id: string; title: string; severity: string; patient: { id: string; fullName: string } }>;
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { connected, simulatorRunning, recentLiveAlerts, soundEnabled, toggleSound, toasts, dismissToast } = useSocket();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GlobalSearchResult | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<GlobalSearchResult>(`/dashboard/search?q=${encodeURIComponent(searchQuery.trim())}`);
        setSearchResults(res);
        setSearchOpen(true);
      } catch {
        // ignore
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const isPatient = user?.role === 'PATIENT';

  const navItems = isPatient
    ? [
        { to: user?.linkedPatientId ? `/patients/${user.linkedPatientId}` : '/patients', label: 'My Health Portal', icon: HeartPulse },
        { to: '/alerts', label: 'My Alerts', icon: AlertTriangle },
        { to: '/reports', label: 'My Medical Reports', icon: FileText },
        { to: '/cloud-status', label: 'System Status', icon: Cloud },
        { to: '/settings', label: 'Profile & Settings', icon: Settings },
      ]
    : [
        { to: '/', label: 'Command Dashboard', icon: LayoutDashboard },
        { to: '/patients', label: 'Patient Management', icon: Users },
        { to: '/iot-simulator', label: 'IoT ESP32 Gateway', icon: Cpu },
        { to: '/analytics', label: 'AI Health Analytics', icon: Brain },
        { to: '/alerts', label: 'Emergency Alerts', icon: AlertTriangle },
        { to: '/doctors', label: 'Doctor Portal', icon: Stethoscope },
        { to: '/reports', label: 'Medical Reports', icon: FileText },
        ...(user?.role === 'ADMIN' ? [{ to: '/admin', label: 'Admin Portal', icon: ShieldCheck }] : []),
        { to: '/cloud-status', label: 'Cloud & Integrations', icon: Cloud },
        { to: '/settings', label: 'Settings', icon: Settings },
      ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={clsx(
          'fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 bg-navy-900 text-slate-100 flex flex-col border-r border-navy-800 transition-transform duration-200',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Brand */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-navy-800/80">
          <Link to={isPatient && user?.linkedPatientId ? `/patients/${user.linkedPatientId}` : '/'} className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400 to-teal-500 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <HeartPulse className="h-5 w-5 text-navy-950" />
            </div>
            <div>
              <span className="font-display text-lg font-extrabold tracking-tight text-white block leading-none">
                PRANAYU
              </span>
              <span className="text-[10px] font-medium text-cyan-300 tracking-wider uppercase">
                MEDNEXUS AI Health
              </span>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-300 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Simulation Environment Banner */}
        <div className="mx-3 mt-3 rounded-lg bg-amber-500/15 border border-amber-400/30 px-3 py-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300 uppercase tracking-wider">
            <Activity className="h-3.5 w-3.5" />
            DEMO / SIMULATION
          </div>
          <p className="text-[10px] text-slate-300 mt-0.5 leading-snug">
            Synthetic patient data &amp; simulated ESP32 sensors only.
          </p>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                      : 'text-slate-300 hover:bg-navy-800/80 hover:text-white'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Footer Telemetry Status & User Info */}
        <div className="border-t border-navy-800 p-3 space-y-2.5">
          <div className="flex items-center justify-between text-xs px-2 py-1.5 rounded-lg bg-navy-950/60">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className={clsx('h-2 w-2 rounded-full', connected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400')} />
              {connected ? 'Telemetry Live' : 'Reconnecting'}
            </span>
            <span className="text-[10px] font-semibold text-cyan-300">
              {simulatorRunning ? 'SIM ON' : 'PAUSED'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user?.fullName}</p>
              <p className="text-[11px] text-cyan-300 truncate">{user?.role} · {user?.department || 'PRANAYU'}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="rounded-lg p-2 text-slate-400 hover:bg-navy-800 hover:text-rose-300 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Global Search */}
            {!isPatient && (
              <div ref={searchRef} className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => searchResults && setSearchOpen(true)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Global search: patient name, ID, doctor, condition, department..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-4 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-cyan-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
                {searchOpen && searchResults && (
                  <div className="absolute left-0 right-0 top-full mt-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 max-h-96 overflow-y-auto z-50 space-y-3">
                    {searchResults.patients.length === 0 &&
                    searchResults.doctors.length === 0 &&
                    searchResults.departments.length === 0 &&
                    searchResults.alerts.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-4">No matching records found for &ldquo;{searchQuery}&rdquo;.</p>
                    ) : (
                      <>
                        {searchResults.patients.length > 0 && (
                          <div>
                            <p className="text-[11px] font-bold uppercase text-slate-400 px-2 mb-1">Patients</p>
                            {searchResults.patients.map((p) => (
                              <button
                                key={p.id}
                                onClick={() => {
                                  setSearchOpen(false);
                                  setSearchQuery('');
                                  navigate(`/patients/${p.id}`);
                                }}
                                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                              >
                                <div>
                                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{p.fullName}</p>
                                  <p className="text-xs text-slate-500">{p.patientCode} · {p.department}</p>
                                </div>
                                <RiskBadge category={p.riskCategory} />
                              </button>
                            ))}
                          </div>
                        )}
                        {searchResults.doctors.length > 0 && (
                          <div>
                            <p className="text-[11px] font-bold uppercase text-slate-400 px-2 mb-1">Doctors</p>
                            {searchResults.doctors.map((d) => (
                              <button
                                key={d.id}
                                onClick={() => {
                                  setSearchOpen(false);
                                  setSearchQuery('');
                                  navigate('/doctors');
                                }}
                                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                              >
                                <span className="text-sm font-medium">{d.fullName}</span>
                                <span className="text-xs text-slate-500">{d.specialization}</span>
                              </button>
                            ))}
                          </div>
                        )}
                        {searchResults.alerts.length > 0 && (
                          <div>
                            <p className="text-[11px] font-bold uppercase text-slate-400 px-2 mb-1">Alerts</p>
                            {searchResults.alerts.map((a) => (
                              <button
                                key={a.id}
                                onClick={() => {
                                  setSearchOpen(false);
                                  setSearchQuery('');
                                  navigate('/alerts');
                                }}
                                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                              >
                                <span className="text-xs font-medium truncate">{a.title}</span>
                                <StatusBadge status={a.severity} />
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleSound}
              title={soundEnabled ? 'Mute Alert Sound' : 'Enable Alert Sound'}
              className={clsx(
                'rounded-lg p-2 border text-xs font-medium transition-colors',
                soundEnabled
                  ? 'border-cyan-300 bg-cyan-50 text-cyan-700 dark:border-cyan-800 dark:bg-cyan-950 dark:text-cyan-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              )}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>

            <Link
              to="/alerts"
              title="Emergency Alert Centre"
              className="relative rounded-lg p-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Bell className="h-4 w-4" />
              {recentLiveAlerts.length > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-rose-600 text-[10px] font-bold text-white flex items-center justify-center">
                  {recentLiveAlerts.length}
                </span>
              )}
            </Link>

            <button
              onClick={toggleTheme}
              title="Toggle Light / Dark Mode"
              className="rounded-lg p-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to="/settings"
              className="hidden sm:flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <div className="h-6 w-6 rounded-full bg-navy-900 dark:bg-cyan-600 text-white text-xs font-bold flex items-center justify-center">
                {user?.fullName?.charAt(0) || 'U'}
              </div>
              <span className="text-xs font-semibold max-w-[120px] truncate">{user?.fullName}</span>
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>

      {/* Live Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={clsx(
              'pointer-events-auto rounded-xl border px-4 py-3 shadow-lg backdrop-blur flex items-start justify-between gap-3',
              t.type === 'alert'
                ? 'bg-rose-950/95 border-rose-700 text-rose-50'
                : t.type === 'error'
                ? 'bg-rose-600 border-rose-500 text-white'
                : t.type === 'success'
                ? 'bg-emerald-900/95 border-emerald-700 text-emerald-50'
                : 'bg-navy-900/95 border-navy-700 text-white'
            )}
          >
            <div className="min-w-0">
              <p className="text-xs font-bold">{t.title}</p>
              {t.message && <p className="text-xs opacity-85 mt-0.5">{t.message}</p>}
            </div>
            <button onClick={() => dismissToast(t.id)} className="opacity-70 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
