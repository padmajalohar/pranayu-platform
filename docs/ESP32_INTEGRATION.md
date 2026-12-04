# ESP32 Hardware & MQTT Integration Guide

PRANAYU ships with a complete simulated ESP32 multi-sensor gateway so no physical hardware is required for demos. When connecting real ESP32 hardware in the future:

## Supported Sensor Modules
1. **MAX30102** (I2C) — Heart Rate (bpm) & SpO2 (%)
2. **MAX30205** (I2C) — Clinical-grade Body Temperature (°C)
3. **AD8232** (ADC) — Single-lead ECG waveform samples
4. **MPU6050** (I2C) — 3-axis Accelerometer / Gyroscope for movement & fall detection
5. **Respiratory / NIBP Modules** — Breathing rate & cuff blood pressure

## MQTT Topic Contract
Configure `MQTT_BROKER_URL`, `MQTT_USERNAME`, `MQTT_PASSWORD`, and `MQTT_TOPIC_PREFIX` in `backend/.env`.

Publish JSON telemetry to:
```
pranayu/esp32/<DEVICE_CODE>/telemetry
```

### Example JSON Payload
```json
{
  "deviceCode": "ESP32-PRN-001",
  "patientCode": "PRN-2026-0001",
  "heartRate": 78,
  "spo2": 98.2,
  "temperature": 36.8,
  "systolicBp": 122,
  "diastolicBp": 78,
  "respiratoryRate": 16,
  "fallDetected": false,
  "batteryLevel": 89,
  "signalStrength": -52,
  "ecgWaveform": [0.01, 0.05, 0.18, -0.15, 1.02, -0.28, 0.24, 0.02]
}
```
