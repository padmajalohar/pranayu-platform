import React from 'react';
import { clsx } from 'clsx';
import { Loader2, X } from 'lucide-react';

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}> = ({ children, className, onClick }) => (
  <div
    onClick={onClick}
    className={clsx(
      'rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition-all',
      onClick && 'cursor-pointer hover:shadow-md hover:border-cyan-400/70 dark:hover:border-cyan-700',
      className
    )}
  >
    {children}
  </div>
);

export const RiskBadge: React.FC<{ category: string; score?: number }> = ({ category, score }) => {
  const styles: Record<string, string> = {
    GREEN: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    YELLOW: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    ORANGE: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
    RED: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  };
  const labels: Record<string, string> = {
    GREEN: 'Normal',
    YELLOW: 'Observation',
    ORANGE: 'High Risk',
    RED: 'Critical',
  };
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        styles[category] || styles.GREEN
      )}
    >
      <span
        className={clsx('h-1.5 w-1.5 rounded-full', {
          'bg-emerald-500': category === 'GREEN',
          'bg-amber-500': category === 'YELLOW',
          'bg-orange-500': category === 'ORANGE',
          'bg-rose-500 animate-pulse': category === 'RED',
        })}
      />
      {labels[category] || category}
      {score !== undefined && <span className="opacity-75">({Math.round(score)})</span>}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const map: Record<string, string> = {
    NORMAL: 'bg-emerald-100/80 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    MONITORING: 'bg-sky-100/80 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
    WARNING: 'bg-orange-100/80 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
    CRITICAL: 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300',
    DISCHARGED: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    ONLINE: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    OFFLINE: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
    CONNECTED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    SIMULATED: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
    'NOT CONFIGURED': 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    DISCONNECTED: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
    ACTIVE: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
    ESCALATED: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
    ACKNOWLEDGED: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    RESOLVED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    AVAILABLE: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    BUSY: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    ON_CALL: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
    OFF_DUTY: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  };
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold tracking-wide',
        map[status] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
      )}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
};

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'teal';
    size?: 'sm' | 'md' | 'lg';
    loading?: boolean;
  }
> = ({ variant = 'primary', size = 'md', loading, className, children, disabled, ...props }) => {
  const variants = {
    primary: 'bg-navy-900 text-white hover:bg-navy-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 shadow-sm',
    teal: 'bg-teal-600 text-white hover:bg-teal-700 shadow-sm',
    secondary:
      'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/70',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm',
    ghost: 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800',
  };
  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs',
    md: 'px-3.5 py-2 text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };
  return (
    <button
      disabled={disabled || loading}
      className={clsx(
        'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, size = 'lg', children }) => {
  if (!open) return null;
  const maxW = size === 'md' ? 'max-w-lg' : size === 'xl' ? 'max-w-4xl' : 'max-w-2xl';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div
        className={clsx(
          'w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-auto max-h-[90vh] flex flex-col',
          maxW
        )}
      >
        <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
};

export const PageLoader: React.FC<{ label?: string }> = ({ label = 'Loading clinical telemetry...' }) => (
  <div className="flex flex-col items-center justify-center py-20 text-slate-500 dark:text-slate-400">
    <Loader2 className="h-8 w-8 animate-spin text-cyan-600 mb-3" />
    <p className="text-sm font-medium">{label}</p>
  </div>
);

export const InputField: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }
> = ({ label, error, className, ...props }) => (
  <div>
    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{label}</label>
    <input
      className={clsx(
        'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20',
        error && 'border-rose-500',
        className
      )}
      {...props}
    />
    {error && <p className="text-xs text-rose-500 mt-1">{error}</p>}
  </div>
);

export const SelectField: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }
> = ({ label, className, children, ...props }) => (
  <div>
    {label && <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{label}</label>}
    <select
      className={clsx(
        'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20',
        className
      )}
      {...props}
    >
      {children}
    </select>
  </div>
);
