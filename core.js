/* Núcleo de la app: estado, almacenamiento, datos de ejemplo, IA y descargas. */
(function () {
  'use strict';
  var D = window.SOLMEI_DATA, E = window.Engine;
  var App = window.App = { D: D, E: E, ui: {} };
  var S = App.S = {
    role: 'aplicaciones', levs: [], cfg: E.clone(D.CONFIG_DEFAULT), cfgExists: false, fotos: {}, db: null, storage: 'conectando', readOnly: false,
    view: 'dashboard', levId: null, tab: 'levantamiento', filtro: { estado: 'todos', q: '' }, periodo: 0, cargando: true,
    actFiltro: { q: '', rol: '' }, draft: null, busy: {}, chat: {}, comunQ: '', comunResp: null, seeding: false, avisoLectura: false, verTodasAlertas: false
  };

  var now = function () { return Date.now(); };
  App.now = now;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  App.$ = $;

  App.toast = function (msg, kind) {
    var box = $('#toasts'); if (!box) return;
    var t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg; box.appendChild(t);
    setTimeout(function () { t.remove(); }, kind === 'error' ? 7500 : 3600);
  };

  App.fmtDur = function (h) {
    if (h == null) return 'Sin datos';
    if (h < 1) return Math.max(1, Math.round(h * 60)) + ' min';
    if (h < 48) return (Math.round(h * 10) / 10).toString().replace('.', ',') + ' h';
    var d = Math.floor(h / 24), r = Math.round(h - d * 24);
    return d + ' d' + (r ? ' ' + r + ' h' : '');
  };
  App.fmtFecha = function (iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  };
  App.fmtSeg = function (s) { s = Math.max(0, Math.round(Number(s) || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2) + ' min'; };
  App.fmtDia = function (iso) { return iso ? new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };

  /* ---------------------------------------------------------- capacidades de la plataforma */
  var caps = {};
  App.cap = function (name) {
    if (caps[name]) return caps[name];
    var p;
    if (!window.claude || typeof window.claude.use !== 'function') p = Promise.resolve(null);
    else { try { p = Promise.resolve(window.claude.use(name)).catch(function () { return null; }); } catch (e) { p = Promise.resolve(null); } }
    caps[name] = p; return p;
  };

  /* ------------------------------------------------------------------- almacenamiento */
  /* Valores reales de datos/base.json: quedan entre los de ejemplo del código y los guardados en la nube. */
  App.BASE_CFG = null;
  function mergeCfg(saved) {
    var def = E.clone(D.CONFIG_DEFAULT), out = def;
    if (saved !== undefined) S._cfgGuardada = saved;
    saved = S._cfgGuardada;
    if (App.BASE_CFG) Object.keys(App.BASE_CFG).forEach(function (k) { def[k] = E.clone(App.BASE_CFG[k]); });
    if (!saved) return out;
    Object.keys(saved).forEach(function (k) {
      if (k === 'seeded') return;
      var v = saved[k], d = def[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && d && typeof d === 'object' && !Array.isArray(d)) {
        out[k] = Object.assign({}, d, v);
        if (k === 'textos') { ['responsabilidades', 'exclusiones'].forEach(function (a) { if (!Array.isArray(out.textos[a])) out.textos[a] = d[a]; }); }
      } else if (v !== undefined) out[k] = v;
    });
    return out;
  }
  App.mergeCfg = mergeCfg;

  function sortLevs() { S.levs.sort(function (a, b) { return String(b.creadoEn).localeCompare(String(a.creadoEn)); }); }
  function upsertLocal(lev) {
    var i = S.levs.findIndex(function (l) { return l.id === lev.id; });
    if (i >= 0) S.levs[i] = lev; else S.levs.push(lev);
    sortLevs();
    App.ui.render();
  }

  var chains = {};
  function enqueue(id, fn) { chains[id] = (chains[id] || Promise.resolve()).then(fn, fn); return chains[id]; }
  function avisoLectura() { if (!S.avisoLectura) { S.avisoLectura = true; App.toast('Tu acceso es de solo lectura: los cambios se ven aquí pero no se guardan.', 'error'); } }

  App.persistLev = function (lev) {
    lev = E.clone(lev); upsertLocal(lev);
    if (!S.db) return Promise.resolve(true);
    if (S.readOnly) { avisoLectura(); return Promise.resolve(false); }
    return enqueue(lev.id, function () { return S.db.doc('levantamientos/' + lev.id).set(lev); }).then(function () { return true; }, function (e) {
      App.toast('No se pudo guardar en la nube (' + ((e && (e.code || e.message)) || 'error') + '). El cambio queda solo en esta pantalla.', 'error'); return false;
    });
  };
  App.persistCfg = function (cfg) {
    S.cfg = mergeCfg(cfg); S.cfgExists = true; App.ui.render();
    if (!S.db) return Promise.resolve(true);
    if (S.readOnly) { avisoLectura(); return Promise.resolve(false); }
    return enqueue('cfg', function () { return S.db.doc('config/main').set(Object.assign({}, S.cfg, { seeded: true })); }).then(function () { return true; }, function (e) {
      App.toast('No se pudo guardar la configuración (' + ((e && (e.code || e.message)) || 'error') + ').', 'error'); return false;
    });
  };
  App.borrarLev = function (id) {
    S.levs = S.levs.filter(function (l) { return l.id !== id; }); delete S.fotos[id];
    App.ui.render();
    if (!S.db || S.readOnly) return Promise.resolve(true);
    var fs = (App._fotoIds && App._fotoIds[id]) || [], as = (App._audioIds && App._audioIds[id]) || [];
    return enqueue(id, function () {
      return S.db.doc('levantamientos/' + id).delete().then(function () { return Promise.all(fs.map(function (fid) { return S.db.doc('fotos/' + fid).delete(); }).concat(as.map(function (aid) { return S.db.doc('audios/' + aid).delete(); }))); });
    }).then(function () { return true; }, function () { App.toast('No se pudo eliminar en la nube.', 'error'); return false; });
  };
  App._fotoIds = {};
  App.guardarFotos = function (levId, fotos) {
    S.fotos[levId] = fotos.slice();
    App._fotoIds[levId] = fotos.map(function (f) { return levId + '_' + f.id; });
    if (!S.db || S.readOnly) return Promise.resolve(true);
    return Promise.all(fotos.map(function (f) {
      return enqueue(levId + '_' + f.id, function () { return S.db.doc('fotos/' + levId + '_' + f.id).set({ levId: levId, nombre: f.nombre, dataUrl: f.dataUrl }); });
    })).then(function () { return true; }, function () { App.toast('No se pudieron guardar las fotos en la nube.', 'error'); return false; });
  };
  App.cargarFotos = function (levId) {
    if (S.fotos[levId] !== undefined) return;
    S.fotos[levId] = [];
    if (!S.db) return;
    S.db.collection('fotos').where('levId', '==', levId).get().then(function (snap) {
      S.fotos[levId] = snap.docs.map(function (d) { var x = d.data(); return { id: d.id.slice(levId.length + 1), nombre: x.nombre, dataUrl: x.dataUrl }; });
      App._fotoIds[levId] = snap.docs.map(function (d) { return d.id; });
      App.ui.render();
    }).catch(function () { });
  };


  /* ------------------------------------------------------------------- voz: dictado y audio */
  /* El texto sale de la capacidad "dictation" de Claude o, fuera de Claude, del reconocimiento de voz del navegador.
     El audio se graba aparte con MediaRecorder y se guarda como adjunto del levantamiento. */
  var MAX_AUDIO_MS = 3 * 60000, MAX_AUDIOS = 3;
  var V = App.voz = { activo: false, parcial: '', estado: 'idle', dict: null, rec: null, mr: null, stream: null, chunks: [], t0: 0, timer: null, tick: null, conTexto: false, conAudio: false };
  App.cap('dictation').then(function (d) { V.dict = d; if (d) { escucharDict(d); } App.ui.renderVoz && App.ui.renderVoz(); });
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  V.disponible = function () { return !!(V.dict || SR || (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)); };

  function agregarTexto(t) {
    t = String(t || '').trim(); if (!t) return;
    var ta = document.querySelector('#form-nuevo textarea[name="notas"]'); if (!ta) return;
    var v = ta.value.replace(/\s+$/, '');
    t = t.charAt(0).toUpperCase() + t.slice(1);
    ta.value = v ? v + (/[.!?:]$/.test(v) ? ' ' : '. ') + t : t;
    ta.scrollTop = ta.scrollHeight;
  }
  function escucharDict(d) {
    d.onPartial(function (x) { if (!V.activo) return; V.parcial = (x && x.text) || ''; App.ui.renderVozParcial(); });
    d.onFinal(function (x) { V.parcial = ''; agregarTexto(x && x.text); App.ui.renderVozParcial(); });
    d.onState(function (x) {
      V.estado = (x && x.state) || 'idle';
      if (V.estado === 'idle' && V.activo && x && x.reason && x.reason !== 'stopped') V.detener();
    });
  }
  function iniciarSR() {
    var r = new SR(); r.lang = 'es-MX'; r.continuous = true; r.interimResults = true;
    r.onresult = function (ev) {
      var parcial = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) agregarTexto(ev.results[i][0].transcript); else parcial += ev.results[i][0].transcript;
      }
      V.parcial = parcial; App.ui.renderVozParcial();
    };
    r.onerror = function (e) { if (e.error === 'not-allowed') App.toast('No hay permiso para usar el micrófono. Puedes seguir escribiendo las notas.', 'error'); };
    r.onend = function () { if (V.activo && V.rec === r) { try { r.start(); } catch (e) { } } };
    r.start(); V.rec = r;
  }
  function mimeAudio() {
    var ops = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    for (var i = 0; i < ops.length; i++) { if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(ops[i])) return ops[i]; }
    return '';
  }
  function iniciarAudio() {
    return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      if (!V.activo) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      var mime = mimeAudio(), o = { audioBitsPerSecond: 24000 }; if (mime) o.mimeType = mime;
      var mr = new MediaRecorder(stream, o);
      V.stream = stream; V.mr = mr; V.chunks = [];
      mr.ondataavailable = function (e) { if (e.data && e.data.size) V.chunks.push(e.data); };
      mr.onstop = function () {
        var ms = Date.now() - V.t0, blob = new Blob(V.chunks, { type: mr.mimeType || mime || 'audio/webm' });
        V.chunks = []; if (V.stream) { V.stream.getTracks().forEach(function (t) { t.stop(); }); V.stream = null; }
        V.mr = null;
        if (!blob.size || ms < 800) return;
        var fr = new FileReader();
        fr.onload = function () {
          S.draft = S.draft || { fotos: [], pdfs: [], audios: [] }; S.draft.audios = S.draft.audios || [];
          var n = S.draft.audios.length + 1;
          S.draft.audios.push({ id: 'a' + Date.now().toString(36), nombre: 'Nota de voz ' + n, seg: Math.round(ms / 1000), mime: blob.type, dataUrl: fr.result });
          App.ui.renderDraftAdj();
        };
        fr.readAsDataURL(blob);
      };
      mr.start(1000);
      V.conAudio = true;
    });
  }

  /* Debe llamarse directo desde el clic: dictation.start() no admite nada esperado antes. */
  V.iniciar = function () {
    if (V.activo) return;
    var nA = ((S.draft && S.draft.audios) || []).length;
    V.activo = true; V.parcial = ''; V.t0 = Date.now(); V.conTexto = false; V.conAudio = false;
    if (V.dict) {
      V.conTexto = true;
      var pd; try { pd = V.dict.start(); } catch (e) { pd = Promise.reject(e); }
      Promise.resolve(pd).catch(function (e) {
        V.conTexto = false;
        var c = (e && (e.code || e.message)) || '';
        App.toast(/not_granted/.test(c) ? 'Sin permiso para dictar. Puedes seguir escribiendo las notas.' : 'No se pudo iniciar el dictado.', 'error');
        if (!V.mr) V.detener();
      });
    } else if (SR) {
      try { iniciarSR(); V.conTexto = true; } catch (e) { V.conTexto = false; }
    }
    var puedeAudio = nA < MAX_AUDIOS && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
    if (!V.conTexto && !puedeAudio) { V.activo = false; App.toast(nA >= MAX_AUDIOS ? 'Ya hay ' + MAX_AUDIOS + ' notas de voz en este levantamiento.' : 'Este navegador no permite grabar voz. Usa Chrome o Edge.', 'error'); return; }
    if (puedeAudio) {
      iniciarAudio().catch(function () {
        App.toast(V.conTexto ? 'El audio no se puede grabar aquí; solo se guarda el texto dictado.' : 'No hay acceso al micrófono. Puedes seguir escribiendo las notas.', 'error');
        if (!V.conTexto) V.detener();
      });
    } else if (nA >= MAX_AUDIOS) App.toast('Ya hay ' + MAX_AUDIOS + ' notas de voz; esta vez solo se guarda el texto.');
    V.timer = setTimeout(function () { App.toast('Se alcanzó el máximo de 3 minutos por nota de voz.'); V.detener(); }, MAX_AUDIO_MS);
    V.tick = setInterval(function () { App.ui.renderVoz(); }, 1000);
    App.ui.renderVoz();
  };
  V.detener = function () {
    if (!V.activo) return;
    V.activo = false; clearTimeout(V.timer); clearInterval(V.tick);
    if (V.dict) { Promise.resolve().then(function () { return V.dict.stop(); }).catch(function () { }); }
    if (V.rec) { var r = V.rec; V.rec = null; try { r.stop(); } catch (e) { } }
    if (V.mr && V.mr.state !== 'inactive') { try { V.mr.stop(); } catch (e) { } }
    else if (V.stream) { V.stream.getTracks().forEach(function (t) { t.stop(); }); V.stream = null; }
    if (V.parcial) { agregarTexto(V.parcial); V.parcial = ''; }
    App.ui.renderVoz(); App.ui.renderVozParcial();
  };

  /* Audios guardados: misma mecánica que las fotos, colección "audios". */
  App._audioIds = {};
  App.guardarAudios = function (levId, audios) {
    audios = audios || [];
    S.audios = S.audios || {}; S.audios[levId] = audios.slice();
    App._audioIds[levId] = audios.map(function (a) { return levId + '_' + a.id; });
    if (!S.db || S.readOnly || !audios.length) return Promise.resolve(true);
    return Promise.all(audios.map(function (a) {
      return enqueue(levId + '_' + a.id, function () { return S.db.doc('audios/' + levId + '_' + a.id).set({ levId: levId, nombre: a.nombre, seg: a.seg, mime: a.mime, dataUrl: a.dataUrl }); });
    })).then(function () { return true; }, function () { App.toast('No se pudieron guardar las notas de voz en la nube.', 'error'); return false; });
  };
  App.cargarAudios = function (levId) {
    S.audios = S.audios || {};
    if (S.audios[levId] !== undefined) return;
    S.audios[levId] = [];
    if (!S.db) return;
    S.db.collection('audios').where('levId', '==', levId).get().then(function (snap) {
      S.audios[levId] = snap.docs.map(function (d) { var x = d.data(); return { id: d.id.slice(levId.length + 1), nombre: x.nombre, seg: x.seg, mime: x.mime, dataUrl: x.dataUrl }; });
      App._audioIds[levId] = snap.docs.map(function (d) { return d.id; });
      App.ui.render();
    }).catch(function () { });
  };


  /* ------------------------------------------------- catálogos: empresas, contactos, personal y base de precios
     La lista inicial sale de datos/base.json (generado desde el Excel). Cada alta o cambio se guarda como un
     documento por elemento en la nube y tiene prioridad sobre el archivo. Nada de esto vive en el código. */
  var CAT_TIPOS = ['empresas', 'contactos', 'personal'];
  S.cat = { empresas: {}, contactos: {}, personal: {} };
  S.catDb = { empresas: {}, contactos: {}, personal: {} };
  S.datos = { base: 'cargando', materiales: 'cargando' };
  S.mat = null;
  function porId(arr) { var o = {}; (arr || []).forEach(function (x) { if (x && x.id) o[x.id] = x; }); return o; }
  function getJSON(url) {
    if (typeof fetch !== 'function') return Promise.reject(new Error('sin fetch'));
    return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  App.cargarDatos = function () {
    getJSON('datos/base.json').then(function (b) {
      S.cat.empresas = porId(b.empresas); S.cat.contactos = porId(b.contactos); S.cat.personal = porId(b.personal);
      App.BASE_CFG = {};
      if (b.manoObra) App.BASE_CFG.manoObra = b.manoObra;
      if (b.viaticos) App.BASE_CFG.viaticosLista = b.viaticos;
      if (b.transporte) App.BASE_CFG.transporteLista = b.transporte;
      if (b.margenes) App.BASE_CFG.margenes = b.margenes;
      if (b.aumento2027 != null) App.BASE_CFG.aumento2027 = b.aumento2027;
      S.cfg = mergeCfg(); S.datos.base = 'ok'; S.datos.generado = b.generado || '';
      App.ui.render();
    }).catch(function () { S.datos.base = 'sin-datos'; App.ui.render(); });
    getJSON('datos/materiales.json').then(function (m) {
      var C = m.campos, idx = {}; C.forEach(function (c, i) { idx[c] = i; });
      S.mat = { categorias: m.categorias || [], filas: m.filas.map(function (f) {
        var o = {}; C.forEach(function (c, i) { o[c] = f[i]; }); o.cat = (m.categorias || [])[o.categoria] || '';
        o._t = E.norm([o.id, o.descripcion, o.modelo, o.marca, o.proveedor, o.clientes].join(' ')); return o; }) };
      S.datos.materiales = 'ok'; App.ui.render();
    }).catch(function () { S.datos.materiales = 'sin-datos'; App.ui.render(); });
  };
  App.lista = function (tipo, todos) {
    var m = Object.assign({}, S.cat[tipo], S.catDb[tipo]);
    return Object.keys(m).map(function (k) { return m[k]; }).filter(function (x) { return todos || x.activo !== false; })
      .sort(function (a, b) { return E.norm(a.nombre).replace(/^ing\.? /, '').localeCompare(E.norm(b.nombre).replace(/^ing\.? /, '')); });
  };
  App.item = function (tipo, id) { return id ? (S.catDb[tipo][id] || S.cat[tipo][id] || null) : null; };
  App.contactosDe = function (empresaId) { return App.lista('contactos').filter(function (c) { return c.empresaId === empresaId; }); };
  App.empresaDe = function (lev) {
    if (!lev) return null;
    var e = App.item('empresas', lev.empresaId);
    if (e) return e;
    var n = E.norm(lev.cliente);
    return App.lista('empresas', true).filter(function (x) { return E.norm(x.nombre) === n; })[0] || null;
  };
  App.guardarCat = function (tipo, obj) {
    obj = E.clone(obj); obj.actualizadoEn = new Date(now()).toISOString(); obj.actualizadoPor = S.role;
    S.catDb[tipo][obj.id] = obj; App.ui.render();
    if (!S.db) return Promise.resolve(true);
    if (S.readOnly) { avisoLectura(); return Promise.resolve(false); }
    return enqueue(tipo + '/' + obj.id, function () { return S.db.doc(tipo + '/' + obj.id).set(obj); }).then(function () { return true; }, function (e) {
      App.toast('No se pudo guardar en la nube (' + ((e && (e.code || e.message)) || 'error') + ').', 'error'); return false;
    });
  };
  App.escucharCatalogos = function (db) {
    CAT_TIPOS.forEach(function (t) {
      db.collection(t).onSnapshot(function (snap) {
        if (snap.metadata && snap.metadata.fromCache && snap.empty) return;
        var o = {}; snap.docs.forEach(function (d) { o[d.id] = Object.assign({}, d.data(), { id: d.id }); });
        S.catDb[t] = o; App.ui.render();
      }, function () { });
    });
  };
  /* Precio del material según el año elegido en Configuración. */
  App.precioMat = function (m) {
    if (Number(S.cfg.anioPrecio) !== 2027) return m.precio2026;
    var pct = m.pctEspecifico != null ? m.pctEspecifico : (Number(S.cfg.aumento2027) || 0);
    return E.round2(m.precio2026 * (1 + pct / 100));
  };
  App.buscarMat = function (q, cat, limite) {
    if (!S.mat) return [];
    var w = E.norm(q).trim().split(/\s+/).filter(Boolean), out = [];
    for (var i = 0; i < S.mat.filas.length && out.length < (limite || 50); i++) {
      var m = S.mat.filas[i];
      if (cat != null && cat !== '' && String(m.categoria) !== String(cat)) continue;
      if (w.every(function (p) { return m._t.indexOf(p) >= 0; })) out.push(m);
    }
    return out;
  };
  App.opcionesMat = function (id) { return S.mat ? S.mat.filas.filter(function (m) { return m.id === id; }) : []; };
  /* Sugerencias de la base para una partida genérica de la propuesta: palabras clave de su descripción. */
  App.sugerirMat = function (texto, limite) {
    if (!S.mat) return [];
    var stop = { de: 1, con: 1, para: 1, por: 1, el: 1, la: 1, los: 1, las: 1, y: 1, en: 1, a: 1, un: 1, una: 1, hasta: 1, del: 1, pza: 1, lote: 1 };
    var w = E.norm(texto).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(function (p) { return p.length > 2 && !stop[p]; }).slice(0, 6);
    if (!w.length) return [];
    return S.mat.filas.map(function (m) { var n = 0; w.forEach(function (p) { if (m._t.indexOf(p) >= 0) n++; }); return { m: m, n: n }; })
      .filter(function (x) { return x.n >= Math.min(2, w.length); }).sort(function (a, b) { return b.n - a.n || b.m.veces - a.m.veces; })
      .slice(0, limite || 8).map(function (x) { return x.m; });
  };

  /* Materiales de la base que se le ofrecen a la IA: los que más palabras comparten con el levantamiento.
     Las palabras raras pesan más que las comunes. Un renglón por material (el proveedor más cotizado). */
  App.MAX_FOTOS_IA = 6;
  /* Estado de la IA en esta vista, para avisar en el formulario y en la bitácora por qué no se usó. */
  S.ia = { estado: 'revisando', imagenes: false, motivo: '' };
  var MOTIVOS = { not_granted: 'no diste permiso para usar la IA en esta app', rate_limited: 'se alcanzó el límite de uso de la IA; intenta en unos minutos', unavailable: 'la IA no está disponible en este momento', image_rejected: 'la IA rechazó las imágenes (demasiadas o muy pesadas)', session_expired: 'tu sesión de Claude expiró; vuelve a iniciar sesión', upstream_error: 'la IA tuvo una falla temporal; intenta de nuevo' };
  App.motivoIA = function (e) { var c = e && e.code; return MOTIVOS[c] || ('error de la IA' + (c ? ' (' + c + ')' : '') + (e && e.message ? ': ' + String(e.message).slice(0, 120) : '')); };
  App.revisarIA = function () {
    return App.cap('sample').then(function (sample) {
      if (!sample) { S.ia = { estado: 'sin-ia', imagenes: false, motivo: window.claude ? 'esta vista no da acceso a la IA' : 'la app está abierta fuera de Claude (versión local)' }; return S.ia; }
      var lim = typeof sample.limits === 'function' ? Promise.resolve(sample.limits()).catch(function () { return null; }) : Promise.resolve(null);
      return lim.then(function (l) { S.ia = { estado: 'lista', imagenes: !!(l && l.images), motivo: '' }; return S.ia; });
    }).then(function (r) { if (App.ui.refrescarIA) App.ui.refrescarIA(); return r; });
  };
  /* Baja una imagen (dataURL) hasta que pese menos de maxLen caracteres, para que quepa en la nube. */
  App.comprimirDataUrl = function (u, maxLen) {
    if (u.length <= maxLen) return Promise.resolve(u);
    return new Promise(function (ok) {
      var img = new Image();
      img.onload = function () {
        var w = img.width, h = img.height, k = 1, q = 0.7, out = u;
        for (var i = 0; i < 8 && out.length > maxLen; i++) {
          k = i % 2 ? k * 0.85 : k; q = i % 2 ? q : Math.max(0.4, q - 0.1);
          var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', q);
        }
        ok(out);
      };
      img.onerror = function () { ok(u); };
      img.src = u;
    });
  };
  /* Sinónimos para buscar en la base: el cliente y el proveedor no siempre nombran igual el mismo material. */
  App.SINONIMOS = [
    ['manometro', 'pressure gauge', 'gauge', 'vacuometro'],
    ['frl', 'rfl', 'filtro regulador', 'lubricador', 'unidad de mantenimiento', 'regulador'],
    ['amplificador', 'booster', 'multiplicador de presion'],
    ['distribuidor', 'manifold', 'multiple', 'colector'],
    ['valvula', 'electrovalvula', 'valve', 'solenoide'],
    ['sensor de presion', 'transductor', 'transmisor de presion', 'pressure sensor', 'pressure transmitter', 'presostato', 'switch de presion'],
    ['manguera', 'hose', 'tubing', 'tubo'],
    ['clema', 'borne', 'terminal block', 'bornera'],
    ['torreta', 'andon', 'semaforo', 'stack light', 'baliza', 'columna de luz'],
    ['fuente', 'power supply', 'fuente de poder', 'fuente de alimentacion'],
    ['relevador', 'rele', 'relay', 'relevo'],
    ['interruptor termomagnetico', 'breaker', 'pastilla', 'termomagnetico', 'guardamotor'],
    ['paro de emergencia', 'hongo', 'e-stop', 'emergency stop'],
    ['supresor', 'transientes', 'picos', 'surge', 'sobretension'],
    ['canaleta', 'ducto', 'canalizacion', 'tuberia conduit', 'conduit', 'charola'],
    ['gabinete', 'tablero', 'enclosure', 'panel'],
    ['hmi', 'pantalla', 'panelview', 'touch'],
    ['plc', 'controlador', 'compactlogix', 'micro850', 's7-1200', 's7-1500'],
    ['variador', 'vfd', 'drive', 'powerflex', 'sinamics'],
    ['cilindro', 'piston', 'actuador neumatico'],
    ['inductivo', 'proximidad', 'proximity'],
    ['fotoelectrico', 'photoelectric', 'fotocelda'],
    ['encoder', 'codificador'],
    ['servomotor', 'servo'],
    ['conector', 'connector', 'cordset']
  ].map(function (g) { return g.map(function (t) { return E.norm(t); }); });
  function palabrasDe(texto) {
    var stop = { para: 1, con: 1, los: 1, las: 1, del: 1, una: 1, que: 1, por: 1, sin: 1, como: 1, debe: 1, este: 1, esta: 1, sobre: 1, entre: 1, cada: 1, tipo: 1, solmei: 1, cliente: 1, linea: 1, equipo: 1, base: 1, precios: 1 };
    var t = ' ' + E.norm(texto).replace(/[^a-z0-9 -]/g, ' ').replace(/\s+/g, ' ') + ' ', w = {};
    t.split(' ').forEach(function (p) { if (p.length > 3 && !stop[p]) w[p] = 1; });
    App.SINONIMOS.forEach(function (g) {
      if (!g.some(function (x) { return t.indexOf(' ' + x + ' ') >= 0 || (x.length > 5 && t.indexOf(' ' + x) >= 0); })) return;
      g.forEach(function (x) { x.split(' ').forEach(function (p) { if (p.length > 2 && !stop[p]) w[p] = 1; }); });
    });
    return Object.keys(w);
  }
  var filasUnicas = null, filasDe = null;
  function unicas() {
    if (filasDe === S.mat && filasUnicas) return filasUnicas;
    var mejor = {};
    S.mat.filas.forEach(function (m) { var a = mejor[m.id]; if (!a || (m.veces || 0) > (a.veces || 0)) mejor[m.id] = m; });
    filasDe = S.mat; filasUnicas = Object.keys(mejor).map(function (k) { return mejor[k]; });
    return filasUnicas;
  }
  App.candidatosBase = function (texto, limite) {
    if (!S.mat) return [];
    var palabras = palabrasDe(texto); if (!palabras.length) return [];
    var filas = unicas();
    var df = {}; palabras.forEach(function (p) { df[p] = 0; });
    filas.forEach(function (m) { palabras.forEach(function (p) { if (m._t.indexOf(p) >= 0) df[p]++; }); });
    palabras = palabras.filter(function (p) { return df[p] > 0 && df[p] < filas.length * 0.3; });
    return filas.map(function (m) {
      var n = 0; palabras.forEach(function (p) { if (m._t.indexOf(p) >= 0) n += 1 / Math.log(2 + df[p]); });
      return { m: m, n: n };
    }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n || (b.m.veces || 0) - (a.m.veces || 0); })
      .slice(0, limite || 150).map(function (x) { return x.m; });
  };
  /* Candidatos para un levantamiento completo: primero los ids que ya trae el texto (por ejemplo del resumen del PDF),
     luego los mejores de cada renglón (cada material pedido tiene sus opciones) y al final los del texto completo. */
  App.candidatosLev = function (texto, limite) {
    if (!S.mat) return [];
    limite = limite || 200;
    var out = [], ya = {}, porId = {};
    unicas().forEach(function (m) { porId[m.id] = m; });
    var add = function (m) { if (m && !ya[m.id] && out.length < limite) { ya[m.id] = 1; out.push(m); } };
    (String(texto).match(/\bM\d{5}\b/g) || []).forEach(function (id) { add(porId[id]); });
    String(texto).split(/\n|\. /).forEach(function (r) { if (r.trim().length > 3) App.candidatosBase(r, 4).forEach(add); });
    App.candidatosBase(texto, limite).forEach(add);
    return out;
  };
  /* Convierte los ids de la base que eligió la IA en partidas con proveedor, precio y entrega. */
  App.resolverBase = function (res, cand) {
    if (!res || !Array.isArray(res.materiales) || !cand || !cand.length) return;
    var map = {}; cand.forEach(function (m) { map[m.id] = m; });
    var secDeCat = function (c) { return c === 1 ? 'mecanica' : (c === 0 ? 'controles' : 'automatizacion'); };
    res.materiales.forEach(function (x) {
      var m = x && typeof x.codigo === 'string' && map[x.codigo.trim()]; if (!m) return;
      var sec = D.DISCIPLINAS.indexOf(x.disciplina) >= 0 ? x.disciplina : secDeCat(m.categoria);
      x.base = { refId: m.id, descripcion: m.descripcion, modelo: m.modelo, marca: m.marca, proveedor: m.proveedor, entrega: m.entrega, precio: App.precioMat(m), seccion: sec };
    });
  };

  /* -------------------------------------------------------------- lectura de PDF del cliente */
  var pdfLib = null;
  function cargarPdfJs() {
    if (pdfLib) return pdfLib;
    pdfLib = new Promise(function (ok, ko) {
      if (window.pdfjsLib) return ok(window.pdfjsLib);
      var sc = document.createElement('script'); sc.src = 'vendor/pdf.min.js';
      sc.onload = function () { if (!window.pdfjsLib) return ko(new Error('pdf.js no cargó')); window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; ok(window.pdfjsLib); };
      sc.onerror = function () { pdfLib = null; ko(new Error('No se pudo cargar el lector de PDF')); };
      document.head.appendChild(sc);
    });
    return pdfLib;
  }
  /* Lee un PDF del cliente. Devuelve { texto, paginas, imagenes:[{pag, dataUrl}] }.
     - texto: el texto de todas las hojas, sin los renglones que se repiten en casi todas (encabezados del formato).
     - imagenes: hojas que traen el contenido como imagen (poco texto y no están en blanco), dibujadas para que la IA las lea. */
  App.leerPdf = function (file, maxImgs) {
    var lib;
    return Promise.all([cargarPdfJs(), file.arrayBuffer()]).then(function (r) {
      lib = r[0];
      return lib.getDocument({ data: new Uint8Array(r[1]), isEvalSupported: false }).promise;
    }).then(function (doc) {
      var n = Math.min(doc.numPages, 40), hojas = [], i = 1;
      function leer() {
        if (i > n) return Promise.resolve();
        var k = i++;
        return doc.getPage(k).then(function (pg) {
          return pg.getTextContent().then(function (tc) {
            var txt = tc.items.map(function (it) { return (it.str || '') + (it.hasEOL ? '\n' : ' '); }).join('');
            hojas.push({ pag: k, pg: pg, lineas: txt.split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean) });
          });
        }).then(leer);
      }
      return leer().then(function () {
        /* renglones repetidos en la mitad o más de las hojas = encabezado o pie del formato */
        var cuenta = {};
        hojas.forEach(function (h) { var vistos = {}; h.lineas.forEach(function (l) { if (!vistos[l]) { vistos[l] = 1; cuenta[l] = (cuenta[l] || 0) + 1; } }); });
        var rep = function (l) { return hojas.length >= 3 && cuenta[l] >= Math.max(2, Math.ceil(hojas.length / 2)); };
        /* basura típica de formularios: etiquetas sin dato, casillas sueltas e instrucciones para llenar */
        var basura = function (l) {
          return /^(p[aá]g(ina)?\.?\s*)?\d+(\s*(de|of|\/)\s*\d+)?$/i.test(l) || /^(s[ií]|no|x|n\/a|qty:?\s*\d*)$/i.test(l) || l.length < 3 ||
            /^([^:]{1,40}:\s*)+$/.test(l) || /^\(.*\)$/.test(l) ||
            /(por favor|si requiere|favor de|generar pdf|fecha efectiva|^rev(isi[oó]n)?\s*:|^n[uú]mero\s*:|por motivos del formato|descripci[oó]n detallada del)/i.test(l);
        };
        hojas.forEach(function (h) {
          var quitada = false;
          h.limpio = h.lineas.filter(function (l) {
            /* renglón que continúa una instrucción quitada (empieza en minúscula o es corto y sin números) */
            var sigue = quitada && (/^[a-záéíóúñ("]/.test(l) || (l.length < 28 && !/\d/.test(l) && l !== l.toUpperCase()));
            quitada = rep(l) || basura(l) || sigue;
            return !quitada;
          });
          h.chars = h.limpio.join('').length;
        });
        var out = { paginas: doc.numPages, texto: hojas.filter(function (h) { return h.limpio.length; }).map(function (h) { return h.limpio.join('\n'); }).join('\n\n'), imagenes: [] };
        if (!maxImgs) return out;
        var cand = hojas.filter(function (h) { return h.chars < 400; });
        function dibujar(pg, ancho) {
          var v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: ancho / v0.width });
          var cv = document.createElement('canvas'); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
          var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
          return pg.render({ canvasContext: cx, viewport: v }).promise.then(function () { return cv; });
        }
        /* ¿la hoja tiene contenido debajo del encabezado? (fracción de pixeles no blancos) */
        function conContenido(cv) {
          var cx = cv.getContext('2d'), y0 = Math.round(cv.height * 0.16), h = cv.height - y0;
          var d = cx.getImageData(0, y0, cv.width, h).data, oscuros = 0;
          for (var j = 0; j < d.length; j += 16) if (d[j] < 200 || d[j + 1] < 200 || d[j + 2] < 200) oscuros++;
          return oscuros / (d.length / 16) > 0.004;
        }
        var j = 0;
        function sig() {
          if (j >= cand.length || out.imagenes.length >= maxImgs) return Promise.resolve(out);
          var h = cand[j++];
          return dibujar(h.pg, 160).then(function (mini) {
            if (!conContenido(mini)) return;
            return dibujar(h.pg, 1500).then(function (cv) { out.imagenes.push({ pag: h.pag, dataUrl: cv.toDataURL('image/jpeg', 0.8) }); });
          }).then(sig);
        }
        return sig();
      });
    });
  };
  /* Resumen con IA de lo que sirve para cotizar. Devuelve el texto o null si no hay IA en esta vista. */
  /* Revisa cada renglón de MATERIALES del resumen contra la base de precios y le agrega lo que encontró:
     "Base: M00000 descripción (marca modelo), $precio" o "No está en la base: cotizar con proveedor". */
  App.revisarEnBase = function (texto, sample) {
    if (!S.mat) return Promise.resolve(texto);
    var lineas = texto.split('\n'), dentro = false, idx = [];
    lineas.forEach(function (l, i) {
      var t = l.trim();
      if (/^[A-ZÁÉÍÓÚÑ ]{6,}:?$/.test(t)) { dentro = /^MATERIALES/.test(t); return; }
      if (dentro && /^-\s*[^|]+\|[^|]+/.test(t)) idx.push(i);
    });
    if (!idx.length) return Promise.resolve(texto);
    var pedidos = idx.map(function (i) { var c = lineas[i].replace(/^\s*-\s*/, '').split('|').map(function (x) { return x.trim(); }); return { i: i, cant: c[0], mat: c[1] || '', esp: c.slice(2).join(' ') }; });
    var cand = [], ya = {};
    pedidos.forEach(function (p) { App.candidatosBase(p.mat + ' ' + p.esp, 8).forEach(function (m) { if (!ya[m.id]) { ya[m.id] = 1; cand.push(m); } }); });
    var porId = {}; cand.forEach(function (m) { porId[m.id] = m; });
    var marca = function (p, r) {
      var m = r && porId[r.id];
      var fin = m ? 'Base: ' + m.id + ' ' + m.descripcion.slice(0, 70) + ([m.marca, m.modelo].filter(Boolean).length ? ' (' + [m.marca, m.modelo].filter(Boolean).join(' ') + ')' : '') + ', ' + E.money(App.precioMat(m)) + (r.nota ? '. Revisar: ' + String(r.nota).slice(0, 120) : '')
        : 'No está en la base: cotizar con proveedor';
      lineas[p.i] = '- ' + [p.cant, p.mat, p.esp].filter(function (x, k) { return k < 2 || x; }).join(' | ') + ' | ' + fin;
    };
    if (!cand.length || typeof sample.json !== 'function') { pedidos.forEach(function (p) { marca(p, null); }); return Promise.resolve(lineas.join('\n')); }
    var prompt = [
      'Eres comprador técnico de Solmei. Para cada material que pide el cliente, elige de la BASE DE PRECIOS el que le corresponde (mismo tipo de material y que cumpla o pueda cumplir la especificación). Si ninguno corresponde, pon id null. No elijas uno de otro tipo solo por parecerse.',
      'Si el que eliges no confirma algún dato de la especificación (rango, presión, voltaje, medida), escribe en "nota" qué hay que revisar, en pocas palabras y sin guiones largos.',
      'Responde SOLO con JSON: {"materiales":[{"n": número del pedido, "id": "M00000" o null, "nota": string}]}',
      'PEDIDOS (n | cantidad | material | especificación):',
      pedidos.map(function (p, k) { return (k + 1) + ' | ' + p.cant + ' | ' + p.mat + ' | ' + p.esp; }).join('\n'),
      'BASE DE PRECIOS (id | descripción | modelo | marca):',
      cand.map(function (m) { return m.id + ' | ' + m.descripcion + ' | ' + (m.modelo || '') + ' | ' + (m.marca || ''); }).join('\n')
    ].join('\n');
    return Promise.resolve(sample.json(prompt, { modelTier: 'default' })).then(function (res) {
      if (typeof res === 'string') res = JSON.parse(res.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, ''));
      var r = {}; ((res && res.materiales) || []).forEach(function (x) { if (x && porId[x.id]) r[Number(x.n)] = x; });
      pedidos.forEach(function (p, k) { marca(p, r[k + 1]); });
      return lineas.join('\n');
    });
  };
  App.resumirPdf = function (nombre, lectura) {
    return App.cap('sample').then(function (sample) {
      if (!sample) { App.revisarIA(); return null; }
      var lim = typeof sample.limits === 'function' ? Promise.resolve(sample.limits()).catch(function () { return null; }) : Promise.resolve(null);
      return lim.then(function (l) {
        var opts = { modelTier: 'default' }, imgs = lectura.imagenes, max = App.maxImagenes(l);
        if (imgs.length && max) {
          /* si hay más hojas que imágenes por llamada, primero se transcriben por tandas y el resumen se hace con ese texto */
          if (imgs.length > max) return transcribirHojas(sample, nombre, imgs, max).then(function (t) {
            return resumirCon(sample, nombre, lectura.texto + '\n\nCONTENIDO DE LAS HOJAS EN IMAGEN:\n' + t, { modelTier: 'default' });
          });
          opts.images = imgs.map(function (x) { return dataUrlToBlob(x.dataUrl); });
        } else if (!lectura.texto.trim()) return null;
        return resumirCon(sample, nombre, lectura.texto, opts);
      });
    }).catch(function (e) { S.ia.motivo = App.motivoIA(e); S.ia.estado = 'error'; if (App.ui.refrescarIA) App.ui.refrescarIA(); return null; });
  };
  App.maxImagenes = function (l) { return l && l.images ? Math.max(0, Number(l.images.maxCount) || 4) : 0; };
  function transcribirHojas(sample, nombre, imgs, max) {
    var tandas = [], out = [];
    for (var i = 0; i < imgs.length; i += max) tandas.push(imgs.slice(i, i + max));
    return tandas.reduce(function (pr, t) {
      return pr.then(function () {
        var pags = t.map(function (x) { return x.pag; }).join(', ');
        return sample('Son hojas (páginas ' + pags + ') de un PDF de requerimiento de un cliente ("' + nombre + '"), en orden. Transcribe en español, en texto plano, TODO el contenido técnico y comercial que traen: títulos, objetivo, alcance, descripciones, listas de materiales con cantidades y especificaciones, tablas (un renglón por fila con columnas separadas por " | "), secuencias, fechas y datos de contacto. Omite logos y textos de formato. Empieza cada hoja con "HOJA n:".', { modelTier: 'default', images: t.map(function (x) { return dataUrlToBlob(x.dataUrl); }) })
          .then(function (r) { out.push(String((r && r.text) || '').trim()); });
      });
    }, Promise.resolve()).then(function () { return out.join('\n\n'); });
  }
  function resumirCon(sample, nombre, texto, opts) {
    var lectura = { texto: texto };
        var prompt = [
          'Eres ingeniero de aplicaciones de Solmei, empresa mexicana de automatización industrial. Te paso el texto y, si las hay, las imágenes de las hojas de un PDF de requerimiento de un cliente ("' + nombre + '"). Cada cliente usa un formato distinto: busca la información aunque venga con otros títulos (objetivo, alcance, descripción del servicio, cantidad, especificaciones, secuencia de operación, etc.).',
          'Haz un resumen para preparar la propuesta. Usa SIEMPRE estos cinco apartados, en este orden y con estos títulos exactos:',
          'DATOS DE LA SOLICITUD: cliente, quién lo pide, fecha en que se requiere la cotización y si requiere levantamiento (con horario si lo dice).',
          'QUÉ SE VA A HACER: objetivo y alcance del trabajo en pocas viñetas; qué entrega Solmei (diseño, fabricación, programación, instalación, puesta en marcha, etc.).',
          'CÓMO SE VA A HACER: la solución técnica con sus números y unidades (presiones, voltajes, tiempos, medidas, marcas, modelos), la secuencia de operación numerada si la trae y las condiciones o normas que pida el cliente.',
          'MATERIALES: un renglón por material, con este formato exacto: "- cantidad | material | especificación". Si no trae cantidad escribe "s/c". Incluye los que pide el cliente y los que el texto mencione como parte del equipo. Junta en un renglón los consumibles genéricos (clemas, canalización, accesorios). Si el cliente acepta equivalentes, dilo en un renglón aparte que empiece con "Nota:".',
          'PENDIENTES POR CONFIRMAR EN EL LEVANTAMIENTO: datos que faltan en el PDF y que se necesitan para cotizar, como preguntas cortas.',
          'Si un apartado no viene en el PDF, escribe debajo "- No viene en el PDF". No inventes datos. No copies logos, encabezados repetidos, números de formato o revisión, instrucciones para llenar el formulario, casillas vacías ni textos legales.',
          'Responde en español, en texto plano: títulos en MAYÚSCULAS, viñetas con "- ", sin tablas, sin negritas y sin guiones largos. Máximo 6000 caracteres.',
          '', 'TEXTO DEL PDF:', lectura.texto.slice(0, 20000) || '(sin texto: todo viene en las imágenes)'
        ].join('\n');
        return sample(prompt, opts).then(function (r) {
          var t = String((r && r.text) || '').trim(); if (!t) return null;
          return App.revisarEnBase(t, sample).catch(function () { return t; });
        });
  }

  /* ---------------------------------------------------------------------- datos de ejemplo */
  App.buildSeeds = function (cfg, tnow) {
    var H = 3600000, DAY = 24 * H;
    var ap = { rol: 'aplicaciones' }, ctl = { rol: 'controles' }, aut = { rol: 'automatizacion' }, pro = { rol: 'proyectos' }, ger = { rol: 'gerencia' };
    var out = [], n = 0, folios = [];
    function crear(input, t0, procesar) {
      n++;
      var id = 'ej-' + String(n).padStart(4, '0');
      input.numero = 'LEV-' + String(n).padStart(4, '0');
      var lev = E.crearLevantamiento(input, ap, t0, id);
      if (procesar !== false) E.procesar(lev, E.heuristicRaw(lev), 'reglas', cfg, ap, t0 + 15 * 60000);
      out.push(lev); return lev;
    }
    function resolver(lev, resp, t) { E.faltantesAbiertos(lev).forEach(function (s) { E.resolverSupuesto(lev, s.id, resp[s.seccion] || resp.def, ap, t); }); }
    function mat(lev, codigo) { return lev.partidas.materiales.filter(function (m) { return m.codigo === codigo; })[0]; }
    var RESP = { def: 'Confirmado por el cliente por correo', controles: 'Nivel de desempeño PL d, según evaluación de riesgos del cliente', automatizacion: 'Se recibieron 20 muestras buenas y 20 malas' };

    var t0 = tnow - 9 * DAY;
    var A = crear({ cliente: 'Plásticos Norte (ejemplo)', planta: 'Monterrey, N.L.', contacto: 'compras@plasticosnorte.example', titulo: 'Banda de inspección con visión', ubicacion: 'foraneo',
      notas: 'Banda de 6 metros para inspección de envases con cámara de visión que rechaza producto defectuoso con 2 cilindros neumáticos. Se necesitan 4 sensores de presencia, pantalla HMI de 7 pulgadas, paro de emergencia y guarda perimetral de 8 metros. Alimentación 220 V trifásica, PLC Siemens por estándar de planta. Producción de 40 piezas por minuto. Planos del área en PDF. Paro de planta programado la semana del 14.',
      adjuntos: [{ id: 'p1', tipo: 'pdf', nombre: 'Requerimiento cliente.pdf', tam: 184000 }] }, t0);
    E.confirmarSeccion(A, 'controles', ctl, t0 + 26 * H);
    E.editarPartida(A, 'materiales', mat(A, 'AUT-SEN-FOT').id, { cantidad: 4 }, cfg, aut, t0 + 28 * H);
    E.confirmarSeccion(A, 'automatizacion', aut, t0 + 29 * H); E.confirmarSeccion(A, 'mecanica', aut, t0 + 29 * H + 600000);
    E.confirmarSeccion(A, 'proyectos', pro, t0 + 30 * H);
    resolver(A, RESP, t0 + 31 * H);
    E.confirmarFinal(A, ger, t0 + 33 * H);
    E.generarCotizacion(A, cfg, null, folios, ap, t0 + 34 * H); folios.push(A.cotizacion.folio);
    E.marcarEnviada(A, { para: 'compras@plasticosnorte.example', asunto: 'Propuesta ' + A.cotizacion.folio }, ap, t0 + 49 * H);

    t0 = tnow - 6 * DAY;
    var B = crear({ cliente: 'Bebidas del Centro (ejemplo)', planta: 'Querétaro, Qro.', contacto: 'ingenieria@bebidascentro.example', titulo: 'Estación de paletizado con robot', ubicacion: 'foraneo',
      notas: 'Estación de paletizado con robot para cajas de 8 kg que llegan por un transportador de 5 metros. Se requiere pantalla HMI de 10 pulgadas, cortina de luz en el acceso de tarimas, guarda perimetral de 14 metros y comunicación Profinet con el sistema MES de planta. Alimentación 440 V, PLC Allen Bradley según estándar. Capacidad de 12 cajas por minuto. Ventana de instalación en el paro de diciembre. Se incluye plano de layout.', adjuntos: [] }, t0);
    E.confirmarSeccion(B, 'controles', ctl, t0 + 12 * H);
    E.confirmarSeccion(B, 'automatizacion', aut, t0 + 13 * H); E.confirmarSeccion(B, 'mecanica', aut, t0 + 13 * H + 600000);
    E.editarPartida(B, 'personal', B.partidas.personal[0].id, { dias: B.partidas.personal[0].dias + 1 }, cfg, pro, t0 + 14 * H);
    E.confirmarSeccion(B, 'proyectos', pro, t0 + 15 * H);
    resolver(B, RESP, t0 + 16 * H);
    E.confirmarFinal(B, ger, t0 + 18 * H);
    E.generarCotizacion(B, cfg, null, folios, ap, t0 + 19 * H); folios.push(B.cotizacion.folio);
    E.marcarEnviada(B, { para: 'ingenieria@bebidascentro.example', asunto: 'Propuesta ' + B.cotizacion.folio }, ap, t0 + 30 * H);

    t0 = tnow - 3 * DAY;
    var C = crear({ cliente: 'Lácteos Sierra (ejemplo)', planta: 'León, Gto.', contacto: '', titulo: 'Retrofit de PLC en dosificadora', ubicacion: 'foraneo',
      notas: 'Retrofit del PLC obsoleto de una dosificadora con báscula. Se reemplaza el control por uno nuevo, se conservan los motores con variadores existentes y la pantalla se cambia por una HMI de 7 pulgadas. Se requiere comunicación Modbus con el sistema de la planta. Trabajo durante paro de fin de semana.', adjuntos: [] }, t0);
    E.confirmarSeccion(C, 'controles', ctl, t0 + 4 * H);

    t0 = tnow - 1 * DAY - 6 * H;
    var Dd = crear({ cliente: 'Autopartes Delta (ejemplo)', planta: 'Puebla, Pue.', contacto: '', titulo: 'Mesa de ensamble con cilindros y sensores', ubicacion: 'foraneo',
      notas: 'Mesa de ensamble en acero inoxidable con 6 cilindros neumáticos y 8 sensores de presencia para ensamblar un soporte. Paro de emergencia, pantalla HMI de 7 pulgadas y torre de luces. Alimentación 220 V monofásica, marca Omron. 15 piezas por minuto. Layout en croquis adjunto.', adjuntos: [] }, t0);
    E.confirmarSeccion(Dd, 'controles', ctl, t0 + 3 * H); E.confirmarSeccion(Dd, 'automatizacion', aut, t0 + 4 * H);
    E.confirmarSeccion(Dd, 'mecanica', aut, t0 + 4 * H + 600000); E.confirmarSeccion(Dd, 'proyectos', pro, t0 + 5 * H);

    t0 = tnow - 4 * H;
    crear({ cliente: 'Química Andina (ejemplo)', planta: 'Toluca, Méx.', contacto: '', titulo: 'Transportador con báscula de dosificación', ubicacion: 'foraneo',
      notas: 'Transportador de rodillos de 3 metros con una báscula de pesaje para dosificar sacos de 25 kg. Dos variadores de 3 HP y pantalla HMI de 10 pulgadas. Voltaje 440 V.', adjuntos: [] }, t0);

    t0 = tnow - 30 * 60000;
    crear({ cliente: 'Etiquetas del Valle (ejemplo)', planta: 'Tlalnepantla, Méx.', contacto: '', titulo: 'Máquina etiquetadora de botellas', ubicacion: 'local',
      notas: 'El cliente pide automatizar una máquina etiquetadora de botellas. Hoy opera manual con pedal. Quiere que etiquete en automático con sensor de botella y que cuente piezas en pantalla.', adjuntos: [] }, t0, false);
    sortLevsOut(out);
    return out;
  };
  function sortLevsOut(a) { a.sort(function (x, y) { return String(y.creadoEn).localeCompare(String(x.creadoEn)); }); }

  App.cargarEjemplos = function () {
    if (S.seeding) return Promise.resolve();
    var puede = E.puede(S.role, 'config');
    if (!puede.ok && S.levs.length) { App.toast(puede.msg, 'error'); return Promise.resolve(); }
    S.seeding = true;
    var ids = {}; S.levs.forEach(function (l) { ids[l.id] = 1; });
    var seeds = App.buildSeeds(S.cfg, now()).filter(function (l) { return !ids[l.id]; });
    S.levs = S.levs.concat(seeds); sortLevs(); App.ui.render();
    if (!S.db || S.readOnly) { S.seeding = false; return Promise.resolve(); }
    var p = Promise.resolve();
    seeds.forEach(function (l) { p = p.then(function () { return S.db.doc('levantamientos/' + l.id).set(l); }); });
    return p.then(function () { return S.db.doc('config/main').set(Object.assign({}, S.cfg, { seeded: true })); })
      .catch(function () { App.toast('No se pudieron guardar los datos de ejemplo en la nube.', 'error'); })
      .then(function () { S.seeding = false; S.cfgExists = true; });
  };

  /* --------------------------------------------------------------------------- arranque */
  function cargarMemoria() {
    if (S.levs.length) return;
    S.levs = App.buildSeeds(S.cfg, now()); sortLevs(); S.cargando = false; App.ui.render();
  }
  App.boot = function () {
    App.cargarDatos(); App.revisarIA();
    var timerMem = setTimeout(function () { if (S.cargando) { cargarMemoria(); } }, 1600);
    App.cap('user').then(function (u) {
      if (!u || !u.can) return;
      return Promise.resolve(u.can('data.write')).then(function (c) { if (c === false) { S.readOnly = true; App.ui.render(); } }).catch(function () { });
    });
    App.cap('db').then(function (db) {
      if (!db) { clearTimeout(timerMem); S.storage = 'memoria'; cargarMemoria(); return; }
      S.db = db; S.storage = 'conectando';
      App.escucharCatalogos(db);
      var gotL = false, gotC = false;
      var timer = setTimeout(function () {
        if (!(gotL && gotC)) { S.storage = 'sin-conexion'; cargarMemoria(); App.ui.render(); }
      }, 10000);
      var revisar = function () {
        if (!(gotL && gotC)) return;
        clearTimeout(timer); clearTimeout(timerMem); S.storage = 'nube'; S.cargando = false;
        if (!S.levs.length && !S.cfgExists) {
          if (S.readOnly) cargarMemoria(); else App.cargarEjemplos();
        }
        App.ui.render();
      };
      db.collection('levantamientos').onSnapshot(function (snap) {
        var def = !snap.metadata.fromCache;
        if (!snap.empty || def) {
          S.levs = snap.docs.map(function (d) { return Object.assign({}, d.data(), { id: d.id }); }); sortLevs(); S.cargando = false;
        }
        if (def) gotL = true;
        revisar(); App.ui.render();
      }, function () { S.storage = 'sin-conexion'; cargarMemoria(); App.ui.render(); });
      db.doc('config/main').onSnapshot(function (snap) {
        if (snap.exists) { S.cfg = mergeCfg(snap.data()); S.cfgExists = true; }
        if (!snap.metadata.fromCache) gotC = true;
        revisar(); App.ui.render();
      }, function () { });
    });
  };

  /* --------------------------------------------------------------------------------- IA */
  function dataUrlToBlob(u) {
    var p = u.split(','), mime = (p[0].match(/:(.*?);/) || [])[1] || 'image/jpeg', bin = atob(p[1]), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }
  App.generarPropuesta = function (levId) {
    if (S.busy[levId]) return Promise.resolve();
    var base = S.levs.find(function (l) { return l.id === levId; }); if (!base) return Promise.resolve();
    var pr = E.puede(S.role, 'procesar'); if (!pr.ok) { App.toast(pr.msg, 'error'); return Promise.resolve(); }
    S.busy[levId] = 'Analizando el levantamiento…'; App.ui.render();
    var lev = E.clone(base), raw = null, motor = 'reglas', aviso = '';
    var cand = App.candidatosLev([lev.titulo, lev.notas, lev.pdfTexto].join('\n'), 200);
    return App.cap('sample').then(function (sample) {
      if (!sample) { return App.revisarIA().then(function (r) { aviso = 'Sin IA: ' + r.motivo + '. Se usó el motor de reglas (solo palabras clave; no lee fotos).'; }); }
      var opts = { modelTier: 'default', cache: false };
      var lim = typeof sample.limits === 'function' ? Promise.resolve(sample.limits()).catch(function () { return null; }) : Promise.resolve(null);
      return lim.then(function (l) {
        var fotos = (S.fotos[levId] || []).slice(0, App.MAX_FOTOS_IA);
        var maxI = App.maxImagenes(l); if (maxI && fotos.length) opts.images = fotos.slice(0, maxI).map(function (f) { return dataUrlToBlob(f.dataUrl); });
        return sample.json(E.promptFor(lev, S.cfg, cand), opts);
      }).then(function (res) {
        if (typeof res === 'string') res = JSON.parse(res.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, ''));
        App.resolverBase(res, cand);
        var r = E.validarRaw(res);
        var mov = r.materiales.some(function (m) { return /^(MEC-BAN|MEC-ROD|AUT-ROB|AUT-CIL|CTL-SRV|CTL-VFD)/.test(m.codigo); });
        E.faltantesGenerales(lev, mov).forEach(function (f) { r.supuestos.push(f); });
        raw = r; motor = 'ia';
      }).catch(function (e) { aviso = (e && e.code ? 'Sin IA: ' + App.motivoIA(e) : 'La IA no respondió o devolvió un formato inesperado' + (e && e.message ? ' (' + String(e.message).slice(0, 120) + ')' : '')) + '. Se usó el motor de reglas.'; raw = null; });
    }).then(function () {
      if (!raw) raw = E.heuristicRaw(lev);
      raw.tags = E.detectTags(lev);
      E.procesar(lev, raw, motor, S.cfg, { rol: S.role }, now());
      lev.iaAviso = aviso || '';
      return App.persistLev(lev);
    }).then(function () {
      App.toast('Propuesta generada con ' + (motor === 'ia' ? 'IA' : 'el motor de reglas') + '. ' + (aviso || 'Ahora la revisa ingeniería.'), aviso ? '' : 'ok');
      S.tab = 'explicacion';
    }).catch(function (e) { App.toast(e.message || 'No se pudo generar la propuesta.', 'error'); })
      .then(function () { delete S.busy[levId]; App.ui.render(); });
  };

  function contextoLev(lev) {
    var T = E.totales(lev);
    return JSON.stringify({
      cliente: lev.cliente, proyecto: lev.titulo, estado: lev.estado, resumen: lev.resumen, disciplinas: lev.disciplinas,
      materiales: lev.partidas.materiales.map(function (m) { return { codigo: m.codigo, descripcion: m.descripcion, cantidad: m.cantidad, unidad: m.unidad, importe: E.round2(m.cantidad * m.precio), confirmada: m.confirmada }; }),
      horas: lev.partidas.horas.map(function (h) { return { rol: h.rol, concepto: h.concepto, horas: h.horas }; }),
      personal: lev.partidas.personal, supuestos: lev.supuestos.map(function (s) { return { tipo: s.tipo, estado: s.estado, texto: s.texto, resolucion: s.resolucion }; }), totales: T
    });
  }
  App.respuestaLocal = function (q, lev) {
    var t = E.norm(q), T = E.totales(lev);
    if (/falt|dato|pendient|bloque/.test(t)) {
      var f = E.faltantesAbiertos(lev);
      return f.length ? 'Faltan ' + f.length + ' dato(s) por resolver antes de la confirmación final:\n' + f.map(function (s) { return '- ' + s.texto; }).join('\n') : 'No hay datos faltantes abiertos.';
    }
    if (/costo|impacto|caro|import|precio|cuanto/.test(t)) {
      var top = lev.partidas.materiales.map(function (m) { return { d: m.descripcion, i: m.cantidad * m.precio }; }).sort(function (a, b) { return b.i - a.i; }).slice(0, 5);
      return 'Total actual: ' + E.money(T.total) + ' (materiales ' + E.money(T.materiales) + ', horas ' + E.money(T.horas) + ', viáticos ' + E.money(T.viaticos) + ').\nPartidas de material con más peso:\n' + top.map(function (x) { return '- ' + x.d + ': ' + E.money(x.i); }).join('\n');
    }
    var disc = /control/.test(t) ? 'controles' : /automat/.test(t) ? 'automatizacion' : /mecan/.test(t) ? 'mecanica' : null;
    if (disc) return D.SECCIONES[disc].label + ': ' + lev.disciplinas[disc].explicacion;
    if (/explica|alcance|resumen/.test(t)) return lev.resumen;
    return 'Sin conexión a la IA en este momento. Puedo responder sobre datos faltantes, costos con más peso y el alcance de controles, automatización o mecánica.';
  };
  App.preguntarAsistente = function (levId, q) {
    var lev = S.levs.find(function (l) { return l.id === levId; }); if (!lev || !lev.procesado) return Promise.resolve();
    var h = S.chat[levId] = S.chat[levId] || []; h.push({ r: 'u', t: q }); var resp = { r: 'a', t: '…' }; h.push(resp); App.ui.render();
    return App.cap('sample').then(function (sample) {
      if (!sample) { resp.t = App.respuestaLocal(q, lev); return; }
      var msgs = [{ role: 'user', content: 'Eres el asistente de ingeniería de Solmei. Responde en español claro y breve, sin guiones largos. Usa SOLO estos datos del levantamiento y estos criterios técnicos; si no está ahí, dilo. No propongas cambios como hechos: solo consulta.\nDATOS: ' + contextoLev(lev) + '\nCRITERIOS: ' + JSON.stringify(D.CRITERIOS) + '\nPREGUNTA: ' + q }];
      return sample(msgs, { cache: false, onText: function (x) { resp.t = x.text; App.ui.renderChat(); } }).then(function (r) { if (r && r.text) resp.t = r.text; });
    }).catch(function () { resp.t = App.respuestaLocal(q, lev); }).then(function () { App.ui.render(); });
  };
  App.buscarComun = function (q) {
    var t = E.norm(q).trim(); if (!t) return { cat: D.CATALOGO.slice(0, 12), crit: D.CRITERIOS };
    var palabras = t.split(/\s+/);
    var okf = function (s) { var n = E.norm(s); return palabras.every(function (p) { return n.indexOf(p) >= 0; }); };
    return { cat: D.CATALOGO.filter(function (c) { return okf(c.codigo + ' ' + c.descripcion + ' ' + c.disciplina); }), crit: D.CRITERIOS.filter(function (c) { return okf(c.titulo + ' ' + c.texto + ' ' + c.disciplina); }) };
  };
  App.preguntarComun = function (q) {
    var r = App.buscarComun(q); S.comunResp = { q: q, t: '…' }; App.ui.render();
    return App.cap('sample').then(function (sample) {
      if (!sample) { S.comunResp.t = r.crit.length || r.cat.length ? 'Sin conexión a la IA. Resultados encontrados: ' + r.crit.length + ' criterio(s) y ' + r.cat.length + ' partida(s) del catálogo, abajo.' : 'No encontré nada en la común de ingeniería para esa consulta.'; return; }
      var ctx = { criterios: D.CRITERIOS, catalogo: (r.cat.length ? r.cat : D.CATALOGO).slice(0, 40).map(function (c) { return { codigo: c.codigo, descripcion: c.descripcion, unidad: c.unidad, precio: E.catalogoMap(S.cfg)[c.codigo].precio }; }), tarifas: S.cfg.tarifas };
      return sample([{ role: 'user', content: 'Responde en español claro y breve, sin guiones largos, usando SOLO esta información de la común de ingeniería de Solmei. Si no está, di que no está.\nINFORMACIÓN: ' + JSON.stringify(ctx) + '\nPREGUNTA: ' + q }], { cache: false }).then(function (x) { S.comunResp.t = (x && x.text) || 'Sin respuesta.'; });
    }).catch(function () { S.comunResp.t = 'No se pudo consultar a la IA. Revisa los resultados de búsqueda.'; }).then(function () { App.ui.render(); });
  };

  /* ---------------------------------------------------------------------- descargas y copia */
  App.saveFile = function (filename, data) {
    return App.cap('downloads').then(function (dl) {
      if (!dl) {
        if (window.claude) return { ok: false, reason: 'no_disponible' };
        /* versión local: descarga normal del navegador */
        try {
          var a = document.createElement('a'), url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
          a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
          return { ok: true };
        } catch (e) { return { ok: false, reason: 'no_disponible' }; }
      }
      return dl.save({ filename: filename, data: data }).then(function () { return { ok: true }; }, function (e) { return { ok: false, reason: (e && e.code) || 'error' }; });
    });
  };
  App.copyText = function (text) {
    return new Promise(function (res) {
      var fin = function (ok) { res(ok); };
      try { navigator.clipboard.writeText(text).then(function () { fin(true); }, function () { fin(false); }); } catch (e) { fin(false); }
    });
  };
  App.reducirFoto = function (file) {
    return createImageBitmap(file).then(function (bmp) {
      var k = Math.min(1, 720 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      var q = 0.62, u = c.toDataURL('image/jpeg', q);
      while (u.length > 170000 && q > 0.3) { q -= 0.1; u = c.toDataURL('image/jpeg', q); }
      return u;
    });
  };
})();
