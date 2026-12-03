# EcoTrack IoT — Dashboard Pemantauan Persampahan Kota Bandung (Kelompok 13)

Purwarupa (*Proof of Concept*) portal dan dashboard operasional untuk proposal **EcoTrack IoT: Rancang Bangun Sistem Pemantauan Timbulan, Kapasitas Titik Kumpul, dan Aliran Pengelolaan Sampah Terintegrasi Berbasis Internet of Things di Kota Bandung**.

## Halaman & Fitur Utama (Selaras FR-01 s.d. FR-08)

1. **Beranda (`#beranda`):** Ringkasan baseline persampahan Kota Bandung (1.496,31 ton/hari, kuota 140 rit/hari ke TPA Sarimukti, komposisi organik 44,90%), status langsung 5 titik pilot, dan alur Arsitektur Empat Lapis.
2. **Profil & Wilayah (`#profil`):** Profil persampahan Kota Bandung, 5 lokasi titik kumpul pilot lengkap dengan koordinat GPS, serta identitas Kelompok 13.
3. **Dashboard (`#dashboard`) — 4 Modul Utama:**
   - **Dashboard DLH:** Peta asli Kota Bandung (Leaflet + OpenStreetMap), 3 KPI utama (Total Timbulan Pilot FR-01, Realisasi Ritase TPA Sarimukti FR-05, Sampah Teralihkan FR-06), daftar prioritas & status kepenuhan titik (`Normal / Waspada / Penuh ≥80%`), komposisi sampah (FR-02), tren kepenuhan per jam, dan rekap timbulan harian/mingguan (FR-07).
   - **Detail & Alarm ≥80%:** Antrean peringatan dini kepenuhan ≥80% (FR-03, FR-04), detail pembacaan berat/jarak/koneksi sensor, grafik tren 8 jam (D1), dan tombol penugasan armada angkut.
   - **Input Petugas TPS:** Formulir pencatatan operasional ke `D2` (ID QR titik, kategori, berat, sumber ukur/estimasi, tujuan TPA/Bank Sampah/Komposting, nomor ritase) dan mode **Manual Fallback**.
   - **Laporan & Akses:** Rekap gabungan `D1 & D2`, filter kategori, ekspor **CSV**, kontrol akses peran (*Admin DLH* / *Operator TPS*), serta *Audit Log* (FR-08).

## Struktur Proyek

```text
ecotrack-iot-dashboard/
├── package.json
├── server.js                    # Backend Node.js (REST API + persistensi JSON + ekspor CSV)
├── data/
│   └── database.json            # Penyimpanan JSON (D1 Telemetri & D2 Operasional)
├── public/
│   ├── index.html               # Portal 3 halaman & Dashboard 4 modul
│   ├── img/                     # Foto hero Beranda & Profil Wilayah
│   ├── css/
│   │   ├── styles.css           # Styling dashboard & peta full-screen
│   │   └── site.css             # Styling navbar, hero, & section portal
│   └── js/
│       ├── state.js             # Manajemen state & klien API (fallback localStorage)
│       ├── charts.js            # Peta Leaflet Bandung & grafik SVG (Donut, Line, Bar)
│       ├── views.js             # Renderer tampilan dashboard
│       ├── site.js              # Renderer dinamis Beranda & Profil Wilayah
│       └── app.js               # Router halaman & controller interaksi
└── firmware/
    └── esp32_ecotrack.ino       # Referensi firmware ESP32 (HX711 + A02YYUW + MQTT + Buffer)
```

## Cara Menjalankan

```bash
npm start
```

Buka browser dan kunjungi **`http://localhost:3000`**.
