/**
 * EcoTrack IoT — Simulasi Wokwi Live Terhubung ke Dashboard via MQTT
 * Kelompok 13 - Kelas B | Kota Bandung (Smart Environment)
 *
 * Perangkat di Wokwi:
 * - ESP32 DevKit v4 (Wi-Fi Wokwi-GUEST -> MQTT broker.hivemq.com:1883)
 * - Sensor Jarak Ultrasonik HC-SR04 (simulasi DFRobot A02YYUW IP67)
 * - Load Cell + Amplifier HX711 (slider 0 - 50 kg, diskalakan ke kapasitas TPS 1.500 kg)
 * - LCD 16x2 I2C (tampilan lokal status TPS di lapangan)
 * - LED Merah (Alarm Kepenuhan >= 80%) & LED Hijau (Normal < 80%)
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <HX711.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

// === KONFIGURASI JARINGAN & MQTT ===
const char* WIFI_SSID   = "Wokwi-GUEST";
const char* WIFI_PASS   = "";
const char* MQTT_BROKER = "broker.hivemq.com"; // alternatif: "test.mosquitto.org"
const int   MQTT_PORT   = 1883;
const char* MQTT_TOPIC  = "ecotrack/kelompok13/bandung/telemetry";

// === IDENTITAS TITIK PILOT (Ubah ke PTS-BDG-01 .. PTS-BDG-05 bila perlu) ===
const char* POINT_ID         = "PTS-BDG-01"; // TPS Gedebage
const float CONTAINER_H_CM   = 150.0;        // tinggi efektif kontainer arm-roll 6 m3 DLH (cm), alarm <= 30 cm
const float MAX_WEIGHT_KG    = 1500.0;       // kapasitas berat efektif kontainer 6 m3 (kg), alarm >= 1.200 kg
const float DEMO_WEIGHT_MULT = 30.0;         // 50 kg slider Wokwi x 30 = 1.500 kg kapasitas TPS
const int   ALERT_THRESHOLD  = 80;           // ambang alarm kepenuhan/beban >= 80%

// Interval kirim cepat 3 detik khusus demo video (di lapangan diset 15 menit)
const unsigned long PUBLISH_INTERVAL_MS = 3000;

// === PIN PERANGKAT ===
const int TRIG_PIN      = 5;
const int ECHO_PIN      = 18;
const int HX711_DT_PIN  = 19;
const int HX711_SCK_PIN = 23;
const int LED_ALARM_PIN = 26;
const int LED_OK_PIN    = 25;

// === LOCAL BUFFER (mitigasi saat koneksi MQTT terputus) ===
struct Packet {
  float weightKg;
  float distanceCm;
  int   fillPct;
};
const int MAX_BUF = 16;
Packet localBuf[MAX_BUF];
int bufCount = 0;

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);
HX711 scale;
LiquidCrystal_I2C lcd(0x27, 16, 2);
unsigned long lastSendMs = 0;
int lastSentFill = -1;
float lastSentWeight = -1;

float readDistanceCm() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH, 30000);
  if (duration == 0) return CONTAINER_H_CM;
  float cm = (duration * 0.0343f) / 2.0f;
  if (cm < 3.0f) cm = 3.0f;
  if (cm > CONTAINER_H_CM) cm = CONTAINER_H_CM;
  return cm;
}

int computeFillPct(float distCm) {
  float filled = CONTAINER_H_CM - distCm;
  int pct = (int)round((filled / CONTAINER_H_CM) * 100.0f);
  if (pct < 0) pct = 0;
  if (pct > 100) pct = 100;
  return pct;
}

float readWeightKg() {
  if (!scale.is_ready()) return 0.0f;
  // Di Wokwi HX711 (50kg): raw reading ~420 per kg
  float rawKg = scale.get_units(3);
  if (rawKg < 0.0f) rawKg = 0.0f;
  return rawKg * DEMO_WEIGHT_MULT;
}

bool publishPacket(const Packet& p) {
  char payload[240];
  snprintf(
    payload, sizeof(payload),
    "{\"point_id\":\"%s\",\"weight_kg\":%.1f,\"distance_cm\":%.1f,\"fill_level_pct\":%d,\"source\":\"wokwi_esp32\"}",
    POINT_ID, p.weightKg, p.distanceCm, p.fillPct
  );
  bool ok = mqtt.publish(MQTT_TOPIC, payload);
  Serial.print(ok ? "[MQTT OK] " : "[MQTT FAIL] ");
  Serial.println(payload);
  return ok;
}

void pushBuffer(const Packet& p) {
  if (bufCount < MAX_BUF) {
    localBuf[bufCount++] = p;
  } else {
    for (int i = 1; i < MAX_BUF; i++) localBuf[i - 1] = localBuf[i];
    localBuf[MAX_BUF - 1] = p;
  }
  Serial.print("[BUFFER] Disimpan lokal, total antrean: ");
  Serial.println(bufCount);
}

void flushBuffer() {
  int sent = 0;
  for (int i = 0; i < bufCount; i++) {
    if (publishPacket(localBuf[i])) {
      sent++;
      delay(60);
    } else {
      break;
    }
  }
  if (sent > 0) {
    for (int i = sent; i < bufCount; i++) localBuf[i - sent] = localBuf[i];
    bufCount -= sent;
  }
}

void ensureConnected() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.print("Menghubungkan Wi-Fi ");
    // Channel 6 adalah channel bawaan Wokwi-GUEST agar koneksi langsung nyambung tanpa scan lama
    WiFi.begin(WIFI_SSID, WIFI_PASS, 6);
    int tries = 0;
    while (WiFi.status() != WL_CONNECTED && tries < 40) {
      delay(250);
      Serial.print(".");
      tries++;
    }
    Serial.println(WiFi.status() == WL_CONNECTED ? " TERHUBUNG!" : " GAGAL (Mode Buffer)");
  }

  if (WiFi.status() == WL_CONNECTED && !mqtt.connected()) {
    String clientId = String("EcoTrack-") + POINT_ID + "-" + String(random(1000, 9999));
    Serial.print("Menghubungkan MQTT Broker... ");
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("TERHUBUNG!");
    } else {
      Serial.print("Gagal rc=");
      Serial.println(mqtt.state());
    }
  }
}

void updateDisplayAndLeds(float weightKg, int effectiveFillPct, bool mqttOk) {
  bool isAlarm = effectiveFillPct >= ALERT_THRESHOLD;
  digitalWrite(LED_ALARM_PIN, isAlarm ? HIGH : LOW);
  digitalWrite(LED_OK_PIN, (!isAlarm && mqttOk) ? HIGH : LOW);

  lcd.setCursor(0, 0);
  char line1[17];
  snprintf(line1, sizeof(line1), "%-10s %3d%% ", POINT_ID, effectiveFillPct);
  lcd.print(line1);

  lcd.setCursor(0, 1);
  char line2[17];
  if (isAlarm) {
    snprintf(line2, sizeof(line2), "%4.0fkg ALARM!   ", weightKg);
  } else if (!mqttOk) {
    snprintf(line2, sizeof(line2), "%4.0fkg BUFFER   ", weightKg);
  } else {
    snprintf(line2, sizeof(line2), "%4.0fkg NORMAL   ", weightKg);
  }
  lcd.print(line2);
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(LED_ALARM_PIN, OUTPUT);
  pinMode(LED_OK_PIN, OUTPUT);

  Wire.begin(21, 22);
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("EcoTrack IoT BDG");
  lcd.setCursor(0, 1);
  lcd.print("Inisialisasi... ");

  scale.begin(HX711_DT_PIN, HX711_SCK_PIN);
  scale.set_scale(420.0f); // skala bawaan HX711 50kg di Wokwi
  scale.set_offset(0);     // jangan tare() saat boot agar posisi slider sebelum restart tidak dianggap 0 kg

  WiFi.mode(WIFI_STA);
  mqtt.setServer(MQTT_BROKER, MQTT_PORT);
  ensureConnected();
}

void loop() {
  ensureConnected();
  if (mqtt.connected()) {
    mqtt.loop();
    if (bufCount > 0) flushBuffer();
  }

  float distCm    = readDistanceCm();
  int   volPct    = computeFillPct(distCm);
  float weightKg  = readWeightKg();
  int   weightPct = min(100, (int)round((weightKg / MAX_WEIGHT_KG) * 100.0f));
  // Ambil nilai tertinggi antara kepenuhan volume (ultrasonik) & beban berat (load cell)
  int   fillPct   = max(volPct, weightPct);

  updateDisplayAndLeds(weightKg, fillPct, mqtt.connected());

  bool changed = (abs(fillPct - lastSentFill) >= 2) || (abs(weightKg - lastSentWeight) >= 15.0f);
  bool timerDue = (millis() - lastSendMs >= PUBLISH_INTERVAL_MS) || (lastSendMs == 0);

  if (changed || timerDue) {
    lastSendMs     = millis();
    lastSentFill   = fillPct;
    lastSentWeight = weightKg;

    Packet pkt = { weightKg, distCm, fillPct };
    if (mqtt.connected()) {
      if (!publishPacket(pkt)) pushBuffer(pkt);
    } else {
      pushBuffer(pkt);
    }
  }

  delay(250);
}
