import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Brain, CheckCircle2, Save, Sliders } from 'lucide-react';
import { apiRequest, formatIndianDateTime } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Button, Card, InputField, PageLoader, RiskBadge, SelectField, StatusBadge } from '../components/ui';

export const AnalyticsPage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useSocket();
  const [data, setData] = useState<any>(null);
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [thresholds, setThresholds] = useState<any>(null);
  const [savingRules, setSavingRules] = useState(false);
  const [loading, setLoading] = useState(true);

  const canEditRules = user?.role === 'ADMIN' || user?.role === 'DOCTOR';

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/analytics?riskCategory=${riskFilter}`);
      setData(res);
      setThresholds(res.thresholds);
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed to load AI analytics', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAnalytics();
  }, [riskFilter]);

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    try {
      const numericPayload: Record<string, number> = {};
      Object.entries(thresholds).forEach(([k, v]) => {
        numericPayload[k] = Number(v);
      });
      await apiRequest('/analytics/thresholds', { method: 'PUT', body: JSON.stringify(numericPayload) });
      pushToast({ type: 'success', title: 'AI alert threshold rules saved', message: 'Applies immediately to next sensor tick.' });
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed to save rules', message: err.message });
    } finally {
      setSavingRules(false);
    }
  };

  const handleAck = async (id: string) => {
    try {
      await apiRequest(`/analytics/${id}/acknowledge`, { method: 'PATCH' });
      pushToast({ type: 'success', title: 'AI observation acknowledged' });
      void loadAnalytics();
    } catch (err: any) {
      pushToast({ type: 'error', title: 'Failed', message: err.message });
    }
  };

  if (loading || !data) return <PageLoader label="Loading MEDNEXUS AI explainable health analytics..." />;

  const { analyses, summary } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Brain className="h-6 w-6 text-indigo-600" /> MEDNEXUS AI Health Analytics Engine
          </h1>
          <p className="text-sm text-slate-500">
            Explainable rule-based anomaly detection, personalized baseline drift &amp; transparent risk scoring
          </p>
        </div>
        <div className="w-48">
          <SelectField value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)}>
            <option value="ALL">All Risk Categories</option>
            <option value="RED">Critical (RED)</option>
            <option value="ORANGE">High Risk (ORANGE)</option>
            <option value="YELLOW">Observation (YELLOW)</option>
            <option value="GREEN">Normal (GREEN)</option>
          </SelectField>
        </div>
      </div>

      {/* Transparency Disclaimer */}
      <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-4 py-3 text-xs text-amber-900 dark:text-amber-300">
        <strong>Clinical Decision-Support Notice:</strong> PRANAYU / MEDNEXUS AI evaluates synthetic sensor streams using configurable clinical thresholds, personalized patient baselines, and moving trend slopes. It is designed for demonstration and clinician review prioritization — <strong>not</strong> as a clinically validated diagnostic AI.
      </div>

      {/* 4 Risk Category Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 border-l-4 border-l-emerald-500">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">GREEN — Normal</p>
          <p className="text-2xl font-extrabold mt-1">{summary.green}</p>
          <p className="text-[11px] text-slate-500">Within threshold &amp; baseline</p>
        </Card>
        <Card className="p-4 border-l-4 border-l-amber-500">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">YELLOW — Observation</p>
          <p className="text-2xl font-extrabold mt-1">{summary.yellow}</p>
          <p className="text-[11px] text-slate-500">Mild variance / watch list</p>
        </Card>
        <Card className="p-4 border-l-4 border-l-orange-500">
          <p className="text-xs font-semibold text-orange-700 dark:text-orange-400">ORANGE — High Risk</p>
          <p className="text-2xl font-extrabold mt-1">{summary.orange}</p>
          <p className="text-[11px] text-slate-500">Prompt doctor review</p>
        </Card>
        <Card className="p-4 border-l-4 border-l-rose-500">
          <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">RED — Critical</p>
          <p className="text-2xl font-extrabold mt-1">{summary.red}</p>
          <p className="text-[11px] text-slate-500">Immediate clinical review</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Explainable Analyses Feed */}
        <div className="xl:col-span-8 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Explainable AI Analysis Records ({analyses.length})
          </h3>
          {analyses.map((a: any) => (
            <Card key={a.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/patients/${a.patient.id}`} className="text-sm font-bold text-navy-900 dark:text-cyan-300 hover:underline">
                      {a.patient.fullName} ({a.patient.patientCode})
                    </Link>
                    <RiskBadge category={a.riskCategory} score={a.riskScore} />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {a.patient.department} · Doctor: {a.patient.assignedDoctor?.fullName || 'Unassigned'} · {formatIndianDateTime(a.analyzedAt)}
                  </p>
                </div>
                {a.acknowledged ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" /> Ack by {a.acknowledgedBy}
                  </span>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => void handleAck(a.id)}>
                    Acknowledge
                  </Button>
                )}
              </div>

              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Finding: {a.primaryAbnormality}</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{a.explanation}</p>

              {Array.isArray(a.detectedAbnormalities) && a.detectedAbnormalities.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {a.detectedAbnormalities.map((f: any, idx: number) => (
                    <div key={idx} className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-2.5 text-xs">
                      <div className="flex justify-between">
                        <span className="font-bold">{f.parameter}</span>
                        <StatusBadge status={f.severity} />
                      </div>
                      <p className="mt-0.5">Measured: <strong>{f.currentValue}</strong> · Ref: {f.thresholdValue}</p>
                      <p className="text-[11px] text-slate-500">Baseline: {f.baselineValue}</p>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                Recommended Action: {a.recommendedAction}
              </p>
            </Card>
          ))}
        </div>

        {/* Configurable AI Rules Panel */}
        <Card className="xl:col-span-4 p-5 h-fit space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-2"><Sliders className="h-4 w-4 text-cyan-600" /> Configurable AI Thresholds</h3>
          </div>
          <p className="text-xs text-slate-500">
            Adjust reference bounds used by the live anomaly detection engine. Saved persistently in SQLite.
          </p>
          {thresholds && (
            <form onSubmit={handleSaveThresholds} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <InputField label="HR Min Normal" type="number" disabled={!canEditRules} value={thresholds.hrMinNormal} onChange={(e) => setThresholds({ ...thresholds, hrMinNormal: e.target.value })} />
                <InputField label="HR Max Normal" type="number" disabled={!canEditRules} value={thresholds.hrMaxNormal} onChange={(e) => setThresholds({ ...thresholds, hrMaxNormal: e.target.value })} />
                <InputField label="HR Critical Low" type="number" disabled={!canEditRules} value={thresholds.hrCriticalLow} onChange={(e) => setThresholds({ ...thresholds, hrCriticalLow: e.target.value })} />
                <InputField label="HR Critical High" type="number" disabled={!canEditRules} value={thresholds.hrCriticalHigh} onChange={(e) => setThresholds({ ...thresholds, hrCriticalHigh: e.target.value })} />
                <InputField label="SpO2 Normal Min %" type="number" disabled={!canEditRules} value={thresholds.spo2NormalMin} onChange={(e) => setThresholds({ ...thresholds, spo2NormalMin: e.target.value })} />
                <InputField label="SpO2 Critical Min %" type="number" disabled={!canEditRules} value={thresholds.spo2CriticalMin} onChange={(e) => setThresholds({ ...thresholds, spo2CriticalMin: e.target.value })} />
                <InputField label="Temp Normal Max °C" type="number" step="0.1" disabled={!canEditRules} value={thresholds.tempNormalMax} onChange={(e) => setThresholds({ ...thresholds, tempNormalMax: e.target.value })} />
                <InputField label="Temp Critical °C" type="number" step="0.1" disabled={!canEditRules} value={thresholds.tempCriticalMax} onChange={(e) => setThresholds({ ...thresholds, tempCriticalMax: e.target.value })} />
                <InputField label="Sys BP Warning" type="number" disabled={!canEditRules} value={thresholds.sysBpWarningMax} onChange={(e) => setThresholds({ ...thresholds, sysBpWarningMax: e.target.value })} />
                <InputField label="Sys BP Critical" type="number" disabled={!canEditRules} value={thresholds.sysBpCriticalMax} onChange={(e) => setThresholds({ ...thresholds, sysBpCriticalMax: e.target.value })} />
                <InputField label="Resp Min Normal" type="number" disabled={!canEditRules} value={thresholds.respMinNormal} onChange={(e) => setThresholds({ ...thresholds, respMinNormal: e.target.value })} />
                <InputField label="Resp Critical High" type="number" disabled={!canEditRules} value={thresholds.respCriticalHigh} onChange={(e) => setThresholds({ ...thresholds, respCriticalHigh: e.target.value })} />
              </div>
              {canEditRules && (
                <Button type="submit" className="w-full" loading={savingRules}>
                  <Save className="h-4 w-4" /> Save AI Rule Thresholds
                </Button>
              )}
            </form>
          )}
        </Card>
      </div>
    </div>
  );
};
