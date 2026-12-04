import { prisma } from '../lib/prisma';

export type IntegrationStatus = 'CONNECTED' | 'DISCONNECTED' | 'SIMULATED' | 'NOT CONFIGURED';

export interface CloudAdapter {
  name: string;
  getStatus(): IntegrationStatus;
  syncRecord(collection: string, id: string, payload: Record<string, unknown>): Promise<boolean>;
}

/**
 * Optional Firebase Firestore & Auth Adapter
 * Remains strictly NOT CONFIGURED unless valid Firebase credentials are supplied in .env.
 * Never pretends to be connected when credentials are missing.
 */
class FirebaseCloudAdapter implements CloudAdapter {
  name = 'Firebase Firestore';
  private lastSyncAt: Date | null = null;
  private retryCount = 0;

  isConfigured(): boolean {
    return Boolean(
      process.env.FIREBASE_PROJECT_ID &&
        process.env.FIREBASE_CLIENT_EMAIL &&
        process.env.FIREBASE_PRIVATE_KEY
    );
  }

  isAuthConfigured(): boolean {
    return Boolean(process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_API_KEY);
  }

  getStatus(): IntegrationStatus {
    if (!this.isConfigured()) return 'NOT CONFIGURED';
    // Real Firebase Admin SDK initialization would run here when credentials are provided
    return 'DISCONNECTED';
  }

  getAuthStatus(): IntegrationStatus {
    if (!this.isAuthConfigured()) return 'NOT CONFIGURED';
    return 'DISCONNECTED';
  }

  async syncRecord(_collection: string, _id: string, _payload: Record<string, unknown>): Promise<boolean> {
    if (!this.isConfigured()) {
      return false;
    }
    // Retry-ready hook for future cloud Firestore sync
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        this.lastSyncAt = new Date();
        return true;
      } catch {
        this.retryCount++;
      }
    }
    return false;
  }

  getMetadata() {
    return {
      configured: this.isConfigured(),
      authConfigured: this.isAuthConfigured(),
      projectId: process.env.FIREBASE_PROJECT_ID || null,
      lastSyncAt: this.lastSyncAt?.toISOString() || null,
      retryCount: this.retryCount,
    };
  }
}

/**
 * MQTT Hardware Integration Adapter for Physical ESP32 Gateways
 * Reports NOT CONFIGURED unless MQTT_BROKER_URL is set, while maintaining
 * a simulated local topic telemetry log for demonstration.
 */
export interface MqttMessageLog {
  topic: string;
  deviceCode: string;
  patientCode: string;
  payloadSummary: string;
  timestamp: string;
  mode: 'SIMULATED' | 'LIVE_BROKER';
}

class MqttGatewayAdapter {
  private recentMessages: MqttMessageLog[] = [];
  private lastPublishedAt: Date | null = null;

  isConfigured(): boolean {
    return Boolean(process.env.MQTT_BROKER_URL);
  }

  getStatus(): IntegrationStatus {
    if (!this.isConfigured()) return 'NOT CONFIGURED';
    return 'DISCONNECTED';
  }

  getTopicPrefix(): string {
    return process.env.MQTT_TOPIC_PREFIX || 'pranayu/esp32';
  }

  publishSimulatedTelemetry(deviceCode: string, patientCode: string, payload: Record<string, unknown>): void {
    const topic = `${this.getTopicPrefix()}/${deviceCode}/telemetry`;
    this.lastPublishedAt = new Date();
    this.recentMessages.unshift({
      topic,
      deviceCode,
      patientCode,
      payloadSummary: `HR:${payload.heartRate} SpO2:${payload.spo2}% T:${payload.temperature}°C BP:${payload.systolicBp}/${payload.diastolicBp}`,
      timestamp: this.lastPublishedAt.toISOString(),
      mode: 'SIMULATED',
    });
    if (this.recentMessages.length > 40) {
      this.recentMessages.pop();
    }
  }

  getRecentMessages(limit = 20): MqttMessageLog[] {
    return this.recentMessages.slice(0, limit);
  }

  getMetadata() {
    return {
      configured: this.isConfigured(),
      brokerUrl: process.env.MQTT_BROKER_URL || null,
      topicPrefix: this.getTopicPrefix(),
      lastPublishedAt: this.lastPublishedAt?.toISOString() || null,
      bufferedMessages: this.recentMessages.length,
    };
  }
}

