// Motor de recursos de aprendizaje · Ruta Generalista Green Grass
(function () {
  const cfg = window.GG_CONFIG || {};
  const qs = new URLSearchParams(location.search);
  const RID = qs.get('r');
  const app = document.getElementById('app');
  const { enviar, guardar, leer, T } = window.GGT;
  let C = null;             // contenido del recurso
  let cerrado = false;

  // ---------- utilidades ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const mezclar = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const palabras = h => String(h || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  function puntosFlotantes(txt) { const p = $('#pts'); p.textContent = txt; p.classList.add('ver'); setTimeout(() => p.classList.remove('ver'), 1400); }
  function encabezado(extra) {
    return `<div class="top"><span class="marca">greengrass.</span><span class="chip sec">${esc(C.modulo || '')}</span></div>
      <span class="chip">${esc(C.etiqueta || C.tipo)}</span>
      <h1>${esc(C.titulo)}</h1>
      ${C.intro ? `<p class="sub">${C.intro}</p>` : ''}
      ${extra || ''}`;
  }
  function barra(p, txtIzq, txtDer) { return `<div class="meta"><span>${txtIzq || ''}</span><span>${txtDer || ''}</span></div><div class="barra"><i style="width:${Math.round(p * 100)}%"></i></div>`; }
  function preguntaHTML(q, nombre) {
    const ops = q._ops || q.opciones.map((t, i) => ({ t, i }));
    return `${q.doc ? `<div class="doc">${q.doc}</div>` : ''}
      <h2 class="preg">${q.pregunta}</h2>
      <div class="ops">${ops.map(o => `<button class="opcion" data-i="${o.i}">${o.t}</button>`).join('')}</div>`;
  }

  // ---------- cierre común ----------
  function terminar(puntaje, extra) {
    if (cerrado) return; cerrado = true;
    const aprob = C.aprobatorio == null ? true : (puntaje == null || puntaje >= C.aprobatorio);
    const puntos = !aprob ? 0 : puntaje == null ? (C.puntos || 0) : Math.round((C.puntos || 0) * puntaje / 100);
    const datos = Object.assign({ puntaje, aprobado: aprob, puntos, tipo: C.tipo }, extra || {});
    enviar('completado', datos);
    guardar({ completado: true, puntaje, aprobado: aprob });
    if (aprob && puntos) puntosFlotantes('+' + puntos + ' pts');
    app.insertAdjacentHTML('beforeend', `<div class="panel" style="margin-top:16px" id="cierre">
      <h2>${aprob ? '¡Recurso completado!' : 'Aún no lo apruebas'}</h2>
      ${puntaje != null ? `<p>Tu resultado: <b>${Math.round(puntaje)}%</b>${C.aprobatorio != null ? ` · mínimo aprobatorio ${C.aprobatorio}%` : ''}</p>` : ''}
      ${aprob ? `<p>Ganaste <b>${puntos} puntos</b>.</p>` : `<p>Repasa el material y vuelve a intentarlo.</p>`}
      <div class="acciones">${!aprob && extra && extra.puedeReintentar ? '<button class="btn sec" id="reint">Reintentar</button>' : ''}
      <button class="btn" id="sig">${aprob ? 'Continuar' : 'Volver a la ruta'}</button></div></div>`);
    $('#cierre').scrollIntoView({ behavior: 'smooth' });
    $('#sig').onclick = () => { enviar('siguiente', {}); try { window.parent.postMessage({ fuente: 'gg-lms', verbo: 'siguiente', recurso: RID }, '*'); } catch (e) {} };
    const r = $('#reint'); if (r) r.onclick = () => { cerrado = false; extra.reintentar(); };
  }

  // ---------- TARJETAS (lectura con puntos de control) ----------
  function tarjetas() {
    const cards = C.tarjetas; const prev = leer();
    let i = prev && !prev.completado && prev.i ? Math.min(prev.i, cards.length - 1) : 0;
    const vistas = new Set(); const primeros = {}; let timer = null;
    function pinta() {
      clearInterval(timer);
      const c = cards[i]; const esP = !!c.pregunta;
      if (esP && !c._ops) c._ops = mezclar(c.opciones.map((t, k) => ({ t, i: k })));
      app.innerHTML = encabezado(barra((i + 1) / cards.length, `Tarjeta ${i + 1} de ${cards.length}`, esP ? 'Punto de control' : '')) +
        `<div class="panel">${esP ? preguntaHTML(c) + '<div id="fb"></div>' : `${c.titulo ? `<h2>${c.titulo}</h2>` : ''}<div class="tarjeta-txt">${c.html}</div>`}
        <div class="acciones"><span class="izq" id="espera"></span>
        <button class="btn sec" id="ant" ${i === 0 ? 'disabled' : ''}>Anterior</button>
        <button class="btn" id="sig" disabled>${i === cards.length - 1 ? 'Terminar' : 'Siguiente'}</button></div></div>`;
      $('#ant').onclick = () => { i--; pinta(); };
      $('#sig').onclick = () => { if (i === cards.length - 1) { fin(); } else { i++; guardar({ i }); pinta(); } };
      if (!esP) {
        const t0 = Date.now();
        let rest = (vistas.has(i) || window.GGT && GGT.T.preview) ? 0 : (c.minSeg || Math.min(45, Math.max(6, Math.round(palabras(c.html) / 4))));
        const tick = () => {
          if (rest <= 0) { $('#sig').disabled = false; $('#espera').textContent = ''; clearInterval(timer); if (!vistas.has(i)) { vistas.add(i); enviar('vio_tarjeta', { tarjeta: i + 1, titulo: c.titulo || '', segundos: Math.round((Date.now() - t0) / 1000) }); } return; }
          $('#espera').textContent = `Lee con atención… ${rest}s`; if (!document.hidden) rest--;
        };
        tick(); timer = setInterval(tick, 1000);
      } else {
        if (vistas.has(i)) { $('#sig').disabled = false; }
        $$('.opcion').forEach(b => b.onclick = () => {
          const ok = +b.dataset.i === c.correcta;
          if (!(i in primeros)) { primeros[i] = ok; enviar('respondio', { tarjeta: i + 1, pregunta: c.pregunta, eleccion: c.opciones[+b.dataset.i], correcta: ok, intento: 1 }); }
          $$('.opcion').forEach(x => x.classList.remove('ok', 'mal'));
          b.classList.add(ok ? 'ok' : 'mal');
          $('#fb').innerHTML = `<div class="fb ${ok ? 'ok' : 'mal'}">${ok ? '¡Correcto! ' : 'No exactamente. '}${c.explicacion || ''}${ok ? '' : ' Intenta de nuevo.'}</div>`;
          if (ok) { vistas.add(i); $('#sig').disabled = false; $$('.opcion').forEach(x => x.disabled = true); }
        });
      }
    }
    function fin() {
      const n = Object.keys(primeros).length; const ok = Object.values(primeros).filter(Boolean).length;
      terminar(n ? ok / n * 100 : 100, { tarjetas: cards.length, puntosDeControl: n, aciertosPrimerIntento: ok });
    }
    enviar('inicio', { tipo: 'tarjetas', total: cards.length }); pinta();
  }

  // ---------- VIDEO / AUDIO sin adelantar, con preguntas incrustadas ----------
  function media() {
    const esVideo = C.medio !== 'audio';
    const cues = (C.preguntas || []).map(q => Object.assign({ hecha: false }, q));
    let maxVisto = 0, dur = 0, hitos = new Set(), primeros = [];
    app.innerHTML = encabezado() + `<div class="panel">
      ${esVideo ? `<video id="m" class="media" playsinline preload="metadata" controlsList="nodownload noplaybackrate" ${C.poster ? `poster="${C.poster}"` : ''}></video>`
               : `<audio id="m" style="width:100%" preload="metadata" controlsList="nodownload noplaybackrate"></audio>`}
      <div id="estado" class="aviso"></div>
      ${barra(0, 'Avance real', '0%')}
      ${C.transcripcion ? `<details style="margin-top:10px"><summary>Ver transcripción</summary><div class="tarjeta-txt" style="margin-top:8px">${C.transcripcion}</div></details>` : ''}
      <p class="aviso">No es posible adelantar lo que aún no has visto. Si cambias de pestaña, la reproducción se pausa.${cues.length ? ` Hay ${cues.length} pregunta(s) durante la reproducción.` : ''}</p>
      <div class="acciones"><button class="btn" id="fin" disabled>Terminar</button></div></div>`;
    const m = $('#m'); m.controls = true;
    m.src = (C.src.startsWith('http') ? '' : (cfg.MEDIA || 'media/')) + C.src;
    m.addEventListener('error', () => {
      $('#estado').innerHTML = '<div class="fb neutro">Este material estará disponible muy pronto. Avísale a tu responsable de capacitación.</div>';
      enviar('media_no_disponible', { src: C.src });
    });
    m.addEventListener('loadedmetadata', () => { dur = m.duration; enviar('inicio', { tipo: C.medio || 'video', duracionSeg: Math.round(dur) }); });
    m.addEventListener('ratechange', () => { if (m.playbackRate > 1.25) m.playbackRate = 1.25; });
    m.addEventListener('seeking', () => { if (!(window.GGT && GGT.T.preview) && m.currentTime > maxVisto + 1.5) { m.currentTime = maxVisto; enviar('intento_adelantar', { a: Math.round(m.currentTime) }); } });
    m.addEventListener('timeupdate', () => {
      if (!m.seeking && m.currentTime > maxVisto && m.currentTime - maxVisto < 3) maxVisto = m.currentTime;
      const p = dur ? maxVisto / dur : 0;
      $('.barra i').style.width = Math.round(p * 100) + '%'; $$('.meta span')[1].textContent = Math.round(p * 100) + '%';
      [25, 50, 75, 100].forEach(h => { if (p * 100 >= h - 1 && !hitos.has(h)) { hitos.add(h); enviar('avance_media', { porcentaje: h }); } });
      const q = cues.find(c => !c.hecha && m.currentTime >= c.t);
      if (q) { m.pause(); pregunta(q); }
      revisa();
    });
    m.addEventListener('ended', () => { maxVisto = dur; const q = cues.find(c => !c.hecha); if (q) pregunta(q); revisa(); });
    document.addEventListener('gg-visibilidad', e => { if (!e.detail.visible && !m.paused) { m.pause(); enviar('pausa_por_pestana', { seg: Math.round(m.currentTime) }); } });
    function revisa() { const ok = dur && maxVisto / dur >= (C.minPct || 95) / 100 && cues.every(c => c.hecha); $('#fin').disabled = !ok; }
    function pregunta(q) {
      if ($('.modal')) return;
      if (!q._ops) q._ops = mezclar(q.opciones.map((t, k) => ({ t, i: k })));
      const div = document.createElement('div'); div.className = 'modal';
      div.innerHTML = `<div class="panel"><span class="chip">Pregunta</span><div style="margin-top:10px">${preguntaHTML(q)}</div><div id="qfb"></div><div class="acciones"><button class="btn" id="qsig" disabled>Continuar</button></div></div>`;
      document.body.appendChild(div);
      let primero = true;
      $$('.opcion', div).forEach(b => b.onclick = () => {
        const ok = +b.dataset.i === q.correcta;
        if (primero) { primero = false; primeros.push(ok); enviar('respondio', { pregunta: q.pregunta, eleccion: q.opciones[+b.dataset.i], correcta: ok, segundo: q.t }); }
        $$('.opcion', div).forEach(x => x.classList.remove('ok', 'mal')); b.classList.add(ok ? 'ok' : 'mal');
        $('#qfb', div).innerHTML = `<div class="fb ${ok ? 'ok' : 'mal'}">${ok ? '¡Correcto! ' : 'No exactamente. '}${q.explicacion || ''}${ok ? '' : ' Intenta de nuevo.'}</div>`;
        if (ok) { $('#qsig', div).disabled = false; $$('.opcion', div).forEach(x => x.disabled = true); }
      });
      $('#qsig', div).onclick = () => { q.hecha = true; div.remove(); const sig = cues.find(c => !c.hecha && m.ended); if (sig) pregunta(sig); else if (!m.ended) m.play(); revisa(); };
    }
    $('#fin').onclick = () => { $('#fin').disabled = true; const n = primeros.length; terminar(n ? primeros.filter(Boolean).length / n * 100 : 100, { porcentajeVisto: Math.round(maxVisto / dur * 100) }); };
  }

  // ---------- RELACIONAR ----------
  function relacionar() {
    const pares = mezclar(C.pares); const derechas = mezclar(C.pares.map(p => p.b)); let intento = 0, primer = null;
    enviar('inicio', { tipo: 'relacionar', total: pares.length });
    app.innerHTML = encabezado() + `<div class="panel"><p class="aviso" style="margin-top:0">Elige para cada concepto la descripción que le corresponde.</p>
      ${pares.map((p, k) => `<div class="campo"><label>${p.a}</label><select data-k="${k}"><option value="">— Elige —</option>${derechas.map(d => `<option>${esc(d)}</option>`).join('')}</select></div>`).join('')}
      <div id="fb"></div><div class="acciones"><button class="btn" id="rev">Revisar</button></div></div>`;
    $('#rev').onclick = () => {
      const sel = $$('select'); if (sel.some(s => !s.value)) { $('#fb').innerHTML = '<div class="fb neutro">Completa todas las relaciones antes de revisar.</div>'; return; }
      intento++; let ok = 0;
      sel.forEach(s => { const bien = s.value === pares[+s.dataset.k].b; s.style.borderColor = bien ? 'var(--ok)' : 'var(--mal)'; s.style.background = bien ? 'var(--okbg)' : 'var(--malbg)'; if (bien) { ok++; s.disabled = true; } });
      if (primer == null) primer = ok / pares.length * 100;
      enviar('reviso', { intento, aciertos: ok, total: pares.length });
      if (ok === pares.length) { $('#fb').innerHTML = '<div class="fb ok">¡Todo correcto!</div>'; $('#rev').remove(); terminar(primer, { intentos: intento }); }
      else $('#fb').innerHTML = `<div class="fb mal">Tienes ${ok} de ${pares.length}. Corrige las que están en rojo.</div>`;
    };
  }

  // ---------- ORDENAR ----------
  function ordenar() {
    let lista = mezclar(C.items.map((t, i) => ({ t, i }))); let intento = 0, primer = null;
    if (lista.every((x, k) => x.i === k)) lista.reverse();
    enviar('inicio', { tipo: 'ordenar', total: lista.length });
    function pinta(marcar) {
      app.innerHTML = encabezado() + `<div class="panel"><p class="aviso" style="margin-top:0">Usa las flechas para acomodar los pasos en el orden correcto.</p>
        ${lista.map((x, k) => `<div class="orden-item" style="${marcar ? (x.i === k ? 'border-color:var(--ok);background:var(--okbg)' : 'border-color:var(--mal);background:var(--malbg)') : ''}"><span class="n">${k + 1}</span><span class="t">${x.t}</span><button data-k="${k}" data-d="-1" ${k === 0 ? 'disabled' : ''}>↑</button><button data-k="${k}" data-d="1" ${k === lista.length - 1 ? 'disabled' : ''}>↓</button></div>`).join('')}
        <div id="fb"></div><div class="acciones"><button class="btn" id="rev">Revisar</button></div></div>`;
      $$('.orden-item button').forEach(b => b.onclick = () => { const k = +b.dataset.k, d = +b.dataset.d; [lista[k], lista[k + d]] = [lista[k + d], lista[k]]; pinta(); });
      $('#rev').onclick = () => {
        intento++; const ok = lista.filter((x, k) => x.i === k).length; if (primer == null) primer = ok / lista.length * 100;
        enviar('reviso', { intento, enPosicionCorrecta: ok, total: lista.length });
        pinta(true);
        if (ok === lista.length) { $('#fb').innerHTML = `<div class="fb ok">¡Orden correcto! ${C.explicacion || ''}</div>`; $('#rev').remove(); terminar(primer, { intentos: intento }); }
        else $('#fb').innerHTML = `<div class="fb mal">${ok} de ${lista.length} están en su lugar (en verde). Mueve las demás y vuelve a revisar.</div>`;
      };
    }
    pinta();
  }

  // ---------- CLASIFICAR ----------
  function clasificar() {
    const items = mezclar(C.items); const resp = {}; let intento = 0, primer = null; const fijos = new Set();
    enviar('inicio', { tipo: 'clasificar', total: items.length });
    function pinta() {
      app.innerHTML = encabezado() + `<div class="panel"><p class="aviso" style="margin-top:0">Clasifica cada elemento en la categoría correcta.</p>
        ${items.map((it, k) => `<div class="item ${fijos.has(k) ? 'ok' : ''}" data-k="${k}"><div>${it.t}</div><div class="cats">${C.categorias.map(c => `<button data-k="${k}" data-c="${esc(c)}" class="${resp[k] === c ? 'sel' : ''}" ${fijos.has(k) ? 'disabled' : ''}>${c}</button>`).join('')}</div></div>`).join('')}
        <div id="fb"></div><div class="acciones"><button class="btn" id="rev">Revisar</button></div></div>`;
      $$('.cats button').forEach(b => b.onclick = () => { resp[+b.dataset.k] = b.dataset.c; $$(`.cats button[data-k="${b.dataset.k}"]`).forEach(x => x.classList.toggle('sel', x === b)); });
      $('#rev').onclick = () => {
        if (items.some((_, k) => !resp[k])) { $('#fb').innerHTML = '<div class="fb neutro">Clasifica todos los elementos antes de revisar.</div>'; return; }
        intento++; let ok = 0;
        items.forEach((it, k) => { if (resp[k] === it.c) { ok++; fijos.add(k); } else delete resp[k]; });
        if (primer == null) primer = ok / items.length * 100;
        enviar('reviso', { intento, aciertos: ok, total: items.length });
        pinta();
        if (ok === items.length) { $('#fb').innerHTML = `<div class="fb ok">¡Todo bien clasificado! ${C.explicacion || ''}</div>`; $('#rev').remove(); terminar(primer, { intentos: intento }); }
        else { $('#fb').innerHTML = `<div class="fb mal">${ok} de ${items.length} correctas (en verde). Vuelve a clasificar las demás.</div>`; items.forEach((it, k) => { if (!fijos.has(k)) $(`.item[data-k="${k}"]`).classList.add('mal'); }); }
      };
    }
    pinta();
  }

  // ---------- FLASHCARDS ----------
  function flashcards() {
    let cola = mezclar(C.tarjetas.map((t, i) => Object.assign({ i }, t))); const total = cola.length; let sabidas = 0, repasos = 0;
    enviar('inicio', { tipo: 'flashcards', total });
    function pinta() {
      const c = cola[0];
      app.innerHTML = encabezado(barra(sabidas / total, `${sabidas} de ${total} dominadas`, `${repasos} repasos`)) + `<div class="panel">
        <div class="flash" id="f"><div class="in"><div class="cara frente">${c.frente}</div><div class="cara reverso">${c.reverso}</div></div></div>
        <p class="aviso" style="text-align:center">Toca la tarjeta para voltearla.</p>
        <div class="acciones"><button class="btn sec" id="rep" disabled>Repasar después</button><button class="btn" id="se" disabled>Me la sé</button></div></div>`;
      $('#f').onclick = () => { $('#f').classList.toggle('vuelta'); $('#rep').disabled = false; $('#se').disabled = false; };
      $('#rep').onclick = () => { repasos++; enviar('repasar', { tarjeta: c.frente }); cola.push(cola.shift()); pinta(); };
      $('#se').onclick = () => { sabidas++; cola.shift(); enviar('domina', { tarjeta: c.frente }); if (!cola.length) { app.innerHTML = encabezado(barra(1, `${total} de ${total} dominadas`, `${repasos} repasos`)); terminar(100, { repasos }); } else pinta(); };
    }
    pinta();
  }

  // ---------- QUIZ / EXAMEN ----------
  function quiz() {
    const intentosMax = C.intentos || 3; let intento = (leer() || {}).intentos || 0;
    function nuevo() {
      intento++;
      if (intento > intentosMax) { app.innerHTML = encabezado() + `<div class="panel"><h2>Agotaste tus ${intentosMax} intentos</h2><p>Habla con tu responsable de capacitación para liberar un nuevo intento.</p></div>`; enviar('sin_intentos', {}); return; }
            let banco = C.aleatorio === false ? C.banco.slice() : mezclar(C.banco);
      banco = banco.slice(0, C.n || banco.length).map(q => Object.assign({}, q, { _ops: C.mezclarOpciones === false ? q.opciones.map((t, i) => ({ t, i })) : mezclar(q.opciones.map((t, i) => ({ t, i }))) }));
      const inmediata = C.retro !== 'final'; let k = 0; const res = [];
      let fin = C.tiempoMin ? Date.now() + C.tiempoMin * 60000 : null; let tmr = null;
      enviar('inicio', { tipo: C.tipo, intento, preguntas: banco.length });
      function pinta() {
        const q = banco[k];
        app.innerHTML = encabezado(barra(k / banco.length, `Pregunta ${k + 1} de ${banco.length} · Intento ${intento} de ${intentosMax}`, fin ? '<span class="timer" id="tm"></span>' : '')) +
          `<div class="panel">${preguntaHTML(q)}<div id="fb"></div><div class="acciones"><button class="btn" id="ok" disabled>Responder</button></div></div>`;
        let el = null;
        $$('.opcion').forEach(b => b.onclick = () => { $$('.opcion').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); el = +b.dataset.i; $('#ok').disabled = false; });
        $('#ok').onclick = () => {
          if ($('#ok').dataset.paso === 'sig') { k++; if (k < banco.length) pinta(); else cierre(); return; }
          const ok = el === q.correcta; res.push({ q, el, ok }); if (res.length === 1) guardar({ intentos: intento });
          enviar('respondio', { pregunta: q.pregunta, eleccion: q.opciones[el], correcta: ok, intento });
          $$('.opcion').forEach(x => x.disabled = true);
          if (inmediata) {
            $(`.opcion[data-i="${q.correcta}"]`).classList.add('ok'); if (!ok) $(`.opcion[data-i="${el}"]`).classList.add('mal');
            $('#fb').innerHTML = `<div class="fb ${ok ? 'ok' : 'mal'}">${ok ? '¡Correcto! ' : 'Incorrecto. '}${q.explicacion || ''}</div>`;
            $('#ok').textContent = k === banco.length - 1 ? 'Ver resultado' : 'Siguiente'; $('#ok').dataset.paso = 'sig';
          } else { k++; if (k < banco.length) pinta(); else cierre(); }
        };
      }
      function cierre() {
        clearInterval(tmr);
        const pts = res.filter(r => r.ok).length / banco.length * 100;
        app.innerHTML = encabezado() + `<div class="panel"><h2>Resultado: ${Math.round(pts)}%</h2>
          ${C.retro === 'final' ? `<p>Revisa las preguntas que fallaste:</p>${res.filter(r => !r.ok).map(r => `<div class="fb mal"><b>${r.q.pregunta}</b><br>Respuesta correcta: ${r.q.opciones[r.q.correcta]}${r.q.explicacion ? '<br>' + r.q.explicacion : ''}</div>`).join('') || '<div class="fb ok">¡No fallaste ninguna!</div>'}` : ''}</div>`;
        terminar(pts, { intento, puedeReintentar: intento < intentosMax, reintentar: () => nuevo() });
      }
      if (fin) tmr = setInterval(() => { const s = Math.max(0, Math.round((fin - Date.now()) / 1000)); const t = $('#tm'); if (t) t.textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (s <= 0) { clearInterval(tmr); while (res.length < banco.length) res.push({ q: banco[res.length], el: -1, ok: false }); enviar('tiempo_agotado', {}); cierre(); } }, 1000);
      pinta();
    }
    nuevo();
  }

  // ---------- CASO RAMIFICADO ----------
  function caso() {
    let pts = 0, ruta = [], vuelta = 0, primer = null;
    function ir(id) {
      const n = C.nodos[id];
      if (n.fin) {
        const p = Math.max(0, Math.min(100, pts / C.maxPts * 100)); if (primer == null) primer = p;
        enviar('final_caso', { final: id, tipo: n.fin, puntos: pts, ruta });
        app.innerHTML = encabezado() + `<div class="panel"><span class="chip">${n.fin === 'ok' ? 'Final correcto' : n.fin === 'parcial' ? 'Final mejorable' : 'Final incorrecto'}</span>
          <h2 style="margin-top:10px">${n.titulo || ''}</h2><div class="tarjeta-txt">${n.texto}</div>
          <div class="acciones">${n.fin !== 'ok' ? '<button class="btn sec" id="otra">Intentar otra ruta</button>' : ''}<button class="btn" id="term">Terminar caso</button></div></div>`;
        const o = $('#otra'); if (o) o.onclick = () => { vuelta++; pts = 0; ruta = []; ir(C.inicio); };
        $('#term').onclick = () => { $('#term').disabled = true; terminar(primer, { vueltas: vuelta + 1 }); };
        return;
      }
      app.innerHTML = encabezado(barra(Math.min(.95, ruta.length / (C.pasos || 4)), 'Caso práctico', '')) + `<div class="panel">
        ${n.titulo ? `<h2>${n.titulo}</h2>` : ''}<div class="tarjeta-txt">${n.texto}</div>${n.doc ? `<div class="doc">${n.doc}</div>` : ''}
        <p><b>${n.pregunta || '¿Qué haces?'}</b></p>${mezclar(n.opciones.map((o, i) => i)).map(i => `<button class="opcion" data-i="${i}">${n.opciones[i].t}</button>`).join('')}<div id="fb"></div>
        <div class="acciones"><button class="btn" id="sig" style="display:none">Continuar</button></div></div>`;
      $$('.opcion').forEach(b => b.onclick = () => {
        const o = n.opciones[+b.dataset.i]; pts += o.pts || 0; ruta.push(id + ':' + b.dataset.i);
        enviar('decision', { nodo: id, eleccion: o.t, puntos: o.pts || 0 });
        $$('.opcion').forEach(x => x.disabled = true); b.classList.add((o.pts || 0) > 0 ? 'ok' : 'mal');
        if (o.fb) $('#fb').innerHTML = `<div class="fb ${(o.pts || 0) > 0 ? 'ok' : 'mal'}">${o.fb}</div>`;
        const s = $('#sig'); s.style.display = ''; s.onclick = () => ir(o.ir);
      });
    }
    enviar('inicio', { tipo: 'caso' }); ir(C.inicio);
  }

  // ---------- SIMULADORES ----------
  const SIM = {
    vacaciones() {
      const dias = a => a < 1 ? 0 : a <= 5 ? 10 + 2 * a : 20 + 2 * Math.ceil((a - 5) / 5);
      return {
        html: `<div class="grid2"><div class="campo"><label>Fecha de ingreso</label><input type="date" id="fi"></div><div class="campo"><label>Fecha de consulta</label><input type="date" id="fc"></div></div>
          <div class="campo"><label>Salario diario (opcional, para la prima)</label><input type="number" id="sd" min="0" step="0.01" placeholder="315.04"></div>
          <button class="btn sec peq" id="calc">Calcular</button><div id="out"></div>`,
        init() {
          $('#fc').valueAsDate = new Date();
          $('#calc').onclick = () => {
            const fi = new Date($('#fi').value + 'T00:00'), fc = new Date($('#fc').value + 'T00:00'); if (isNaN(fi) || isNaN(fc) || fc < fi) { $('#out').innerHTML = '<div class="fb neutro">Revisa las fechas.</div>'; return; }
            let a = fc.getFullYear() - fi.getFullYear(); const aniv = new Date(fi); aniv.setFullYear(fi.getFullYear() + a); if (aniv > fc) { a--; aniv.setFullYear(aniv.getFullYear() - 1); }
            const d = dias(a); const lim = new Date(aniv); lim.setFullYear(lim.getFullYear() + 1); lim.setDate(lim.getDate() - 1);
            const sig = dias(a + 1); const frac = (fc - aniv) / (365 * 864e5); const prop = sig * frac; const sd = parseFloat($('#sd').value) || 0;
            const f = x => x.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
            $('#out').innerHTML = `<div class="resultado">Antigüedad cumplida: <b>${a} año(s)</b><br>
              ${a >= 1 ? `Días por su último aniversario (${f(aniv)}): <b>${d} días</b><br>Fecha límite para tomarlos (antes de su siguiente aniversario): <b>${f(lim)}</b><br>` : 'Aún no cumple su primer año: todavía no tiene periodo vacacional.<br>'}
              ${a >= 1 && sd ? `Prima vacacional (25%) de esos días: <b>$${(d * sd * 0.25).toFixed(2)}</b><br>` : ''}
              Si la relación terminara hoy, proporcional del año en curso: <b>${prop.toFixed(2)} días</b> (más los días pendientes que no haya disfrutado)</div>`;
            enviar('uso_simulador', { sim: 'vacaciones', antiguedad: a });
          };
        }
      };
    },
    rotacion() {
      const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      return {
        html: `<div class="campo"><label>Plantilla ideal (número de greeners)</label><input type="number" id="pi" min="1" value="7"></div>
          <p class="aviso">Bajas de los últimos 12 meses:</p><div class="grid2" style="grid-template-columns:repeat(6,1fr)">${meses.map((m, i) => `<div class="campo"><label>${m}</label><input type="number" min="0" value="0" class="bj"></div>`).join('')}</div>
          <button class="btn sec peq" id="calc">Calcular</button><div id="out"></div>`,
        init() {
          $('#calc').onclick = () => {
            const pi = +$('#pi').value; const s = $$('.bj').reduce((a, x) => a + (+x.value || 0), 0); if (!pi) return;
            const r = s / pi * 100;
            $('#out').innerHTML = `<div class="resultado">Bajas en 12 meses: <b>${s}</b> · Rotación rolling 12 meses: <b>${r.toFixed(2)}%</b><br>Equivale a <b>${(s / pi).toFixed(2)} vueltas</b> a la plantilla en un año.</div>`;
            enviar('uso_simulador', { sim: 'rotacion', bajas: s, plantilla: pi, rotacion: +r.toFixed(2) });
          };
        }
      };
    },
    sancion() {
      const M = C.matriz; const esc4 = ['Amonestación verbal', 'Reporte de hechos', 'Acta administrativa', 'Rescisión de la relación laboral'];
      return {
        html: `<div class="campo"><label>Tema de la falta</label><select id="tm">${M.map((r, i) => `<option value="${i}">${r[0]}</option>`).join('')}</select></div>
          <div class="campo"><label>¿Cuántas veces ha cometido esta falta (documentada), contando esta?</label><select id="vz"><option value="1">1ª vez</option><option value="2">2ª vez</option><option value="3">3ª vez</option><option value="4">4ª vez o más</option></select></div>
          <button class="btn sec peq" id="calc">Consultar matriz</button><div id="out"></div>`,
        init() {
          $('#calc').onclick = () => {
            const r = M[+$('#tm').value], v = +$('#vz').value;
            const medida = r[4] === 'R' ? 'Rescisión de la relación laboral (falta grave, Art. 47 LFT): no sigue la escala.' : esc4[v - 1];
            const aut = /Acta|Rescisión/.test(medida) ? 'Requiere autorización del Supervisor de Zona (en tiendas).' : 'La puede solicitar directamente el Gerente de Sucursal; no requiere autorización adicional.';
            $('#out').innerHTML = `<div class="resultado">Medida: <b>${medida}</b><br><small>${r[1]}<br>Fundamento: ${r[2] || '—'}<br>${aut}</small></div>`;
            enviar('uso_simulador', { sim: 'sancion', tema: r[0], vez: v, medida });
          };
        }
      };
    },
    entrevista_salad() {
      const comp = ['Orientación al cliente', 'Trabajo en equipo', 'Responsabilidad y compromiso', 'Disciplina y asistencia', 'Manejo de presión', 'Sentido de urgencia', 'Adaptabilidad', 'Aprendizaje', 'Cumplimiento de normas e higiene'];
      return {
        html: `<div class="grid2">${comp.map(c => `<div class="campo"><label>${c}</label><select class="cs"><option value="3">3 · Supera / constante</option><option value="2" selected>2 · Cumple</option><option value="1">1 · No cumple</option></select></div>`).join('')}</div>
          <button class="btn sec peq" id="calc">Calcular resultado</button><div id="out"></div>`,
        init() {
          $('#calc').onclick = () => {
            const t = $$('.cs').reduce((a, s) => a + +s.value, 0);
            const r = t >= 22 ? 'Contratable' : t >= 17 ? 'Contratable con seguimiento' : 'No recomendable';
            $('#out').innerHTML = `<div class="resultado">Puntaje total: <b>${t} / 27</b> · Resultado: <b>${r}</b></div>`;
            enviar('uso_simulador', { sim: 'entrevista_salad', total: t, resultado: r });
          };
        }
      };
    },
    entrevista_gerente() {
      const comp = [['Liderazgo', 25], ['Resolución de conflictos', 15], ['Orientación a resultados', 30], ['Desarrollo de talento', 10], ['Servicio', 10], ['Manejo de presión', 10]];
      return {
        html: `<div class="grid2">${comp.map(c => `<div class="campo"><label>${c[0]} (peso ${c[1]}%)</label><select class="cs" data-p="${c[1]}">${[5, 4, 3, 2, 1].map(v => `<option ${v === 3 ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`).join('')}</div>
          <button class="btn sec peq" id="calc">Calcular resultado</button><div id="out"></div>`,
        init() {
          $('#calc').onclick = () => {
            const t = $$('.cs').reduce((a, s) => a + (+s.value) * (+s.dataset.p) / 100, 0);
            const r = t >= 4.5 ? 'Contratación altamente recomendada' : t >= 4 ? 'Recomendado' : t >= 3.5 ? 'Recomendado con reservas' : t >= 3 ? 'Considerar solo si el mercado es limitado y hay plan de desarrollo' : 'No recomendado para posiciones gerenciales';
            $('#out').innerHTML = `<div class="resultado">Promedio ponderado: <b>${t.toFixed(2)}</b> · <b>${r}</b></div>`;
            enviar('uso_simulador', { sim: 'entrevista_gerente', promedio: +t.toFixed(2), resultado: r });
          };
        }
      };
    },
    ninebox() {
      const D = ['Aprendizaje', 'Apropiación', 'Asesoramiento'], P = ['Alto', 'Medio', 'Bajo'];
      return {
        html: `<p class="aviso">Toca la celda donde ubicarías al colaborador.</p><div class="box9"><div class="h">Potencial</div>${D.map(d => `<div class="h">${d}</div>`).join('')}
          ${P.map(p => `<div class="h">${p}</div>${D.map(d => `<div class="c" data-c="${d} / Potencial ${p.toLowerCase()}">${d}<br>${p}</div>`).join('')}`).join('')}</div><div id="out"></div>`,
        init() { $$('.box9 .c').forEach(c => c.onclick = () => { $$('.box9 .c').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); $('#out').innerHTML = `<div class="resultado">Ubicación: <b>${c.dataset.c}</b></div>`; enviar('uso_simulador', { sim: 'ninebox', celda: c.dataset.c }); }); }
      };
    }
  };
  function simulador() {
    const s = SIM[C.sim](); const retos = (C.retos || []); const primeros = {};
    enviar('inicio', { tipo: 'simulador', sim: C.sim });
    app.innerHTML = encabezado() + `<div class="panel"><h2>Herramienta</h2>${s.html}</div>
      ${retos.length ? `<div class="panel" style="margin-top:16px"><h2>Retos</h2><p class="aviso" style="margin-top:0">Usa la herramienta para resolver cada reto.</p>
      ${retos.map((r, k) => `<div class="item" style="cursor:default" data-k="${k}"><p style="margin:0 0 6px"><span class="etq">${k + 1}</span>${r.pregunta}</p>
        ${r.opciones ? `<select class="rr"><option value="">— Elige —</option>${r.opciones.map((o, i) => `<option value="${i}">${o}</option>`).join('')}</select>` : `<input type="number" step="any" class="rr" placeholder="Tu respuesta">`}
        <button class="btn peq" data-k="${k}" style="margin-top:6px">Comprobar</button><div class="rfb"></div></div>`).join('')}</div>` : ''}
      <div class="acciones"><button class="btn" id="fin" ${retos.length ? 'disabled' : ''}>Terminar</button></div>`;
    s.init();
    $$('.item[data-k] .btn').forEach(b => b.onclick = () => {
      const k = +b.dataset.k, r = retos[k], box = $(`.item[data-k="${k}"]`), v = $('.rr', box).value; if (v === '') return;
      const ok = r.opciones ? +v === r.respuesta : Math.abs(parseFloat(v) - r.respuesta) <= (r.tolerancia || 0.01);
      if (!(k in primeros)) { primeros[k] = ok; enviar('respondio', { reto: k + 1, pregunta: r.pregunta, respuesta: v, correcta: ok }); }
      box.classList.toggle('ok', ok); box.classList.toggle('mal', !ok);
      $('.rfb', box).innerHTML = `<div class="fb ${ok ? 'ok' : 'mal'}">${ok ? '¡Correcto! ' : 'Revisa tu cálculo. '}${ok ? (r.explicacion || '') : ''}</div>`;
      if (ok) { b.disabled = true; $('.rr', box).disabled = true; }
      $('#fin').disabled = Object.values(primeros).length < retos.length || $$('.item[data-k].mal').length > 0;
    });
    $('#fin').onclick = () => { $('#fin').disabled = true; const n = retos.length; terminar(n ? Object.values(primeros).filter(Boolean).length / n * 100 : 100, {}); };
  }

  // ---------- RESPUESTA ABIERTA ----------
  function abierta() {
    enviar('inicio', { tipo: 'abierta' });
    const min = C.minCaracteres || 150;
    app.innerHTML = encabezado() + `<div class="panel">${C.contexto ? `<div class="tarjeta-txt">${C.contexto}</div>` : ''}<h2 class="preg">${C.pregunta}</h2>
      <div class="campo"><textarea id="tx" rows="8" placeholder="Escribe tu respuesta…"></textarea></div><div class="aviso" id="cnt">0 / ${min} caracteres mínimos</div>
      ${C.guia ? `<details style="margin-top:8px"><summary>Lo que debe incluir una buena respuesta</summary><div class="tarjeta-txt">${C.guia}</div></details>` : ''}
      <div class="acciones"><button class="btn" id="env" disabled>Enviar respuesta</button></div></div>`;
    $('#tx').addEventListener('paste', e => { e.preventDefault(); enviar('intento_pegar', {}); });
    $('#tx').oninput = () => { const n = $('#tx').value.trim().length; $('#cnt').textContent = `${n} / ${min} caracteres mínimos`; $('#env').disabled = n < min; };
    $('#env').onclick = () => { $('#env').disabled = true; $('#tx').disabled = true; enviar('respuesta_abierta', { pregunta: C.pregunta, respuesta: $('#tx').value.trim() }); terminar(null, { pendienteDeCalificar: true }); };
  }

  // ---------- DOCUMENTOS DE CONSULTA ----------
  function documentos() {
    const abiertos = new Set(); enviar('inicio', { tipo: 'documentos', total: C.documentos.length });
    app.innerHTML = encabezado() + `<div class="panel">${C.documentos.map((d, k) => `<div class="item" style="cursor:default" data-k="${k}"><b>${d.titulo}</b><div class="aviso" style="margin:2px 0 8px">${d.desc || ''}</div>
      <a class="btn peq sec" href="${d.archivo}" target="_blank" rel="noopener" data-k="${k}">Abrir documento</a></div>`).join('')}
      <label class="campo" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="chk" style="width:auto" disabled> Confirmo que leí y conozco estos documentos oficiales.</label>
      <div class="acciones"><button class="btn" id="fin" disabled>Terminar</button></div></div>`;
    $$('a[data-k]').forEach(a => a.onclick = () => { abiertos.add(+a.dataset.k); a.closest('.item').classList.add('ok'); enviar('abrio_documento', { documento: C.documentos[+a.dataset.k].titulo }); if (abiertos.size === C.documentos.length) $('#chk').disabled = false; });
    $('#chk').onchange = () => { $('#fin').disabled = !$('#chk').checked; };
    $('#fin').onclick = () => { $('#fin').disabled = true; enviar('confirmo_lectura', {}); terminar(null, { documentos: C.documentos.length }); };
  }

  // ---------- CERTIFICADO ----------
  function certificado() {
    const nombre = T.nombre || T.usuario; const f = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
    app.innerHTML = `<div class="cert"><div class="marca" style="font-size:28px">greengrass.</div><p style="margin-top:24px">Otorga el presente reconocimiento a</p>
      <h1>${esc(nombre)}</h1><p>por haber completado y aprobado la</p><h2>${esc(C.titulo)}</h2><p>${esc(C.texto || '')}</p><p style="margin-top:30px">${f}</p>
      <p style="margin-top:40px">_____________________________<br>Recursos Humanos Green Grass</p></div>
      <div class="acciones"><button class="btn sec" onclick="window.print()">Imprimir / guardar PDF</button><button class="btn" id="ok">Listo</button></div>`;
    enviar('certificado_emitido', { nombre });
    $('#ok').onclick = () => { $('#ok').disabled = true; terminar(null, {}); };
  }

  const TIPOS = { tarjetas, video: media, audio: media, relacionar, ordenar, clasificar, flashcards, quiz, examen: quiz, caso, simulador, abierta, documentos, certificado };

  if (!RID) { app.innerHTML = '<div class="panel"><h2>Falta indicar el recurso</h2><p>Usa player.html?r=CODIGO&u=usuario</p></div>'; return; }
  fetch((cfg.CONTENIDO || 'content/') + RID + '.json', { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw new Error('No encontrado'); return r.json(); })
    .then(j => { C = j; document.title = C.titulo + ' · Green Grass'; if (C.tipo === 'audio') C.medio = 'audio'; (TIPOS[C.tipo] || (() => { app.innerHTML = 'Tipo no soportado'; }))(); })
    .catch(e => { app.innerHTML = `<div class="panel"><h2>No se pudo cargar el recurso ${esc(RID)}</h2><p>${esc(e.message)}</p></div>`; });
})();
