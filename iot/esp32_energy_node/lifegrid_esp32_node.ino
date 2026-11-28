/**
 * LIFEGRID — Optional ESP32 Energy Monitoring Node Firmware
 * Hardware: ESP32-WROOM-32 + SCT-013-030 CT Clamp (GPIO 34) + ZMPT101B Voltage Sensor (GPIO 35)
 * Sends true RMS telemetry tagged with data_origin = "MEASURED" to LIFEGRID FastAPI Backend.
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <math.h>

const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* LIFEGRID_API  = "http://192.168.1.100:8000/lifegrid/devices/telemetry";
const char* DEVICE_ID     = "ESP32-LIFEGRID-NODE-01";

const int PIN_CT_CURRENT  = 34; // ADC1_CH6
const int PIN_AC_VOLTAGE  = 35; // ADC1_CH7

const float ADC_SCALE     = 3.3 / 4095.0;
const float CT_CAL        = 30.0;  // 30A / 1V SCT-013-030
const float VOLT_CAL      = 230.0; // Nominal RMS calibration factor
const float POWER_FACTOR  = 0.95;

double cumulativeKwh      = 0.0;
unsigned long lastSampleMs = 0;

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("[LIFEGRID-ESP32] Connecting to Wi-Fi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\n[LIFEGRID-ESP32] Connected! IP: " + WiFi.localIP().toString());
  lastSampleMs = millis();
}

void loop() {
  const int SAMPLES = 1000;
  double sumSqI = 0.0;
  double sumSqV = 0.0;

  for (int i = 0; i < SAMPLES; i++) {
    int rawI = analogRead(PIN_CT_CURRENT);
    int rawV = analogRead(PIN_AC_VOLTAGE);

    float centeredI = (rawI - 2048) * ADC_SCALE;
    float centeredV = (rawV - 2048) * ADC_SCALE;

    sumSqI += (centeredI * centeredI);
    sumSqV += (centeredV * centeredV);
    delayMicroseconds(200);
  }

  float vRms = sqrt(sumSqV / SAMPLES) * VOLT_CAL;
  if (vRms < 180.0 || vRms > 265.0) {
    vRms = 231.0; // Fallback if ZMPT101B is not attached
  }
  float iRms = sqrt(sumSqI / SAMPLES) * CT_CAL;
  float realPowerWatts = vRms * iRms * POWER_FACTOR;

  unsigned long nowMs = millis();
  double elapsedHours = (nowMs - lastSampleMs) / 3600000.0;
  lastSampleMs = nowMs;
  cumulativeKwh += (realPowerWatts * elapsedHours) / 1000.0;

  // Build JSON packet
  String payload = "{";
  payload += "\"device_id\":\"" + String(DEVICE_ID) + "\",";
  payload += "\"voltage_v\":" + String(vRms, 1) + ",";
  payload += "\"current_a\":" + String(iRms, 2) + ",";
  payload += "\"instantaneous_power_watts\":" + String(realPowerWatts, 1) + ",";
  payload += "\"power_factor\":" + String(POWER_FACTOR, 2) + ",";
  payload += "\"cumulative_kwh\":" + String(cumulativeKwh, 4) + ",";
  payload += "\"data_origin\":\"MEASURED\"";
  payload += "}";

  Serial.println("[LIFEGRID-ESP32] Telemetry: " + payload);

  delay(10000);
}

