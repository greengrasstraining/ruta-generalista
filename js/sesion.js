// Sesión del generalista: token guardado en este navegador y llamadas al Apps Script
(function () {
  const K = 'gg-sesion';
  const cfg = window.GG_CONFIG || {};
  const COMO = new URLSearchParams(location.search).get('como') || '';
  window.GGS = {
    como: COMO,
    leer() { try { return JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { return null; } },
    guardar(s) { try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) {} },
    borrar() { try { localStorage.removeItem(K); } catch (e) {} },
    activa() { return !!(cfg.ENDPOINT && this.leer()); },
    async api(accion, datos) {
      const s = this.leer();
      const r = await fetch(cfg.ENDPOINT, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({ accion, token: s && s.token }, this.como && (accion === 'sesion' || accion === 'insignias') ? { como: this.como } : {}, datos || {}))
      });
      const j = await r.json();
      if (j && j.sesion === false && !this.como) this.borrar();
      return j;
    }
  };
})();
