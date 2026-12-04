import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, HeartPulse, Lock, Mail, ShieldCheck, Stethoscope, User, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui';

const DEMO_ACCOUNTS = [
  {
    role: 'Administrator',
    email: 'admin@pranayu.demo',
    pass: 'Admin@123',
    desc: 'Full hospital control, doctors, departments, audit logs & settings',
    icon: ShieldCheck,
    color: 'border-indigo-200 hover:border-indigo-400 bg-indigo-50/60 dark:bg-indigo-950/40 dark:border-indigo-800',
  },
  {
    role: 'Doctor (Cardiology)',
    email: 'doctor@pranayu.demo',
    pass: 'Doctor@123',
    desc: 'Assigned patients, clinical notes, prescriptions, AI alerts & PDF reports',
    icon: Stethoscope,
    color: 'border-cyan-200 hover:border-cyan-400 bg-cyan-50/60 dark:bg-cyan-950/40 dark:border-cyan-800',
  },
  {
    role: 'ICU Telemetry Nurse',
    email: 'nurse@pranayu.demo',
    pass: 'Nurse@123',
    desc: 'Continuous vitals monitoring, alert triage & ESP32 sensor controls',
    icon: UserCheck,
    color: 'border-teal-200 hover:border-teal-400 bg-teal-50/60 dark:bg-teal-950/40 dark:border-teal-800',
  },
  {
    role: 'Patient Portal',
    email: 'patient@pranayu.demo',
    pass: 'Patient@123',
    desc: 'Self-monitoring portal for synthetic patient Aarav Sharma (PRN-2026-0001)',
    icon: User,
    color: 'border-emerald-200 hover:border-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/40 dark:border-emerald-800',
  },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@pranayu.demo');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submitLogin = async (targetEmail: string, targetPass: string) => {
    setError('');
    setLoading(true);
    try {
      const user = await login(targetEmail, targetPass);
      if (user.role === 'PATIENT' && user.linkedPatientId) {
        navigate(`/patients/${user.linkedPatientId}`);
      } else {
        navigate('/');
      }
    } catch (err: any) {
      setError(err.message || 'Sign in failed. Verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitLogin(email, password);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50 dark:bg-slate-950">
      {/* Left Hero Panel */}
      <div className="hidden lg:flex lg:col-span-6 bg-gradient-to-br from-navy-950 via-navy-900 to-slate-900 text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -left-24 -bottom-24 h-80 w-80 rounded-full bg-teal-500/10 blur-3xl" />

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-cyan-400 to-teal-500 flex items-center justify-center shadow-lg shadow-cyan-500/25">
              <HeartPulse className="h-6 w-6 text-navy-950" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight">PRANAYU</h1>
              <p className="text-xs font-semibold text-cyan-300 tracking-wider uppercase">
                Powered by MEDNEXUS AI Analytics
              </p>
            </div>
          </div>

          <div className="mt-14 max-w-lg">
            <span className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 border border-amber-400/30 px-3 py-1 text-xs font-semibold text-amber-300 mb-5">
              <Activity className="h-3.5 w-3.5" />
              ENVIRONMENT: DEMO / SIMULATION
            </span>
            <h2 className="font-display text-4xl font-extrabold leading-tight">
              Intelligent Healthcare.
              <br />
              <span className="text-cyan-400">Connected Care.</span>
              <br />
              Better Outcomes.
            </h2>
            <p className="mt-5 text-slate-300 text-sm leading-relaxed">
              Cloud-integrated remote patient monitoring, simulated ESP32 multi-sensor telemetry (MAX30102, MAX30205,
              AD8232 ECG, MPU6050), explainable AI anomaly detection, and hospital-grade telehealth workflows.
            </p>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
          <div>
            <p className="text-2xl font-bold text-cyan-300">22+</p>
            <p className="text-xs text-slate-400">Synthetic Patient Profiles</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-teal-300">6-Sensor</p>
            <p className="text-xs text-slate-400">ESP32 IoT Gateway Sim</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-emerald-300">Real-Time</p>
            <p className="text-xs text-slate-400">Socket.IO + Explainable AI</p>
          </div>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-lg space-y-6">
          <div className="lg:hidden flex items-center gap-3 mb-4">
            <div className="h-10 w-10 rounded-xl bg-navy-900 flex items-center justify-center">
              <HeartPulse className="h-5 w-5 text-cyan-400" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-navy-900 dark:text-white">PRANAYU</h1>
              <p className="text-xs text-slate-500">Intelligent Patient Monitoring Platform</p>
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Sign in to Hospital Portal</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Role-based access control with local bcrypt authentication. All patient records are synthetic.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
            {error && (
              <div className="rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2.5 text-sm focus:border-cyan-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2.5 text-sm focus:border-cyan-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <Button type="submit" loading={loading} size="lg" className="w-full">
              Sign In to PRANAYU
            </Button>
          </form>

          {/* Synthetic Demo Accounts Quick Access */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                One-Click Synthetic Demo Accounts
              </p>
              <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">Demo Credentials</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                      void submitLogin(acc.email, acc.pass);
                    }}
                    className={`rounded-xl border p-3 text-left transition-all ${acc.color}`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-navy-900 dark:text-cyan-300 shrink-0" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">{acc.role}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">{acc.desc}</p>
                    <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-1.5">
                      {acc.email} / {acc.pass}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
