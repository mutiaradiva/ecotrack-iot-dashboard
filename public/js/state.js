// EcoTrack IoT — State Management & API Client (with real Bandung GPS coordinates)
window.EcoState = (() => {
  const DEFAULT_DATA = {
    meta: {
      city: 'Kota Bandung',
      baselineDailyTon: 1496.31,
      baselineAnnualTon: 546151.49,
      tpaQuotaRitPerDay: 140,
      ritaseToday: 134,
      alertThresholdPct: 80
    },
    d1_telemetry_points: [
      { id: 'PTS-BDG-01', name: 'TPS Gedebage', type: 'TPS Utama', category: 'Organik & Residu', address: 'Jl. Soekarno-Hatta, Kec. Gedebage, Kota Bandung', fill: 92, weight: 1380, maxWeight: 1500, distanceCm: 18, containerHeightCm: 220, latencySec: 18, online: true, buffered: 0, lastUpdate: '1 mnt lalu', lat: -6.9504, lng: 107.6942, trend: [52, 59, 64, 71, 78, 83, 88, 92] },
      { id: 'PTS-BDG-02', name: 'TPS Cicadas', type: 'TPS Permukiman', category: 'Residu & Daur Ulang', address: 'Jl. Ahmad Yani, Kec. Cibeunying Kidul, Kota Bandung', fill: 84, weight: 1008, maxWeight: 1200, distanceCm: 32, containerHeightCm: 200, latencySec: 24, online: true, buffered: 0, lastUpdate: '2 mnt lalu', lat: -6.9068, lng: 107.6435, trend: [44, 51, 57, 63, 68, 75, 80, 84] },
      { id: 'BS-BDG-03', name: 'Bank Sampah Cibeunying', type: 'Bank Sampah', category: 'Organik & Daur Ulang', address: 'Kec. Cibeunying Kaler, Kota Bandung', fill: 58, weight: 580, maxWeight: 1000, distanceCm: 76, containerHeightCm: 180, latencySec: 15, online: true, buffered: 0, lastUpdate: '4 mnt lalu', lat: -6.8995, lng: 107.6301, trend: [30, 34, 38, 42, 46, 50, 54, 58] },
      { id: 'PTS-BDG-04', name: 'TPS Antapani', type: 'TPS Wilayah', category: 'Organik & Residu', address: 'Jl. Terusan Jakarta, Kec. Antapani, Kota Bandung', fill: 71, weight: 1136, maxWeight: 1600, distanceCm: 58, containerHeightCm: 200, latencySec: 31, online: true, buffered: 0, lastUpdate: '3 mnt lalu', lat: -6.9154, lng: 107.6612, trend: [38, 43, 49, 55, 60, 64, 68, 71] },
      { id: 'PTS-BDG-05', name: 'TPS 3R Coblong', type: 'TPS 3R / Organik', category: 'Organik Komposting', address: 'Kec. Coblong, Kota Bandung', fill: 42, weight: 634, maxWeight: 1500, distanceCm: 116, containerHeightCm: 200, latencySec: 19, online: true, buffered: 0, lastUpdate: '5 mnt lalu', lat: -6.8869, lng: 107.6152, trend: [20, 24, 29, 31, 35, 38, 40, 42] }
    ],
    chartSeries: {
      harian: { labels: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'], values: [4120, 4490, 4280, 4610, 4738, 4950, 4520], unit: 'kg', subtitle: '5 Titik Pilot • Hari Ini' },
      mingguan: { labels: ['M-1', 'M-2', 'M-3', 'M-4', 'M-5', 'M-6', 'M-7'], values: [28.4, 30.1, 29.5, 31.8, 32.6, 31.2, 33.1], unit: 'ton', subtitle: '5 Titik Pilot • 7 Minggu' },
      bulanan: { labels: ['Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt'], values: [118, 124, 121, 129, 134, 131, 138], unit: 'ton', subtitle: 'Akumulasi Pilot • Bulanan' }
    },
    d2_operational_records: [
      { timestamp: '2026-12-02 09:12', point_id: 'PTS-BDG-01', waste_category: 'Residu', weight_kg: 620, destination: 'TPA Sarimukti (RIT-BDG-134)', trip_number: 'RIT-BDG-134', measurement_source: 'Sensor Load Cell (HX711)', diverted: false, operator_id: 'OP-TPS-01' },
      { timestamp: '2026-12-02 09:05', point_id: 'BS-BDG-03', waste_category: 'Daur Ulang', weight_kg: 240, destination: 'Bank Sampah (Diverted)', trip_number: '-', measurement_source: 'Manual Ukur (Timbangan)', diverted: true, operator_id: 'OP-BS-03' },
      { timestamp: '2026-12-02 08:48', point_id: 'PTS-BDG-05', waste_category: 'Organik', weight_kg: 310, destination: 'Pengolahan Organik (Diverted)', trip_number: '-', measurement_source: 'Sensor Load Cell (HX711)', diverted: true, operator_id: 'OP-TPS-05' },
      { timestamp: '2026-12-02 08:30', point_id: 'PTS-BDG-02', waste_category: 'Residu', weight_kg: 480, destination: 'TPA Sarimukti (RIT-BDG-133)', trip_number: 'RIT-BDG-133', measurement_source: 'Sensor Load Cell (HX711)', diverted: false, operator_id: 'OP-TPS-02' },
      { timestamp: '2026-12-02 08:10', point_id: 'PTS-BDG-04', waste_category: 'Organik', weight_kg: 415, destination: 'Pengolahan Organik (Diverted)', trip_number: '-', measurement_source: 'Manual Ukur (Timbangan)', diverted: true, operator_id: 'OP-TPS-04' },
      { timestamp: '2026-12-02 07:45', point_id: 'BS-BDG-03', waste_category: 'Daur Ulang', weight_kg: 1180, destination: 'Bank Sampah (Diverted)', trip_number: '-', measurement_source: 'Manual Ukur (Timbangan)', diverted: true, operator_id: 'OP-BS-03' }
    ],
    activities: [
      { user: 'Rudi Hartono', role: 'TPS Gedebage', action: 'Alarm Kepenuhan 92% (≥80%)', time: '2 mnt lalu', color: '#5c2c35', initials: 'RH' },
      { user: 'Siti Aminah', role: 'Bank Sampah Cibeunying', action: 'Diverting Daur Ulang 240 kg', time: '14 mnt lalu', color: '#9aa067', initials: 'SA' },
      { user: 'Dedi Supriadi', role: 'Armada DLH', action: 'Ritase #134 → TPA Sarimukti', time: '28 mnt lalu', color: '#161314', initials: 'DS' },
      { user: 'Asep Kurnia', role: 'TPS Cicadas', action: 'Alarm Kepenuhan 84% (≥80%)', time: '41 mnt lalu', color: '#5c2c35', initials: 'AK' },
      { user: 'Nadia Putri', role: 'TPS 3R Coblong', action: 'Komposting Organik 310 kg', time: '1 jam lalu', color: '#9aa067', initials: 'NP' }
    ],
    auditLogs: [
      '09:14 • Rule Engine ThingsBoard memicu Alarm ≥80% pada PTS-BDG-01 (92%)',
      '09:05 • Operator BS-BDG-03 mencatat 240 kg Daur Ulang (Diverted)',
      '08:40 • Admin DLH memverifikasi kalibrasi 5-level sensor DFRobot A02YYUW'
    ]
  };

  const ui = {
    activeTab: 'overview',
    railTab: 'activities',
    period: 'harian',
    activeXIndex: 4,
    pointFilter: 'all',
    searchQuery: '',
    role: 'admin',
    selectedPointId: 'PTS-BDG-01',
    apiConnected: false
  };

  let db = JSON.parse(JSON.stringify(DEFAULT_DATA));

  async function init() {
    if (window.location.protocol.startsWith('http')) {
      try {
        const res = await fetch('/api/state');
        if (res.ok) {
          db = await res.json();
          ui.apiConnected = true;
          return;
        }
      } catch (_) {}
    }
    const saved = localStorage.getItem('ecotrack_iot_state_v2');
    if (saved) {
      try { db = JSON.parse(saved); } catch (_) {}
    }
  }

  function saveLocal() {
    try { localStorage.setItem('ecotrack_iot_state_v2', JSON.stringify(db)); } catch (_) {}
  }

  async function postOperational(payload) {
    if (ui.apiConnected) {
      const res = await fetch('/api/operational', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const out = await res.json();
        db = out.state;
        return out.record;
      }
    }
    const now = new Date();
    const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const full = `2026-12-02 ${hm}`;
    const pt = db.d1_telemetry_points.find((p) => p.id === payload.point_id);
    const isTpa = String(payload.destination).includes('TPA');
    const trip = isTpa ? (payload.trip_number || `RIT-BDG-${db.meta.ritaseToday + 1}`) : '-';
    if (pt) {
      pt.weight = Math.round(pt.weight + payload.weight_kg);
      pt.fill = Math.min(100, Math.max(0, payload.fill_level_pct));
      pt.distanceCm = Math.max(5, Math.round(pt.containerHeightCm * (1 - pt.fill / 100)));
      pt.trend = [...pt.trend.slice(1), pt.fill];
      pt.lastUpdate = 'Baru saja';
    }
    if (isTpa) db.meta.ritaseToday += 1;
    const rec = {
      timestamp: full,
      point_id: payload.point_id,
      waste_category: payload.waste_category,
      weight_kg: payload.weight_kg,
      destination: isTpa ? `TPA Sarimukti (${trip})` : payload.destination,
      trip_number: trip,
      measurement_source: payload.is_fallback ? 'Manual Fallback (Offline)' : payload.measurement_source,
      diverted: !isTpa,
      operator_id: payload.operator_id
    };
    db.d2_operational_records.unshift(rec);
    db.activities.unshift({
      user: payload.actor_name,
      role: pt ? pt.name : payload.point_id,
      action: `${isTpa ? 'Ritase ' + trip : 'Diverting ' + rec.waste_category} (${payload.weight_kg.toLocaleString('id-ID')} kg)`,
      time: 'Baru saja',
      color: isTpa ? '#5c2c35' : '#9aa067',
      initials: payload.actor_role === 'admin' ? 'DL' : 'PT'
    });
    db.auditLogs.unshift(`${hm} • Input D2 pada ${payload.point_id}: ${rec.waste_category} ${payload.weight_kg} kg`);
    saveLocal();
    return rec;
  }

  async function dispatchTruck(pointId) {
    if (ui.apiConnected) {
      const res = await fetch('/api/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ point_id: pointId })
      });
      if (res.ok) {
        const out = await res.json();
        db = out.state;
        return;
      }
    }
    const pt = db.d1_telemetry_points.find((p) => p.id === pointId);
    if (!pt) return;
    const removed = Math.round(pt.weight * 0.65);
    pt.weight = Math.max(80, pt.weight - removed);
    pt.fill = Math.max(18, Math.round((pt.weight / pt.maxWeight) * 100));
    pt.distanceCm = Math.round(pt.containerHeightCm * (1 - pt.fill / 100));
    pt.trend = [...pt.trend.slice(1), pt.fill];
    pt.lastUpdate = 'Baru diangkut';
    db.meta.ritaseToday = Math.min(db.meta.tpaQuotaRitPerDay, db.meta.ritaseToday + 1);
    db.activities.unshift({ user: 'Armada DLH', role: pt.name, action: `Pengangkutan prioritas (-${removed.toLocaleString('id-ID')} kg)`, time: 'Baru saja', color: '#161314', initials: 'AR' });
    db.auditLogs.unshift(`${new Date().toTimeString().slice(0, 5)} • Armada DLH ditugaskan ke ${pt.id}, kepenuhan turun ke ${pt.fill}%`);
    saveLocal();
  }

  async function simulateWifi(pointId = 'PTS-BDG-04') {
    if (ui.apiConnected) {
      const res = await fetch('/api/simulate-wifi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ point_id: pointId })
      });
      if (res.ok) {
        const out = await res.json();
        db = out.state;
        return;
      }
    }
    const pt = db.d1_telemetry_points.find((p) => p.id === pointId);
    if (!pt) return;
    pt.online = !pt.online;
    pt.buffered = pt.online ? 0 : 4;
    pt.lastUpdate = pt.online ? 'Tersinkron (MQTT)' : 'Buffer Lokal';
    db.activities.unshift({
      user: 'Node ESP32',
      role: pt.name,
      action: pt.online ? 'Wi-Fi pulih → 4 paket buffer terkirim via MQTT' : 'Wi-Fi putus → 4 paket di Local Buffer',
      time: 'Baru saja',
      color: pt.online ? '#9aa067' : '#5c2c35',
      initials: 'IO'
    });
    saveLocal();
  }

  async function ingestTelemetry(payload) {
    const pt = db.d1_telemetry_points.find((p) => p.id === payload.point_id);
    if (!pt) return null;

    const prevFill = pt.fill;
    const fill = Math.min(100, Math.max(0, Math.round(Number(payload.fill_level_pct ?? pt.fill))));
    const weight = Math.max(0, Math.round(Number(payload.weight_kg ?? pt.weight)));
    const dist = Math.max(0, Math.round(Number(payload.distance_cm ?? pt.distanceCm)));

    // Immediate local state update for instant UI responsiveness
    pt.fill = fill;
    pt.weight = weight;
    pt.distanceCm = dist;
    pt.online = true;
    pt.buffered = 0;
    pt.latencySec = 2;
    pt.lastUpdate = 'Live Wokwi';
    pt.trend = [...pt.trend.slice(1), fill];

    if (fill >= db.meta.alertThresholdPct && prevFill < db.meta.alertThresholdPct) {
      const hm = new Date().toTimeString().slice(0, 5);
      db.activities.unshift({
        user: 'ESP32 Wokwi',
        role: pt.name,
        action: `Alarm Kepenuhan ${fill}% (≥80%) • ${weight.toLocaleString('id-ID')} kg`,
        time: 'Live',
        color: '#5c2c35',
        initials: 'IO'
      });
      db.auditLogs.unshift(`${hm} • [Wokwi MQTT] Alarm ≥80% aktif pada ${pt.id} (${fill}%, ${weight} kg)`);
    }

    // Persist to local Node.js backend (data/database.json) if running
    if (ui.apiConnected) {
      try {
        const res = await fetch('/api/telemetry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            point_id: payload.point_id,
            weight_kg: weight,
            distance_cm: dist,
            fill_level_pct: fill,
            latency_sec: 2
          })
        });
        if (res.ok) {
          const out = await res.json();
          db = out.state;
        }
      } catch (_) {}
    } else {
      saveLocal();
    }
    return pt;
  }

  return { ui, getDB: () => db, init, postOperational, dispatchTruck, simulateWifi, ingestTelemetry, saveLocal };
})();
