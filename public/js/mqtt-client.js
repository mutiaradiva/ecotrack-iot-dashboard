// EcoTrack IoT — Live MQTT WebSocket Bridge (Wokwi ESP32 -> Dashboard)
window.EcoMqtt = (() => {
  const BROKER_WS_URL = 'wss://broker.hivemq.com:8884/mqtt';
  const TOPIC = 'ecotrack/kelompok13/bandung/telemetry';

  let client = null;
  let toastTimer = null;

  function setBadge(text, stateCls) {
    const el = document.getElementById('mqtt-badge');
    if (!el) return;
    el.textContent = text;
    el.className = `status-tag ${stateCls || ''}`.trim();
  }

  function showLiveToast(msg, isAlarm) {
    let el = document.getElementById('mqtt-live-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mqtt-live-toast';
      el.className = 'mqtt-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.toggle('is-alarm', !!isAlarm);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function connect(onTelemetryCallback) {
    if (typeof window.mqtt === 'undefined') {
      setBadge('MQTT Offline', '');
      return;
    }

    setBadge('MQTT: Menghubungkan...', '');
    const clientId = 'EcoTrack-Web-' + Math.random().toString(16).slice(2, 8);

    client = window.mqtt.connect(BROKER_WS_URL, {
      clientId,
      clean: true,
      reconnectPeriod: 4000,
      connectTimeout: 8000
    });

    client.on('connect', () => {
      setBadge('Wokwi MQTT: Terhubung', 'api-live');
      client.subscribe(TOPIC, (err) => {
        if (err) setBadge('MQTT: Gagal Subscribe', '');
      });
    });

    client.on('reconnect', () => {
      setBadge('MQTT: Menyambung ulang...', '');
    });

    client.on('offline', () => {
      setBadge('MQTT: Terputus', '');
    });

    client.on('message', async (_topic, rawPayload) => {
      try {
        const data = JSON.parse(rawPayload.toString());
        if (!data || !data.point_id) return;

        const pt = await EcoState.ingestTelemetry(data);
        if (!pt) return;

        const isAlarm = pt.fill >= EcoState.getDB().meta.alertThresholdPct;
        setBadge(`Live Wokwi: ${pt.id} (${pt.fill}%)`, isAlarm ? 'mqtt-alarm' : 'api-live');
        showLiveToast(
          `Wokwi Live • ${pt.name}: ${pt.fill}% (${pt.weight.toLocaleString('id-ID')} kg)${isAlarm ? ' — ALARM ≥80%' : ''}`,
          isAlarm
        );

        if (typeof onTelemetryCallback === 'function') {
          onTelemetryCallback(pt);
        }
      } catch (err) {
        console.warn('MQTT payload invalid:', err);
      }
    });
  }

  return { connect, TOPIC };
})();
