// EcoTrack IoT — Minimalist View Renderers (Dominant Sage #9aa067 + Minimal Burgundy #5c2c35 Contrast)
window.EcoViews = (() => {
  const fmt = EcoCharts.fmtNum;

  function statusInfo(fill) {
    if (fill >= 80) return { label: 'Penuh ≥80%', bar: '#5c2c35', tag: 'tag-contrast', textCol: '#5c2c35' };
    if (fill >= 60) return { label: 'Waspada', bar: '#161314', tag: 'tag-dark', textCol: '#161314' };
    return { label: 'Normal', bar: '#9aa067', tag: 'tag-sage', textCol: '#6b7142' };
  }

  function renderKPIs() {
    const db = EcoState.getDB();
    const totalW = db.d1_telemetry_points.reduce((s, p) => s + p.weight, 0);
    const divertedW = db.d2_operational_records.filter((r) => r.diverted).reduce((s, r) => s + r.weight_kg, 0);
    const alerts = db.d1_telemetry_points.filter((p) => p.fill >= db.meta.alertThresholdPct);
    const quotaPct = ((db.meta.ritaseToday / db.meta.tpaQuotaRitPerDay) * 100).toFixed(1).replace('.', ',');

    document.getElementById('kpi-total-weight').textContent = fmt(totalW);
    document.getElementById('kpi-ritase').textContent = db.meta.ritaseToday;
    document.getElementById('kpi-ritase-pct').textContent = `${quotaPct}% Kuota`;
    document.getElementById('kpi-diverted').textContent = fmt(divertedW);
    document.getElementById('bell-badge').textContent = alerts.length;

    const alertSum = document.getElementById('kpi-alert-summary');
    alertSum.textContent = alerts.length ? `${alerts.length} Titik ≥80%` : 'Semua Aman';
    alertSum.className = `mini-tag ${alerts.length ? 'tag-contrast' : 'tag-sage'}`;
  }

  // Left Floating Capacity Bars (mirrors Power Generation Capacity cleanly)
  function renderCapacityBars(onSelectPoint) {
    const q = EcoState.ui.searchQuery;
    let list = [...EcoState.getDB().d1_telemetry_points].sort((a, b) => b.fill - a.fill);
    if (q) {
      list = list.filter((p) => `${p.name} ${p.id} ${p.category}`.toLowerCase().includes(q));
    }

    const container = document.getElementById('capacity-bars-list');
    if (!list.length) {
      container.innerHTML = `<div style="font-size:11px;color:#6e6869;text-align:center;padding:12px 0;">Titik tidak ditemukan.</div>`;
      return;
    }

    container.innerHTML = list.map((p) => {
      const st = statusInfo(p.fill);
      const active = p.id === EcoState.ui.selectedPointId;
      return `
        <div class="cap-row ${active ? 'active' : ''}" data-id="${p.id}">
          <div class="cap-top">
            <span class="cap-name">${p.name}</span>
            <span class="cap-val" style="color:${st.textCol}">${fmt(p.weight)} kg · ${p.fill}%</span>
          </div>
          <div class="cap-track">
            <div class="cap-fill" style="width:${p.fill}%;background:${st.bar}"></div>
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.cap-row').forEach((row) => {
      row.addEventListener('click', () => onSelectPoint(row.dataset.id));
    });
  }

  // Compact Activity Feed inside Right Floating Panel
  function renderMiniFeed() {
    const acts = EcoState.getDB().activities.slice(0, 3);
    document.getElementById('mini-activity-feed').innerHTML = acts.map((a) => `
      <div class="mini-feed-item">
        <span><strong>${a.role}:</strong> ${a.action}</span>
        <small>${a.time}</small>
      </div>
    `).join('');
  }

  function updateSelectedPointHUD(pointId) {
    const p = EcoState.getDB().d1_telemetry_points.find((x) => x.id === pointId) || EcoState.getDB().d1_telemetry_points[0];
    if (!p) return;
    const st = statusInfo(p.fill);

    document.getElementById('map-pop-title').textContent = `${p.name} (${p.type})`;
    document.getElementById('map-pop-sub').textContent = `${p.id} • ${fmt(p.weight)} kg • ${p.address || 'Kota Bandung'}`;
    const badge = document.getElementById('map-pop-badge');
    badge.textContent = `${p.fill}%`;
    badge.className = `mini-tag ${st.tag}`;

    // Sync Bottom-Left Hourly Chart with selected point
    document.getElementById('hourly-title').textContent = `Tren Kepenuhan — ${p.name}`;
    const hb = document.getElementById('hourly-now-badge');
    hb.textContent = `${p.fill}%`;
    hb.className = `mini-tag ${st.tag}`;
    EcoCharts.renderHourlyLine('hourly-line-chart', p, 520, 150);
  }

  function renderInputSummary() {
    const db = EcoState.getDB();
    const totalW = db.d1_telemetry_points.reduce((s, p) => s + p.weight, 0);
    const divertedW = db.d2_operational_records.filter((r) => r.diverted).reduce((s, r) => s + r.weight_kg, 0);
    document.getElementById('input-side-summary').innerHTML = `
      <div class="sum-row"><span>Total Timbulan Pilot</span><strong>${fmt(totalW)} kg</strong></div>
      <div class="sum-row"><span>Total Sampah Teralihkan</span><strong class="txt-sage-dark">${fmt(divertedW)} kg</strong></div>
      <div class="sum-row"><span>Ritase TPA Sarimukti</span><strong>${db.meta.ritaseToday} / ${db.meta.tpaQuotaRitPerDay} rit</strong></div>
      <div class="sum-row"><span>Total Catatan D2</span><strong>${db.d2_operational_records.length} entri</strong></div>
    `;
  }

  function renderAlertsDetail(onPickPoint) {
    const points = [...EcoState.getDB().d1_telemetry_points].sort((a, b) => b.fill - a.fill);
    const activeCount = points.filter((p) => p.fill >= 80).length;
    document.getElementById('alert-pill-badge').textContent = `${activeCount} Aktif`;

    const listEl = document.getElementById('alerts-list');
    listEl.innerHTML = points.map((p) => {
      const st = statusInfo(p.fill);
      const selected = p.id === EcoState.ui.selectedPointId;
      return `
        <div class="alert-row ${selected ? 'selected' : ''}" data-id="${p.id}">
          <div>
            <strong>${p.name} (${p.id})</strong>
            <small>${fmt(p.weight)} kg • Jarak ${p.distanceCm} cm • ${p.lastUpdate}</small>
          </div>
          <span class="mini-tag ${st.tag}">${p.fill}%</span>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('.alert-row').forEach((row) => {
      row.addEventListener('click', () => onPickPoint(row.dataset.id));
    });

    const cur = points.find((p) => p.id === EcoState.ui.selectedPointId) || points[0];
    const st = statusInfo(cur.fill);
    document.getElementById('det-id').textContent = `${cur.id} • ${cur.type}`;
    document.getElementById('det-name').textContent = cur.name;
    document.getElementById('det-fill').textContent = `${cur.fill}%`;
    document.getElementById('det-fill').style.color = st.textCol;
    document.getElementById('det-weight').textContent = `${fmt(cur.weight)} kg`;
    document.getElementById('det-latency').textContent = cur.online ? `${cur.distanceCm} cm • ${cur.latencySec} dtk` : `Buffer (${cur.buffered} pkt)`;

    EcoCharts.renderHourlyLine('detail-chart', cur, 640, 165);
  }

  function renderReports() {
    const db = EcoState.getDB();
    const catFilter = document.getElementById('rep-filter').value;
    const rows = db.d2_operational_records.filter((r) => catFilter === 'all' || r.waste_category === catFilter);

    document.getElementById('reports-tbody').innerHTML = rows.map((r) => {
      const tagCls = r.waste_category === 'Organik' ? 'tag-sage' : r.waste_category === 'Daur Ulang' ? 'tag-blush' : 'tag-contrast';
      return `
        <tr>
          <td style="font-family:monospace;color:#6e6869;white-space:nowrap;">${r.timestamp}</td>
          <td><strong>${r.point_id}</strong></td>
          <td><span class="mini-tag ${tagCls}">${r.waste_category}</span></td>
          <td class="text-right"><strong>${fmt(r.weight_kg)}</strong></td>
          <td>${r.destination}</td>
          <td style="color:#6e6869;">${r.measurement_source}</td>
        </tr>
      `;
    }).join('');

    renderAuditLogs();
  }

  function renderAuditLogs() {
    const logs = EcoState.getDB().auditLogs.slice(0, 4);
    document.getElementById('audit-log-list').innerHTML = logs.map((l) => `<div class="audit-item"><span>${l}</span></div>`).join('');
  }

  return {
    renderKPIs,
    renderCapacityBars,
    renderMiniFeed,
    updateSelectedPointHUD,
    renderInputSummary,
    renderAlertsDetail,
    renderReports,
    renderAuditLogs
  };
})();
