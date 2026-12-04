export type UserRole = 'ADMIN' | 'DOCTOR' | 'NURSE' | 'PATIENT';
export type PatientStatus = 'NORMAL' | 'MONITORING' | 'WARNING' | 'CRITICAL' | 'DISCHARGED';
export type RiskCategory = 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';
export type HealthTrend = 'IMPROVING' | 'STABLE' | 'DECLINING' | 'CRITICAL';
export type DeviceConnectivity = 'ONLINE' | 'OFFLINE' | 'DEGRADED';
export type AlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type AlertStatus = 'ACTIVE' | 'ACKNOWLEDGED' | 'ESCALATED' | 'RESOLVED';
export type CloudServiceStatus = 'CONNECTED' | 'DISCONNECTED' | 'SIMULATED' | 'NOT CONFIGURED';

export interface AIThresholdsConfig {
  hrMinNormal: number;
  hrMaxNormal: number;
  hrCriticalLow: number;
  hrCriticalHigh: number;
  spo2NormalMin: number;
  spo2WarningMin: number;
  spo2CriticalMin: number;
  tempNormalMin: number;
  tempNormalMax: number;
  tempWarningMax: number;
  tempCriticalMax: number;
  sysBpNormalMax: number;
  sysBpWarningMax: number;
  sysBpCriticalMax: number;
  sysBpCriticalLow: number;
  diaBpNormalMax: number;
  diaBpCriticalMax: number;
  respMinNormal: number;
  respMaxNormal: number;
  respCriticalLow: number;
  respCriticalHigh: number;
}

export const DEFAULT_AI_THRESHOLDS: AIThresholdsConfig = {
  hrMinNormal: 60,
  hrMaxNormal: 100,
  hrCriticalLow: 45,
  hrCriticalHigh: 130,
  spo2NormalMin: 95,
  spo2WarningMin: 92,
  spo2CriticalMin: 89,
  tempNormalMin: 36.1,
  tempNormalMax: 37.5,
  tempWarningMax: 38.4,
  tempCriticalMax: 39.2,
  sysBpNormalMax: 130,
  sysBpWarningMax: 150,
  sysBpCriticalMax: 170,
  sysBpCriticalLow: 85,
  diaBpNormalMax: 85,
  diaBpCriticalMax: 105,
  respMinNormal: 12,
  respMaxNormal: 20,
  respCriticalLow: 9,
  respCriticalHigh: 28,
};
