/**
 * EcoTrack IoT — Firmware Referensi Node Lapangan (ESP32)
 * Kelompok 13 - Kelas B | Kota Bandung (Smart Environment)
 *
 * Komponen Perangkat Keras (Sesuai Bab 5.3.1):
 * - Mikrokontroler : Espressif ESP32 (Wi-Fi 2,4 GHz 802.11 b/g/n)
 * - Sensor Berat   : Load Cell + Modul ADC HX711
 * - Sensor Level   : DFRobot A02YYUW Waterproof Ultrasonic (IP67, UART)
 * - Platform       : MQTT Broker -> ThingsBoard CE (self-managed)
 *
 * Fitur:
 * - Interval sampling awal 15 menit (900.000 ms)
 * - Konversi jarak permukaan ke persentase kepenuhan (kalibrasi tinggi wadah)
 * - Local Data Buffering (antrean ring buffer) + kirim ulang otomatis saat Wi-Fi pulih
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <HX711.h>

// === KONFIGURASI JARINGAN & THINGSBOARD ===
const char* WIFI_SSID       = "WIFI_TPS_BANDUNG";
const char* WIFI_PASSWORD   = "ISI_PASSWORD_WIFI";
const char* MQTT_BROKER     = "demo.thingsboard.io"; // ganti dengan IP server self-managed
const int   MQTT_PORT       = 1883;                  // gunakan 8883 + WiFiClientSecure untuk TLS
const char* ACCESS_TOKEN    = "TOKEN_PERANGKAT_PTS_BDG_01";
const char* POINT_ID        = "PTS-BDG-01";

// === PIN PERANGKAT & KALIBRASI WADAH ===
const int HX711_DOUT_PIN    = 19;
const int HX711_SCK_PIN     = 18;
const int A02_RX_PIN        = 16; // UART2 RX -> TX DFRobot A02YYUW
const int A02_TX_PIN        = 17; // UART2 TX -> RX DFRobot A02YYUW

const float LOADCELL_SCALE  = 2280.0;   // sesuaikan hasil kalibrasi timbangan acuan (5-100 kg)
const float CONTAINER_H_CM  = 220.0;    // tinggi efektif wadah terkalibrasi (cm)
const unsigned long SAMPLE_INTERVAL_MS = 15UL * 60UL * 1000UL; // 15 menit

// === LOCAL BUFFER SAAT KONEKSI PUTUS ===
struct TelemetryPacket {
  float weightKg;
  float distanceCm;
  int   fillPct;
  unsigned long uptimeSec;
};

const int MAX_BUFFER = 32;
TelemetryPacket localBuffer[MAX_BUFFER];
int bufferCount = 0;

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);
HX711 scale;
HardwareSerial sensorSerial(2);
unsigned long lastSampleMs = 0;

float readA02YYUW_cm() {
  uint8_t data[4];
  unsigned long start = millis();
  while (millis() - start < 250) {
    if (sensorSerial.available() >= 4) {
      if (sensorSerial.read() == 0xFF) {
        data[0] = 0xFF;
        data[1] = sensorSerial.read();
        data[2] = sensorSerial.read();
        data[3] = sensorSerial.read();
        uint8_t checksum = (data[0] + data[1] + data[2]) & 0xFF;
        if (checksum == data[3]) {
          int distMm = (data[1] << 8) + data[2];
          return distMm / 10.0f; // rentang 3 - 450 cm
        }
      }
    }
  }
  return -1.0f; // gagal baca -> fallback manual
}

int computeFillPct(float distCm) {
  if (distCm < 0) return -1;
  float filled = CONTAINER_H_CM - distCm;
  int pct = (int)round((filled / CONTAINER_H_CM) * 100.0f);
  if (pct < 0) pct = 0;
  if (pct > 100) pct = 100;
  return pct;
}

bool publishPacket(const TelemetryPacket& pkt) {
  char payload[220];
  snprintf(
    payload, sizeof(payload),
    "{\"point_id\":\"%s\",\"weight_kg\":%.2f,\"distance_cm\":%.1f,\"fill_level_pct\":%d,\"uptime_s\":%lu}",
    POINT_ID, pkt.weightKg, pkt.distanceCm, pkt.fillPct, pkt.uptimeSec
  );
  return mqtt.publish("v1/devices/me/telemetry", payload);
}

void pushToBuffer(const TelemetryPacket& pkt) {
  if (bufferCount < MAX_BUFFER) {
    localBuffer[bufferCount++] = pkt;
  } else {
    // geser FIFO jika penuh
    for (int i = 1; i < MAX_BUFFER; i++) localBuffer[i - 1] = localBuffer[i];
    localBuffer[MAX_BUFFER - 1] = pkt;
  }
}

void flushBuffer() {
  int sent = 0;
  for (int i = 0; i < bufferCount; i++) {
    if (publishPacket(localBuffer[i])) {
      sent++;
      delay(80);
    } else {
      break;
    }
  }
  if (sent > 0) {
    for (int i = sent; i < bufferCount; i++) localBuffer[i - sent] = localBuffer[i];
    bufferCount -= sent;
  }
}

void ensureConnectivity() {
  if (WiFi.status() != WL_CONNECTED) {
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    delay(500);
  }
  if (WiFi.status() == WL_CONNECTED && !mqtt.connected()) {
    mqtt.connect(POINT_ID, ACCESS_TOKEN, nullptr);
  }
}

void setup() {
  Serial.begin(115200);
  sensorSerial.begin(9600, SERIAL_8N1, A02_RX_PIN, A02_TX_PIN);
  scale.begin(HX711_DOUT_PIN, HX711_SCK_PIN);
  scale.set_scale(LOADCELL_SCALE);
  scale.tare();

  WiFi.mode(WIFI_STA);
  mqtt.setServer(MQTT_BROKER, MQTT_PORT);
  ensureConnectivity();
}

void loop() {
  ensureConnectivity();
  if (mqtt.connected()) {
    mqtt.loop();
    if (bufferCount > 0) flushBuffer();
  }

  if (millis() - lastSampleMs >= SAMPLE_INTERVAL_MS || lastSampleMs == 0) {
    lastSampleMs = millis();
    TelemetryPacket pkt;
    pkt.weightKg   = scale.is_ready() ? max(0.0f, scale.get_units(5)) : 0.0f;
    pkt.distanceCm = readA02YYUW_cm();
    pkt.fillPct    = computeFillPct(pkt.distanceCm);
    pkt.uptimeSec  = millis() / 1000UL;

    if (mqtt.connected()) {
      if (!publishPacket(pkt)) pushToBuffer(pkt);
    } else {
      pushToBuffer(pkt);
    }
  }
}
