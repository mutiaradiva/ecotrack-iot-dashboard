const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DB_PATH = path.join(__dirname, 'data', 'database.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function readDB() {
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
}

function writeDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

function formatNow() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return {
    full: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
    hm: `${pad(now.getHours())}:${pad(now.getMinutes())}`
  };
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host}`);
  const pathname = urlObj.pathname;

  // CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    return res.end();
  }

  try {
    // GET full dashboard state (D1 + D2 + Meta + Audit)
    if (req.method === 'GET' && pathname === '/api/state') {
      return sendJson(res, 200, readDB());
    }

    // POST live telemetry from Wokwi / ESP32 MQTT (P1-P3 -> D1 Database Telemetri)
    if (req.method === 'POST' && pathname === '/api/telemetry') {
      const body = await parseBody(req);
      const db = readDB();
      const now = formatNow();
      const point = db.d1_telemetry_points.find((p) => p.id === body.point_id);
      if (!point) return sendJson(res, 404, { ok: false, error: 'Titik tidak ditemukan' });

      const prevFill = point.fill;
      const fill = Math.min(100, Math.max(0, Math.round(Number(body.fill_level_pct ?? point.fill))));
      const weight = Math.max(0, Math.round(Number(body.weight_kg ?? point.weight)));
      const dist = Math.max(0, Math.round(Number(body.distance_cm ?? point.distanceCm)));

      point.fill = fill;
      point.weight = weight;
      point.distanceCm = dist;
      point.online = true;
      point.buffered = 0;
      point.latencySec = Math.max(1, Number(body.latency_sec) || 2);
      point.lastUpdate = 'Live Wokwi';
      point.trend = [...point.trend.slice(1), fill];

      if (fill >= db.meta.alertThresholdPct && prevFill < db.meta.alertThresholdPct) {
        db.activities.unshift({
          user: 'ESP32 Wokwi',
          role: point.name,
          action: `Alarm Kepenuhan ${fill}% (≥80%) • ${weight.toLocaleString('id-ID')} kg`,
          time: 'Live',
          color: '#5c2c35',
          initials: 'IO'
        });
        db.auditLogs.unshift(`${now.hm} • [Wokwi MQTT] Rule Engine memicu Alarm ≥80% pada ${point.id} (${fill}%, ${weight} kg)`);
      }

      writeDB(db);
      return sendJson(res, 200, { ok: true, point, state: db });
    }

    // POST new operational input (P4 -> D2 Data Operasional)
    if (req.method === 'POST' && pathname === '/api/operational') {
      const body = await parseBody(req);
      const db = readDB();
      const now = formatNow();

      const point = db.d1_telemetry_points.find((p) => p.id === body.point_id);
      const weight = Number(body.weight_kg) || 0;
      const fill = Math.min(100, Math.max(0, Number(body.fill_level_pct ?? (point ? point.fill : 0))));
      const isTpa = String(body.destination || '').includes('TPA');
      const tripNumber = isTpa
        ? (body.trip_number || `RIT-BDG-${db.meta.ritaseToday + 1}`)
        : '-';

      if (point) {
        point.weight = Math.round(point.weight + weight);
        point.fill = fill;
        point.distanceCm = Math.max(5, Math.round(point.containerHeightCm * (1 - fill / 100)));
        point.trend = [...point.trend.slice(1), fill];
        point.lastUpdate = 'Baru saja';
      }

      if (isTpa) {
        db.meta.ritaseToday += 1;
      }

      const record = {
        timestamp: now.full,
        point_id: body.point_id,
        waste_category: body.waste_category || 'Organik',
        weight_kg: weight,
        destination: isTpa ? `TPA Sarimukti (${tripNumber})` : body.destination,
        trip_number: tripNumber,
        measurement_source: body.is_fallback ? 'Manual Fallback (Offline)' : (body.measurement_source || 'Manual Ukur (Timbangan)'),
        diverted: !isTpa,
        operator_id: body.operator_id || 'OP-TPS-BDG'
      };

      db.d2_operational_records.unshift(record);
      db.activities.unshift({
        user: body.actor_name || 'Operator TPS',
        role: point ? point.name : body.point_id,
        action: `${isTpa ? 'Ritase ' + tripNumber : 'Diverting ' + record.waste_category} (${weight.toLocaleString('id-ID')} kg)`,
        time: 'Baru saja',
        color: isTpa ? '#5c2c35' : '#9aa067',
        initials: body.actor_role === 'admin' ? 'DL' : 'PT'
      });

      if (fill >= db.meta.alertThresholdPct) {
        db.auditLogs.unshift(`${now.hm} • Rule Engine memicu Alarm ≥80% pada ${body.point_id} (${fill}%)`);
      }
      db.auditLogs.unshift(`${now.hm} • Input D2 pada ${body.point_id}: ${record.waste_category} ${weight} kg (${record.measurement_source})`);

      writeDB(db);
      return sendJson(res, 201, { ok: true, record, state: db });
    }

    // POST dispatch truck to a priority TPS
    if (req.method === 'POST' && pathname === '/api/dispatch') {
      const body = await parseBody(req);
      const db = readDB();
      const now = formatNow();
      const point = db.d1_telemetry_points.find((p) => p.id === body.point_id);
      if (!point) return sendJson(res, 404, { ok: false, error: 'Titik tidak ditemukan' });

      const removed = Math.round(point.weight * 0.65);
      point.weight = Math.max(80, point.weight - removed);
      point.fill = Math.max(18, Math.round((point.weight / point.maxWeight) * 100));
      point.distanceCm = Math.round(point.containerHeightCm * (1 - point.fill / 100));
      point.trend = [...point.trend.slice(1), point.fill];
      point.lastUpdate = 'Baru diangkut';

      db.meta.ritaseToday = Math.min(db.meta.tpaQuotaRitPerDay, db.meta.ritaseToday + 1);
      db.activities.unshift({
        user: 'Armada DLH',
        role: point.name,
        action: `Pengangkutan prioritas (-${removed.toLocaleString('id-ID')} kg)`,
        time: 'Baru saja',
        color: '#161314',
        initials: 'AR'
      });
      db.auditLogs.unshift(`${now.hm} • Armada DLH ditugaskan ke ${point.id}, kepenuhan turun menjadi ${point.fill}%`);

      writeDB(db);
      return sendJson(res, 200, { ok: true, state: db });
    }

    // POST simulate ESP32 Wi-Fi outage / local buffer sync
    if (req.method === 'POST' && pathname === '/api/simulate-wifi') {
      const body = await parseBody(req);
      const db = readDB();
      const now = formatNow();
      const point = db.d1_telemetry_points.find((p) => p.id === (body.point_id || 'PTS-BDG-04'));
      if (!point) return sendJson(res, 404, { ok: false, error: 'Titik tidak ditemukan' });

      point.online = !point.online;
      point.buffered = point.online ? 0 : 4;
      point.lastUpdate = point.online ? 'Tersinkron (MQTT)' : 'Buffer Lokal';

      db.activities.unshift({
        user: 'Node ESP32',
        role: point.name,
        action: point.online
          ? 'Wi-Fi pulih → 4 paket buffer terkirim via MQTT'
          : 'Wi-Fi terputus → 4 paket disimpan di Local Buffer',
        time: 'Baru saja',
        color: point.online ? '#9aa067' : '#5c2c35',
        initials: 'IO'
      });
      db.auditLogs.unshift(`${now.hm} • ${point.id}: ${point.online ? 'Sinkronisasi buffer MQTT berhasil' : 'Mode Local Buffer aktif (Wi-Fi putus)'}`);

      writeDB(db);
      return sendJson(res, 200, { ok: true, state: db });
    }

    // GET CSV export (FR-08)
    if (req.method === 'GET' && pathname === '/api/export.csv') {
      const db = readDB();
      const header = 'timestamp,point_id,waste_category,weight_kg,destination,trip_number,measurement_source,diverted,operator_id';
      const lines = db.d2_operational_records.map((r) =>
        `"${r.timestamp}","${r.point_id}","${r.waste_category}",${r.weight_kg},"${r.destination}","${r.trip_number}","${r.measurement_source}",${r.diverted},"${r.operator_id}"`
      );
      const csv = [header, ...lines].join('\n');
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="Laporan_EcoTrack_IoT_Bandung.csv"'
      });
      return res.end(csv);
    }

    // Static files from public/
    const relPath = pathname === '/' ? '/index.html' : pathname;
    const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(PUBLIC_DIR, safePath);

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      return fs.createReadStream(filePath).pipe(res);
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
  } catch (err) {
    console.error('Server error:', err);
    sendJson(res, 500, { ok: false, error: 'Internal Server Error' });
  }
});

server.listen(PORT, () => {
  console.log(`EcoTrack IoT Dashboard berjalan di http://localhost:${PORT}`);
});
