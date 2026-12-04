// EcoTrack IoT — Controller: router halaman website + dashboard interaktif
(() => {
  const PAGES = ['beranda', 'profil', 'prototype', 'dashboard'];
  const TABS = ['overview', 'alerts', 'input', 'reports'];

  function handleBarClick(idx) {
    EcoState.ui.activeXIndex = idx;
    EcoCharts.renderAccumulatedBars(handleBarClick);
  }

  function handleSelectPoint(id, fly = true) {
    EcoState.ui.selectedPointId = id;
    EcoViews.renderCapacityBars((pid) => handleSelectPoint(pid, true));
    EcoViews.updateSelectedPointHUD(id);
    if (fly) EcoCharts.focusMapPoint(id);
  }

  function handleDetailPick(id) {
    EcoState.ui.selectedPointId = id;
    EcoViews.updateSelectedPointHUD(id);
    EcoViews.renderAlertsDetail(handleDetailPick);
  }

  // ---------- ROUTER ----------
  function pageFromHash() {
    const h = (window.location.hash || '').replace('#', '').toLowerCase();
    return PAGES.includes(h) ? h : 'beranda';
  }

  function updateMapVisibility() {
    const showMap = EcoState.ui.page === 'dashboard' && EcoState.ui.activeTab === 'overview';
    document.getElementById('bandung-real-map').classList.toggle('map-hidden', !showMap);
    document.body.classList.toggle('solid-page-mode', EcoState.ui.page === 'dashboard' && !showMap);
    document.getElementById('btn-recenter-map').classList.toggle('hidden', !showMap);
    return showMap;
  }

  function showPage(page) {
    EcoState.ui.page = page;
    PAGES.forEach((p) => {
      document.getElementById('page-' + p).classList.toggle('is-active', p === page);
    });
    document.querySelectorAll('.nav-link').forEach((a) => {
      a.classList.toggle('active', a.dataset.page === page);
    });
    document.body.classList.toggle('dash-active', page === 'dashboard');
    document.body.classList.toggle('proto-active', page === 'prototype');
    window.scrollTo(0, 0);

    if (page === 'prototype') {
      updateMapVisibility();
      if (window.EcoProto3D) EcoProto3D.mount();
      return;
    }
    if (window.EcoProto3D) EcoProto3D.unmount();

    if (page === 'dashboard') {
      switchTab(EcoState.ui.activeTab || 'overview');
    } else {
      updateMapVisibility();
      EcoSite.render(page);
    }
  }

  // ---------- DASHBOARD SUB-TABS ----------
  function switchTab(tab) {
    EcoState.ui.activeTab = tab;
    TABS.forEach((t) => {
      document.getElementById('view-' + t).classList.toggle('hidden', t !== tab);
      document.getElementById('nav-' + t).classList.toggle('active', t === tab);
    });
    const showMap = updateMapVisibility();
    renderAll();
    if (showMap) setTimeout(() => EcoCharts.refreshMapSize(), 80);
  }

  function renderAll() {
    if (EcoState.ui.page !== 'dashboard') return;
    EcoViews.renderKPIs();

    if (EcoState.ui.activeTab === 'overview') {
      EcoCharts.renderRealBandungMap(
        (id) => handleSelectPoint(id, false),
        (id) => {
          EcoState.ui.selectedPointId = id;
          switchTab('alerts');
        }
      );
      EcoViews.renderCapacityBars((pid) => handleSelectPoint(pid, true));
      EcoCharts.renderCompositionDonut();
      EcoViews.renderMiniFeed();
      EcoViews.updateSelectedPointHUD(EcoState.ui.selectedPointId);
      EcoCharts.renderAccumulatedBars(handleBarClick);
    }
    if (EcoState.ui.activeTab === 'input') EcoViews.renderInputSummary();
    if (EcoState.ui.activeTab === 'alerts') EcoViews.renderAlertsDetail(handleDetailPick);
    if (EcoState.ui.activeTab === 'reports') EcoViews.renderReports();
  }

  // ---------- FORM & ACTIONS ----------
  function populateFormSelects() {
    const select = document.getElementById('f-point');
    select.innerHTML = EcoState.getDB().d1_telemetry_points
      .map((p) => `<option value="${p.id}">${p.id} — ${p.name}</option>`)
      .join('');
    syncTripField();
  }

  function syncTripField() {
    const isTpa = document.getElementById('f-dest').value.includes('TPA');
    const wrap = document.getElementById('trip-wrap');
    const input = document.getElementById('f-trip');
    wrap.classList.toggle('disabled', !isTpa);
    input.disabled = !isTpa;
    if (isTpa && !input.value) {
      input.value = 'RIT-BDG-' + (EcoState.getDB().meta.ritaseToday + 1);
    }
  }

  function toggleRole() {
    EcoState.ui.role = EcoState.ui.role === 'admin' ? 'operator' : 'admin';
    const isAdmin = EcoState.ui.role === 'admin';
    const av = document.getElementById('role-avatar');
    av.textContent = isAdmin ? 'DLH' : 'TPS';
    av.classList.toggle('operator', !isAdmin);
    document.getElementById('role-name').textContent = isAdmin ? 'Admin DLH' : 'Operator TPS';

    const rbac = document.getElementById('rbac-status-pill');
    rbac.textContent = isAdmin ? 'Mode Admin' : 'Mode Operator';
    rbac.className = `mini-tag ${isAdmin ? 'tag-sage' : 'tag-blush'}`;

    EcoState.getDB().auditLogs.unshift(`${new Date().toTimeString().slice(0, 5)} • Peran aktif dialihkan ke ${isAdmin ? 'Admin DLH Kota Bandung' : 'Operator TPS'}`);
    EcoViews.renderAuditLogs();
  }

  function exportCSV() {
    if (EcoState.ui.apiConnected) {
      window.location.href = '/api/export.csv';
      return;
    }
    const records = EcoState.getDB().d2_operational_records;
    const header = 'timestamp,point_id,waste_category,weight_kg,destination,trip_number,measurement_source,diverted,operator_id';
    const lines = records.map((r) =>
      `"${r.timestamp}","${r.point_id}","${r.waste_category}",${r.weight_kg},"${r.destination}","${r.trip_number}","${r.measurement_source}",${r.diverted},"${r.operator_id}"`
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Laporan_EcoTrack_IoT_Bandung.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function bindEvents() {
    window.addEventListener('hashchange', () => showPage(pageFromHash()));

    document.querySelectorAll('.nav-pill').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('btn-recenter-map').addEventListener('click', () => EcoCharts.recenterMap());
    document.getElementById('btn-role-header').addEventListener('click', toggleRole);
    document.getElementById('btn-map-detail').addEventListener('click', () => switchTab('alerts'));
    document.getElementById('btn-quick-input').addEventListener('click', () => switchTab('input'));
    document.getElementById('btn-see-all-rep').addEventListener('click', () => switchTab('reports'));

    document.getElementById('global-search').addEventListener('input', (e) => {
      EcoState.ui.searchQuery = e.target.value.trim().toLowerCase();
      EcoViews.renderCapacityBars((pid) => handleSelectPoint(pid, true));
    });

    document.querySelectorAll('.period-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        EcoState.ui.period = btn.dataset.period;
        EcoState.ui.activeXIndex = 4;
        document.querySelectorAll('.period-btn').forEach((b) => b.classList.toggle('active', b === btn));
        EcoCharts.renderAccumulatedBars(handleBarClick);
      });
    });

    document.getElementById('f-dest').addEventListener('change', syncTripField);
    document.getElementById('ops-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        point_id: document.getElementById('f-point').value,
        waste_category: document.getElementById('f-category').value,
        weight_kg: parseFloat(document.getElementById('f-weight').value),
        measurement_source: document.getElementById('f-source').value,
        fill_level_pct: parseInt(document.getElementById('f-fill').value, 10),
        destination: document.getElementById('f-dest').value,
        trip_number: document.getElementById('f-trip').value.trim(),
        is_fallback: document.getElementById('f-fallback').checked,
        actor_role: EcoState.ui.role,
        actor_name: EcoState.ui.role === 'admin' ? 'Admin DLH' : 'Petugas TPS',
        operator_id: EcoState.ui.role === 'admin' ? 'ADM-DLH-01' : 'OP-TPS-01'
      };
      await EcoState.postOperational(payload);
      EcoState.ui.selectedPointId = payload.point_id;
      const toast = document.getElementById('form-toast');
      toast.textContent = `Tersimpan ke D2 Data Operasional: ${payload.point_id} • ${payload.waste_category} ${payload.weight_kg.toLocaleString('id-ID')} kg (Kepenuhan ${payload.fill_level_pct}%).`;
      toast.classList.remove('hidden');
      setTimeout(() => toast.classList.add('hidden'), 4500);
      renderAll();
    });

    document.getElementById('btn-dispatch').addEventListener('click', async () => {
      await EcoState.dispatchTruck(EcoState.ui.selectedPointId);
      renderAll();
    });

    document.getElementById('rep-filter').addEventListener('change', () => EcoViews.renderReports());
    document.getElementById('btn-export-csv').addEventListener('click', exportCSV);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await EcoState.init();
    const badge = document.getElementById('conn-badge');
    if (EcoState.ui.apiConnected) {
      badge.textContent = 'API Server Aktif';
      badge.classList.add('api-live');
    } else {
      badge.textContent = 'Mode Offline (Local)';
    }
    populateFormSelects();
    bindEvents();
    showPage(pageFromHash());

    // Start live MQTT listener for Wokwi ESP32 telemetry
    if (window.EcoMqtt) {
      EcoMqtt.connect((pt) => {
        EcoState.ui.selectedPointId = pt.id;
        if (window.EcoProto3D) EcoProto3D.onExternalTelemetry(pt);
        if (EcoState.ui.page === 'dashboard') {
          renderAll();
        } else if (EcoState.ui.page !== 'prototype') {
          EcoSite.render(EcoState.ui.page);
        }
      });
    }
  });
})();
