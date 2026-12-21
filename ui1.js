/* Interfaz, parte 1: estructura general, dashboard, lista, formulario, común de ingeniería, actividad y configuración. */
(function () {
  'use strict';
  var App = window.App, D = App.D, E = App.E, S = App.S, ui = App.ui;
  var esc = E.esc, money = E.money;

  var ICONS = {
    grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    mail: '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><polyline points="22,6 12,13 2,6"/>',
    sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    file: '<path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>'
  };
  ui.ico = function (n) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || '') + '</svg>'; };
  var ico = ui.ico;
  var PILL = { cargado: 'plain', propuesta: 'info', en_revision: 'warn', lista_gerencia: 'warn', confirmado: 'ok', cotizado: 'ok', enviado: 'ok' };
  ui.estadoPill = function (id) { var e = D.ESTADOS.filter(function (x) { return x.id === id; })[0]; return '<span class="pill ' + (PILL[id] || '') + '">' + esc(e ? e.label : id) + '</span>'; };
  var estadoPill = ui.estadoPill;
  var rolCorto = function (r) { return D.ROLES[r] ? D.ROLES[r].corto : r; };
  ui.rolCorto = rolCorto;
  ui.btn = function (act, label, o) {
    o = o || {};
    var attrs = Object.keys(o.data || {}).map(function (k) { return ' data-' + k + '="' + esc(o.data[k]) + '"'; }).join('');
    return '<button type="button" class="btn' + (o.cls ? ' ' + o.cls : '') + (o.locked ? ' locked' : '') + '" data-act="' + act + '"' + attrs + (o.title ? ' title="' + esc(o.title) + '"' : '') + (o.aria ? ' aria-label="' + esc(o.aria) + '"' : '') + (o.locked ? ' aria-disabled="true"' : '') + '>' + (o.icon ? ico(o.icon) : '') + (label ? '<span>' + esc(label) + '</span>' : '') + '</button>';
  };
  var btn = ui.btn;
  ui.empty = function (titulo, texto, accion) { return '<div class="empty"><h3>' + esc(titulo) + '</h3><p>' + esc(texto) + '</p>' + (accion || '') + '</div>'; };

  /* ---------------------------------------------------------------- tema y notificaciones */
  var lsGet = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var lsSet = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } };
  S.theme = lsGet('solmei_theme') || 'auto';
  if (['light', 'dark', 'auto'].indexOf(S.theme) < 0) S.theme = 'auto';
  var rolGuardado = lsGet('solmei_rol'); if (rolGuardado && D.ROLES[rolGuardado]) S.role = rolGuardado;
  ui.aplicarTema = function () { if (S.theme === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', S.theme); };
  ui.aplicarTema();
  var seen = {}; try { (JSON.parse(lsGet('solmei_seen') || '[]')).forEach(function (k) { seen[k] = 1; }); } catch (e) { }
  ui.notificaciones = function () {
    var out = [];
    E.pendientesPara(S.role, S.levs).forEach(function (p) { out.push({ key: 'p:' + p.tipo + ':' + p.levId + ':' + (S.levs.filter(function (l) { return l.id === p.levId; })[0] || {}).estado, levId: p.levId, titulo: p.texto, detalle: p.cliente + ' · ' + p.titulo, tipo: 'Pendiente' }); });
    E.alertas(S.levs, S.cfg, App.now()).filter(function (a) { return a.destinatarios.indexOf(S.role) >= 0; }).forEach(function (a) { out.push({ key: 'a:' + a.id, levId: a.levId, titulo: a.texto, detalle: '', tipo: 'Alerta' }); });
    return out;
  };
  ui.marcarVistas = function () { ui.notificaciones().forEach(function (n) { seen[n.key] = 1; }); lsSet('solmei_seen', JSON.stringify(Object.keys(seen).slice(-300))); };

  /* ---------------------------------------------------------------------------- estructura */
  var NAV = [['dashboard', 'Dashboard', 'grid'], ['levantamientos', 'Levantamientos', 'list'], ['clientes', 'Clientes', 'users'], ['base', 'Base de precios', 'tag'], ['comun', 'Común de ingeniería', 'book'], ['actividad', 'Actividad', 'clock'], ['configuracion', 'Configuración', 'sliders']];
  var ESTADO_ALM = { nube: ['ok', 'Guardado en la nube'], conectando: ['info', 'Conectando…'], memoria: ['warn', 'Solo en memoria'], 'sin-conexion': ['warn', 'Sin conexión al almacenamiento'] };

  ui.renderChrome = function () {
    var side = App.$('#side'), top = App.$('#top');
    if (!side || !top) return;
    var pend = E.pendientesPara(S.role, S.levs).length;
    var vista = S.view === 'lev' ? 'levantamientos' : (S.view === 'nuevo' ? 'levantamientos' : S.view);
    var al = S.readOnly ? ['warn', 'Solo lectura'] : (ESTADO_ALM[S.storage] || ESTADO_ALM.memoria);
    side.innerHTML = '<div class="brand"><span class="logo" aria-hidden="true">S</span><div><b>Solmei</b><small>Levantamientos y cotización</small></div></div>' +
      btn('nuevo', 'Nuevo levantamiento', { cls: 'primary', icon: 'plus' }) +
      '<nav class="nav" aria-label="Secciones">' + NAV.map(function (n) {
        return '<a href="#' + n[0] + '" data-act="nav" data-v="' + n[0] + '"' + (vista === n[0] ? ' aria-current="page"' : '') + '>' + ico(n[2]) + '<span>' + n[1] + '</span>' + (n[0] === 'levantamientos' && pend ? '<span class="badge" aria-label="' + pend + ' pendientes">' + pend + '</span>' : '') + '</a>';
      }).join('') + '</nav>' +
      '<div class="side-foot"><span class="pill ' + al[0] + '">' + esc(al[1]) + '</span><span>' + (S.datos && S.datos.base === 'ok' ? 'Datos de Solmei cargados' + (S.datos.generado ? ' (' + esc(App.fmtDia(S.datos.generado)) + ')' : '') + '. Clientes, tarifas y base de precios son reales: no compartas esta app fuera de Solmei.' : 'Datos de ejemplo inventados. Precios, tarifas y clientes son ilustrativos.') + '</span></div>';
    var notifs = ui.notificaciones(), nuevas = notifs.filter(function (n) { return !seen[n.key]; }).length;
    top.innerHTML = '<button type="button" class="btn icon-btn menu-btn" data-act="menu" aria-label="Abrir menú">' + ico('menu') + '</button>' +
      '<div class="search" role="search"><label class="sr" for="buscador">Buscar levantamientos, folios o partidas</label><input id="buscador" type="search" placeholder="Buscar cliente, folio o partida" autocomplete="off"><div class="results" id="search-results" hidden></div></div>' +
      '<div class="top-actions"><label class="rolesel">Ver como<select id="rol" aria-label="Ver la app como este rol">' + Object.keys(D.ROLES).map(function (r) { return '<option value="' + r + '"' + (S.role === r ? ' selected' : '') + '>' + esc(D.ROLES[r].label) + '</option>'; }).join('') + '</select></label>' +
      '<div style="position:relative"><button type="button" class="btn icon-btn" data-act="bell" aria-label="Notificaciones: ' + nuevas + ' nuevas" aria-expanded="' + (!!S.bellOpen) + '">' + ico('bell') + (nuevas ? '<span class="dot">' + nuevas + '</span>' : '') + '</button>' +
      (S.bellOpen ? '<div class="results" style="width:min(380px,92vw);right:0;left:auto" role="region" aria-label="Notificaciones">' + (notifs.length ? notifs.map(function (n) { return '<button type="button" data-act="goLev" data-id="' + esc(n.levId) + '"><span class="pill ' + (n.tipo === 'Alerta' ? 'bad' : 'info') + '">' + n.tipo + '</span> <b>' + esc(n.titulo) + '</b><br><span class="small muted">' + esc(n.detalle) + '</span></button>'; }).join('') : '<p class="muted" style="padding:12px">Sin pendientes para tu rol.</p>') + '</div>' : '') + '</div>' +
      '<button type="button" class="btn icon-btn" data-act="tema" aria-label="Cambiar tema. Tema actual: ' + (S.theme === 'auto' ? 'automático' : S.theme === 'dark' ? 'oscuro' : 'claro') + '" title="Tema: ' + (S.theme === 'auto' ? 'automático' : S.theme === 'dark' ? 'oscuro' : 'claro') + '">' + ico('sun') + '</button></div>';
  };

  var dirty = false, rafPending = false;
  function formNuevoConDatos() {
    if (S.view !== 'nuevo') return false;
    if (App.voz && App.voz.activo) return true;
    var f = App.$('#form-nuevo'); if (!f) return false;
    return Array.prototype.some.call(f.querySelectorAll('input[type=text],input[type=email],textarea,select[name=empresaId]'), function (x) { return x.value.trim(); });
  }
  function editing() {
    if (formNuevoConDatos()) return true;
    var a = document.activeElement, m = App.$('#main');
    return a && m && m.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'button';
  }
  ui.render = function () {
    if (rafPending) return; rafPending = true;
    var run = function () { rafPending = false; ui.renderNow(); };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run); else setTimeout(run, 0);
  };
  ui.renderNow = function () {
    ui.aplicarTema();
    var a = document.activeElement;
    var topFocus = a && App.$('#top') && App.$('#top').contains(a) && /^(INPUT|SELECT)$/.test(a.tagName);
    if (!topFocus) ui.renderChrome();
    if (editing()) { dirty = true; return; }
    dirty = false;
    var m = App.$('#main'); if (!m) return;
    var html;
    try {
      if (S.cargando && !S.levs.length) html = '<div class="stack"><div class="skel" style="width:40%"></div><div class="skel" style="width:80%"></div><div class="skel" style="width:65%"></div><p class="muted">Cargando levantamientos…</p></div>';
      else if (S.view === 'dashboard') html = ui.viewDashboard();
      else if (S.view === 'levantamientos') html = ui.viewLista();
      else if (S.view === 'nuevo') html = ui.viewNuevo();
      else if (S.view === 'lev') html = ui.viewLev();
      else if (S.view === 'comun') html = ui.viewComun();
      else if (S.view === 'actividad') html = ui.viewActividad();
      else if (S.view === 'clientes') html = ui.viewClientes();
      else if (S.view === 'base') html = ui.viewBase();
      else if (S.view === 'configuracion') html = ui.viewConfig();
      else html = ui.viewDashboard();
    } catch (e) { html = '<div class="banner bad">Ocurrió un error al mostrar esta pantalla: ' + esc(e.message) + '</div>'; if (window.console) console.error(e); }
    var sy = window.scrollY;
    m.innerHTML = html;
    if (ui._after) { var f = ui._after; ui._after = null; f(); } else if (ui._lastView === S.view + S.levId) window.scrollTo(0, sy);
    ui._lastView = S.view + S.levId;
  };
  document.addEventListener('focusout', function () { setTimeout(function () { if (dirty && !editing() && !App.$('#modal-root').firstChild) ui.render(); }, 60); });

  ui.go = function (view, id) {
    S.view = view; S.levId = id || null; S.bellOpen = false;
    if (view === 'lev') S.tab = S.tab || 'levantamiento';
    var h = view === 'lev' ? 'lev-' + id : view;
    try { if (location.hash !== '#' + h) location.hash = h; } catch (e) { }
    var side = App.$('#side'); if (side) side.classList.remove('open');
    ui._after = function () { window.scrollTo(0, 0); };
    ui.render();
  };
  ui.syncHash = function () {
    var h = (location.hash || '').replace('#', '');
    if (/^lev-/.test(h)) { var id = h.slice(4); if (S.levs.some(function (l) { return l.id === id; }) || S.cargando) { S.view = 'lev'; S.levId = id; return; } }
    if (['dashboard', 'levantamientos', 'nuevo', 'comun', 'actividad', 'configuracion', 'clientes', 'base'].indexOf(h) >= 0) { S.view = h; S.levId = null; }
  };

  /* ---------------------------------------------------------------------------- dashboard */
  function bucketsEstado(M) {
    return D.ESTADOS.map(function (e) { return { id: e.id, label: e.label, n: M.porEstado[e.id] || 0 }; });
  }
  ui.viewDashboard = function () {
    var cfg = S.cfg, now = App.now(), M = E.metricas(S.levs, cfg, now, S.periodo);
    var ENV = M.enviadas, prom = M.tiempoPromedioHoras;
    var enRev = (M.porEstado.propuesta || 0) + (M.porEstado.en_revision || 0) + (M.porEstado.lista_gerencia || 0);
    var valor = 0;
    S.levs.forEach(function (l) { if (l.cotizacion && !l.cotizacion.obsoleta && (!S.periodo || (now - new Date(l.creadoEn).getTime()) <= S.periodo * 86400000)) valor += l.cotizacion.totales.total; });
    var pend = E.pendientesPara(S.role, S.levs);
    var al = E.alertas(S.levs, cfg, now);
    var alMostrar = S.verTodasAlertas ? al : al.filter(function (a) { return a.destinatarios.indexOf(S.role) >= 0; });
    var base = cfg.lineaBaseHoras, meta = cfg.metaHoras;
    var comp = '';
    if (base && prom != null) { var cambio = Math.round((prom - base) * 1000 / base) / 10; comp = '<p style="margin-top:8px"><span class="pill ' + (cambio <= 0 ? 'ok' : 'bad') + '">' + (cambio <= 0 ? 'Mejora ' : 'Aumento ') + Math.abs(cambio).toString().replace('.', ',') + '% contra la línea base</span></p>'; }
    var refs = '';
    var maxH = Math.max.apply(null, [1].concat(ENV.map(function (x) { return x.horas; }), base ? [base] : [], meta ? [meta] : []));
    if (base) refs += '<div class="refline" style="bottom:' + (base / maxH * 100) + '%"><span>Línea base ' + esc(App.fmtDur(base)) + '</span></div>';
    if (meta) refs += '<div class="refline meta" style="bottom:' + (meta / maxH * 100) + '%"><span>Meta ' + esc(App.fmtDur(meta)) + '</span></div>';
    var est = bucketsEstado(M), maxE = Math.max.apply(null, [1].concat(est.map(function (x) { return x.n; })));
    var act = S.role === 'gerencia' || S.role === 'aplicaciones';
    return '<div class="page-head"><div class="grow"><h1>Dashboard</h1><p>Del levantamiento a la cotización enviada. Rol actual: ' + esc(D.ROLES[S.role].label) + '.</p></div>' +
      '<label class="f" style="min-width:170px"><span class="sr">Periodo</span><select id="periodo" aria-label="Periodo"><option value="0"' + (!S.periodo ? ' selected' : '') + '>Todo el tiempo</option><option value="30"' + (S.periodo === 30 ? ' selected' : '') + '>Últimos 30 días</option><option value="90"' + (S.periodo === 90 ? ' selected' : '') + '>Últimos 90 días</option></select></label>' +
      btn('exportDash', 'Exportar CSV', { icon: 'download' }) + (act ? btn('nuevo', 'Nuevo levantamiento', { cls: 'primary', icon: 'plus' }) : '') + '</div>' +
      (S.levs.length === 0 ? ui.empty('Aún no hay levantamientos', 'Carga el primero o agrega los datos de ejemplo para recorrer el flujo completo.', btn('ejemplos', 'Cargar datos de ejemplo', { cls: 'primary' })) :
        '<section class="hero" aria-label="Métricas de éxito"><div class="card"><p class="muted">Métrica de éxito</p><h2>Tiempo de levantamiento a cotización enviada</h2><p class="big" id="m-tiempo" style="margin-top:8px">' + esc(App.fmtDur(prom)) + '</p>' +
        '<p class="muted small">' + (ENV.length ? 'Promedio de ' + ENV.length + ' cotización(es) enviada(s) en el periodo.' : 'Todavía no hay cotizaciones enviadas en el periodo.') + '</p>' + comp +
        (!base ? '<p class="banner" style="margin-top:10px">' + ico('alert') + '<span>La línea base está sin definir. Captúrala en <a href="#configuracion" data-act="nav" data-v="configuracion">Configuración</a> para medir la mejora.</span></p>' : '') + '</div>' +
        '<div class="card"><p class="muted">Métrica de apoyo</p><h2>Partidas que ingeniería aceptó sin cambios</h2><p class="big" id="m-aceptacion" style="margin-top:8px">' + (M.aceptacion.pct == null ? 'Sin datos' : String(M.aceptacion.pct).replace('.', ',') + '%') + '</p>' +
        '<p class="muted small">' + (M.aceptacion.total ? M.aceptacion.aceptadas + ' de ' + M.aceptacion.total + ' partidas propuestas, en propuestas con confirmación final.' : 'Aún no hay propuestas con confirmación final.') + '</p></div></section>' +
        '<section class="grid g4" style="margin-bottom:14px" aria-label="Indicadores">' +
        '<div class="card kpi"><div class="v">' + M.total + '</div><div class="l">Levantamientos en el periodo</div></div>' +
        '<div class="card kpi"><div class="v">' + enRev + '</div><div class="l">En propuesta o revisión</div></div>' +
        '<div class="card kpi"><div class="v">' + ENV.length + '</div><div class="l">Cotizaciones enviadas</div></div>' +
        '<div class="card kpi"><div class="v" style="font-size:22px">' + esc(money(valor)) + '</div><div class="l">Valor cotizado (más IVA)</div></div></section>' +
        '<section class="grid g2" style="margin-bottom:14px"><div class="card"><h3>Levantamientos por estado</h3>' + est.map(function (x) { return '<div class="hbar"><span>' + esc(x.label) + '</span><div class="bar" role="img" aria-label="' + x.n + ' en ' + esc(x.label) + '"><span style="width:' + (x.n / maxE * 100) + '%"></span></div><b class="num">' + x.n + '</b></div>'; }).join('') + '</div>' +
        '<div class="card"><h3>Tiempo por cotización enviada</h3>' + (ENV.length ? '<div class="vchart" role="img" aria-label="Horas desde el levantamiento hasta el envío, por cotización">' + refs + ENV.slice().reverse().map(function (x) { return '<div class="col1"><small class="num">' + esc(App.fmtDur(x.horas)) + '</small><span style="height:' + Math.max(4, x.horas / maxH * 82) + '%"></span></div>'; }).join('') + '</div><div class="vlabels">' + ENV.slice().reverse().map(function (x) { return '<span title="' + esc(x.cliente + ': ' + x.titulo) + '">' + esc(x.cliente.replace(/ \(ejemplo\)/, '')) + '</span>'; }).join('') + '</div>' : '<p class="muted">Se muestra cuando haya cotizaciones enviadas.</p>') + '</div></section>' +
        '<section class="grid g2"><div class="card"><h3>Pendientes para tu rol</h3>' + (pend.length ? '<ul class="list">' + pend.map(function (p) { return '<li><div class="grow"><button type="button" class="link" data-act="goLev" data-id="' + esc(p.levId) + '">' + esc(p.texto) + '</button><div class="small muted">' + esc(p.cliente + ' · ' + p.titulo) + '</div></div></li>'; }).join('') + '</ul>' : '<p class="muted">Nada pendiente para ' + esc(D.ROLES[S.role].corto) + '.</p>') + '</div>' +
        '<div class="card"><div class="row" style="justify-content:space-between"><h3>Alertas</h3><button type="button" class="btn sm" data-act="toggleAlertas" aria-pressed="' + S.verTodasAlertas + '">' + (S.verTodasAlertas ? 'Ver solo las de mi rol' : 'Ver todas') + '</button></div>' +
        (alMostrar.length ? '<ul class="list" style="margin-top:8px">' + alMostrar.map(function (a) { return '<li><span class="pill ' + (a.nivel === 'alta' ? 'bad' : 'warn') + '">' + (a.nivel === 'alta' ? 'Alta' : 'Media') + '</span><div class="grow"><button type="button" class="link" data-act="goLev" data-id="' + esc(a.levId) + '">' + esc(a.texto) + '</button><div class="small muted">Para: ' + a.destinatarios.map(rolCorto).join(', ') + '</div></div></li>'; }).join('') + '</ul>' : '<p class="muted" style="margin-top:8px">Sin alertas.</p>') + '</div></section>');
  };

  /* ------------------------------------------------------------------------------- lista */
  function filtrarLevs() {
    var q = E.norm(S.filtro.q).trim();
    return S.levs.filter(function (l) {
      if (S.filtro.estado !== 'todos' && l.estado !== S.filtro.estado) return false;
      if (!q) return true;
      return E.norm([l.cliente, l.titulo, l.numero, l.planta, l.cotizacion && l.cotizacion.folio].join(' ')).indexOf(q) >= 0;
    });
  }
  function filasLista() {
    var L = filtrarLevs();
    if (!L.length) return '<tr><td colspan="7">' + ui.empty('Sin resultados', 'Cambia el filtro o la búsqueda.') + '</td></tr>';
    return L.map(function (l) {
      var rev = l.rev ? D.DISCIPLINAS.concat(['proyectos']).filter(function (k) { return l.rev[k] && l.rev[k].confirmado; }).length : 0;
      var fa = l.supuestos ? E.faltantesAbiertos(l).length : 0;
      return '<tr class="click" data-act="goLev" data-id="' + esc(l.id) + '" tabindex="0" role="link" aria-label="Abrir ' + esc(l.titulo) + '"><td class="mono">' + esc(l.numero || l.id) + (l.cotizacion ? '<div class="small muted">' + esc(l.cotizacion.folio) + '</div>' : '') + '</td><td><b>' + esc(l.titulo) + '</b><div class="small muted">' + esc(l.cliente) + (l.planta ? ' · ' + esc(l.planta) : '') + '</div></td><td>' + estadoPill(l.estado) + '</td>' +
        '<td style="min-width:130px">' + (l.procesado ? '<div class="bar" role="img" aria-label="' + rev + ' de 4 secciones confirmadas"><span style="width:' + rev * 25 + '%"></span></div><span class="small muted">' + rev + ' de 4 secciones</span>' : '<span class="muted small">Sin propuesta</span>') + '</td>' +
        '<td class="n">' + (l.procesado ? (fa ? '<span class="pill warn">' + fa + ' abiertos</span>' : '<span class="pill ok">Ninguno</span>') : '') + '</td><td class="n">' + (l.procesado ? esc(money(E.totales(l).total)) : '') + '</td><td class="small muted">' + esc(App.fmtFecha(l.actualizadoEn)) + '</td></tr>';
    }).join('');
  }
  ui.refrescarLista = function () { var b = App.$('#lista-body'); if (b) b.innerHTML = filasLista(); };
  ui.viewLista = function () {
    var puedeCrear = E.puede(S.role, 'crear').ok;
    return '<div class="page-head"><div class="grow"><h1>Levantamientos</h1><p>' + S.levs.length + ' en total. Haz clic en una fila para ver la propuesta y su revisión.</p></div>' + btn('nuevo', 'Nuevo levantamiento', { cls: 'primary', icon: 'plus', locked: !puedeCrear }) + '</div>' +
      '<div class="card" style="margin-bottom:14px"><div class="row"><label class="f" style="flex:1;min-width:220px"><span>Buscar</span><input id="filtro-q" type="search" value="' + esc(S.filtro.q) + '" placeholder="Cliente, proyecto, número o folio"></label></div>' +
      '<div class="chips" style="margin-top:10px" role="group" aria-label="Filtrar por estado">' + [{ id: 'todos', label: 'Todos' }].concat(D.ESTADOS).map(function (e) { return '<button type="button" class="chip" data-act="filtroEstado" data-id="' + e.id + '" aria-pressed="' + (S.filtro.estado === e.id) + '">' + esc(e.label) + (e.id === 'todos' ? '' : ' (' + S.levs.filter(function (l) { return l.estado === e.id; }).length + ')') + '</button>'; }).join('') + '</div></div>' +
      '<div class="tw"><table><thead><tr><th>Número</th><th>Proyecto y cliente</th><th>Estado</th><th>Revisión</th><th class="n">Datos faltantes</th><th class="n">Total</th><th>Actualizado</th></tr></thead><tbody id="lista-body">' + filasLista() + '</tbody></table></div>';
  };

  /* ------------------------------------------------------------------------ nuevo levantamiento */
  ui.viewNuevo = function () {
    S.draft = S.draft || { fotos: [], pdfs: [], audios: [] };
    var d = S.draft, ok = E.puede(S.role, 'crear');
    return '<div class="page-head"><div class="grow"><h1>Nuevo levantamiento</h1><p>Sube notas, fotos y el PDF del cliente. La app explica el requerimiento y propone materiales, horas y personal.</p></div>' + btn('nav', 'Volver', { icon: 'back', data: { v: 'levantamientos' } }) + '</div>' +
      (!ok.ok ? '<div class="banner warn" role="alert">' + ico('lock') + '<span>' + esc(ok.msg) + '</span></div>' : '') +
      '<form id="form-nuevo" data-form="nuevo" class="card stack" novalidate><div class="form-grid">' +
      ui.camposCliente() +
      '<label class="f"><span>Planta o ciudad</span><input type="text" name="planta" autocomplete="off"></label>' +
      '<label class="f full"><span>Título del levantamiento *</span><input type="text" name="titulo" required placeholder="Ejemplo: Banda de inspección con visión" autocomplete="off"></label>' +
      ui.campoAtendio() +
      '<label class="f"><span>Ubicación respecto a Solmei</span><select name="ubicacion"><option value="sin_definir">Sin definir</option><option value="local">Local, sin hospedaje</option><option value="foraneo">Foránea, con hospedaje y viaje</option></select><span class="hint">De esto dependen los viáticos y los viajes.</span></label>' +
      '<label class="f full"><span>Notas del levantamiento</span><textarea name="notas" rows="7" placeholder="Qué debe hacer el equipo, cantidades, medidas, voltaje, marcas, producción, fechas de paro…"></textarea></label>' +
      '<div class="f full voz" id="voz-box">' + ui.vozHtml() + '</div>' +
      '<label class="f full"><span>Texto relevante del PDF del cliente (opcional)</span><textarea name="pdfTexto" rows="8" placeholder="Pega aquí el texto del requerimiento que llegó por correo o WhatsApp"></textarea><span class="hint">Al subir el PDF, la IA lee también las hojas que vienen como imagen y deja aquí un resumen con: datos de la solicitud, qué se va a hacer, cómo se va a hacer, materiales (revisados contra la base de precios) y pendientes por confirmar. Revísalo y corrige lo que haga falta.</span></label>' +
      '<div class="f full"><span style="font-weight:500">Adjuntos</span><div class="row"><label class="btn" for="in-fotos">' + ico('image') + '<span>Agregar fotos</span></label><input class="sr" id="in-fotos" type="file" accept="image/*" multiple capture="environment"><label class="btn" for="in-pdf">' + ico('file') + '<span>Agregar PDF</span></label><input class="sr" id="in-pdf" type="file" accept="application/pdf" multiple></div>' +
      '<div id="ia-estado">' + ui.iaEstadoHtml() + '</div><span class="hint">La propuesta toma en cuenta las notas, el texto del PDF y las primeras 4 fotos (incluidas las páginas escaneadas del PDF). También busca en la base de precios los materiales que ya ha cotizado Solmei.</span><div class="photos" id="draft-adj" style="margin-top:8px">' + ui.draftAdjHtml() + '</div></div></div>' +
      '<p class="err" id="nuevo-err" role="alert"></p><div class="row"><button type="submit" class="btn primary" name="accion" value="guardar"' + '>Guardar levantamiento</button><button type="submit" class="btn" name="accion" value="procesar">Guardar y generar propuesta</button></div></form>';
  };
  ui.iaEstadoHtml = function () {
    var ia = S.ia || {};
    if (ia.estado === 'revisando') return '<p class="small muted">Revisando si la IA está disponible…</p>';
    if (ia.estado === 'lista') return '<p class="small"><span class="pill ok">IA lista</span> ' + (ia.imagenes ? 'Resume el PDF (también las hojas en imagen) y lee tus fotos.' : 'Resume el texto del PDF. En esta vista no puede ver imágenes.') + '</p>';
    return '<div class="banner warn" role="status" style="margin:6px 0">' + ico('alert') + '<span><b>La IA no está disponible: ' + esc(ia.motivo || 'motivo desconocido') + '.</b> Sin IA el PDF no se resume, las fotos no se leen y la propuesta se arma solo con palabras clave. Abre la app en el navegador en claude.ai con tu cuenta de Solmei y acepta el permiso de IA cuando lo pida.</span></div>';
  };
  ui.refrescarIA = function () { var b = App.$('#ia-estado'); if (b) b.innerHTML = ui.iaEstadoHtml(); };
  ui.vozHtml = function () {
    var V = App.voz;
    if (!V || !V.disponible()) return '<span class="hint">El dictado por voz necesita Chrome, Edge o la app de escritorio de Claude.</span>';
    if (V.activo) {
      var s = Math.floor((Date.now() - V.t0) / 1000), mm = Math.floor(s / 60), ss = ('0' + (s % 60)).slice(-2);
      return '<div class="row"><button type="button" class="btn rec" data-act="vozDetener" aria-pressed="true">' + ui.ico('stop') + '<span>Detener</span></button><span class="rec-dot" aria-hidden="true"></span><span class="mono" aria-label="Tiempo grabado">' + mm + ':' + ss + '</span><span class="small muted">' + (V.conAudio ? 'Grabando audio' : '') + (V.conAudio && V.conTexto ? ' y ' : '') + (V.conTexto ? 'dictando a las notas' : '') + '</span></div><p class="voz-parcial small muted" id="voz-parcial" aria-live="polite">' + esc(V.parcial) + '</p>';
    }
    return '<div class="row"><button type="button" class="btn" data-act="vozIniciar">' + ui.ico('mic') + '<span>Dictar notas</span></button><span class="hint">Habla y el texto se agrega a las notas. El audio queda como adjunto (máximo 3 minutos por grabación).</span></div>';
  };
  ui.renderVoz = function () { var b = App.$('#voz-box'); if (b) b.innerHTML = ui.vozHtml(); else if (App.voz && App.voz.activo) App.voz.detener(); };
  ui.renderVozParcial = function () { var p = App.$('#voz-parcial'); if (p) p.textContent = App.voz.parcial; };
  ui.renderDraftAdj = function () { var b = App.$('#draft-adj'); if (b) b.innerHTML = ui.draftAdjHtml(); };
  ui.audioHtml = function (a, quitar) {
    return '<span class="fchip audio">' + ui.ico('mic') + '<span>' + esc(a.nombre) + ' <span class="muted small">(' + esc(App.fmtSeg(a.seg)) + ')</span></span><audio controls preload="none" src="' + esc(a.dataUrl) + '" aria-label="Escuchar ' + esc(a.nombre) + '"></audio>' +
      (quitar ? '<button type="button" class="btn sm ghost" data-act="quitarAudio" data-id="' + esc(a.id) + '" aria-label="Quitar ' + esc(a.nombre) + '">' + ui.ico('x') + '</button>' : '') + '</span>';
  };
  ui.draftAdjHtml = function () {
    var d = S.draft || { fotos: [], pdfs: [], audios: [] }, au = d.audios || [];
    if (!d.fotos.length && !d.pdfs.length && !au.length) return '<span class="muted small">Sin adjuntos todavía.</span>';
    return d.fotos.map(function (f) { return '<div style="position:relative"><img src="' + esc(f.dataUrl) + '" alt="Foto ' + esc(f.nombre) + '" style="width:120px;height:90px;object-fit:cover;border-radius:6px;border:1px solid var(--line)"><button type="button" class="btn sm" style="position:absolute;top:2px;right:2px;min-height:24px;padding:0 6px" data-act="quitarFoto" data-id="' + f.id + '" aria-label="Quitar foto ' + esc(f.nombre) + '">' + ico('x') + '</button></div>'; }).join('') +
      d.pdfs.map(function (p) { var st = { leyendo: 'leyendo…', resumiendo: 'resumiendo con IA…', resumido: 'resumido', texto: 'texto copiado', imagenes: 'hojas en imagen' + (p.imgs ? ', ' + p.imgs + ' como foto' : ''), error: 'no se pudo leer', sinia: 'sin resumir: IA no disponible' }[p.estado] || Math.round(p.tam / 1024) + ' KB'; return '<span class="fchip">' + ico('file') + '<span>' + esc(p.nombre) + ' <span class="muted small">(' + esc(st) + ')</span></span><button type="button" class="btn sm ghost" data-act="quitarPdf" data-id="' + p.id + '" aria-label="Quitar ' + esc(p.nombre) + '">' + ico('x') + '</button></span>'; }).join('') +
      au.map(function (a) { return ui.audioHtml(a, true); }).join('');
  };

  /* ------------------------------------------------------------------------ común de ingeniería */
  function resComun() {
    var r = App.buscarComun(S.comunQ), P = E.catalogoMap(S.cfg);
    return '<h3 style="margin:14px 0 8px">Criterios técnicos (' + r.crit.length + ')</h3>' + (r.crit.length ? '<div class="grid g2">' + r.crit.map(function (c) { return '<div class="card"><span class="pill info plain">' + esc(c.disciplina === 'proyectos' ? 'Proyectos' : D.SECCIONES[c.disciplina].label) + '</span><h3 style="margin:6px 0">' + esc(c.titulo) + '</h3><p>' + esc(c.texto) + '</p></div>'; }).join('') + '</div>' : '<p class="muted">Sin criterios para esa búsqueda.</p>') +
      '<h3 style="margin:14px 0 8px">Catálogo de materiales (' + r.cat.length + (S.comunQ ? '' : ', primeros 12') + ')</h3><div class="tw"><table><thead><tr><th>Código</th><th>Descripción</th><th>Disciplina</th><th>Unidad</th><th class="n">Precio (MXN)</th></tr></thead><tbody>' +
      (r.cat.length ? r.cat.map(function (c) { return '<tr><td class="mono">' + esc(c.codigo) + '</td><td>' + esc(c.descripcion) + '</td><td>' + esc(D.SECCIONES[c.disciplina].label) + '</td><td>' + esc(c.unidad) + '</td><td class="n">' + esc(money(P[c.codigo].precio)) + '</td></tr>'; }).join('') : '<tr><td colspan="5" class="muted">Sin partidas para esa búsqueda.</td></tr>') + '</tbody></table></div>';
  }
  ui.refrescarComun = function () { var b = App.$('#comun-res'); if (b) b.innerHTML = resComun(); };
  ui.viewComun = function () {
    var integ = D.INTEGRACIONES.filter(function (i) { return i.id === 'comun'; })[0];
    return '<div class="page-head"><div class="grow"><h1>Común de ingeniería</h1><p>Consulta criterios técnicos, catálogo de materiales y tarifas.</p></div></div>' +
      '<div class="banner warn" style="margin-bottom:14px">' + ico('alert') + '<span><b>Datos de ejemplo.</b> ' + esc(integ.detalle) + '</span></div>' +
      '<form class="card stack" data-form="comun"><label class="f"><span>Buscar o preguntar</span><input id="comun-q" name="q" type="search" value="' + esc(S.comunQ) + '" placeholder="Ejemplo: variador, cortina de luz, qué se cotiza por metro"></label>' +
      '<div class="row"><button class="btn primary" type="submit">Preguntar a la IA con esta información</button><span class="muted small">La búsqueda de abajo se actualiza al escribir. La IA responde solo con lo que está en esta sección.</span></div>' +
      (S.comunResp ? '<div class="banner" role="status"><div><b>' + esc(S.comunResp.q) + '</b><p style="white-space:pre-wrap;margin-top:4px">' + esc(S.comunResp.t) + '</p></div></div>' : '') + '</form>' +
      '<div id="comun-res">' + resComun() + '</div>' +
      '<h3 style="margin:14px 0 8px">Tarifas vigentes</h3><div class="grid g2"><div class="tw"><table><thead><tr><th>Mano de obra</th><th class="n">Monto (MXN)</th></tr></thead><tbody>' + (S.cfg.manoObra || []).map(function (m) { return '<tr><td>' + esc(m.concepto) + '</td><td class="n">' + (m.unidad === 'libre' ? 'Libre' : esc(money(m.monto)) + ' por ' + (m.unidad === 'dia' ? 'día' : 'hora')) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="tw"><table><thead><tr><th>Viáticos y transporte</th><th class="n">Monto (MXN)</th></tr></thead><tbody>' + (S.cfg.viaticosLista || []).concat(S.cfg.transporteLista || []).map(function (v) { return '<tr><td>' + esc(v.concepto) + '</td><td class="n">' + (v.monto ? esc(money(v.monto)) + ' por ' + esc(String(v.unidad).replace('persona-', 'persona por ')) : 'Según cotización') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
  };

  /* --------------------------------------------------------------------------------- actividad */
  function filasActividad() {
    var q = E.norm(S.actFiltro.q).trim(), rows = [];
    S.levs.forEach(function (l) { (l.bitacora || []).forEach(function (b) { rows.push({ b: b, l: l }); }); });
    rows.sort(function (a, b) { return String(b.b.en).localeCompare(String(a.b.en)); });
    rows = rows.filter(function (r) { return (!S.actFiltro.rol || r.b.rol === S.actFiltro.rol) && (!q || E.norm(r.b.accion + ' ' + r.b.detalle + ' ' + r.l.titulo + ' ' + r.l.cliente).indexOf(q) >= 0); });
    ui._actRows = rows;
    if (!rows.length) return '<tr><td colspan="5" class="muted">Sin actividad para ese filtro.</td></tr>';
    return rows.slice(0, 300).map(function (r) { return '<tr><td class="small mono">' + esc(App.fmtFecha(r.b.en)) + '</td><td>' + esc(r.b.quien) + '</td><td><b>' + esc(r.b.accion) + '</b></td><td>' + esc(r.b.detalle) + '</td><td><button type="button" class="btn sm ghost" data-act="goLev" data-id="' + esc(r.l.id) + '">' + esc(r.l.numero || r.l.id) + '</button></td></tr>'; }).join('');
  }
  ui.refrescarActividad = function () { var b = App.$('#act-body'); if (b) b.innerHTML = filasActividad(); };
  ui.viewActividad = function () {
    var body = filasActividad();
    return '<div class="page-head"><div class="grow"><h1>Actividad</h1><p>Registro de quién hizo qué y cuándo en todos los levantamientos. Muestra los últimos 300 movimientos.</p></div>' + btn('exportAct', 'Exportar CSV', { icon: 'download' }) + '</div>' +
      '<div class="card row" style="margin-bottom:14px"><label class="f" style="flex:1;min-width:200px"><span>Buscar</span><input type="search" id="act-q" value="' + esc(S.actFiltro.q) + '" placeholder="Acción, cliente o proyecto"></label><label class="f" style="min-width:200px"><span>Rol</span><select id="act-rol"><option value="">Todos</option>' + Object.keys(D.ROLES).map(function (r) { return '<option value="' + r + '"' + (S.actFiltro.rol === r ? ' selected' : '') + '>' + esc(D.ROLES[r].corto) + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="tw"><table><thead><tr><th>Cuándo</th><th>Quién</th><th>Acción</th><th>Detalle</th><th>Levantamiento</th></tr></thead><tbody id="act-body">' + body + '</tbody></table></div>';
  };

  /* ------------------------------------------------------------------------------ configuración */
  function numField(name, label, val, o) {
    o = o || {}; var dis = o.dis ? ' disabled' : '';
    return '<label class="f"><span>' + esc(label) + '</span><input type="number" name="' + name + '" value="' + (val == null ? '' : esc(val)) + '" step="' + (o.step || 'any') + '" min="0"' + dis + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>' + (o.hint ? '<span class="hint">' + esc(o.hint) + '</span>' : '') + '</label>';
  }
  ui.viewConfig = function () {
    var c = S.cfg, ok = E.puede(S.role, 'config'), dis = !ok.ok, K = c.condiciones, X = c.textos, P = E.catalogoMap(c);
    var area = function (name, label, val, rows) { return '<label class="f full"><span>' + esc(label) + '</span><textarea name="' + name + '" rows="' + (rows || 3) + '"' + (dis ? ' disabled' : '') + '>' + esc(val) + '</textarea></label>'; };
    return '<div class="page-head"><div class="grow"><h1>Configuración</h1><p>Tarifas, catálogo, parámetros comerciales y textos de la cotización. Los cambios aplican a propuestas nuevas, no cambian las ya generadas.</p></div></div>' +
      (dis ? '<div class="banner warn" role="alert">' + ico('lock') + '<span>' + esc(ok.msg) + ' Puedes consultar los valores, no editarlos.</span></div><div style="height:12px"></div>' : '') +
      '<form data-form="config" class="stack" novalidate>' +
      '<section class="card"><h2>Parámetros comerciales</h2><div class="form-grid">' + numField('iva', 'IVA (%)', Math.round(c.iva * 100), { dis: dis }) + numField('anticipoPct', 'Anticipo (% del costo total)', c.anticipoPct, { dis: dis }) + numField('polizaAnticipoPct', 'Póliza del anticipo (% del anticipo)', c.polizaAnticipoPct, { dis: dis, hint: 'En 0 la póliza queda en $0.00 en la cotización.' }) + numField('semanasSuministro', 'Semanas de suministro de materiales', c.semanasSuministro, { dis: dis, hint: 'Base del tiempo de entrega.' }) + numField('alertaDiasRevision', 'Días sin movimiento para alertar una revisión', c.alertaDiasRevision, { dis: dis }) +
      numField('lineaBaseHoras', 'Línea base: horas de levantamiento a cotización enviada', c.lineaBaseHoras, { dis: dis, ph: 'Por definir', hint: 'Dato pendiente del PRD. Con esta cifra el dashboard mide la mejora.' }) + numField('metaHoras', 'Meta: horas de levantamiento a cotización enviada', c.metaHoras, { dis: dis, ph: 'Por definir' }) + '</div></section>' +
      ui.configTarifas(dis) +
      '<section class="card"><h2>Condiciones comerciales por defecto</h2><div class="form-grid">' + area('k_formaPago', 'Forma de pago', K.formaPago, 2) + numField('k_vigenciaDias', 'Vigencia (días naturales)', K.vigenciaDias, { dis: dis }) + numField('k_garantiaMeses', 'Garantía (meses)', K.garantiaMeses, { dis: dis }) + area('k_cambiosAlcance', 'Cambios de alcance', K.cambiosAlcance, 2) + area('k_cancelacion', 'Cancelación', K.cancelacion, 2) + '</div></section>' +
      '<section class="card"><h2>Textos de la cotización</h2><p class="muted small" style="margin-bottom:8px">Texto de ejemplo. Reemplázalo por el texto legal y técnico oficial de Solmei. En listas, una línea por renglón.</p><div class="form-grid">' +
      area('x_seguridad', 'Condiciones de seguridad', X.seguridad, 4) + area('x_responsabilidades', 'Responsabilidades del cliente', X.responsabilidades.join('\n'), 4) + area('x_exclusiones', 'Exclusiones', X.exclusiones.join('\n'), 4) + area('x_entrega', 'Entrega y aceptación', X.entrega, 3) + area('x_documentacion', 'Documentación para usuario', X.documentacion, 3) + area('x_garantia', 'Garantía (continúa después de los meses)', X.garantia, 3) + '</div></section>' +
      '<section class="card"><h2>Familias genéricas de materiales (precio en MXN)</h2><p class="muted small" style="margin-bottom:8px">Las usa la propuesta automática como referencia. Después cada partida se cambia por el material real con "Buscar en base".</p><div class="tw" style="max-height:420px;overflow-y:auto"><table><thead><tr><th>Código</th><th>Descripción</th><th>Unidad</th><th class="n">Precio</th></tr></thead><tbody>' +
      D.CATALOGO.map(function (i) { return '<tr><td class="mono">' + esc(i.codigo) + '</td><td>' + esc(i.descripcion) + '</td><td>' + esc(i.unidad) + '</td><td class="n"><input type="number" name="p_' + esc(i.codigo) + '" value="' + P[i.codigo].precio + '" min="0" step="any" style="width:120px;text-align:right"' + (dis ? ' disabled' : '') + ' aria-label="Precio de ' + esc(i.codigo) + '"></td></tr>'; }).join('') + '</tbody></table></div></section>' +
      '<p class="err" id="cfg-err" role="alert"></p><div class="row">' + '<button type="submit" class="btn primary' + (dis ? ' locked' : '') + '">Guardar configuración</button>' + btn('ejemplos', 'Agregar datos de ejemplo', { locked: dis }) + '</div></form>' +
      '<section class="card" style="margin-top:14px"><h2>Integraciones</h2><div class="grid g2">' + D.INTEGRACIONES.map(function (i) { var p = { activa: 'ok', parcial: 'warn', ejemplo: 'info', pendiente: 'plain' }[i.estado]; return '<div class="card"><div class="row" style="justify-content:space-between"><h3>' + esc(i.nombre) + '</h3><span class="pill ' + p + '">' + { activa: 'Activa', parcial: 'Parcial', ejemplo: 'Datos de ejemplo', pendiente: 'Decisión pendiente' }[i.estado] + '</span></div><p class="muted" style="margin-top:6px">' + esc(i.detalle) + '</p></div>'; }).join('') + '</div></section>';
  };
})();
