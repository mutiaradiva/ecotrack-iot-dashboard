# Panduan Demo Wokwi ↔ Dashboard EcoTrack IoT (Live MQTT)

Paket ini menghubungkan simulasi perangkat keras **ESP32 + Load Cell HX711 + Sensor Ultrasonik HC-SR04 + LCD 16x2 + LED Alarm ≥80%** di **Wokwi** langsung ke **Dashboard EcoTrack IoT** melalui protokol **MQTT** secara *real-time*.

## 1. Jalankan Dashboard Lokal
Di terminal folder `D:\ITS\5 SMART CITY\ecotrack-iot-dashboard`:
```powershell
npm start
```
Buka **`http://localhost:3000/#dashboard`** di Chrome/Edge. Pastikan indikator di kanan atas bertuliskan **`Wokwi MQTT: Terhubung`**.

## 2. Siapkan Simulasi di Wokwi
1. Buka **https://wokwi.com/projects/new/esp32** (gratis, tidak perlu kartu kredit).
2. Buka tab **`sketch.ino`**, hapus isinya lalu salin seluruh isi file `firmware/wokwi/sketch.ino`.
3. Buka tab **`diagram.json`**, hapus isinya lalu salin seluruh isi file `firmware/wokwi/diagram.json`.
4. Klik tab **Library Manager** (ikon `+`) atau tab **`libraries.txt`**, lalu tambahkan 3 pustaka dari `firmware/wokwi/libraries.txt`:
   - `PubSubClient`
   - `HX711`
   - `LiquidCrystal I2C`
5. Klik tombol **Play (Start Simulation)** hijau. Tunggu ~3 detik sampai Serial Monitor menampilkan `TERHUBUNG!` dan `[MQTT OK]`.

## 3. Skenario Alur Rekam Video Demo (Split-Screen)
Letakkan jendela **Wokwi** di kiri dan **Dashboard EcoTrack IoT** di kanan:
1. **Kondisi Normal (<60%):**
   - Klik sensor ultrasonik (HC-SR04) di Wokwi → geser jarak ke **120 cm** (kepenuhan ~45%) dan klik HX711 → geser berat ke **18 kg** (= 540 kg TPS).
   - Tunjukkan LED **Hijau** menyala di Wokwi, LCD menampilkan `NORMAL`, dan di Dashboard pin **TPS Gedebage (`PTS-BDG-01`)** langsung berubah hijau sage (`45%`), grafik tren per jam ikut turun.
2. **Pemicuan Alarm Kepenuhan ≥80%:**
   - Geser jarak ultrasonik di Wokwi mendekati **22 cm** (kepenuhan **90%**) dan berat HX711 ke **45 kg** (= 1.350 kg).
   - Seketika: LED **Merah** di Wokwi menyala, LCD menampilkan `ALARM!`, dan di Dashboard muncul toast **`Wokwi Live`**, pin peta Bandung langsung berubah merah burgundy & berdenyut (`90%`), badge **Alarm ≥80%** bertambah, serta titik naik ke urutan teratas daftar prioritas!
3. **Tindak Lanjut & Pencatatan Operasional:**
   - Buka tab **Detail & Alarm ≥80%** → klik **Tugaskan Armada Angkut** untuk menunjukkan penurunan kepenuhan & pencatatan ritase.
   - Buka tab **Input Petugas TPS** → isi kategori *Organik/Daur Ulang*, tujuan *Bank Sampah (Diverted)*, lalu simpan.
   - Buka tab **Laporan & Akses** → tunjukkan data masuk ke tabel gabungan, tunjukkan *Audit Log* & pergantian peran *Admin DLH / Operator TPS*, lalu klik **Unduh Laporan CSV**.

*(Catatan: Untuk mensimulasikan titik TPS lain, cukup ubah `POINT_ID` di baris 21 `sketch.ino`, misalnya `PTS-BDG-02` untuk TPS Cicadas atau `BS-BDG-03` untuk Bank Sampah Cibeunying).*
