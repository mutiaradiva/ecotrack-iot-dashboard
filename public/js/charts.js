// EcoTrack IoT — Minimalist Charts (Donut, Radar, Hourly Line, Bar) & Full-Screen Real Bandung Map
window.EcoCharts = (() => {
  let leafletMap = null;
  let markersLayer = null;
  const BANDUNG_CENTER = [-6.9165, 107.6540];
  const BANDUNG_ZOOM = 13;

  function fmtNum(n) {
    return Number(n).toLocaleString('id-ID');
  }

  // 1. REAL FULL-SCREEN MAP OF KOTA BANDUNG (Free OpenStreetMap — No API Key Required!)
  function renderRealBandungMap(onPinClick, onOpenDetail) {
    const container = document.getElementById('bandung-real-map');
    if (!container) return;

    if (typeof window.L === 'undefined') {
      container.innerHTML = `<div style="height:100%;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;color:#433e3f;font-size:13px;">Peta asli memerlukan koneksi internet untuk memuat ubin OpenStreetMap.</div>`;
      return;
    }

    const isFirstInit = !leafletMap;
    if (isFirstInit) {
      leafletMap = L.map('bandung-real-map', {
        center: BANDUNG_CENTER,
        zoom: BANDUNG_ZOOM,
        zoomControl: true
      });

      // Standard OpenStreetMap tiles (100% free, zero API key watermark) + subtle CSS soft tint
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(leafletMap);

      markersLayer = L.layerGroup().addTo(leafletMap);
    }

    markersLayer.clearLayers();
    const points = EcoState.getDB().d1_telemetry_points;
    const latLngs = [];

    points.forEach((p) => {
      latLngs.push([p.lat, p.lng]);
      const isCrit = p.fill >= 80;
      const isWarn = p.fill >= 60 && p.fill < 80;
      const bg = isCrit ? '#5c2c35' : isWarn ? '#161314' : '#9aa067';
      const txtCol = !isCrit && !isWarn ? '#161314' : '#ffffff';
      const pulse = isCrit ? '<div class="eco-pin-pulse"></div>' : '';

      const icon = L.divIcon({
        className: 'eco-leaflet-icon',
        html: `<div class="eco-pin-wrap">${pulse}<div class="eco-pin-core" style="background:${bg};color:${txtCol}">${p.fill}%</div><span class="eco-pin-tag">${p.name.replace('Bank Sampah ', 'BS ').replace('TPS 3R ', '3R ')}</span></div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18]
      });

      const marker = L.marker([p.lat, p.lng], { icon }).addTo(markersLayer);
      marker.bindPopup(`
        <div style="min-width:205px;">
          <div style="font-size:10px;font-weight:700;color:${isCrit ? '#5c2c35' : '#6b7142'};">${p.id} • ${p.type}</div>
          <div style="font-size:14px;font-weight:700;color:#161314;margin:2px 0;">${p.name}</div>
          <div style="font-size:11px;color:#6e6869;margin-bottom:8px;">${p.address || 'Kota Bandung'}</div>
          <div style="display:flex;justify-content:space-between;font-size:11.5px;padding:6px 9px;border-radius:9px;background:#f5f7ef;margin-bottom:8px;">
            <span>Kepenuhan: <strong>${p.fill}%</strong></span>
            <span><strong>${fmtNum(p.weight)} kg</strong></span>
          </div>
          <button data-detail-id="${p.id}" style="width:100%;border:0;border-radius:9px;padding:7px 10px;background:#9aa067;color:#161314;font-family:Poppins,sans-serif;font-size:11px;font-weight:600;cursor:pointer;">Buka Detail Telemetri</button>
        </div>
      `);

      marker.on('click', () => onPinClick(p.id));
      marker.on('popupopen', (ev) => {
        const btn = ev.popup.getElement().querySelector('[data-detail-id]');
        if (btn) btn.addEventListener('click', () => onOpenDetail(p.id));
      });
    });

    if (isFirstInit && latLngs.length) {
      fitBandungPoints(latLngs);
    }

    setTimeout(() => {
      if (leafletMap) leafletMap.invalidateSize();
    }, 100);
  }

  function fitBandungPoints(latLngs) {
    if (!leafletMap) return;
    const pts = latLngs || EcoState.getDB().d1_telemetry_points.map((p) => [p.lat, p.lng]);
    if (!pts.length) return;
    const isWide = window.innerWidth > 980;
    leafletMap.fitBounds(L.latLngBounds(pts), {
      paddingTopLeft: isWide ? [340, 235] : [30, 30],
      paddingBottomRight: isWide ? [340, 235] : [30, 30],
      maxZoom: 13
    });
  }

  function recenterMap() {
    fitBandungPoints();
  }

  function focusMapPoint(pointId) {
    const p = EcoState.getDB().d1_telemetry_points.find((x) => x.id === pointId);
    if (leafletMap && p) {
      leafletMap.flyTo([p.lat, p.lng], 14, { duration: 0.65 });
    }
  }

  // 2. RIGHT PANEL: COMPOSITION DONUT CHART (SIPSN 2025: 44.90% Organik, 37.87% Daur Ulang, 17.23% Residu)
  function renderCompositionDonut() {
    const svg = document.getElementById('composition-donut');
    if (!svg) return;
    const cx = 110, cy = 78, r = 52, strokeW = 19;
    const C = 2 * Math.PI * r;
    const slices = [
      { pct: 44.90, color: '#9aa067' },
      { pct: 37.87, color: '#c9cea7' },
      { pct: 17.23, color: '#5c2c35' }
    ];

    let offset = 0;
    const arcs = slices.map((s) => {
      const len = (s.pct / 100) * C;
      const el = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${strokeW}" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" />`;
      offset += len;
      return el;
    }).join('');

    svg.innerHTML = `
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#e7dcd9" stroke-width="${strokeW}" />
      ${arcs}
      <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="16" font-weight="700" fill="#161314">82,8%</text>
      <text x="${cx}" y="${cy + 13}" text-anchor="middle" font-size="10.5" font-weight="500" fill="#6e6869">Potensi Kelola</text>
    `;
  }

  // 3. HOURLY FILL LEVEL LINE CHART (with 80% contrast threshold)
  function renderHourlyLine(svgId, point, width = 520, height = 150) {
    const svg = document.getElementById(svgId);
    if (!svg || !point) return;

    const padL = 34, padR = 18, padT = 16, padB = 26;
    const stepX = (width - padL - padR) / (point.trend.length - 1);
    const pts = point.trend.map((v, i) => ({
      x: padL + i * stepX,
      y: padT + (1 - v / 100) * (height - padT - padB),
      v,
      lbl: `${String(2 + i).padStart(2, '0')}:00`
    }));

    const y80 = padT + (1 - 0.8) * (height - padT - padB);
    const gridYs = [0, 40, 80, 100].map((val) => {
      const y = padT + (1 - val / 100) * (height - padT - padB);
      return `
        <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="${val === 80 ? '#5c2c35' : '#ece4e2'}" stroke-width="${val === 80 ? '1.4' : '1'}" ${val === 80 ? 'stroke-dasharray="5,4"' : ''} />
        <text x="${padL - 6}" y="${y + 3}" text-anchor="end" font-size="10" fill="${val === 80 ? '#5c2c35' : '#6e6869'}" font-weight="${val === 80 ? '700' : '400'}">${val}%</text>
      `;
    }).join('');

    let lineD = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      lineD += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    const baseY = height - padB;
    const areaD = `${lineD} L ${pts[pts.length - 1].x} ${baseY} L ${pts[0].x} ${baseY} Z`;

    svg.innerHTML = `
      <defs>
        <linearGradient id="sageLineArea-${svgId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#9aa067" stop-opacity="0.34" />
          <stop offset="100%" stop-color="#9aa067" stop-opacity="0.02" />
        </linearGradient>
      </defs>
      ${gridYs}
      <path d="${areaD}" fill="url(#sageLineArea-${svgId})" />
      <path d="${lineD}" fill="none" stroke="#6b7142" stroke-width="2.6" stroke-linecap="round" />
      ${pts.map((p, idx) => `
        <circle cx="${p.x}" cy="${p.y}" r="${idx === pts.length - 1 ? 5 : 3.8}" fill="${p.v >= 80 ? '#5c2c35' : '#9aa067'}" stroke="#ffffff" stroke-width="1.8" />
        ${idx % 2 === 0 || idx === pts.length - 1 ? `<text x="${p.x}" y="${height - 7}" text-anchor="middle" font-size="10" fill="#6e6869">${p.lbl}</text>` : ''}
      `).join('')}
    `;
  }

  // 5. BOTTOM-RIGHT: ACCUMULATED BAR CHART (Dominant Sage Green, peak accent)
  function renderAccumulatedBars(onBarClick) {
    const svg = document.getElementById('accumulated-bar-chart');
    if (!svg) return;
    const db = EcoState.getDB();
    const { period, activeXIndex } = EcoState.ui;
    const ser = db.chartSeries[period];
    const vals = ser.values;
    const maxV = Math.max(...vals) * 1.15;

    const W = 520, H = 150, padL = 26, padR = 16, padT = 20, padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const slotW = plotW / vals.length;
    const barW = Math.min(34, slotW * 0.52);

    const peakVal = Math.max(...vals);

    const bars = vals.map((v, i) => {
      const h = (v / maxV) * plotH;
      const x = padL + i * slotW + (slotW - barW) / 2;
      const y = padT + (plotH - h);
      const isActive = i === activeXIndex;
      const isPeak = v === peakVal;
      const fill = isActive ? '#4e542e' : isPeak ? '#6b7142' : '#9aa067';
      return `
        <g class="bar-col" data-idx="${i}" style="cursor:pointer;">
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${fill}" />
          <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="${isActive ? '700' : '500'}" fill="${isActive ? '#161314' : '#433e3f'}">${fmtNum(v)}</text>
          <text x="${(x + barW / 2).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="10" font-weight="${isActive ? '700' : '500'}" fill="${isActive ? '#161314' : '#6e6869'}">${ser.labels[i]}</text>
        </g>
      `;
    }).join('');

    svg.innerHTML = `
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#e7dcd9" stroke-width="1.2" />
      ${bars}
    `;

    svg.querySelectorAll('.bar-col').forEach((g) => {
      g.addEventListener('click', () => onBarClick(Number(g.dataset.idx)));
    });

    document.getElementById('bar-subtitle').textContent = `${ser.subtitle} (${ser.unit})`;
  }

  function refreshMapSize() {
    if (leafletMap) leafletMap.invalidateSize();
  }

  return {
    renderRealBandungMap,
    recenterMap,
    refreshMapSize,
    focusMapPoint,
    renderCompositionDonut,
    renderHourlyLine,
    renderAccumulatedBars,
    fmtNum
  };
})();
