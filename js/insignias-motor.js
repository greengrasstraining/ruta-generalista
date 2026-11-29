// Motor de insignias · Ruta del Generalista Green Grass
// El mismo código funciona en el navegador y en Apps Script (copiar tal cual a un archivo .gs).
// evaluarInsignias(eventos, def, mapa, calificaciones) -> { puntos, nivel, siguienteNivel, insignias: [...] }
//   eventos: [{ fecha, recurso, verbo, datos }] de UN usuario
//   def: contenido de insignias.json · mapa: contenido de mapa.json
//   calificaciones: [{ recurso, aprobado }] respuestas escritas calificadas por RH
function evaluarInsignias(eventos, def, mapa, calificaciones) {
  calificaciones = calificaciones || [];
  var recursos = {};
  mapa.modulos.forEach(function (m) { m.recursos.forEach(function (r) { r.modulo = m.modulo; recursos[r.id] = r; }); });
  var ev = eventos.slice().sort(function (a, b) { return new Date(a.fecha) - new Date(b.fecha); });
  var comp = ev.filter(function (e) { return e.verbo === 'completado'; });
  var primerComp = {}, mejorPts = {}, aprobadoRec = {}, fechaAprob = {};
  comp.forEach(function (e) {
    var d = e.datos || {};
    if (!(e.recurso in primerComp)) primerComp[e.recurso] = e;
    if (d.aprobado) {
      if (!aprobadoRec[e.recurso]) fechaAprob[e.recurso] = e.fecha;
      aprobadoRec[e.recurso] = true;
      mejorPts[e.recurso] = Math.max(mejorPts[e.recurso] || 0, d.puntos || 0);
    }
  });
  var puntos = Object.keys(mejorPts).reduce(function (a, k) { return a + mejorPts[k]; }, 0);

  function aprobo(id, min) {
    return comp.filter(function (e) { return e.recurso === id && e.datos && e.datos.aprobado && (min == null || (e.datos.puntaje || 0) >= min); })[0];
  }
  function dia(f) { var d = new Date(f); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }

  function evaluar(rg) {
    var t = rg.tipo, e, lista, n;
    if (t === 'aprobar') { e = aprobo(rg.recurso, rg.min); return { ok: !!e, fecha: e && e.fecha, progreso: e ? '' : 'Aprueba ' + rg.recurso + (rg.min ? ' con ' + rg.min + '% o más' : '') }; }
    if (t === 'examenPrimerIntento' || t === 'examenPerfecto') {
      e = comp.filter(function (x) { var r = recursos[x.recurso]; var d = x.datos || {};
        return r && r.tipo === 'examen' && d.aprobado && (t === 'examenPerfecto' ? d.puntaje >= 100 : d.intento === 1); })[0];
      return { ok: !!e, fecha: e && e.fecha, progreso: e ? '' : (t === 'examenPerfecto' ? 'Saca 100% en cualquier examen' : 'Aprueba un examen en tu primer intento') };
    }
    if (t === 'perfecto') {
      lista = rg.recursos.map(function (id) { var p = primerComp[id]; return p && p.datos && p.datos.puntaje >= 100 ? p : null; });
      n = lista.filter(Boolean).length;
      var intentados = rg.recursos.filter(function (id) { return primerComp[id]; }).length;
      return { ok: n === rg.recursos.length, fecha: n === rg.recursos.length ? lista.map(function (x) { return x.fecha; }).sort().pop() : null,
        progreso: intentados === rg.recursos.length && n < rg.recursos.length ? 'Ya no disponible: se gana solo al primer intento' : 'Al primer intento, sin errores' };
    }
    if (t === 'combo') {
      var rs = rg.todos.map(evaluar); var ok = rs.every(function (x) { return x.ok; });
      return { ok: ok, fecha: ok ? rs.map(function (x) { return x.fecha; }).sort().pop() : null, progreso: rs.filter(function (x) { return x.ok; }).length + ' de ' + rs.length + ' condiciones' };
    }
    if (t === 'calificadoRH') {
      n = rg.recursos.filter(function (id) { return calificaciones.some(function (c) { return c.recurso === id && c.aprobado; }); }).length;
      return { ok: n === rg.recursos.length, fecha: n === rg.recursos.length ? new Date().toISOString() : null, progreso: n + ' de ' + rg.recursos.length + ' aprobadas por RH' };
    }
    if (t === 'racha') {
      var dias = Array.from(new Set(comp.map(function (x) { return dia(x.fecha); }))).map(function (s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }).sort(function (a, b) { return a - b; });
      var mejor = 0, act = 0, prev = null, fechaOk = null;
      dias.forEach(function (d) { act = prev && Math.round((d - prev) / 864e5) === 1 ? act + 1 : 1; prev = d; if (act > mejor) mejor = act; if (!fechaOk && act >= rg.dias) fechaOk = d.toISOString(); });
      return { ok: mejor >= rg.dias, fecha: fechaOk, progreso: 'Mejor racha: ' + mejor + ' de ' + rg.dias + ' días' };
    }
    if (t === 'sinSalir') {
      var mods = {};
      Object.keys(recursos).forEach(function (id) { var r = recursos[id]; if (r.tipo === 'tarjetas') (mods[r.modulo] = mods[r.modulo] || []).push(id); });
      var salidas = {}; ev.forEach(function (x) { if (x.verbo === 'salio_de_pestana') salidas[x.recurso] = true; });
      var okMod = Object.keys(mods).filter(function (m) { return mods[m].every(function (id) { return aprobadoRec[id] && !salidas[id]; }); })[0];
      return { ok: !!okMod, fecha: okMod ? mods[okMod].map(function (id) { return fechaAprob[id]; }).sort().pop() : null, progreso: 'Termina todas las lecturas de un módulo sin cambiar de pestaña' };
    }
    if (t === 'todos') {
      n = rg.recursos.filter(function (id) { return aprobadoRec[id]; }).length;
      return { ok: n === rg.recursos.length, fecha: n === rg.recursos.length ? rg.recursos.map(function (id) { return fechaAprob[id]; }).sort().pop() : null, progreso: n + ' de ' + rg.recursos.length };
    }
    if (t === 'verbo') {
      e = ev.filter(function (x) { return x.recurso === rg.recurso && x.verbo === rg.verbo; })[0];
      return { ok: !!e, fecha: e && e.fecha, progreso: 'Completa ' + rg.recurso };
    }
    if (t === 'sinAtajos') {
      lista = Object.keys(recursos).filter(function (id) { var r = recursos[id]; return r.obligatorio && (r.tipo === 'video' || r.tipo === 'audio'); });
      var trampas = ev.some(function (x) { return x.verbo === 'intento_adelantar'; });
      n = lista.filter(function (id) { return aprobadoRec[id]; }).length;
      return { ok: !trampas && n === lista.length, fecha: !trampas && n === lista.length ? lista.map(function (id) { return fechaAprob[id]; }).sort().pop() : null,
        progreso: trampas ? 'Ya no disponible: hubo un intento de adelantar' : n + ' de ' + lista.length + ' videos y audios' };
    }
    if (t === 'antesDe') {
      var lim = def.config && def.config.fechaLimite; if (!lim) return { ok: false, fecha: null, progreso: 'Fecha límite por definir' };
      lista = Object.keys(recursos).filter(function (id) { return recursos[id].obligatorio; });
      n = lista.filter(function (id) { return aprobadoRec[id]; }).length;
      var ultima = n === lista.length ? lista.map(function (id) { return fechaAprob[id]; }).sort().pop() : null;
      var ok2 = !!ultima && new Date(ultima) <= new Date(lim + 'T23:59:59');
      return { ok: ok2, fecha: ok2 ? ultima : null, progreso: n + ' de ' + lista.length + ' recursos · límite ' + lim };
    }
    return { ok: false, fecha: null, progreso: '' };
  }

  var insignias = def.insignias.map(function (i) { var r = evaluar(i.regla); return { id: i.id, nombre: i.nombre, grupo: i.grupo, descripcion: i.descripcion, ganada: r.ok, fecha: r.fecha || null, progreso: r.progreso }; });
  var niveles = def.niveles, nivel = niveles[0], sig = null;
  niveles.forEach(function (nv, k) { if (puntos >= nv.desde) { nivel = nv; sig = niveles[k + 1] || null; } });
  return { puntos: puntos, nivel: nivel.nombre, siguienteNivel: sig ? { nombre: sig.nombre, faltan: sig.desde - puntos } : null, insignias: insignias };
}
if (typeof module !== 'undefined') module.exports = { evaluarInsignias: evaluarInsignias };
