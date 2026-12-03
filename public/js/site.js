// EcoTrack IoT — Konten dinamis halaman website (Beranda & Profil)
window.EcoSite = (() => {
  const fmt = EcoCharts.fmtNum;

  function tagFor(fill) {
    if (fill >= 80) return 'tag-contrast';
    if (fill >= 60) return 'tag-dark';
    return 'tag-sage';
  }

  function renderHome() {
    const db = EcoState.getDB();
    const totalW = db.d1_telemetry_points.reduce((s, p) => s + p.weight, 0);
    const alarms = db.d1_telemetry_points.filter((p) => p.fill >= db.meta.alertThresholdPct).length;
    document.getElementById('home-live-weight').textContent = `${fmt(totalW)} kg`;
    document.getElementById('home-live-alarm').textContent = `${alarms} titik`;
    document.getElementById('home-live-ritase').textContent = `${db.meta.ritaseToday} / ${db.meta.tpaQuotaRitPerDay}`;
  }

  function renderProfile() {
    const grid = document.getElementById('profile-pilot-grid');
    const points = EcoState.getDB().d1_telemetry_points;
    grid.innerHTML = points.map((p) => `
      <article class="pilot-profile">
        <div class="pp-top">
          <span class="mini-tag tag-sage">${p.type}</span>
          <span class="mini-tag ${tagFor(p.fill)}">${p.fill}% terisi</span>
        </div>
        <h3>${p.name}</h3>
        <p class="pp-id">${p.id}</p>
        <p class="pp-addr">${p.address || 'Kota Bandung'}</p>
        <div class="pp-meta"><span>Koordinat</span><strong>${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}</strong></div>
        <div class="pp-meta"><span>Kapasitas</span><strong>${fmt(p.weight)} / ${fmt(p.maxWeight)} kg</strong></div>
        <button class="btn-sage-xs" type="button" data-open="${p.id}">Lihat di Dashboard</button>
      </article>
    `).join('');

    grid.querySelectorAll('[data-open]').forEach((btn) => {
      btn.addEventListener('click', () => {
        EcoState.ui.selectedPointId = btn.dataset.open;
        EcoState.ui.activeTab = 'overview';
        window.location.hash = '#dashboard';
      });
    });
  }

  function render(page) {
    if (page === 'beranda') renderHome();
    if (page === 'profil') renderProfile();
  }

  return { render };
})();
