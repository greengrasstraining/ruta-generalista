// Rastreo de evidencia: cada acción del generalista se registra como un evento.
// Destinos: 1) ventana padre (postMessage) — tu Apps Script lo recibe si el recurso va en un iframe;
//           2) ENDPOINT (Web App de Apps Script, doPost) si está configurado;
//           3) copia local en el navegador para reanudar.
(function () {
  const qs = new URLSearchParams(location.search);
  const cfg = window.GG_CONFIG || {};
  let ses = null; try { ses = JSON.parse(localStorage.getItem('gg-sesion') || 'null'); } catch (e) {}
  const T = {
    usuario: (ses && ses.usuario.correo) || qs.get('u') || 'anonimo',
    nombre: (ses && ses.usuario.nombre) || qs.get('n') || '',
    token: ses && ses.token,
    preview: qs.get('preview') === '1',   // modo revisión de RH: no registra evidencia
    recurso: qs.get('r') || '',
    endpoint: qs.get('endpoint') || cfg.ENDPOINT || '',
    sesion: Math.random().toString(36).slice(2, 10),
    inicio: Date.now(),
    activoSeg: 0,
    ultimaInteraccion: Date.now(),
    visible: !document.hidden
  };

  function enviar(verbo, datos) {
    const evt = {
      fuente: 'gg-lms', usuario: T.usuario, nombre: T.nombre, recurso: T.recurso,
      sesion: T.sesion, verbo, datos: datos || {}, tiempoActivoSeg: Math.round(T.activoSeg),
      fecha: new Date().toISOString(), token: T.token
    };
    const pub = Object.assign({}, evt); delete pub.token;
    try { if (window.parent && window.parent !== window) window.parent.postMessage(pub, '*'); } catch (e) {}
    if (T.preview) { if (window.console) console.log('[gg-lms · vista previa]', verbo); return evt; }
    if (T.endpoint) {
      try {
        fetch(T.endpoint, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(evt), keepalive: true });
      } catch (e) {}
    }
    try {
      const k = 'gg-log-' + T.usuario;
      const log = JSON.parse(localStorage.getItem(k) || '[]');
      log.push(pub); localStorage.setItem(k, JSON.stringify(log.slice(-4000)));
    } catch (e) {}
    if (window.console) console.log('[gg-lms]', verbo, evt.datos);
    return evt;
  }

  // Tiempo activo: solo cuenta con la pestaña visible y actividad en el último minuto
  ['click', 'keydown', 'scroll', 'mousemove', 'touchstart'].forEach(ev =>
    window.addEventListener(ev, () => { T.ultimaInteraccion = Date.now(); }, { passive: true }));
  setInterval(() => {
    if (!document.hidden && Date.now() - T.ultimaInteraccion < 60000) T.activoSeg += 1;
  }, 1000);
  document.addEventListener('visibilitychange', () => {
    T.visible = !document.hidden;
    enviar(document.hidden ? 'salio_de_pestana' : 'regreso_a_pestana', {});
    document.dispatchEvent(new CustomEvent('gg-visibilidad', { detail: { visible: T.visible } }));
  });
  window.addEventListener('pagehide', () => enviar('cerrado', { segundosTotales: Math.round((Date.now() - T.inicio) / 1000) }));

  // Guardado de progreso para reanudar
  function guardar(estado) { try { if (!T.preview) localStorage.setItem('gg-prog-' + T.usuario + '-' + T.recurso, JSON.stringify(estado)); } catch (e) {} }
  function leer() { try { return T.preview ? null : JSON.parse(localStorage.getItem('gg-prog-' + T.usuario + '-' + T.recurso) || 'null'); } catch (e) { return null; } }

  window.GGT = { T, enviar, guardar, leer };
})();