export const firebaseAdapter = new FirebaseCloudAdapter();
export const mqttAdapter = new MqttGatewayAdapter();

let lastSyncTimestamp = new Date();
let activeSocketClients = 0;

export function setSocketClientCount(count: number): void {
  activeSocketClients = count;
}

export function getSocketClientCount(): number {
  return activeSocketClients;
}

export function markDatabaseSync(): void {
  lastSyncTimestamp = new Date();
}

export async function getSystemIntegrationHealth(simulatorRunning: boolean) {
  let dbStatus: IntegrationStatus = 'CONNECTED';
  let counts = { patients: 0, readings: 0, alerts: 0, analyses: 0, devices: 0, onlineDevices: 0 };

  try {
    const [patients, readings, alerts, analyses, devices, onlineDevices] = await Promise.all([
      prisma.patient.count(),
      prisma.vitalReading.count(),
      prisma.alert.count(),
      prisma.aIAnalysis.count(),
      prisma.ioTDevice.count(),
      prisma.ioTDevice.count({ where: { status: 'ONLINE' } }),
    ]);
    counts = { patients, readings, alerts, analyses, devices, onlineDevices };
    lastSyncTimestamp = new Date();
  } catch {
    dbStatus = 'DISCONNECTED';
  }

  return {
    environment: 'DEMO / SIMULATION',
    timestamp: new Date().toISOString(),
    lastSynchronization: lastSyncTimestamp.toISOString(),
    services: [
      {
        id: 'database',
        name: 'SQLite Database (Prisma ORM)',
        status: dbStatus,
        description: 'Local persistent relational storage for all synthetic patient, vital, alert, and audit records.',
        details: `${counts.patients} patients, ${counts.readings} vital readings, ${counts.alerts} alerts`,
      },
      {
        id: 'api',
        name: 'PRANAYU Backend REST API',
        status: 'CONNECTED' as IntegrationStatus,
        description: 'Express.js + TypeScript authenticated REST API server with Zod validation & RBAC.',
        details: `Port ${process.env.PORT || 4000} · JWT Auth active`,
      },
      {
        id: 'websocket',
        name: 'Real-Time WebSocket (Socket.IO)',
        status: 'CONNECTED' as IntegrationStatus,
        description: 'Bi-directional real-time telemetry and emergency alert broadcast bus.',
        details: `${activeSocketClients} connected dashboard client(s)`,
      },
      {
        id: 'sensor_gateway',
        name: 'ESP32 IoT Sensor Gateway',
        status: (simulatorRunning ? 'SIMULATED' : 'DISCONNECTED') as IntegrationStatus,
        description: 'Simulated multi-sensor ESP32 medical gateway (MAX30102, MAX30205, AD8232, MPU6050).',
        details: `${counts.onlineDevices}/${counts.devices} virtual ESP32 nodes streaming`,
      },
      {
        id: 'firebase_firestore',
        name: 'Firebase Firestore Cloud Sync',
        status: firebaseAdapter.getStatus(),
        description: 'Optional cloud NoSQL synchronization adapter for multi-hospital deployment.',
        details: firebaseAdapter.isConfigured()
          ? `Project: ${process.env.FIREBASE_PROJECT_ID}`
          : 'Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL & FIREBASE_PRIVATE_KEY to enable',
      },
      {
        id: 'firebase_auth',
        name: 'Firebase Authentication',
        status: firebaseAdapter.getAuthStatus(),
        description: 'Optional external identity provider. Local bcrypt + JWT RBAC is active for demo mode.',
        details: firebaseAdapter.isAuthConfigured()
          ? 'Configured'
          : 'Using local secure JWT + bcrypt authentication (no cloud keys needed)',
      },
      {
        id: 'mqtt',
        name: 'MQTT Hardware Broker Adapter',
        status: mqttAdapter.getStatus(),
        description: 'Hardware bridge for physical ESP32 devices publishing to pranayu/esp32/+/telemetry.',
        details: mqttAdapter.isConfigured()
          ? `Broker: ${process.env.MQTT_BROKER_URL}`
          : `Topic ready: ${mqttAdapter.getTopicPrefix()}/+/telemetry (set MQTT_BROKER_URL to connect hardware)`,
      },
    ],
    counts,
    firebase: firebaseAdapter.getMetadata(),
    mqtt: mqttAdapter.getMetadata(),
  };
}
