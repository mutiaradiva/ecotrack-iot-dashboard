// EcoTrack IoT — 3D Interactive Prototype CAD & Wokwi Simulator Studio
// Memodelkan Kontainer Arm-Roll 6 m3 DLH Kota Bandung + Rangkaian IoT Wokwi lengkap (bisa dibedah & di-play)
window.EcoProto3D = (() => {
  const CONTAINER_H_CM = 150.0; // standar kontainer arm-roll 6 m3 DLH
  const MAX_WEIGHT_KG = 1500.0; // kapasitas efektif 6 m3
  const DEMO_WEIGHT_MULT = 30.0; // slider 0-50 kg Wokwi x 30 = 0-1.500 kg
  const ALERT_THRESHOLD = 80;

  // Spesifikasi detail tiap komponen (sinkron dengan diagram.json & sketch.ino Wokwi + Proposal)
  const COMPONENT_SPECS = {
    all: {
      badge: 'ASSEMBLY LENGKAP • 4 LAPIS',
      name: 'EcoTrack IoT — Unit PTS-BDG-01',
      desc: 'Purwarupa lengkap Kontainer Arm-Roll 6 m³ DLH Kota Bandung yang dilengkapi pod sensor IP67 di bagian atas (ESP32, Ultrasonik, HX711, LCD 16×2, LED) dan platform timbang 4× Load Cell di bagian bawah.',
      pins: [
        ['Standar Kontainer', 'Arm-Roll 6 m³ (T 150 cm)'],
        ['Kapasitas Beban', '1.500 kg (Slider 50 kg × 30)'],
        ['Ambang Alarm', '≥80% (≤30 cm / ≥1.200 kg)'],
        ['Protokol Kirim', 'Wi-Fi 2,4 GHz → MQTT']
      ]
    },
    body: {
      badge: 'STRUKTUR MEKANIS • DLH BANDUNG',
      name: 'Body Kontainer Arm-Roll 6 m³',
      desc: 'Wadah baja UNP & plat bergelombang (3,2 × 1,9 × 1,5 m) dengan rangka pengait truk arm-roll (hook-lift) di depan, pintu kupu-kupu belakang, roda besi belakang, tutup cuaca berengsel, serta plat ID QR PTS-BDG-01.',
      pins: [
        ['Dimensi Efektif', '320 × 190 × 150 cm (6 m³)'],
        ['Material Rangka', 'Baja UNP + Plat Mild Steel'],
        ['Identitas Titik', 'Label QR Tetap PTS-BDG-01'],
        ['Fitur Bedah', 'Tutup & dinding depan terbuka']
      ]
    },
    esp32: {
      badge: 'LAPISAN 1 & 2 • MIKROKONTROLER',
      name: 'ESP32 DevKit v4 + Enclosure IP67',
      desc: 'Otak pengolah telemetri di dalam kotak pelindung kedap air/debu (IP67). Membaca sensor jarak & berat, menghitung persentase kepenuhan, mengelola local buffer saat Wi-Fi putus, serta mengirim JSON via MQTT.',
      pins: [
        ['Board Wokwi', 'board-esp32-devkit-c-v4'],
        ['Jaringan', 'Wi-Fi 802.11 b/g/n 2,4 GHz'],
        ['MQTT Broker', 'broker.hivemq.com : 1883'],
        ['Mitigasi Offline', 'RAM Local Buffer (16 paket)']
      ]
    },
    ultrasonic: {
      badge: 'SENSOR LEVEL • FR-03',
      name: 'Ultrasonik HC-SR04 / DFRobot A02YYUW',
      desc: 'Terpasang di bawah tutup kontainer menghadap ke permukaan tumpukan sampah. Di lapangan memakai DFRobot A02YYUW (IP67), disimulasikan di Wokwi menggunakan HC-SR04 pada pin GPIO 5 & 18.',
      pins: [
        ['Pin TRIG (Kuning)', 'ESP32 GPIO 5'],
        ['Pin ECHO (Oranye)', 'ESP32 GPIO 18'],
        ['Rentang Ukur', '3 – 150 cm (Target ≤±5%)'],
        ['Pemicu Alarm', 'Jarak ≤ 30 cm (≥ 80% vol)']
      ]
    },
    loadcell: {
      badge: 'SENSOR BERAT • FR-01',
      name: 'Platform 4× Load Cell + Amplifier HX711',
      desc: 'Empat sensor regangan (strain gauge) di sudut rangka bawah kontainer terhubung jembatan Wheatstone ke modul ADC 24-bit HX711. Membaca berat sampah masuk untuk memastikan beban tidak melebihi batas angkut.',
      pins: [
        ['Pin DT / DOUT (Cyan)', 'ESP32 GPIO 19'],
        ['Pin SCK (Ungu)', 'ESP32 GPIO 23'],
        ['Kalibrasi Wokwi', 'Scale 420.0 • Offset 0'],
        ['Pemicu Alarm', 'Berat ≥ 1.200 kg (≥ 80%)']
      ]
    },
    lcd: {
      badge: 'ANTARMUKA LOKAL • LAPANGAN',
      name: 'LCD 16×2 I2C (Alamat 0x27)',
      desc: 'Layar tampilan lokal pada sisi depan box IoT agar petugas TPS dapat langsung membaca ID titik, persentase kepenuhan, berat terukur (kg), dan status NORMAL / ALARM! / BUFFER tanpa membuka HP.',
      pins: [
        ['Pin SDA (Biru)', 'ESP32 GPIO 21'],
        ['Pin SCL (Hijau)', 'ESP32 GPIO 22'],
        ['Alamat I2C', '0x27 (16 kolom × 2 baris)'],
        ['Daya', '5V VCC & GND']
      ]
    },
    leds: {
      badge: 'INDIKATOR VISUAL • FR-04',
      name: 'LED Alarm Merah & Normal Hijau (220Ω)',
      desc: 'Dua indikator LED berpelindung resistor 220Ω sesuai rangkaian Wokwi: LED Hijau menyala saat kondisi normal (<80% & MQTT aktif), sedangkan LED Merah menyala otomatis saat volume atau berat mencapai ≥80%.',
      pins: [
        ['LED Merah ALARM', 'GPIO 26 + Resistor 220Ω'],
        ['LED Hijau NORMAL', 'GPIO 25 + Resistor 220Ω'],
        ['Logika Alarm', 'max(volPct, weightPct) ≥ 80%'],
        ['Status Buffer', 'LED Hijau padam saat offline']
      ]
    },
    waste: {
      badge: 'OBJEK PANTAU • TIMBULAN',
      name: 'Tumpukan Sampah & Gelombang Ultrasonik',
      desc: 'Visualisasi real-time tinggi permukaan sampah di dalam bak kontainer beserta kerucut gelombang ultrasonik dari sensor atas. Warna dan ketinggian berubah otomatis mengikuti pembacaan sensor.',
      pins: [
        ['Komposisi Bandung', '44,9% Org • 37,9% Daur • 17,2% Res'],
        ['Tinggi Efektif', '150 cm (0% s.d. 100%)'],
        ['Kerucut Sensor', 'Sage (Normal) / Merah (≥80%)'],
        ['Sync Live', 'Sinkron dgn Wokwi & Dashboard']
      ]
    }
  };

  // Preset kamera (theta = horizontal rad, phi = polar rad, radius, target [x,y,z])
  const CAM_PRESETS = {
    all:        { theta: 0.72,  phi: 1.08, radius: 5.7, target: [0.0, 0.55, 0.0] },
    body:       { theta: -0.68, phi: 1.12, radius: 5.5, target: [0.0, 0.65, 0.0] },
    iot:        { theta: 0.35,  phi: 0.92, radius: 2.35, target: [0.0, 1.58, 0.62] },
    ultrasonic: { theta: 0.62,  phi: 1.02, radius: 2.45, target: [0.0, 1.32, 0.0] },
    loadcell:   { theta: 0.85,  phi: 1.28, radius: 3.85, target: [0.0, -0.18, 0.0] },
    top:        { theta: 0.02,  phi: 0.22, radius: 5.4, target: [0.0, 0.6, 0.0] }
  };

  // 5 Tahap Playable Demo (40 detik total — cocok banget buat rekaman video demo!)
  const DEMO_STAGES = [
    {
      t0: 0, t1: 7.5,
      step: 'Tahap 1/5 • Pengenalan Body Kontainer',
      text: 'Kontainer Arm-Roll 6 m³ standar DLH Kota Bandung (tinggi efektif 150 cm, kapasitas 1.500 kg) dengan plat QR PTS-BDG-01, rangka hook-lift, dan box IoT IP67 terpasang di sisi atas.',
      viewMode: 'assembled',
      explode: 0,
      distCm: 98,
      weightSlider: 14,
      wifi: true,
      focus: 'body',
      cam: { theta: 0.65, phi: 1.08, radius: 5.6, target: [0, 0.6, 0], spin: 0.24 }
    },
    {
      t0: 7.5, t1: 16.0,
      step: 'Tahap 2/5 • Bedah Struktur & Komponen IoT Wokwi',
      text: 'Mode Bedah (Exploded View) membuka tutup kontainer, penutup IP67, dan platform bawah untuk memperlihatkan ESP32 DevKit v4, Ultrasonik HC-SR04/A02YYUW, HX711 + 4× Load Cell, LCD 16×2 I2C, LED indikator, dan kabel jumper.',
      viewMode: 'exploded',
      explode: 100,
      distCm: 98,
      weightSlider: 14,
      wifi: true,
      focus: 'esp32',
      cam: { theta: 0.48, phi: 0.96, radius: 4.5, target: [0, 0.95, 0.25], spin: -0.18 }
    },
    {
      t0: 16.0, t1: 24.0,
      step: 'Tahap 3/5 • Pengisian Sampah & Akuisisi Dual-Sensor',
      text: 'Mode X-Ray menampilkan tumpukan sampah yang mulai naik. Sensor Ultrasonik mengukur jarak permukaan menyempit dan 4× Load Cell bawah menimbang beban secara bersamaan (masih di bawah ambang 80%, LED Hijau NORMAL).',
      viewMode: 'xray',
      explode: 24,
      distCmFrom: 98, distCmTo: 42,
      weightFrom: 14, weightTo: 32,
      wifi: true,
      focus: 'ultrasonic',
      cam: { theta: 0.78, phi: 1.05, radius: 4.9, target: [0, 0.65, 0], spin: 0.12 }
    },
    {
      t0: 24.0, t1: 32.5,
      step: 'Tahap 4/5 • Kondisi Kritis ≥80% → Alarm LED Merah & MQTT',
      text: 'Jarak mencapai ≤30 cm (18 cm = 88%) dan berat ≥1.200 kg (1.320 kg = 88%). LED Merah (GPIO 26) menyala terang, LCD 16×2 berubah menjadi ALARM!, dan paket JSON MQTT dikirim real-time ke Dashboard DLH.',
      viewMode: 'xray',
      explode: 45,
      distCmFrom: 42, distCmTo: 18,
      weightFrom: 32, weightTo: 44,
      wifi: true,
      focus: 'leds',
      cam: { theta: 0.32, phi: 0.94, radius: 3.1, target: [0, 1.38, 0.52], spin: -0.08 },
      pushDashAt: 26.0
    },
    {
      t0: 32.5, t1: 40.0,
      step: 'Tahap 5/5 • Penugasan Armada & Kembali Normal',
      text: 'Setelah armada DLH mengosongkan kontainer berdasarkan prioritas alarm, ketinggian sampah dan beban kembali rendah (18%, 210 kg). LED Hijau (GPIO 25) menyala kembali dan kontainer siap menerima setoran berikutnya.',
      viewMode: 'assembled',
      explode: 0,
      distCmFrom: 18, distCmTo: 123,
      weightFrom: 44, weightTo: 7,
      wifi: true,
      focus: 'all',
      cam: { theta: 0.72, phi: 1.08, radius: 5.7, target: [0, 0.55, 0], spin: 0.16 },
      pushDashAt: 35.5
    }
  ];

  // Runtime state
  const state = {
    initialized: false,
    active: false,
    viewMode: 'assembled', // assembled | exploded | xray
    explodeTarget: 0,      // 0..1
    explodeCurrent: 0,     // 0..1
    distCm: 88,            // 3..150 cm
    weightSlider: 18,      // 0..50 kg Wokwi slider (x30 -> kg)
    wifiOnline: true,
    syncDash: false,
    bufferCount: 0,
    selectedPart: 'all',
    playing: false,
    demoTime: 0,
    demoPushedStage: -1,
    lastSerialLog: '',
    serialLines: []
  };

  // Three.js objects
  let renderer, scene, camera, rafId;
  let clock;
  let raycaster, pointer;
  let rootGroup;
  let bodyStaticGroup, lidGroup, frontWallGroup, rearDoorL, rearDoorR;
  let shellMaterials = [];
  let iotPodGroup, enclosureCoverGroup, electronicsTrayGroup;
  let ultraGroup, esp32Group, hx711Group, lcdGroup, ledGroup;
  let platformGroup, loadCellMeshes = [], loadCellRings = [];
  let wasteMesh, wasteGeo, sonarBeam, sonarRing;
  let lcdCanvas, lcdCtx, lcdTex;
  let ledRedMat, ledGreenMat, ledRedLight, ledGreenLight;
  let selectableMeshes = [];
  let partGroups = {};

  // Camera orbit state
  const camState = {
    theta: CAM_PRESETS.all.theta,
    phi: CAM_PRESETS.all.phi,
    radius: CAM_PRESETS.all.radius,
    target: [0, 0.55, 0],
    goalTheta: CAM_PRESETS.all.theta,
    goalPhi: CAM_PRESETS.all.phi,
    goalRadius: CAM_PRESETS.all.radius,
    goalTarget: [0, 0.55, 0],
    dragging: false,
    panning: false,
    lastX: 0,
    lastY: 0,
    downX: 0,
    downY: 0
  };

  function computeMetrics() {
    const volPct = Math.max(0, Math.min(100, Math.round(((CONTAINER_H_CM - state.distCm) / CONTAINER_H_CM) * 100)));
    const weightKg = Math.round(state.weightSlider * DEMO_WEIGHT_MULT);
    const weightPct = Math.max(0, Math.min(100, Math.round((weightKg / MAX_WEIGHT_KG) * 100)));
    const fillPct = Math.max(volPct, weightPct);
    const isAlarm = fillPct >= ALERT_THRESHOLD;
    return { volPct, weightKg, weightPct, fillPct, isAlarm };
  }

  // ---------- DYNAMIC CANVAS TEXTURES ----------
  function makeQrTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 320;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f6f8f0';
    ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = '#363c1d';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 304);

    ctx.fillStyle = '#363c1d';
    ctx.fillRect(14, 14, 228, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ECOTRACK IoT', 128, 43);

    // Deterministic QR matrix
    const startX = 48, startY = 74, cell = 10, n = 16;
    ctx.fillStyle = '#161314';
    for (let r = 0; r < n; r++) {
      for (let col = 0; col < n; col++) {
        const finder =
          (r < 5 && col < 5) ||
          (r < 5 && col >= n - 5) ||
          (r >= n - 5 && col < 5);
        const hash = ((r * 31 + col * 17 + r * col * 7) % 11) < 5;
        if (finder) {
          const lr = r < 5 ? r : r - (n - 5);
          const lc = col < 5 ? col : col - (n - 5);
          if (lr === 0 || lr === 4 || lc === 0 || lc === 4 || (lr === 2 && lc === 2)) {
            ctx.fillRect(startX + col * cell, startY + r * cell, cell, cell);
          }
        } else if (hash) {
          ctx.fillRect(startX + col * cell, startY + r * cell, cell, cell);
        }
      }
    }

    ctx.fillStyle = '#161314';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('PTS-BDG-01', 128, 268);
    ctx.font = '600 13px sans-serif';
    ctx.fillStyle = '#5c6434';
    ctx.fillText('TPS GEDEBAGE • DLH BANDUNG', 128, 294);
    return new THREE.CanvasTexture(c);
  }

  function makeHazardTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d9b53f';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#1a1c17';
    for (let x = -64; x < 320; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 20, 64);
      ctx.lineTo(x + 52, 0);
      ctx.lineTo(x + 32, 0);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    return tex;
  }

  function makeEsp32LabelTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#b9c0c7';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#7e868d';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 240);
    ctx.fillStyle = '#2a3036';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ESP32', 128, 108);
    ctx.font = 'bold 20px monospace';
    ctx.fillText('WROOM-32', 128, 144);
    ctx.font = '600 15px sans-serif';
    ctx.fillText('Wi-Fi • MQTT', 128, 184);
    return new THREE.CanvasTexture(c);
  }

  function makeLcdCanvas() {
    lcdCanvas = document.createElement('canvas');
    lcdCanvas.width = 512;
    lcdCanvas.height = 192;
    lcdCtx = lcdCanvas.getContext('2d');
    lcdTex = new THREE.CanvasTexture(lcdCanvas);
    redrawLcdTexture();
    return lcdTex;
  }

  function redrawLcdTexture() {
    if (!lcdCtx || !lcdTex) return;
    const { weightKg, fillPct, isAlarm } = computeMetrics();
    const line1 = `PTS-BDG-01 ${String(fillPct).padStart(3, ' ')}% `;
    const statusWord = isAlarm ? 'ALARM!  ' : (!state.wifiOnline ? 'BUFFER  ' : 'NORMAL  ');
    const line2 = `${String(weightKg).padStart(4, ' ')}kg ${statusWord}`;

    // Backlight background
    lcdCtx.fillStyle = isAlarm ? '#648f22' : '#4f851e';
    lcdCtx.fillRect(0, 0, 512, 192);

    // Subtle character cell grid
    lcdCtx.fillStyle = 'rgba(0, 0, 0, 0.11)';
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 16; col++) {
        lcdCtx.fillRect(16 + col * 30, 24 + row * 78, 25, 62);
      }
    }

    lcdCtx.fillStyle = '#0c1c06';
    lcdCtx.font = 'bold 42px Consolas, monospace';
    lcdCtx.textBaseline = 'top';
    lcdCtx.fillText(line1, 18, 32);
    lcdCtx.fillText(line2, 18, 110);

    lcdTex.needsUpdate = true;

    // Also update 2D Wokwi LCD preview in sidebar
    const elLcd = document.getElementById('proto-lcd-text');
    if (elLcd) elLcd.textContent = `${line1}\n${line2}`;
  }

  // Helper to tag meshes for raycasting selection
  function tagPart(obj, partKey) {
    obj.traverse((child) => {
      if (child.isMesh) {
        child.userData.partKey = partKey;
        selectableMeshes.push(child);
      }
    });
  }

  // Helper to build a curved 3D jumper wire matching Wokwi colors
  function addJumperWire(parent, pointsArr, colorHex, radius = 0.0085) {
    const pts = pointsArr.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 18, radius, 8, false);
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, metalness: 0.1 });
    const mesh = new THREE.Mesh(geo, mat);
    parent.add(mesh);
    return mesh;
  }

  // ---------- BUILD 3D PROTOTYPE SCENE ----------
  function buildScene() {
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x121610, 0.042);

    const canvas = document.getElementById('proto-3d-canvas');
    const w = canvas.clientWidth || 800;
    const h = canvas.clientHeight || 560;
    camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 80);

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    // Studio Lighting (3-point + hemisphere)
    const hemi = new THREE.HemisphereLight(0xeef5d8, 0x1e241b, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffbe8, 1.35);
    keyLight.position.set(5.5, 8.5, 5.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    const d = 4.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9aa067, 0.65);
    rimLight.position.set(-6, 4.5, -5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xe7dcd9, 0.35);
    fillLight.position.set(-3, 2, 6);
    scene.add(fillLight);

    // CAD Floor Grid + Ground Disc
    const floorGrid = new THREE.GridHelper(16, 32, 0x6b7444, 0x262d22);
    floorGrid.position.y = -0.36;
    scene.add(floorGrid);

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.ShadowMaterial({ opacity: 0.35 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.355;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    buildWeighingPlatform();
    buildContainerBody();
    buildWasteAndSonar();
    buildIotPod();

    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();
    clock = new THREE.Clock();
  }

  // 1. PLATFORM PENIMBANGAN & 4x LOAD CELL (BAWAH)
  function buildWeighingPlatform() {
    platformGroup = new THREE.Group();
    rootGroup.add(platformGroup);
    partGroups.loadcell = platformGroup;

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x2b3025, roughness: 0.55, metalness: 0.65 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x3f4734, roughness: 0.65, metalness: 0.45 });
    const alumMat = new THREE.MeshStandardMaterial({ color: 0xc8d0d6, roughness: 0.32, metalness: 0.85 });
    const strainMat = new THREE.MeshStandardMaterial({ color: 0xd9a738, roughness: 0.4, metalness: 0.3 });

    // Lower steel base resting on ground
    const lowerBase = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.06, 2.08), frameMat);
    lowerBase.position.y = -0.32;
    lowerBase.receiveShadow = true;
    platformGroup.add(lowerBase);

    // Upper weighing plate (container rests on this)
    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.07, 1.98), deckMat);
    upperDeck.position.y = -0.06;
    upperDeck.castShadow = true;
    upperDeck.receiveShadow = true;
    platformGroup.add(upperDeck);

    // 4x Corner 50 kg Strain-Gauge Load Cells (matching Wokwi HX711 4-cell array!)
    const corners = [
      [-1.35, -0.19, -0.76],
      [ 1.35, -0.19, -0.76],
      [-1.35, -0.19,  0.76],
      [ 1.35, -0.19,  0.76]
    ];

    loadCellMeshes = [];
    loadCellRings = [];
    corners.forEach(([cx, cy, cz], idx) => {
      const cellG = new THREE.Group();
      cellG.position.set(cx, cy, cz);

      // Aluminum load cell block with central shear hole
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.24), alumMat);
      block.castShadow = true;
      cellG.add(block);

      // Yellow strain gauge patch on top
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.1), strainMat);
      cellG.add(patch);

      // Glowing stress ring around each load cell
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0x9aa067,
        emissive: 0x9aa067,
        emissiveIntensity: 0.45,
        roughness: 0.3
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 10, 24), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.04;
      cellG.add(ring);

      platformGroup.add(cellG);
      loadCellMeshes.push(cellG);
      loadCellRings.push(ringMat);

      // Bridge cable running from each load cell to center junction box
      const cableColor = idx % 2 === 0 ? 0xe04848 : 0x24282c;
      addJumperWire(platformGroup, [
        [cx, cy, cz],
        [cx * 0.55, -0.25, cz * 0.55],
        [0, -0.24, 0]
      ], cableColor, 0.014);
    });

    // Junction box under platform + armored conduit up to HX711
    const jbox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.26), frameMat);
    jbox.position.set(0, -0.23, 0);
    platformGroup.add(jbox);

    // Armored cable rising along container front-left corner to HX711 inside IP67 pod
    addJumperWire(platformGroup, [
      [0, -0.23, 0],
      [0, -0.23, 0.98],
      [-0.38, 0.15, 0.99],
      [-0.38, 1.35, 0.99]
    ], 0x22c3c8, 0.016);

    tagPart(platformGroup, 'loadcell');
  }

  // 2. BODY KONTAINER ARM-ROLL 6 m3 (DLH KOTA BANDUNG)
  function buildContainerBody() {
    bodyStaticGroup = new THREE.Group();
    rootGroup.add(bodyStaticGroup);
    partGroups.body = bodyStaticGroup;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x677242, roughness: 0.48, metalness: 0.35 });
    const steelDark = new THREE.MeshStandardMaterial({ color: 0x2a3020, roughness: 0.52, metalness: 0.58 });
    const innerMat = new THREE.MeshStandardMaterial({ color: 0x3b4230, roughness: 0.72, metalness: 0.25 });
    const hookMat = new THREE.MeshStandardMaterial({ color: 0xc99c2e, roughness: 0.35, metalness: 0.72 });
    const frontShellMat = new THREE.MeshStandardMaterial({
      color: 0x737f4a,
      roughness: 0.45,
      metalness: 0.32,
      transparent: true,
      opacity: 1.0
    });
    const sideShellMat = new THREE.MeshStandardMaterial({
      color: 0x677242,
      roughness: 0.48,
      metalness: 0.34,
      transparent: true,
      opacity: 1.0
    });
    shellMaterials = [frontShellMat, sideShellMat];

    const W = 3.2, H = 1.48, D = 1.9;
    const t = 0.055;

    // Container floor plate & UNP longitudinal skids
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.06, D), innerMat);
    floor.position.y = 0.01;
    floor.castShadow = true;
    floor.receiveShadow = true;
    bodyStaticGroup.add(floor);

    [-0.65, 0.65].forEach((zOff) => {
      const skid = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.07, 0.12), steelDark);
      skid.position.set(0, -0.01, zOff);
      bodyStaticGroup.add(skid);
    });

    // Rear wall (-Z) with vertical structural ribs
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, t), sideShellMat);
    backWall.position.set(0, H / 2 + 0.02, -D / 2 + t / 2);
    backWall.castShadow = true;
    bodyStaticGroup.add(backWall);

    for (let x = -1.2; x <= 1.21; x += 0.6) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.065, H, 0.04), steelDark);
      rib.position.set(x, H / 2 + 0.02, -D / 2 - 0.015);
      bodyStaticGroup.add(rib);
    }

    // Left end wall (-X) — Arm-Roll Hook-Lift Front Face!
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(t, H, D), sideShellMat);
    leftWall.position.set(-W / 2 + t / 2, H / 2 + 0.02, 0);
    leftWall.castShadow = true;
    bodyStaticGroup.add(leftWall);

    // Arm-Roll A-Frame & Hook Bar on -X face
    const hookFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.09), steelDark);
    hookFrameL.position.set(-W / 2 - 0.08, 0.68, -0.26);
    bodyStaticGroup.add(hookFrameL);
    const hookFrameR = hookFrameL.clone();
    hookFrameR.position.z = 0.26;
    bodyStaticGroup.add(hookFrameR);
    const hookBar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.56, 16), hookMat);
    hookBar.rotation.x = Math.PI / 2;
    hookBar.position.set(-W / 2 - 0.12, 1.06, 0);
    bodyStaticGroup.add(hookBar);

    // Right end (+X) — Rear Double-Wing Butterfly Doors + Iron Rollers
    rearDoorL = new THREE.Group();
    rearDoorL.position.set(W / 2 - t / 2, H / 2 + 0.02, -D / 2 + 0.04);
    const doorMeshL = new THREE.Mesh(new THREE.BoxGeometry(t, H - 0.04, D / 2 - 0.05), sideShellMat);
    doorMeshL.position.z = (D / 2 - 0.05) / 2;
    rearDoorL.add(doorMeshL);
    bodyStaticGroup.add(rearDoorL);

    rearDoorR = new THREE.Group();
    rearDoorR.position.set(W / 2 - t / 2, H / 2 + 0.02, D / 2 - 0.04);
    const doorMeshR = new THREE.Mesh(new THREE.BoxGeometry(t, H - 0.04, D / 2 - 0.05), sideShellMat);
    doorMeshR.position.z = -(D / 2 - 0.05) / 2;
    rearDoorR.add(doorMeshR);
    bodyStaticGroup.add(rearDoorR);

    // Rear steel rollers (2 iron wheels)
    [-0.65, 0.65].forEach((zOff) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 20), steelDark);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(W / 2 - 0.16, 0.08, zOff);
      bodyStaticGroup.add(wheel);
    });

    // Top perimeter UNP steel rim
    const rimF = new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.08, 0.08), steelDark);
    rimF.position.set(0, H + 0.03, D / 2);
    bodyStaticGroup.add(rimF);
    const rimB = rimF.clone();
    rimB.position.z = -D / 2;
    bodyStaticGroup.add(rimB);
    const rimL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, D + 0.04), steelDark);
    rimL.position.set(-W / 2, H + 0.03, 0);
    bodyStaticGroup.add(rimL);
    const rimR = rimL.clone();
    rimR.position.x = W / 2;
    bodyStaticGroup.add(rimR);

    // Front Inspection Wall (+Z) — slides forward during Exploded View!
    frontWallGroup = new THREE.Group();
    rootGroup.add(frontWallGroup);

    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, t), frontShellMat);
    frontWall.position.set(0, H / 2 + 0.02, D / 2 - t / 2);
    frontWall.castShadow = true;
    frontWallGroup.add(frontWall);

    // Vertical corrugated ribs on front wall
    for (let x = -1.2; x <= 1.21; x += 0.6) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.065, H, 0.04), steelDark);
      rib.position.set(x, H / 2 + 0.02, D / 2 + 0.015);
      frontWallGroup.add(rib);
    }

    // Hazard stripe strip along lower front edge
    const hazardMat = new THREE.MeshStandardMaterial({ map: makeHazardTexture(), roughness: 0.5 });
    const hazardStrip = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.14, 0.13), hazardMat);
    hazardStrip.position.set(0, 0.16, D / 2 + 0.04);
    frontWallGroup.add(hazardStrip);

    // QR ID Plate (`PTS-BDG-01`) mounted on front-right panel
    const qrMat = new THREE.MeshStandardMaterial({ map: makeQrTexture(), roughness: 0.35 });
    const qrPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.02), qrMat);
    qrPlate.position.set(1.02, 0.88, D / 2 + 0.045);
    frontWallGroup.add(qrPlate);

    // Top Hinged Weather Lid (lifts cleanly upward on Explode!)
    lidGroup = new THREE.Group();
    rootGroup.add(lidGroup);

    const lidTop = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.07, D + 0.08), frontShellMat);
    lidTop.position.set(0, H + 0.11, 0);
    lidTop.castShadow = true;
    lidGroup.add(lidTop);

    // Two loading hatch frames on the roof lid
    [-0.78, 0.78].forEach((xOff) => {
      const hatch = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.04, 1.12), steelMat);
      hatch.position.set(xOff, H + 0.16, -0.05);
      lidGroup.add(hatch);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.035), steelDark);
      handle.position.set(xOff, H + 0.2, 0.38);
      lidGroup.add(handle);
    });

    tagPart(bodyStaticGroup, 'body');
    tagPart(frontWallGroup, 'body');
    tagPart(lidGroup, 'body');
  }

  // 3. MUATAN SAMPAH DINAMIS & GELOMBANG ULTRASONIK
  function buildWasteAndSonar() {
    const wasteGroup = new THREE.Group();
    rootGroup.add(wasteGroup);
    partGroups.waste = wasteGroup;

    // Sculpted bumpy surface inside container
    wasteGeo = new THREE.BoxGeometry(3.04, 1.0, 1.74, 16, 1, 10);
    const pos = wasteGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > 0.4) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const mound =
          Math.sin(x * 2.4) * 0.045 +
          Math.cos(z * 3.1) * 0.04 +
          Math.sin((x + z) * 4.5) * 0.025 +
          (1 - (x * x) / 3.2 - (z * z) / 1.4) * 0.09;
        pos.setY(i, y + mound);
      }
    }
    wasteGeo.computeVertexNormals();

    // Organic/recyclable textured canvas for waste pile
    const wc = document.createElement('canvas');
    wc.width = 256;
    wc.height = 256;
    const wctx = wc.getContext('2d');
    wctx.fillStyle = '#5c5442';
    wctx.fillRect(0, 0, 256, 256);
    const specks = ['#7a844f', '#9c8c64', '#494235', '#c8b89d', '#4d6b53', '#8a5d47'];
    for (let i = 0; i < 360; i++) {
      wctx.fillStyle = specks[i % specks.length];
      wctx.beginPath();
      wctx.ellipse(
        (i * 73) % 256,
        (i * 41) % 256,
        4 + (i % 9),
        3 + (i % 6),
        (i % 6) * 0.5,
        0,
        Math.PI * 2
      );
      wctx.fill();
    }
    const wasteTex = new THREE.CanvasTexture(wc);
    wasteTex.wrapS = wasteTex.wrapT = THREE.RepeatWrapping;
    wasteTex.repeat.set(3, 2);

    const wasteMat = new THREE.MeshStandardMaterial({
      map: wasteTex,
      roughness: 0.88,
      metalness: 0.04
    });
    wasteMesh = new THREE.Mesh(wasteGeo, wasteMat);
    wasteMesh.position.set(0, 0.35, 0);
    wasteGroup.add(wasteMesh);

    // Translucent Ultrasonic Measurement Cone Beam (drops from roof ultrasonic down to waste surface)
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x9aa067,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    sonarBeam = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.0, 24, 1, true), beamMat);
    sonarBeam.position.set(0, 1.0, 0);
    wasteGroup.add(sonarBeam);

    // Animated scanning pulse ring along sonar beam
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xc9e07a,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide
    });
    sonarRing = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.115, 24), ringMat);
    sonarRing.rotation.x = Math.PI / 2;
    sonarRing.position.set(0, 1.0, 0);
    wasteGroup.add(sonarRing);

    tagPart(wasteGroup, 'waste');
  }

  // 4. BOX IOT IP67 + RANGKAIAN LENGKAP WOKWI (ESP32, HC-SR04/A02YYUW, HX711, LCD 16x2, LED 220Ω)
  function buildIotPod() {
    iotPodGroup = new THREE.Group();
    iotPodGroup.position.set(0, 1.56, 0.58);
    rootGroup.add(iotPodGroup);

    // Base enclosure IP67 housing
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x262c28, roughness: 0.48, metalness: 0.28 });
    const gasketMat = new THREE.MeshStandardMaterial({ color: 0x9aa067, roughness: 0.75 });
    const coverMat = new THREE.MeshPhysicalMaterial({
      color: 0xdce6d4,
      transparent: true,
      opacity: 0.28,
      roughness: 0.15,
      metalness: 0.05
    });

    const enclosureBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.76), boxMat);
    enclosureBase.position.y = -0.02;
    enclosureBase.castShadow = true;
    iotPodGroup.add(enclosureBase);

    // Rubber IP67 seal gasket around perimeter
    const gasket = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.025, 0.72), gasketMat);
    gasket.position.y = 0.055;
    iotPodGroup.add(gasket);

    // Clear Polycarbonate IP67 Lid (lifts up smoothly when exploded!)
    enclosureCoverGroup = new THREE.Group();
    iotPodGroup.add(enclosureCoverGroup);

    const coverTop = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 0.76), coverMat);
    coverTop.position.y = 0.155;
    enclosureCoverGroup.add(coverTop);

    // 4 Corner brass IP67 screws
    const screwMat = new THREE.MeshStandardMaterial({ color: 0xd4b254, metalness: 0.85, roughness: 0.25 });
    [[-0.53, -0.32], [0.53, -0.32], [-0.53, 0.32], [0.53, 0.32]].forEach(([sx, sz]) => {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 12), screwMat);
      screw.position.set(sx, 0.25, sz);
      enclosureCoverGroup.add(screw);
    });

    // Inner electronics tray (contains exact Wokwi components!)
    electronicsTrayGroup = new THREE.Group();
    electronicsTrayGroup.position.y = 0.06;
    iotPodGroup.add(electronicsTrayGroup);

    // --- (A) ESP32 DevKit v4 ---
    esp32Group = new THREE.Group();
    esp32Group.position.set(0.02, 0.02, -0.06);
    electronicsTrayGroup.add(esp32Group);
    partGroups.esp32 = esp32Group;

    const pcbDark = new THREE.MeshStandardMaterial({ color: 0x1a2026, roughness: 0.45, metalness: 0.2 });
    const espPcb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.44), pcbDark);
    esp32Group.add(espPcb);

    // ESP32 Aluminum RF Shield with etched text
    const shieldMat = new THREE.MeshStandardMaterial({ map: makeEsp32LabelTexture(), metalness: 0.72, roughness: 0.3 });
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.032, 0.16), shieldMat);
    shield.position.set(0, 0.026, -0.06);
    esp32Group.add(shield);

    // PCB Wi-Fi Antenna strip at top
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9b24c, metalness: 0.9, roughness: 0.25 });
    const ant = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.008, 0.055), goldMat);
    ant.position.set(0, 0.014, -0.18);
    esp32Group.add(ant);

    // Micro-USB port at bottom
    const usbMat = new THREE.MeshStandardMaterial({ color: 0xb0b8bf, metalness: 0.85, roughness: 0.3 });
    const usb = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.028, 0.05), usbMat);
    usb.position.set(0, 0.022, 0.205);
    esp32Group.add(usb);

    // Dual black pin headers with gold pins
    const hdrMat = new THREE.MeshStandardMaterial({ color: 0x111315, roughness: 0.6 });
    [-0.105, 0.105].forEach((hx) => {
      const hdr = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.035, 0.36), hdrMat);
      hdr.position.set(hx, 0.022, 0.01);
      esp32Group.add(hdr);
    });
    tagPart(esp32Group, 'esp32');
    tagPart(enclosureBase, 'esp32');
    tagPart(enclosureCoverGroup, 'esp32');

    // --- (B) HX711 Load Cell Amplifier (Left side, green PCB) ---
    hx711Group = new THREE.Group();
    hx711Group.position.set(-0.38, 0.02, -0.05);
    electronicsTrayGroup.add(hx711Group);

    const hxMat = new THREE.MeshStandardMaterial({ color: 0x1b7a45, roughness: 0.45, metalness: 0.15 });
    const hxPcb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.16), hxMat);
    hx711Group.add(hxPcb);

    const icMat = new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.4 });
    const hxIc = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.05), icMat);
    hxIc.position.y = 0.02;
    hx711Group.add(hxIc);
    tagPart(hx711Group, 'loadcell');

    // --- (C) LCD 16x2 I2C (Front-Right, angled neatly for visibility!) ---
    lcdGroup = new THREE.Group();
    lcdGroup.position.set(0.32, 0.07, 0.14);
    lcdGroup.rotation.x = 0.22;
    electronicsTrayGroup.add(lcdGroup);
    partGroups.lcd = lcdGroup;

    const lcdPcb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.21), hxMat);
    lcdGroup.add(lcdPcb);
    const lcdBezel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.16), icMat);
    lcdBezel.position.y = 0.026;
    lcdGroup.add(lcdBezel);

    const lcdScreenMat = new THREE.MeshBasicMaterial({ map: makeLcdCanvas() });
    const lcdScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.13), lcdScreenMat);
    lcdScreen.rotation.x = -Math.PI / 2;
    lcdScreen.position.y = 0.045;
    lcdGroup.add(lcdScreen);
    tagPart(lcdGroup, 'lcd');

    // --- (D) LED Merah (ALARM GPIO26) & LED Hijau (NORMAL GPIO25) + Resistor 220Ω ---
    ledGroup = new THREE.Group();
    ledGroup.position.set(0.38, 0.025, -0.14);
    electronicsTrayGroup.add(ledGroup);
    partGroups.leds = ledGroup;

    const resMat = new THREE.MeshStandardMaterial({ color: 0xd9b88c, roughness: 0.5 });

    // Red Alarm LED
    ledRedMat = new THREE.MeshStandardMaterial({
      color: 0x992030,
      emissive: 0xff2244,
      emissiveIntensity: 0.1,
      roughness: 0.2,
      transparent: true,
      opacity: 0.92
    });
    const redDome = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), ledRedMat);
    redDome.position.set(0, 0.045, -0.06);
    ledGroup.add(redDome);
    const redBase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 16), icMat);
    redBase.position.set(0, 0.015, -0.06);
    ledGroup.add(redBase);

    // Resistor 220Ω for Red LED
    const res1 = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.08, 10), resMat);
    res1.rotation.z = Math.PI / 2;
    res1.position.set(-0.09, 0.02, -0.06);
    ledGroup.add(res1);

    // Green Normal LED
    ledGreenMat = new THREE.MeshStandardMaterial({
      color: 0x22773e,
      emissive: 0x3cff7a,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      transparent: true,
      opacity: 0.92
    });
    const greenDome = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), ledGreenMat);
    greenDome.position.set(0, 0.045, 0.07);
    ledGroup.add(greenDome);
    const greenBase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 16), icMat);
    greenBase.position.set(0, 0.015, 0.07);
    ledGroup.add(greenBase);

    // Resistor 220Ω for Green LED
    const res2 = res1.clone();
    res2.position.set(-0.09, 0.02, 0.07);
    ledGroup.add(res2);

    // Real glowing point lights for LEDs
    ledRedLight = new THREE.PointLight(0xff2e52, 0, 1.4);
    ledRedLight.position.set(0, 0.12, -0.06);
    ledGroup.add(ledRedLight);

    ledGreenLight = new THREE.PointLight(0x48ff84, 0.85, 1.2);
    ledGreenLight.position.set(0, 0.12, 0.07);
    ledGroup.add(ledGreenLight);

    tagPart(ledGroup, 'leds');

    // --- (E) Sensor Ultrasonik HC-SR04 / A02YYUW (Under-lid center probe looking DOWN into waste!) ---
    ultraGroup = new THREE.Group();
    ultraGroup.position.set(0, 1.47, 0);
    rootGroup.add(ultraGroup);
    partGroups.ultrasonic = ultraGroup;

    const ultraBlue = new THREE.MeshStandardMaterial({ color: 0x1c5ea8, roughness: 0.42, metalness: 0.18 });
    const metalCyl = new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.25, metalness: 0.88 });
    const meshDark = new THREE.MeshStandardMaterial({ color: 0x222629, roughness: 0.7 });

    const uMount = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.22), boxMat);
    uMount.position.y = 0.04;
    ultraGroup.add(uMount);

    const uPcb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.16), ultraBlue);
    uPcb.position.y = 0.005;
    ultraGroup.add(uPcb);

    // Dual cylindrical ultrasonic transducers facing downward
    [-0.085, 0.085].forEach((ux) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.085, 20), metalCyl);
      barrel.position.set(ux, -0.045, 0);
      ultraGroup.add(barrel);
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.006, 18), meshDark);
      face.position.set(ux, -0.088, 0);
      ultraGroup.add(face);
    });
    tagPart(ultraGroup, 'ultrasonic');

    // --- (F) WOKWI COLOR-CODED 3D JUMPER WIRES ---
    // HX711 -> ESP32: DT (cyan GPIO19), SCK (purple GPIO23), VCC (red), GND (black)
    addJumperWire(electronicsTrayGroup, [[-0.27, 0.03, -0.08], [-0.18, 0.09, -0.08], [-0.08, 0.04, -0.08]], 0x26d0ce);
    addJumperWire(electronicsTrayGroup, [[-0.27, 0.03, -0.02], [-0.18, 0.09, -0.02], [-0.08, 0.04, -0.02]], 0x9b59b6);
    addJumperWire(electronicsTrayGroup, [[-0.27, 0.03,  0.02], [-0.17, 0.07,  0.04], [-0.08, 0.04,  0.07]], 0xe03c3c);
    addJumperWire(electronicsTrayGroup, [[-0.27, 0.03,  0.05], [-0.17, 0.05,  0.09], [-0.08, 0.04,  0.11]], 0x1d1f21);

    // ESP32 -> LCD 16x2 I2C: SDA (blue GPIO21), SCL (lime GPIO22)
    addJumperWire(electronicsTrayGroup, [[0.12, 0.04,  0.04], [0.20, 0.10,  0.08], [0.24, 0.08, 0.14]], 0x3498db);
    addJumperWire(electronicsTrayGroup, [[0.12, 0.04,  0.08], [0.21, 0.09,  0.12], [0.26, 0.08, 0.16]], 0x52c41a);

    // ESP32 -> LEDs: GPIO26 Red (crimson wire), GPIO25 Green (green wire)
    addJumperWire(electronicsTrayGroup, [[0.12, 0.04, -0.14], [0.20, 0.09, -0.18], [0.25, 0.03, -0.20]], 0xe63946);
    addJumperWire(electronicsTrayGroup, [[0.12, 0.04, -0.06], [0.21, 0.08, -0.06], [0.25, 0.03, -0.07]], 0x2ecc71);

    // ESP32 -> Ultrasonic Sensor under lid: TRIG (yellow GPIO5), ECHO (orange GPIO18)
    addJumperWire(iotPodGroup, [[-0.06, 0.08, -0.26], [-0.06, 0.06, -0.44], [-0.04, -0.06, -0.58]], 0xf1c40f, 0.009);
    addJumperWire(iotPodGroup, [[ 0.04, 0.08, -0.26], [ 0.04, 0.06, -0.44], [ 0.04, -0.06, -0.58]], 0xf39c12, 0.009);
  }

  // ---------- SYNC 3D VISUALS WITH SENSOR STATE ----------
  function updateHardwareVisuals(logSerial = false) {
    const { volPct, weightKg, weightPct, fillPct, isAlarm } = computeMetrics();

    // 1. Waste pile height (from 5% to 98% inside container height 1.42m)
    if (wasteMesh) {
      const hFrac = Math.max(0.04, volPct / 100);
      const pileH = 1.34 * hFrac;
      wasteMesh.scale.y = pileH;
      wasteMesh.position.y = 0.05 + pileH / 2;

      // Ultrasonic cone from sensor (y=1.38) down to waste surface
      const sensorTipY = (ultraGroup ? ultraGroup.position.y : 1.47) - 0.09;
      const wasteTopY = 0.05 + pileH + 0.04;
      const beamLen = Math.max(0.08, sensorTipY - wasteTopY);
      sonarBeam.scale.y = beamLen;
      sonarBeam.position.y = wasteTopY + beamLen / 2;
      sonarBeam.material.color.setHex(isAlarm ? 0xff3b5c : 0x9aa067);
      sonarBeam.material.opacity = isAlarm ? 0.34 : 0.22;
      sonarRing.material.color.setHex(isAlarm ? 0xff7a90 : 0xcce37c);
    }

    // 2. Load cell stress rings color (sage -> amber -> burgundy-red)
    const stressHex = weightPct >= 80 ? 0xff3b5c : weightPct >= 55 ? 0xe6a83a : 0x9aa067;
    loadCellRings.forEach((mat) => {
      mat.color.setHex(stressHex);
      mat.emissive.setHex(stressHex);
      mat.emissiveIntensity = 0.35 + (weightPct / 100) * 1.1;
    });

    // 3. LEDs + 3D PointLights
    if (ledRedMat && ledGreenMat) {
      ledRedMat.emissiveIntensity = isAlarm ? 2.4 : 0.06;
      ledRedLight.intensity = isAlarm ? 1.8 : 0;

      const greenOn = !isAlarm && state.wifiOnline;
      ledGreenMat.emissiveIntensity = greenOn ? 1.8 : 0.05;
      ledGreenLight.intensity = greenOn ? 1.0 : 0;
    }

    // 4. Live 3D LCD Texture + Sidebar Wokwi Preview
    redrawLcdTexture();

    // 5. Update Sidebar & Viewport HUD Readouts
    const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setText('proto-val-dist', `${state.distCm.toFixed(0)} cm (${volPct}%)`);
    setText('proto-val-weight', `${state.weightSlider.toFixed(1)} kg → ${weightKg.toLocaleString('id-ID')} kg (${weightPct}%)`);
    setText('proto-val-explode', `${Math.round(state.explodeTarget * 100)}%`);
    setText('proto-vp-fill', `${fillPct}%`);
    setText('proto-vp-weight', `${weightKg.toLocaleString('id-ID')} kg`);
    setText('proto-vp-dist', `${state.distCm.toFixed(0)} cm`);

    const distValEl = document.getElementById('proto-val-dist');
    if (distValEl) distValEl.classList.toggle('warn', volPct >= ALERT_THRESHOLD);
    const weightValEl = document.getElementById('proto-val-weight');
    if (weightValEl) weightValEl.classList.toggle('warn', weightPct >= ALERT_THRESHOLD);

    const vpFillEl = document.getElementById('proto-vp-fill');
    if (vpFillEl) vpFillEl.classList.toggle('is-alarm', isAlarm);

    const pill = document.getElementById('proto-alarm-pill');
    if (pill) {
      pill.textContent = isAlarm ? `ALARM ≥80% (${fillPct}%)` : (state.wifiOnline ? `NORMAL (${fillPct}%)` : `BUFFER OFFLINE (${state.bufferCount})`);
      pill.classList.toggle('is-alarm', isAlarm);
    }

    const ledGreenEl = document.getElementById('proto-led-green');
    const ledRedEl = document.getElementById('proto-led-red');
    if (ledGreenEl) ledGreenEl.classList.toggle('on', !isAlarm && state.wifiOnline);
    if (ledRedEl) ledRedEl.classList.toggle('on', isAlarm);

    // Sync sliders visually (when driven by demo or live Wokwi MQTT)
    const rDist = document.getElementById('proto-range-dist');
    const rWeight = document.getElementById('proto-range-weight');
    const rExp = document.getElementById('proto-range-explode');
    if (rDist && Number(rDist.value) !== Math.round(state.distCm)) rDist.value = Math.round(state.distCm);
    if (rWeight && Math.abs(Number(rWeight.value) - state.weightSlider) > 0.2) rWeight.value = state.weightSlider.toFixed(1);
    if (rExp && Math.abs(Number(rExp.value) - state.explodeTarget * 100) > 0.5) rExp.value = Math.round(state.explodeTarget * 100);

    if (logSerial) {
      const payload = `{"point_id":"PTS-BDG-01","weight_kg":${weightKg.toFixed(1)},"distance_cm":${state.distCm.toFixed(1)},"fill_level_pct":${fillPct},"source":"proto_3d"}`;
      if (state.wifiOnline) {
        if (state.bufferCount > 0) {
          pushSerialLine(`[WIFI OK] Flush ${state.bufferCount} paket local buffer...`);
          state.bufferCount = 0;
        }
        pushSerialLine(`[MQTT OK] ${payload}`);
      } else {
        state.bufferCount = Math.min(16, state.bufferCount + 1);
        pushSerialLine(`[BUFFER #${state.bufferCount}] Wi-Fi putus, disimpan lokal di ESP32`);
      }
      if (state.syncDash && state.wifiOnline) {
        pushToDashboard(false);
      }
    }
  }

  function pushSerialLine(line) {
    state.serialLines.push(line);
    if (state.serialLines.length > 14) state.serialLines.shift();
    const box = document.getElementById('proto-serial-log');
    if (box) {
      box.textContent = state.serialLines.join('\n');
      box.scrollTop = box.scrollHeight;
    }
  }

  async function pushToDashboard(showFeedback = true) {
    const { weightKg, fillPct } = computeMetrics();
    if (window.EcoState && typeof EcoState.ingestTelemetry === 'function') {
      await EcoState.ingestTelemetry({
        point_id: 'PTS-BDG-01',
        weight_kg: weightKg,
        distance_cm: state.distCm,
        fill_level_pct: fillPct,
        source: 'proto_3d'
      });
      if (showFeedback) {
        pushSerialLine(`[DASHBOARD SYNC] TPS Gedebage diperbarui → ${fillPct}% (${weightKg} kg)`);
      }
    }
  }

  // ---------- VIEW MODES & EXPLODE / BEDAH ANIMATION ----------
  function setViewMode(mode, updateSlider = true) {
    state.viewMode = mode;
    document.querySelectorAll('.proto-mode-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });

    if (updateSlider) {
      if (mode === 'assembled') state.explodeTarget = 0;
      if (mode === 'exploded') state.explodeTarget = 1;
      if (mode === 'xray') state.explodeTarget = 0.22;
    }

    const isXray = mode === 'xray';
    shellMaterials.forEach((m) => {
      m.opacity = isXray ? 0.24 : 1.0;
      m.depthWrite = !isXray;
      m.needsUpdate = true;
    });
    updateHardwareVisuals(false);
  }

  function applyExplodeTransforms(e) {
    // Roof lid lifts straight up + tilts slightly back
    if (lidGroup) {
      lidGroup.position.y = e * 1.15;
      lidGroup.position.z = -e * 0.22;
      lidGroup.rotation.x = -e * 0.14;
    }
    // Front wall slides forward so interior waste & ultrasonic cone are completely exposed
    if (frontWallGroup) {
      frontWallGroup.position.z = e * 1.28;
      frontWallGroup.position.y = -e * 0.08;
    }
    // Rear butterfly doors swing slightly open
    if (rearDoorL && rearDoorR) {
      rearDoorL.rotation.y = -e * 0.85;
      rearDoorR.rotation.y = e * 0.85;
    }
    // Bottom load cell weighing platform separates downward cleanly
    if (platformGroup) {
      platformGroup.position.y = -e * 0.55;
    }
    // IP67 IoT Pod rises slightly & opens polycarbonate lid to expose ESP32, HX711, LCD, LEDs, jumper wires!
    if (iotPodGroup) {
      iotPodGroup.position.y = 1.56 + e * 0.45;
      iotPodGroup.position.z = 0.58 + e * 0.32;
      const sc = 1 + e * 0.22;
      iotPodGroup.scale.set(sc, sc, sc);
    }
    if (enclosureCoverGroup) {
      enclosureCoverGroup.position.y = e * 0.52;
      enclosureCoverGroup.rotation.x = -e * 0.22;
    }
    // Ultrasonic probe drops slightly clearer beneath lid
    if (ultraGroup) {
      ultraGroup.position.y = 1.47 + e * 0.38;
    }
  }

  // ---------- CAMERA & INSPECTOR ----------
  function flyCamera(presetKey) {
    const p = CAM_PRESETS[presetKey] || CAM_PRESETS.all;
    camState.goalTheta = p.theta;
    camState.goalPhi = p.phi;
    camState.goalRadius = p.radius;
    camState.goalTarget = [...p.target];

    document.querySelectorAll('.proto-cam-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.cam === presetKey);
    });
  }

  function selectPart(partKey, moveCam = true) {
    state.selectedPart = partKey;
    const spec = COMPONENT_SPECS[partKey] || COMPONENT_SPECS.all;

    const elSpec = document.getElementById('proto-spec-box');
    if (elSpec) {
      elSpec.innerHTML = `
        <span class="proto-spec-badge">${spec.badge}</span>
        <h3>${spec.name}</h3>
        <p>${spec.desc}</p>
        <div class="proto-pin-list">
          ${spec.pins.map(([k, v]) => `<div class="proto-pin-row"><span>${k}</span><strong>${v}</strong></div>`).join('')}
        </div>
      `;
    }

    document.querySelectorAll('.proto-part-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.part === partKey);
    });

    const vpLabel = document.getElementById('proto-vp-focus');
    if (vpLabel) vpLabel.textContent = spec.name;

    // Sync bottom subsystem tabs
    const subMap = {
      all: 'all', body: 'body', waste: 'body',
      esp32: 'iot', lcd: 'iot', leds: 'iot',
      ultrasonic: 'ultrasonic', loadcell: 'loadcell'
    };
    const subKey = subMap[partKey] || 'all';
    document.querySelectorAll('.proto-sub-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.sub === subKey);
    });

    if (moveCam) {
      const camMap = {
        all: 'all', body: 'body', waste: 'all',
        esp32: 'iot', lcd: 'iot', leds: 'iot',
        ultrasonic: 'ultrasonic', loadcell: 'loadcell'
      };
      flyCamera(camMap[partKey] || 'all');

      // Auto-open slightly when inspecting internal components
      if (['esp32', 'lcd', 'leds'].includes(partKey) && state.explodeTarget < 0.75) {
        setViewMode('exploded', false);
        state.explodeTarget = 0.85;
      } else if (partKey === 'loadcell' && state.explodeTarget < 0.5) {
        setViewMode('exploded', false);
        state.explodeTarget = 0.75;
      } else if (partKey === 'ultrasonic' && state.viewMode === 'assembled') {
        setViewMode('xray', false);
        state.explodeTarget = 0.35;
      }
    }
  }

  // ---------- PLAYABLE DEMO ENGINE ----------
  function togglePlayDemo() {
    state.playing = !state.playing;
    if (state.playing) {
      if (state.demoTime >= 39.8) state.demoTime = 0;
      state.demoPushedStage = -1;
      pushSerialLine('[DEMO] Memulai simulasi otomatis 5 tahap (40 detik)...');
    } else {
      pushSerialLine('[DEMO] Simulasi dijeda — Anda bisa memutar / bedah manual.');
    }
    updatePlayButtonUI();
  }

  function updatePlayButtonUI() {
    const btn = document.getElementById('proto-btn-play');
    if (!btn) return;
    btn.classList.toggle('is-playing', state.playing);
    btn.innerHTML = state.playing
      ? `<svg class="ico" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg> Jeda Demo`
      : `<svg class="ico" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg> Play Demo`;
  }

  function stepDemo(dt) {
    if (!state.playing) return;
    state.demoTime += dt;
    const total = 40.0;
    if (state.demoTime >= total) {
      state.demoTime = 0;
      state.demoPushedStage = -1;
    }

    const idx = DEMO_STAGES.findIndex((s) => state.demoTime >= s.t0 && state.demoTime < s.t1);
    const st = DEMO_STAGES[idx >= 0 ? idx : 0];
    const localP = Math.max(0, Math.min(1, (state.demoTime - st.t0) / (st.t1 - st.t0)));

    if (state.viewMode !== st.viewMode) setViewMode(st.viewMode, false);
    state.explodeTarget = st.explode / 100;
    state.wifiOnline = st.wifi;

    if (typeof st.distCmFrom === 'number') {
      state.distCm = st.distCmFrom + (st.distCmTo - st.distCmFrom) * localP;
      state.weightSlider = st.weightFrom + (st.weightTo - st.weightFrom) * localP;
    } else {
      state.distCm = st.distCm;
      state.weightSlider = st.weightSlider;
    }

    if (state.selectedPart !== st.focus) {
      selectPart(st.focus, false);
    }

    // Smooth cinematic camera orbit during demo
    if (!camState.dragging) {
      camState.goalTheta = st.cam.theta + (state.demoTime - st.t0) * st.cam.spin;
      camState.goalPhi = st.cam.phi;
      camState.goalRadius = st.cam.radius;
      camState.goalTarget = [...st.cam.target];
    }

    // Push telemetry once per critical stage
    if (st.pushDashAt && state.demoTime >= st.pushDashAt && state.demoPushedStage !== idx) {
      state.demoPushedStage = idx;
      updateHardwareVisuals(true);
      pushToDashboard(true);
    } else {
      updateHardwareVisuals(false);
    }

    // Update narration banner
    const stepEl = document.getElementById('proto-demo-step');
    const textEl = document.getElementById('proto-demo-text');
    const barEl = document.getElementById('proto-demo-progress');
    if (stepEl) stepEl.textContent = st.step;
    if (textEl) textEl.textContent = st.text;
    if (barEl) barEl.style.width = `${(state.demoTime / total) * 100}%`;
  }

  // ---------- RENDER LOOP ----------
  function animate() {
    rafId = requestAnimationFrame(animate);
    if (!state.active) return;

    const dt = Math.min(clock.getDelta(), 0.08);
    const elapsed = clock.elapsedTime;

    stepDemo(dt);

    // Smoothly interpolate explode factor
    state.explodeCurrent += (state.explodeTarget - state.explodeCurrent) * Math.min(1, dt * 6.5);
    applyExplodeTransforms(state.explodeCurrent);

    // Animate ultrasonic wave scanning pulse ring
    if (sonarBeam && sonarRing) {
      const scanT = (elapsed * 0.9) % 1;
      const topY = sonarBeam.position.y + sonarBeam.scale.y / 2;
      const botY = sonarBeam.position.y - sonarBeam.scale.y / 2;
      sonarRing.position.y = topY - scanT * (topY - botY);
      const rScale = 0.35 + scanT * 2.1;
      sonarRing.scale.set(rScale, rScale, 1);
      sonarRing.material.opacity = (1 - scanT) * 0.78;
    }

    // Pulse red alarm LED gently when active
    const { isAlarm } = computeMetrics();
    if (isAlarm && ledRedMat && ledRedLight) {
      const pulse = 1.6 + Math.sin(elapsed * 7.5) * 0.9;
      ledRedMat.emissiveIntensity = pulse;
      ledRedLight.intensity = pulse * 0.85;
    }

    // Smooth camera spherical damping
    const damp = Math.min(1, dt * 7.0);
    camState.theta += (camState.goalTheta - camState.theta) * damp;
    camState.phi += (camState.goalPhi - camState.phi) * damp;
    camState.radius += (camState.goalRadius - camState.radius) * damp;
    for (let i = 0; i < 3; i++) {
      camState.target[i] += (camState.goalTarget[i] - camState.target[i]) * damp;
    }

    const sinPhi = Math.sin(camState.phi);
    camera.position.set(
      camState.target[0] + camState.radius * sinPhi * Math.sin(camState.theta),
      camState.target[1] + camState.radius * Math.cos(camState.phi),
      camState.target[2] + camState.radius * sinPhi * Math.cos(camState.theta)
    );
    camera.lookAt(camState.target[0], camState.target[1], camState.target[2]);

    renderer.render(scene, camera);
  }

  // ---------- MOUSE / TOUCH CONTROLS & RAYCAST ----------
  function bindViewportControls() {
    const canvas = document.getElementById('proto-3d-canvas');
    if (!canvas) return;

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      camState.dragging = true;
      camState.panning = e.button === 2 || e.shiftKey;
      camState.lastX = camState.downX = e.clientX;
      camState.lastY = camState.downY = e.clientY;
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!camState.dragging) return;
      const dx = e.clientX - camState.lastX;
      const dy = e.clientY - camState.lastY;
      camState.lastX = e.clientX;
      camState.lastY = e.clientY;

      if (camState.panning) {
        const panSpeed = camState.radius * 0.0014;
        const rightX = Math.cos(camState.theta);
        const rightZ = -Math.sin(camState.theta);
        camState.goalTarget[0] -= dx * panSpeed * rightX;
        camState.goalTarget[2] -= dx * panSpeed * rightZ;
        camState.goalTarget[1] += dy * panSpeed;
      } else {
        camState.goalTheta -= dx * 0.0075;
        camState.goalPhi = Math.max(0.18, Math.min(1.52, camState.goalPhi - dy * 0.007));
      }
    });

    canvas.addEventListener('pointerup', (e) => {
      const moved = Math.hypot(e.clientX - camState.downX, e.clientY - camState.downY);
      camState.dragging = false;
      camState.panning = false;
      if (moved < 5) {
        // Click raycast to pick 3D component
        const rect = canvas.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(selectableMeshes, false);
        if (hits.length > 0 && hits[0].object.userData.partKey) {
          if (state.playing) {
            state.playing = false;
            updatePlayButtonUI();
          }
          selectPart(hits[0].object.userData.partKey, false);
        }
      }
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      camState.goalRadius = Math.max(1.7, Math.min(10.5, camState.goalRadius + e.deltaY * 0.0032));
    }, { passive: false });

    window.addEventListener('resize', resize);
  }

  function resize() {
    if (!renderer || !camera) return;
    const canvas = document.getElementById('proto-3d-canvas');
    if (!canvas) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w > 0 && h > 0) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
  }

  // ---------- BIND STUDIO UI CONTROLS ----------
  function bindUI() {
    // View mode buttons
    document.querySelectorAll('.proto-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.playing) { state.playing = false; updatePlayButtonUI(); }
        setViewMode(btn.dataset.mode, true);
      });
    });

    // Play Demo & Reset Camera & Push Dashboard
    const btnPlay = document.getElementById('proto-btn-play');
    if (btnPlay) btnPlay.addEventListener('click', togglePlayDemo);

    const btnReset = document.getElementById('proto-btn-reset');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        state.playing = false;
        updatePlayButtonUI();
        setViewMode('assembled', true);
        selectPart('all', true);
      });
    }

    const btnPush = document.getElementById('proto-btn-push');
    if (btnPush) btnPush.addEventListener('click', () => pushToDashboard(true));

    // Explode slider
    const rExp = document.getElementById('proto-range-explode');
    if (rExp) {
      rExp.addEventListener('input', (e) => {
        if (state.playing) { state.playing = false; updatePlayButtonUI(); }
        const v = Number(e.target.value) / 100;
        state.explodeTarget = v;
        if (v > 0.05 && state.viewMode === 'assembled') {
          setViewMode('exploded', false);
        } else if (v <= 0.02 && state.viewMode === 'exploded') {
          setViewMode('assembled', false);
        }
        updateHardwareVisuals(false);
      });
    }

    // Distance slider (HC-SR04 / A02YYUW)
    const rDist = document.getElementById('proto-range-dist');
    if (rDist) {
      rDist.addEventListener('input', (e) => {
        if (state.playing) { state.playing = false; updatePlayButtonUI(); }
        state.distCm = Number(e.target.value);
        updateHardwareVisuals(false);
      });
      rDist.addEventListener('change', () => updateHardwareVisuals(true));
    }

    // Weight slider (HX711 0-50 kg Wokwi)
    const rWeight = document.getElementById('proto-range-weight');
    if (rWeight) {
      rWeight.addEventListener('input', (e) => {
        if (state.playing) { state.playing = false; updatePlayButtonUI(); }
        state.weightSlider = Number(e.target.value);
        updateHardwareVisuals(false);
      });
      rWeight.addEventListener('change', () => updateHardwareVisuals(true));
    }

    // Quick sensor presets
    document.querySelectorAll('.proto-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.playing) { state.playing = false; updatePlayButtonUI(); }
        state.distCm = Number(btn.dataset.dist);
        state.weightSlider = Number(btn.dataset.weight);
        updateHardwareVisuals(true);
      });
    });

    // Wi-Fi toggle (test Local Buffer!)
    const chkWifi = document.getElementById('proto-chk-wifi');
    if (chkWifi) {
      chkWifi.addEventListener('change', (e) => {
        state.wifiOnline = e.target.checked;
        updateHardwareVisuals(true);
      });
    }

    // Auto sync to dashboard toggle
    const chkSync = document.getElementById('proto-chk-sync');
    if (chkSync) {
      chkSync.addEventListener('change', (e) => {
        state.syncDash = e.target.checked;
        if (state.syncDash) pushToDashboard(true);
      });
    }

    // Camera quick angles
    document.querySelectorAll('.proto-cam-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.playing) { state.playing = false; updatePlayButtonUI(); }
        flyCamera(btn.dataset.cam);
      });
    });

    // Component list buttons in right inspector
    document.querySelectorAll('.proto-part-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.playing) { state.playing = false; updatePlayButtonUI(); }
        selectPart(btn.dataset.part, true);
      });
    });

    // Bottom subsystem tabs (AeroCraft style)
    document.querySelectorAll('.proto-sub-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        if (state.playing) { state.playing = false; updatePlayButtonUI(); }
        const sub = tab.dataset.sub;
        if (sub === 'all') {
          setViewMode('assembled', true);
          selectPart('all', true);
        } else if (sub === 'body') {
          setViewMode('assembled', true);
          selectPart('body', true);
        } else if (sub === 'iot') {
          setViewMode('exploded', false);
          state.explodeTarget = 0.9;
          selectPart('esp32', true);
        } else if (sub === 'ultrasonic') {
          setViewMode('xray', false);
          state.explodeTarget = 0.35;
          selectPart('ultrasonic', true);
        } else if (sub === 'loadcell') {
          setViewMode('exploded', false);
          state.explodeTarget = 0.85;
          selectPart('loadcell', true);
        }
      });
    });
  }

  // ---------- PUBLIC LIFECYCLE & LIVE WOKWI INGESTION ----------
  function mount() {
    state.active = true;
    if (!state.initialized) {
      if (typeof window.THREE === 'undefined') {
        const vp = document.getElementById('proto-demo-text');
        if (vp) vp.textContent = 'Library Three.js gagal dimuat (cek koneksi internet browser).';
        return;
      }
      buildScene();
      bindViewportControls();
      bindUI();
      selectPart('all', false);
      updateHardwareVisuals(true);
      state.initialized = true;
      animate();
    }
    setTimeout(resize, 60);
  }

  function unmount() {
    state.active = false;
    if (state.playing) {
      state.playing = false;
      updatePlayButtonUI();
    }
  }

  // Dipanggil otomatis ketika paket MQTT live dari Wokwi masuk!
  function onExternalTelemetry(pt) {
    if (!state.initialized || !pt) return;
    if (state.playing) return; // jangan tabrak animasi demo saat sedang play
    if (typeof pt.distanceCm === 'number') {
      state.distCm = Math.max(3, Math.min(CONTAINER_H_CM, pt.distanceCm));
    }
    if (typeof pt.weight === 'number') {
      state.weightSlider = Math.max(0, Math.min(50, pt.weight / DEMO_WEIGHT_MULT));
    }
    updateHardwareVisuals(false);
    pushSerialLine(`[WOKWI LIVE] ${pt.id}: ${pt.fill}% • ${pt.weight} kg • ${pt.distanceCm} cm`);
  }

  return { mount, unmount, onExternalTelemetry };
})();
