/* Interfaz, parte 2: detalle del levantamiento, modales, cotización y eventos. */
(function () {
  'use strict';
  var App = window.App, D = App.D, E = App.E, S = App.S, ui = App.ui;
  var esc = E.esc, money = E.money, ico = ui.ico, btn = ui.btn, rolCorto = ui.rolCorto, estadoPill = ui.estadoPill;
  var actor = function () { return { rol: S.role }; };
  var cur = function () { return S.levs.filter(function (l) { return l.id === S.levId; })[0]; };
  var uidc = 0, nid = function () { return 'x' + Date.now().toString(36).slice(-4) + (++uidc); };

  /* ---------------------------------------------------------------- mutaciones */
  function mutar(fn, levId) {
    var base = S.levs.filter(function (l) { return l.id === (levId || S.levId); })[0];
    if (!base) return Promise.resolve({ ok: false, error: 'El levantamiento ya no existe.' });
    var lev = E.clone(base), r;
    try { r = fn(lev) || {}; } catch (e) { return Promise.resolve({ ok: false, error: e.message || 'No se pudo completar la acción.' }); }
    if (r.changed === false) return Promise.resolve({ ok: true, sin: true });
    return App.persistLev(lev).then(function () { return { ok: true, lev: lev }; });
  }
  function mutarT(fn, okMsg) {
    return mutar(fn).then(function (r) {
      if (!r.ok) App.toast(r.error, 'error'); else if (r.sin) App.toast('Sin cambios.'); else if (okMsg) App.toast(okMsg, 'ok');
      return r;
    });
  }

  ui.mutar = mutar; ui.mutarT = mutarT;

  /* -------------------------------------------------------------------- modal */
  ui.modal = function (o) {
    var root = App.$('#modal-root'), prev = document.activeElement;
    root.innerHTML = '<div class="scrim" data-scrim="1"><div class="modal' + (o.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-labelledby="m-title"><h2 id="m-title">' + esc(o.title) + '</h2>' +
      '<form id="modal-form" novalidate>' + (o.html || '') + '<p class="err" id="modal-err" role="alert"></p><footer>' + (o.sinCancelar ? '' : '<button type="button" class="btn" data-act="cerrarModal">Cancelar</button>') + '<button type="submit" class="btn primary">' + esc(o.ok || 'Aceptar') + '</button></footer></form></div></div>';
    ui._modalSubmit = o.onSubmit || function () { };
    ui._modalPrev = prev;
    var f = root.querySelector('input:not([disabled]):not([type=hidden]),textarea:not([disabled]),select:not([disabled])') || root.querySelector('button.primary');
    if (f) f.focus();
    if (o.onOpen) o.onOpen(root);
  };
  ui.cerrarModal = function () { App.$('#modal-root').innerHTML = ''; ui._modalSubmit = null; var p = ui._modalPrev; if (p && p.focus && document.contains(p)) p.focus(); ui.render(); };
  ui.confirmar = function (titulo, texto, okLabel, onOk) {
    ui.modal({ title: titulo, html: '<p>' + esc(texto) + '</p>', ok: okLabel, onSubmit: onOk });
  };

  /* ---------------------------------------------------------------- piezas de la vista */
  function fechaCorta(iso) { return App.fmtFecha(iso); }
  function estadoPartida(p) {
    var h = '';
    if (p.confirmada) h += '<span class="pill ok">Confirmada por ' + esc(rolCorto(p.confirmadaPor)) + '</span><div class="small muted">' + esc(fechaCorta(p.confirmadaEn)) + '</div>';
    else if (p.editada) h += '<span class="pill warn">Editada, por confirmar</span>';
    else h += '<span class="pill plain">Por confirmar</span>';
    if (p.editada) h += '<div class="small muted">Editada por ' + esc(rolCorto(p.editadaPor)) + ', ' + esc(fechaCorta(p.editadaEn)) + '</div>';
    if (p.origen !== 'propuesta') h += '<div class="small muted">' + (p.origen === 'similar' ? 'Sugerida de una cotización anterior' : 'Agregada a mano') + '</div>';
    return h;
  }
  function acciones(p, tipo) {
    var pe = E.puede(S.role, 'editar', { seccion: p.seccion }), pc = E.puede(S.role, 'confirmar_seccion', { seccion: p.seccion });
    var data = { tipo: tipo, id: p.id };
    return '<div class="acts">' + btn('editar', 'Editar', { cls: 'sm', icon: 'edit', locked: !pe.ok, data: data, title: pe.ok ? '' : pe.msg }) +
      (p.confirmada ? '' : btn('confirmarPartida', 'Confirmar', { cls: 'sm', icon: 'check', locked: !pc.ok, data: data, title: pc.ok ? '' : pc.msg })) +
      (tipo === 'personal' ? '' : btn('eliminar', '', { cls: 'sm danger', icon: 'trash', locked: !pe.ok, data: data, aria: 'Eliminar partida', title: pe.ok ? 'Eliminar' : pe.msg })) + '</div>';
  }
  var nombreSec = function (s) { return D.SECCIONES[s].label; };

  function tabLevantamiento(lev) {
    var fotos = S.fotos[lev.id] || [], nF = lev.adjuntos.filter(function (a) { return a.tipo === 'foto'; }).length, pdfs = lev.adjuntos.filter(function (a) { return a.tipo === 'pdf'; });
    var nAu = lev.adjuntos.filter(function (a) { return a.tipo === 'audio'; }).length, auds = (S.audios && S.audios[lev.id]) || [];
    var ub = { local: 'Local, sin hospedaje', foraneo: 'Foránea, con hospedaje y viaje', sin_definir: 'Sin definir' }[lev.ubicacion];
    return '<div class="card"><h2>Contenido del levantamiento</h2><dl class="grid g3" style="margin:0 0 12px">' +
      [['Cliente', lev.cliente], ['Planta o ciudad', lev.planta || 'Sin dato'], ['Contacto', lev.contacto || 'Sin dato'], ['Ubicación respecto a Solmei', ub], ['Cargado por', rolCorto(lev.creadoPor) + ', ' + fechaCorta(lev.creadoEn)], ['Número', lev.numero || lev.id]].map(function (x) { return '<div><dt class="muted small">' + esc(x[0]) + '</dt><dd style="margin:0;font-weight:500">' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>' +
      '<h3>Notas</h3><p style="white-space:pre-wrap;margin:6px 0 12px">' + (lev.notas ? esc(lev.notas) : '<span class="muted">Sin notas.</span>') + '</p>' +
      (lev.pdfTexto ? '<h3>Texto del requerimiento del cliente</h3><p style="white-space:pre-wrap;margin:6px 0 12px">' + esc(lev.pdfTexto) + '</p>' : '') +
      '<h3>Fotos (' + nF + ')</h3><div class="photos" style="margin:6px 0 12px" id="fotos-lev">' + (fotos.length ? fotos.map(function (f) { return '<button type="button" data-act="verFoto" data-id="' + esc(f.id) + '" aria-label="Ver foto ' + esc(f.nombre) + '"><img src="' + esc(f.dataUrl) + '" alt="' + esc(f.nombre) + '"></button>'; }).join('') : '<span class="muted small">' + (nF ? 'Cargando fotos…' : 'Sin fotos.') + '</span>') + '</div>' +
      '<h3>PDF del cliente (' + pdfs.length + ')</h3><div class="row" style="margin-top:6px">' + (pdfs.length ? pdfs.map(function (p) { return '<span class="fchip">' + ico('file') + '<span>' + esc(p.nombre) + (p.tam ? ' <span class="muted small">(' + Math.round(p.tam / 1024) + ' KB)</span>' : '') + '</span></span>'; }).join('') : '<span class="muted small">Sin PDF.</span>') + '</div>' +
      (nAu ? '<h3 style="margin-top:12px">Notas de voz (' + nAu + ')</h3><div class="row" style="margin-top:6px">' + (auds.length ? auds.map(function (a) { return ui.audioHtml(a, false); }).join('') : '<span class="muted small">Cargando audios…</span>') + '</div>' : '') + '</div>';
  }
  function tabExplicacion(lev) {
    var P = lev.partidas;
    return '<div class="card" style="margin-bottom:14px"><h2>Resumen</h2><p>' + esc(lev.resumen) + '</p><p class="muted small" style="margin-top:8px">Propuesta generada ' + (lev.motor === 'ia' ? 'con IA' : 'con el motor de reglas') + ' el ' + esc(fechaCorta(lev.procesado.en)) + '. Ingeniería la revisa y confirma.</p></div>' +
      '<div class="grid g3">' + D.DISCIPLINAS.map(function (d) {
        var m = P.materiales.filter(function (x) { return x.seccion === d; }).length, h = P.horas.filter(function (x) { return x.seccion === d; }).reduce(function (a, x) { return a + x.horas; }, 0), dis = lev.disciplinas[d];
        return '<div class="card dis-col"><h3>' + esc(nombreSec(d)) + '</h3><p style="margin-top:6px">' + esc(dis.explicacion) + '</p>' + (dis.alcance.length ? '<h4 style="margin-top:10px">Alcance</h4><ul>' + dis.alcance.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' : '') + '<p class="small muted" style="margin-top:10px">' + m + ' partida(s) de material, ' + h + ' h de trabajo.</p></div>';
      }).join('') + '</div>';
  }
  function tabMateriales(lev) {
    var P = lev.partidas.materiales, rows = '';
    D.DISCIPLINAS.forEach(function (d) {
      var it = P.filter(function (p) { return p.seccion === d; }); if (!it.length) return;
      var sub = it.reduce(function (a, p) { return a + E.impMat(p); }, 0);
      rows += '<tr class="sec"><td colspan="9">' + esc(nombreSec(d)) + ': ' + it.length + ' partida(s), ' + esc(money(sub)) + '</td></tr>' + it.map(function (p) {
        var pe = E.puede(S.role, 'editar', { seccion: p.seccion }), det = [p.modelo, p.marca, p.proveedor, p.entrega ? 'Entrega: ' + p.entrega : ''].filter(Boolean).join(' · ');
        return '<tr><td class="mono small">' + esc(p.codigo) + '</td><td>' + esc(p.descripcion) + (p.noCatalogado ? ' <span class="pill warn plain">' + (!p.refId && S.mat ? 'No está en la base: cotizar' : 'Sin precio') + '</span>' : '') + (!p.refId && S.mat ? ' ' + btn('matBase', 'Buscar en base', { cls: 'sm ghost', icon: 'search', data: { id: p.id }, locked: !pe.ok, title: pe.ok ? 'Cambiar por un material de la base de precios' : pe.msg }) : '') +
          (det ? '<div class="small muted">' + esc(det) + '</div>' : '') + (p.motivo ? '<div class="small muted">' + esc(p.motivo) + '</div>' : '') + '</td><td class="n">' + esc(p.cantidad) + '</td><td>' + esc(p.unidad) + '</td><td class="n">' + esc(money(p.precio)) + '</td>' +
          '<td><label class="row nowrap small" title="' + (pe.ok ? 'Agregar IVA (× 1.16)' : esc(pe.msg)) + '"><input type="checkbox" data-act="ivaMat" data-id="' + esc(p.id) + '"' + (p.iva ? ' checked' : '') + (pe.ok && !(lev.cotizacion && !lev.cotizacion.obsoleta) ? '' : ' disabled') + ' aria-label="IVA en ' + esc(p.descripcion) + '"> IVA</label></td>' +
          '<td class="n">' + esc(money(E.impMat(p))) + '</td><td>' + estadoPartida(p) + '</td><td>' + acciones(p, 'materiales') + '</td></tr>';
      }).join('');
    });
    var T = E.totales(lev);
    return '<div class="row" style="margin-bottom:10px;justify-content:space-between"><p class="muted">Precios unitarios sin IVA. Marca IVA solo en las partidas donde se cobra. "Buscar en base" cambia una partida genérica por el material real de la base de precios.</p><div class="row">' + btn('ivaTodos', 'IVA a todas', { cls: 'sm', data: { on: '1' } }) + btn('ivaTodos', 'Quitar IVA', { cls: 'sm', data: { on: '0' } }) + btn('agregarMat', 'Agregar material', { icon: 'plus', cls: 'primary' }) + '</div></div>' +
      '<div class="tw"><table aria-label="Lista de materiales"><thead><tr><th>Código</th><th>Descripción</th><th class="n">Cant.</th><th>Unidad</th><th class="n">Precio</th><th>IVA</th><th class="n">Importe</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>' + (rows || '<tr><td colspan="9" class="muted">Sin materiales.</td></tr>') + '</tbody><tfoot><tr><td colspan="6">Total materiales</td><td class="n">' + esc(money(T.materiales)) + '</td><td colspan="2"></td></tr></tfoot></table></div>';
  }
  function tabHoras(lev) {
    var H = lev.partidas.horas, T = E.totales(lev), PR = lev.partidas.personal;
    return '<div class="grid g4" style="margin-bottom:14px">' + Object.keys(D.ROLES_HORAS).map(function (r) { return '<div class="card kpi"><div class="v">' + T.horasPorRol[r] + ' h</div><div class="l">' + D.ROLES_HORAS[r] + '</div></div>'; }).join('') + '</div>' +
      '<div class="row" style="margin-bottom:10px;justify-content:space-between"><div><h2>Mano de obra</h2><p class="small muted">Técnicos y ayudantes se cobran por día; programación y diseño, por hora.</p></div>' + btn('agregarHoras', 'Agregar mano de obra', { icon: 'plus', cls: 'primary' }) + '</div>' +
      '<div class="tw"><table aria-label="Mano de obra"><thead><tr><th>Disciplina</th><th>Actividad</th><th>Personal</th><th class="n">Cant. personal</th><th class="n">Días/Horas</th><th class="n">Monto</th><th class="n">Importe</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>' +
      (H.length ? H.map(function (p) { var u = p.unidad || 'hora'; return '<tr><td>' + esc(nombreSec(p.seccion)) + '</td><td>' + esc(p.concepto) + '</td><td>' + esc(p.personal || D.ROLES_HORAS[p.rol]) + '</td><td class="n">' + esc(p.personas || 1) + '</td><td class="n">' + esc(p.horas) + ' ' + (u === 'dia' ? 'día(s)' : u === 'libre' ? '' : 'h') + '</td><td class="n">' + esc(money(p.tarifa)) + (u === 'libre' ? '' : '<div class="small muted">por ' + (u === 'dia' ? 'día' : 'hora') + '</div>') + '</td><td class="n">' + esc(money(E.impHor(p))) + '</td><td>' + estadoPartida(p) + '</td><td>' + acciones(p, 'horas') + '</td></tr>'; }).join('') : '<tr><td colspan="9" class="muted">Sin mano de obra.</td></tr>') +
      '</tbody><tfoot><tr><td colspan="4">Total mano de obra (' + T.horasTotal + ' h equivalentes)</td><td colspan="2"></td><td class="n">' + esc(money(T.horas)) + '</td><td colspan="2"></td></tr></tfoot></table></div>' +
      '<h2 style="margin:18px 0 6px">Personal en sitio</h2><p class="muted" style="margin-bottom:8px">Define cuántas personas viajan y por cuántos días. Es la base de los viáticos: al cambiarlo, los viáticos automáticos se recalculan.</p>' +
      '<div class="tw"><table aria-label="Personal en sitio"><thead><tr><th>Rol</th><th class="n">Personas</th><th class="n">Días en sitio</th><th class="n">Horas del rol</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>' +
      (PR.length ? PR.map(function (p) { return '<tr><td>' + esc(D.ROLES_HORAS[p.rol]) + '</td><td class="n">' + esc(p.personas) + '</td><td class="n">' + esc(p.dias) + '</td><td class="n">' + esc(p.horas) + '</td><td>' + estadoPartida(p) + '</td><td>' + acciones(p, 'personal') + '</td></tr>'; }).join('') : '<tr><td colspan="6" class="muted">Sin personal en sitio.</td></tr>') + '</tbody></table></div>';
  }
  function tabViaticos(lev) {
    var V = lev.partidas.viaticos, T = E.totales(lev), ub = { local: 'Local', foraneo: 'Foránea', sin_definir: 'Sin definir (se calculó como foránea)' }[lev.ubicacion];
    return '<div class="row" style="margin-bottom:10px;justify-content:space-between"><p class="muted">Ubicación de la planta: <b>' + esc(ub) + '</b>. Cada renglón muestra el supuesto con el que se calculó.</p>' + btn('agregarVia', 'Agregar viático', { icon: 'plus' }) + '</div>' +
      '<div class="tw"><table aria-label="Viáticos y viajes"><thead><tr><th>Concepto</th><th class="n">Cantidad</th><th>Unidad</th><th class="n">Tarifa</th><th class="n">Importe</th><th>Supuesto</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>' +
      (V.length ? V.map(function (p) { return '<tr><td><b>' + esc(p.concepto) + '</b></td><td class="n">' + esc(p.cantidad) + '</td><td>' + esc(p.unidad) + '</td><td class="n">' + esc(money(p.tarifa)) + '</td><td class="n">' + esc(money(p.cantidad * p.tarifa)) + '</td><td class="small">' + esc(p.supuesto) + '</td><td>' + estadoPartida(p) + '</td><td>' + acciones(p, 'viaticos') + '</td></tr>'; }).join('') : '<tr><td colspan="8" class="muted">Sin viáticos.</td></tr>') +
      '</tbody><tfoot><tr><td colspan="4">Total viáticos y viajes</td><td class="n">' + esc(money(T.viaticos)) + '</td><td colspan="3"></td></tr></tfoot></table></div>';
  }
  function tabSupuestos(lev) {
    var fal = lev.supuestos.filter(function (s) { return s.tipo === 'faltante'; }), sup = lev.supuestos.filter(function (s) { return s.tipo !== 'faltante'; });
    var item = function (s) {
      var pr = E.puede(S.role, 'resolver', { seccion: s.seccion }), sec = s.seccion === 'general' ? 'General' : (D.SECCIONES[s.seccion] ? D.SECCIONES[s.seccion].label : s.seccion);
      var head = '<span class="pill ' + (s.tipo === 'faltante' ? (s.estado === 'resuelto' ? 'ok' : 'warn') : (s.estado === 'resuelto' ? 'ok' : 'info')) + '">' + (s.tipo === 'faltante' ? (s.estado === 'resuelto' ? 'Dato resuelto' : 'Dato faltante') : (s.estado === 'resuelto' ? 'Supuesto aceptado' : 'Supuesto')) + '</span> <span class="pill plain">' + esc(sec) + '</span>';
      var body = '<p style="margin-top:6px">' + esc(s.texto) + '</p>';
      if (s.estado === 'resuelto') body += '<p class="small muted" style="margin-top:4px">Respuesta: ' + esc(s.resolucion) + ' (' + esc(rolCorto(s.resueltoPor)) + ', ' + esc(fechaCorta(s.resueltoEn)) + ')</p><div style="margin-top:6px">' + btn('reabrirSup', 'Reabrir', { cls: 'sm', icon: 'refresh', data: { id: s.id }, locked: !pr.ok, title: pr.ok ? '' : pr.msg }) + '</div>';
      else body += '<form data-form="resolver" data-id="' + esc(s.id) + '"><input type="text" name="resp" aria-label="' + (s.tipo === 'faltante' ? 'Dato que faltaba' : 'Comentario opcional') + '" placeholder="' + (s.tipo === 'faltante' ? 'Escribe el dato que faltaba' : 'Comentario opcional') + '"><button type="submit" class="btn sm primary' + (pr.ok ? '' : ' locked') + '">' + (s.tipo === 'faltante' ? 'Resolver' : 'Aceptar supuesto') + '</button></form>';
      return '<li class="sup ' + s.tipo + (s.estado === 'resuelto' ? ' resuelto' : '') + '"><div class="grow">' + head + body + '</div></li>';
    };
    var ab = E.faltantesAbiertos(lev).length;
    return '<div class="banner' + (ab ? ' warn' : '') + '" style="margin-bottom:14px">' + ico('alert') + '<span>' + (ab ? ab + ' dato(s) faltante(s) sin resolver. Bloquean la confirmación final de gerencia.' : 'No hay datos faltantes abiertos. Los supuestos se muestran en la cotización.') + '</span></div>' +
      '<h2 style="margin-bottom:8px">Datos faltantes (' + fal.length + ')</h2><ul class="list" style="margin-bottom:18px">' + (fal.length ? fal.map(item).join('') : '<li class="muted">Ninguno.</li>') + '</ul><h2 style="margin-bottom:8px">Supuestos (' + sup.length + ')</h2><ul class="list">' + (sup.length ? sup.map(item).join('') : '<li class="muted">Ninguno.</li>') + '</ul>';
  }
  function tabRevision(lev) {
    var rev = lev.rev || {}, all = E.listaPartidas(lev), ab = E.faltantesAbiertos(lev).length;
    var secs = ['controles', 'automatizacion', 'mecanica', 'proyectos'], nConf = secs.filter(function (k) { return rev[k] && rev[k].confirmado; }).length;
    var pg = E.puede(S.role, 'confirmar_final');
    return '<div class="grid g2" style="margin-bottom:14px">' + secs.map(function (k) {
      var ps = all.filter(function (p) { return p.seccion === k; }), c = ps.filter(function (p) { return p.confirmada; }).length, r = rev[k] || {}, pc = E.puede(S.role, 'confirmar_seccion', { seccion: k });
      return '<div class="card"><div class="row" style="justify-content:space-between"><h3>' + esc(nombreSec(k)) + '</h3>' + (r.confirmado ? '<span class="pill ok">Confirmada</span>' : '<span class="pill warn">Pendiente</span>') + '</div>' +
        '<p class="small muted" style="margin:4px 0 8px">La revisa: ' + esc(D.ROLES[D.SECCIONES[k].revisor].label) + ' o Gerencia.</p><div class="bar" role="img" aria-label="' + c + ' de ' + ps.length + ' partidas confirmadas"><span style="width:' + (ps.length ? c / ps.length * 100 : 100) + '%"></span></div><p class="small" style="margin:6px 0">' + c + ' de ' + ps.length + ' partidas confirmadas</p>' +
        (r.confirmado ? '<p class="small muted">Confirmada por ' + esc(rolCorto(r.por)) + ', ' + esc(fechaCorta(r.en)) + '</p>' : btn('confirmarSeccion', 'Confirmar sección completa', { cls: 'primary sm', icon: 'check', data: { sec: k }, locked: !pc.ok, title: pc.ok ? '' : pc.msg })) + '</div>';
    }).join('') + '</div>' +
      '<div class="card" style="margin-bottom:14px"><h2>Confirmación final de gerencia</h2><ul class="list" style="margin:10px 0">' +
      [[nConf === 4, 'Las cuatro secciones están confirmadas (' + nConf + ' de 4).'], [ab === 0, ab ? ab + ' dato(s) faltante(s) sin resolver.' : 'No hay datos faltantes abiertos.'], [lev.gerencia && lev.gerencia.confirmado, lev.gerencia && lev.gerencia.confirmado ? 'Confirmada por ' + rolCorto(lev.gerencia.por) + ', ' + fechaCorta(lev.gerencia.en) + '.' : 'Pendiente de confirmación final.']].map(function (x) { return '<li><span class="pill ' + (x[0] ? 'ok' : 'warn') + '">' + (x[0] ? 'Listo' : 'Pendiente') + '</span><span>' + esc(x[1]) + '</span></li>'; }).join('') + '</ul><div class="row">' +
      (lev.gerencia && lev.gerencia.confirmado ? '' : btn('confirmarFinal', 'Confirmar propuesta final', { cls: 'primary', icon: 'check', locked: !pg.ok, title: pg.ok ? '' : pg.msg })) +
      (['confirmado', 'cotizado', 'enviado'].indexOf(lev.estado) >= 0 ? btn('reabrir', 'Reabrir revisión', { icon: 'refresh', locked: !E.puede(S.role, 'reabrir').ok, title: E.puede(S.role, 'reabrir').msg || '' }) : '') + '</div></div>' +
      '<div class="card"><h2>Bitácora</h2><ol class="timeline" style="margin-top:10px">' + lev.bitacora.slice().reverse().map(function (b) { return '<li><b>' + esc(b.accion) + '</b> <span class="muted small">' + esc(b.quien) + ', ' + esc(fechaCorta(b.en)) + '</span>' + (b.detalle ? '<div class="small">' + esc(b.detalle) + '</div>' : '') + '</li>'; }).join('') + '</ol></div>';
  }
  function tabSimilares(lev) {
    var L = E.similares(lev, S.levs, S.cfg, 4), P = E.catalogoMap(S.cfg);
    if (!L.length) return ui.empty('Sin cotizaciones parecidas', 'Aparecen cuando hay cotizaciones anteriores con tipos de equipo en común.');
    return '<p class="muted" style="margin-bottom:10px">Cotizaciones anteriores con equipos parecidos. Puedes sugerir partidas que aún no están en esta propuesta. Cada una queda por confirmar por el ingeniero de su disciplina.</p><div class="stack">' + L.map(function (f) {
      return '<div class="card"><div class="row" style="justify-content:space-between"><div><h3>' + esc(f.titulo) + '</h3><p class="small muted">' + esc(f.cliente) + ' · <span class="mono">' + esc(f.folio) + '</span>' + (f.hist ? ' · ejemplo del histórico' : '') + '</p></div><div><span class="pill info">' + f.similitud + '% parecida</span> <span class="pill plain">' + esc(money(f.total)) + '</span></div></div>' +
        '<div class="tw" style="margin-top:10px"><table><thead><tr><th>Partida</th><th class="n">Cant.</th><th>Unidad</th><th>En esta propuesta</th></tr></thead><tbody>' + f.partidas.map(function (p) {
          var c = P[p.codigo], pr = c ? E.puede(S.role, 'agregar', { seccion: c.disciplina, origen: 'similar' }) : { ok: false, msg: '' };
          return '<tr><td><span class="mono">' + esc(p.codigo) + '</span> ' + esc(p.descripcion) + '</td><td class="n">' + esc(p.cantidad) + '</td><td>' + esc(p.unidad) + '</td><td>' + (p.enLev ? '<span class="pill ok">Ya incluida</span>' : btn('sugerida', 'Agregar', { cls: 'sm', icon: 'plus', data: { codigo: p.codigo, cant: p.cantidad }, locked: !pr.ok, title: pr.ok ? '' : pr.msg })) + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
    }).join('') + '</div>';
  }
  var SUGERIDAS = ['¿Qué datos faltan antes de confirmar?', 'Explica el alcance de controles en lenguaje sencillo', '¿Qué partidas tienen más impacto en el costo?'];
  function chatHtml(lev) { return (S.chat[lev.id] || []).map(function (m) { return '<div class="msg ' + m.r + '">' + esc(m.t) + '</div>'; }).join('') || '<p class="muted">Haz una pregunta sobre este levantamiento.</p>'; }
  ui.renderChat = function () { var b = App.$('#chat-box'), lev = cur(); if (!b || !lev) return; b.innerHTML = chatHtml(lev); b.scrollTop = b.scrollHeight; };
  function tabAsistente(lev) {
    return '<div class="card stack"><div class="banner">' + ico('alert') + '<span>El asistente solo consulta este levantamiento y los criterios técnicos. No cambia datos. Para cambiar una partida, usa Editar y queda en la bitácora.</span></div>' +
      '<div class="chat" id="chat-box" aria-live="polite" aria-label="Conversación">' + chatHtml(lev) + '</div><div class="chips">' + SUGERIDAS.map(function (q) { return '<button type="button" class="chip" data-act="chip" data-q="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div>' +
      '<form data-form="chat" class="row" style="flex-wrap:nowrap"><label class="sr" for="chat-in">Tu pregunta</label><input id="chat-in" name="q" type="text" placeholder="Escribe tu pregunta" autocomplete="off" style="flex:1"><button class="btn primary" type="submit">' + ico('send') + '<span>Preguntar</span></button></form></div>';
  }

  function tabCotizacion(lev) {
    var c = lev.cotizacion, vig = c && !c.obsoleta, foto = (S.fotos[lev.id] || [])[0];
    var doc = E.cotizacionDoc(lev, S.cfg, foto ? foto.dataUrl : null, App.empresaDe(lev)), top = '';
    var barra = '<div class="row" style="margin:10px 0 14px">' + btn('word', 'Propuesta formato Solmei (Word)', { cls: 'primary', icon: 'download' }) + btn('lmcot', 'Excel LM y COT (.xlsm)', { icon: 'download' }) + btn('xlsx', 'Lista en Excel (.xlsx)', { icon: 'download' }) + btn('md', 'Vista previa en .md', { icon: 'file' }) + btn('html', 'Documento HTML (.html)', { icon: 'download' }) +
      (vig ? btn('correo', lev.cotizacion.enviada ? 'Ver correo del envío' : 'Preparar envío por correo', { icon: 'mail', cls: lev.cotizacion.enviada ? '' : 'primary' }) : '') + '</div>';
    if (c && c.obsoleta) top += '<div class="banner warn">' + ico('alert') + '<span>La cotización ' + esc(c.folio) + ' (revisión ' + c.revision + ') quedó obsoleta porque se reabrió la revisión. Al confirmar de nuevo se genera la revisión ' + (c.revision + 1) + ' con el mismo folio.</span></div>';
    if (vig) top += '<div class="banner">' + ico('check') + '<span>Cotización <b class="mono">' + esc(c.folio) + '</b>, revisión ' + c.revision + ', generada por ' + esc(rolCorto(c.generadaPor)) + ' el ' + esc(fechaCorta(c.generadaEn)) + '.' + (c.enviada ? ' Enviada a ' + esc(c.enviada.para) + ' el ' + esc(fechaCorta(c.enviada.en)) + '.' : ' Falta registrar el envío al cliente.') + '</span></div>';
    else if (lev.estado === 'confirmado') {
      var K = S.cfg.condiciones, pg = E.puede(S.role, 'cotizar');
      top += '<form data-form="cotizar" class="card stack" style="margin-bottom:14px"><h2>Condiciones comerciales de esta cotización</h2><p class="muted small">Parten de la configuración. Ajústalas antes de generar. Una vez generada, la cotización queda con estos valores.</p><div class="form-grid">' +
        '<label class="f full"><span>Forma de pago</span><textarea name="formaPago" rows="2">' + esc(K.formaPago) + '</textarea></label>' +
        '<label class="f"><span>Tiempo de entrega (semanas)</span><input type="number" name="tiempoEntregaSemanas" min="1" value="' + E.tiempoEntregaSemanas(lev, S.cfg) + '"></label><label class="f"><span>Vigencia (días naturales)</span><input type="number" name="vigenciaDias" min="1" value="' + K.vigenciaDias + '"></label>' +
        '<label class="f"><span>Garantía (meses)</span><input type="number" name="garantiaMeses" min="1" value="' + K.garantiaMeses + '"></label><label class="f full"><span>Cambios de alcance</span><textarea name="cambiosAlcance" rows="2">' + esc(K.cambiosAlcance) + '</textarea></label><label class="f full"><span>Cancelación</span><textarea name="cancelacion" rows="2">' + esc(K.cancelacion) + '</textarea></label></div>' +
        '<p class="err" id="cot-err" role="alert"></p><div><button type="submit" class="btn primary' + (pg.ok ? '' : ' locked') + '">' + ico('check') + '<span>Generar cotización</span></button></div></form>';
    } else top += '<div class="banner warn">' + ico('alert') + '<span>Vista previa en borrador. La cotización se puede generar cuando Gerencia confirme la propuesta final (estado actual: ' + esc((D.ESTADOS.filter(function (e) { return e.id === lev.estado; })[0] || {}).label) + ').</span></div>';
    return top + barra + '<div class="cot-wrap">' + E.docToHTML(doc) + '</div>';
  }

  /* ---------------------------------------------------------------------- detalle */
  var TABS = [['levantamiento', 'Levantamiento'], ['explicacion', 'Explicación por disciplina'], ['materiales', 'Materiales'], ['horas', 'Horas y personal'], ['viaticos', 'Viáticos y viajes'], ['precio', 'Precio'], ['supuestos', 'Supuestos y faltantes'], ['revision', 'Revisión'], ['similares', 'Similares'], ['asistente', 'Asistente'], ['cotizacion', 'Cotización']];
  ui.viewLev = function () {
    var lev = cur();
    if (!lev) return ui.empty('Levantamiento no encontrado', 'Puede que se haya eliminado.', btn('nav', 'Volver a la lista', { data: { v: 'levantamientos' } }));
    App.cargarFotos(lev.id); App.cargarAudios(lev.id);
    var proc = !!lev.procesado, busy = S.busy[lev.id], T = proc ? E.totales(lev) : null;
    var tabs = proc ? TABS : TABS.slice(0, 1);
    if (!tabs.some(function (t) { return t[0] === S.tab; })) S.tab = 'levantamiento';
    var idx = D.ESTADOS.map(function (e) { return e.id; }).indexOf(lev.estado);
    var fa = proc ? E.faltantesAbiertos(lev).length : 0, nConf = proc ? ['controles', 'automatizacion', 'mecanica', 'proyectos'].filter(function (k) { return lev.rev[k] && lev.rev[k].confirmado; }).length : 0;
    var cnt = { supuestos: fa, revision: proc ? (4 - nConf) : 0 };
    var primario = '';
    if (lev.estado === 'cargado') primario = btn('procesar', busy ? busy : 'Generar propuesta', { cls: 'primary', icon: 'refresh', locked: !E.puede(S.role, 'procesar').ok, title: E.puede(S.role, 'procesar').msg || '' });
    else if (lev.estado === 'lista_gerencia') primario = btn('confirmarFinal', 'Confirmar propuesta final', { cls: 'primary', icon: 'check', locked: !E.puede(S.role, 'confirmar_final').ok, title: E.puede(S.role, 'confirmar_final').msg || '' });
    else if (lev.estado === 'confirmado') primario = btn('tab', 'Generar cotización', { cls: 'primary', icon: 'file', data: { t: 'cotizacion' } });
    else if (lev.estado === 'cotizado') primario = btn('tab', 'Preparar envío', { cls: 'primary', icon: 'mail', data: { t: 'cotizacion' } });
    var body = { levantamiento: tabLevantamiento, explicacion: tabExplicacion, materiales: tabMateriales, horas: tabHoras, viaticos: tabViaticos, supuestos: tabSupuestos, revision: tabRevision, similares: tabSimilares, asistente: tabAsistente, cotizacion: tabCotizacion, precio: ui.tabPrecio }[S.tab];
    var peli = E.puede(S.role, 'eliminar');
    return '<div class="page-head"><div class="grow"><p><a href="#levantamientos" data-act="nav" data-v="levantamientos">' + ico('back') + ' Levantamientos</a></p><h1>' + esc(lev.titulo) + '</h1><p>' + esc(lev.cliente) + (lev.planta ? ' · ' + esc(lev.planta) : '') + ' · <span class="mono">' + esc(lev.numero || lev.id) + '</span>' + (lev.cotizacion ? ' · <span class="mono">' + esc(lev.cotizacion.folio) + '</span>' : '') + '</p></div><div class="row">' + estadoPill(lev.estado) + primario +
      (proc ? btn('xlsx', 'Excel', { icon: 'download' }) : '') + (!lev.cotizacion ? btn('eliminarLev', '', { cls: 'danger', icon: 'trash', aria: 'Eliminar levantamiento', locked: !peli.ok, title: peli.ok ? 'Eliminar levantamiento' : peli.msg }) : '') + '</div></div>' +
      '<div class="stepper" aria-label="Avance del levantamiento">' + D.ESTADOS.map(function (e, i) { return '<div class="step ' + (i < idx ? 'done' : (i === idx ? 'now' : '')) + '"' + (i === idx ? ' aria-current="step"' : '') + '>' + esc(e.label) + '</div>'; }).join('') + '</div>' +
      (busy ? '<div class="banner" style="margin-top:12px" role="status">' + esc(busy) + ' Puede tardar unos segundos.</div>' : '') +
      (proc && lev.procesado && lev.procesado.motor === 'reglas' && !busy ? '<div class="banner warn" style="margin-top:12px" role="status">' + ico('alert') + '<span><b>Esta propuesta se hizo sin IA</b> (solo con palabras clave, sin leer fotos ni las hojas en imagen del PDF).' + (lev.iaAviso ? ' ' + esc(lev.iaAviso) : '') + ' Cuando la IA esté disponible, vuelve a generarla.</span>' + (!lev.cotizacion ? btn('procesar', 'Volver a generar con IA', { cls: 'sm', icon: 'refresh', locked: !E.puede(S.role, 'procesar').ok }) : '') + '</div>' : '') +
      (proc ? '<div class="totals" aria-label="Totales"><div><span>Materiales</span><b>' + esc(money(T.materiales)) + '</b></div><div><span>Mano de obra</span><b>' + esc(money(T.horas)) + '</b></div><div><span>Viáticos y viajes</span><b>' + esc(money(T.viaticos)) + '</b></div><div><span>Costo directo</span><b>' + esc(money(T.total)) + '</b></div><div><span>Precio de venta (más IVA)</span><b>' + esc(money(E.precioDe(lev, S.cfg, App.empresaDe(lev)).total)) + '</b></div><div><span>Secciones confirmadas</span><b>' + nConf + ' de 4</b></div></div>' : '<div class="banner" style="margin-top:12px">' + ico('alert') + '<span>El levantamiento está cargado. Genera la propuesta para ver la explicación por disciplina, los materiales, las horas y los viáticos.</span></div>') +
      '<div class="tabs" role="tablist" aria-label="Secciones del levantamiento">' + tabs.map(function (t) { return '<button type="button" role="tab" id="tab-' + t[0] + '" aria-selected="' + (S.tab === t[0]) + '" data-act="tab" data-t="' + t[0] + '">' + esc(t[1]) + (cnt[t[0]] ? '<span class="cnt" aria-label="' + cnt[t[0]] + ' pendientes">' + cnt[t[0]] + '</span>' : '') + '</button>'; }).join('') + '</div>' +
      '<section role="tabpanel" aria-labelledby="tab-' + S.tab + '">' + body(lev) + '</section>';
  };

  /* --------------------------------------------------------------------- modales de partidas */
  function campoNum(name, label, val, dis, hint) { return '<label class="f"><span>' + esc(label) + '</span><input type="number" step="any" min="0" name="' + name + '" value="' + esc(val) + '"' + (dis ? ' disabled' : '') + '>' + (hint ? '<span class="hint">' + esc(hint) + '</span>' : '') + '</label>'; }
  function campoTxt(name, label, val, full) { return '<label class="f' + (full ? ' full' : '') + '"><span>' + esc(label) + '</span><input type="text" name="' + name + '" value="' + esc(val) + '"></label>'; }
  ui.modalEditar = function (tipo, id) {
    var lev = cur(), p = lev.partidas[tipo].filter(function (x) { return x.id === id; })[0]; if (!p) return;
    var gp = E.puede(S.role, 'precio').ok, ph = gp ? '' : 'Solo Gerencia cambia precios y tarifas.', campos = '';
    if (tipo === 'horas') return ui.modalEditarHoras(p);
    var libre = p.noCatalogado || !p.refId;
    if (tipo === 'materiales') campos = campoTxt('descripcion', 'Descripción', p.descripcion, true) + campoTxt('modelo', 'Modelo / No. parte', p.modelo || '') + campoTxt('marca', 'Marca', p.marca || '') + campoTxt('proveedor', 'Proveedor', p.proveedor || '') + campoTxt('entrega', 'Tiempo de entrega', p.entrega || '') +
      campoNum('cantidad', 'Cantidad (' + p.unidad + ')', p.cantidad) + campoNum('precio', 'Precio unitario sin IVA (MXN)', p.precio, !gp && !libre, gp || libre ? '' : 'El precio viene de la base. Solo Gerencia lo cambia.') +
      '<label class="f chk"><input type="checkbox" name="iva"' + (p.iva ? ' checked' : '') + '> <span>Agregar IVA (× 1.16)</span></label>' + campoTxt('motivo', 'Nota o motivo', p.motivo || '', true);
    if (tipo === 'personal') campos = campoNum('personas', 'Personas en sitio', p.personas) + campoNum('dias', 'Días en sitio', p.dias, false, 'Los viáticos automáticos se recalculan al guardar.');
    if (tipo === 'viaticos') campos = campoTxt('concepto', 'Concepto', p.concepto, true) + campoNum('cantidad', 'Cantidad (' + p.unidad + ')', p.cantidad) + campoNum('tarifa', 'Tarifa (MXN)', p.tarifa, !gp, ph) + campoTxt('supuesto', 'Supuesto', p.supuesto || '', true);
    ui.modal({ title: 'Editar partida', ok: 'Guardar cambios', html: '<div class="form-grid">' + campos + '</div><p class="small muted" style="margin-top:8px">Al guardar, la partida y su sección vuelven a quedar por confirmar. Se registra quién y cuándo.</p>', onSubmit: function (fd) {
      var cambios = {}; fd.forEach(function (v, k) { cambios[k] = v; });
      if (tipo === 'materiales') cambios.iva = !!fd.get('iva');
      return mutar(function (l) { return E.editarPartida(l, tipo, id, cambios, S.cfg, actor(), App.now()); }).then(function (r) { if (!r.ok) return r.error; if (r.sin) App.toast('Sin cambios.'); else App.toast('Partida editada. Confírmala para dejar constancia.', 'ok'); });
    } });
  };
  /* --------------------------------------------------------------------- descargas */
  function fileName(lev, sufijo, ext) { return (lev.cotizacion ? lev.cotizacion.folio : (lev.numero || 'Levantamiento')) + ' ' + sufijo + '.' + ext; }
  function fin(r, okMsg) {
    if (r.ok) App.toast(okMsg || 'Archivo guardado.', 'ok');
    else if (r.reason === 'declined') App.toast('Descarga cancelada.');
    else if (r.reason === 'no_disponible' || r.reason === 'unavailable' || r.reason === 'host_unavailable') App.toast('Esta vista no permite descargas. Abre la app en el navegador o usa Copiar.', 'error');
    else App.toast('No se pudo guardar el archivo (' + r.reason + ').', 'error');
  }
  function docActual(lev) { var f = (S.fotos[lev.id] || [])[0]; return E.cotizacionDoc(lev, S.cfg, f ? f.dataUrl : null, App.empresaDe(lev)); }
  function xlsxDe(lev) {
    var sheets = E.excelSheets(lev, S.cfg, App.empresaDe(lev)), wb = XLSX.utils.book_new();
    Object.keys(sheets).forEach(function (name) {
      var aoa = sheets[name], ws = XLSX.utils.aoa_to_sheet(aoa), w = [];
      aoa.forEach(function (r) { r.forEach(function (c, i) { var v = c && typeof c === 'object' ? c.v : c; w[i] = Math.max(w[i] || 10, Math.min(60, String(v == null ? '' : v).length + 2)); }); });
      ws['!cols'] = w.map(function (x) { return { wch: x }; });
      var hdr = aoa[0] || [];
      Object.keys(ws).forEach(function (k) { if (k[0] === '!') return; var cell = ws[k]; if (cell.t === 'n') { var col = XLSX.utils.decode_cell(k).c, h = String(hdr[col] || ''); if (name === 'Precio') cell.z = col === 1 ? '0.00%' : '#,##0.00'; else if (/MXN/.test(h) || name === 'Resumen') cell.z = '#,##0.00'; } });
      XLSX.utils.book_append_sheet(wb, ws, name);
    });
    return XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  }
  function csvDe(lev) { return '﻿' + E.csv(E.excelSheets(lev, S.cfg, App.empresaDe(lev))['Materiales']); }

  /* ------------------------------------------------------------------------- acciones */
  var A = {};
  A.nav = function (el, ev) { if (ev) ev.preventDefault(); ui.go(el.dataset.v); };
  A.nuevo = function () { var p = E.puede(S.role, 'crear'); if (!p.ok) App.toast(p.msg, 'error'); S.draft = null; ui.go('nuevo'); };
  A.goLev = function (el) { S.tab = 'levantamiento'; S.bellOpen = false; ui.marcarVistas(); ui.go('lev', el.dataset.id); };
  A.goComun = function (el) { S.comunQ = el.dataset.q; ui.go('comun'); };
  A.menu = function () { App.$('#side').classList.toggle('open'); };
  A.bell = function () { S.bellOpen = !S.bellOpen; if (S.bellOpen) ui.marcarVistas(); ui.render(); };
  A.tema = function () { S.theme = { auto: 'light', light: 'dark', dark: 'auto' }[S.theme]; try { localStorage.setItem('solmei_theme', S.theme); } catch (e) { } ui.render(); };
  A.toggleAlertas = function () { S.verTodasAlertas = !S.verTodasAlertas; ui.render(); };
  A.filtroEstado = function (el) { S.filtro.estado = el.dataset.id; ui.render(); };
  A.tab = function (el) { S.tab = el.dataset.t; ui.render(); };
  A.cerrarModal = function () { ui.cerrarModal(); };
  A.ejemplos = function () { ui.confirmar('Agregar datos de ejemplo', 'Se agregan los levantamientos de ejemplo que falten (clientes y precios inventados). No se borra nada.', 'Agregar', function () { App.cargarEjemplos(); }); };
  A.quitarFoto = function (el) { S.draft.fotos = S.draft.fotos.filter(function (f) { return f.id !== el.dataset.id; }); var b = App.$('#draft-adj'); if (b) b.innerHTML = ui.draftAdjHtml(); };
  A.vozIniciar = function () { App.voz.iniciar(); };
  A.vozDetener = function () { App.voz.detener(); };
  A.quitarAudio = function (el) { S.draft.audios = (S.draft.audios || []).filter(function (a) { return a.id !== el.dataset.id; }); ui.renderDraftAdj(); };
  A.quitarPdf = function (el) { S.draft.pdfs = S.draft.pdfs.filter(function (f) { return f.id !== el.dataset.id; }); var b = App.$('#draft-adj'); if (b) b.innerHTML = ui.draftAdjHtml(); };
  A.verFoto = function (el) { var f = (S.fotos[S.levId] || []).filter(function (x) { return x.id === el.dataset.id; })[0]; if (f) ui.modal({ title: f.nombre, ok: 'Cerrar', sinCancelar: true, wide: true, html: '<img src="' + esc(f.dataUrl) + '" alt="' + esc(f.nombre) + '" style="max-width:100%;border-radius:6px">' }); };
  A.procesar = function () { App.generarPropuesta(S.levId); };
  A.editar = function (el) { var p = E.puede(S.role, 'editar', { seccion: (cur().partidas[el.dataset.tipo].filter(function (x) { return x.id === el.dataset.id; })[0] || {}).seccion }); if (!p.ok) return App.toast(p.msg, 'error'); ui.modalEditar(el.dataset.tipo, el.dataset.id); };
  A.confirmarPartida = function (el) { mutarT(function (l) { return E.confirmarPartida(l, el.dataset.tipo, el.dataset.id, actor(), App.now()); }, 'Partida confirmada.'); };
  A.confirmarSeccion = function (el) { mutarT(function (l) { return E.confirmarSeccion(l, el.dataset.sec, actor(), App.now()); }, 'Sección confirmada.'); };
  A.confirmarFinal = function () { mutarT(function (l) { return E.confirmarFinal(l, actor(), App.now()); }, 'Propuesta confirmada. Ya se puede generar la cotización.'); };
  A.eliminar = function (el) {
    var lev = cur(), p = lev.partidas[el.dataset.tipo].filter(function (x) { return x.id === el.dataset.id; })[0]; if (!p) return;
    var pe = E.puede(S.role, 'editar', { seccion: p.seccion }); if (!pe.ok) return App.toast(pe.msg, 'error');
    ui.confirmar('Eliminar partida', '¿Eliminar "' + (p.descripcion || p.concepto) + '"? La sección vuelve a quedar por confirmar y se registra en la bitácora.', 'Eliminar', function () {
      return mutar(function (l) { return E.eliminarPartida(l, el.dataset.tipo, el.dataset.id, actor(), App.now()); }).then(function (r) { if (!r.ok) return r.error; App.toast('Partida eliminada.', 'ok'); });
    });
  };
  A.agregarMat = function () { ui.modalAgregarMat(); };
  A.agregarHoras = function () { ui.modalAgregarHoras(); };
  A.agregarVia = function () { ui.modalAgregarVia(); };
  A.sugerida = function (el) { mutarT(function (l) { return E.agregarPartida(l, 'materiales', { codigo: el.dataset.codigo, cantidad: el.dataset.cant, origen: 'similar', motivo: 'Sugerida de una cotización anterior' }, S.cfg, actor(), App.now()); }, 'Partida sugerida agregada. Queda por confirmar.'); };
  A.reabrirSup = function (el) { mutarT(function (l) { return E.reabrirSupuesto(l, el.dataset.id, actor(), App.now()); }, 'Dato reabierto.'); };
  A.reabrir = function () { var p = E.puede(S.role, 'reabrir'); if (!p.ok) return App.toast(p.msg, 'error'); ui.confirmar('Reabrir revisión', 'Se quitan todas las confirmaciones y la cotización actual queda obsoleta. Al confirmar de nuevo se genera una revisión con el mismo folio.', 'Reabrir', function () { return mutar(function (l) { return E.reabrir(l, actor(), App.now()); }).then(function (r) { if (!r.ok) return r.error; App.toast('Revisión reabierta.', 'ok'); }); }); };
  A.eliminarLev = function () {
    var p = E.puede(S.role, 'eliminar'); if (!p.ok) return App.toast(p.msg, 'error');
    var lev = cur();
    ui.confirmar('Eliminar levantamiento', '¿Eliminar "' + lev.titulo + '" con sus fotos y su bitácora? No se puede deshacer.', 'Eliminar', function () { var id = lev.id; return App.borrarLev(id).then(function () { App.toast('Levantamiento eliminado.', 'ok'); S.view = 'levantamientos'; S.levId = null; try { location.hash = 'levantamientos'; } catch (e) { } }); });
  };
  A.chip = function (el) { var l = cur(); if (l) App.preguntarAsistente(l.id, el.dataset.q); };
  A.xlsx = function () {
    var lev = cur(); if (!lev || !lev.procesado) return;
    if (typeof XLSX === 'undefined') { App.saveFile(fileName(lev, 'Materiales', 'csv'), csvDe(lev)).then(function (r) { App.toast('No se pudo cargar el generador de Excel. Se guardó un CSV de materiales.'); fin(r); }); return; }
    var data; try { data = xlsxDe(lev); } catch (e) { return App.toast('No se pudo armar el Excel: ' + e.message, 'error'); }
    App.saveFile(fileName(lev, 'Lista de cotizacion', 'xlsx'), data).then(function (r) { fin(r, 'Excel guardado.'); });
  };
  A.word = function () {
    var lev = cur(); if (!lev || !lev.procesado) return;
    App.toast('Armando la propuesta en formato Solmei…');
    App.propuestaWord(lev).then(function (data) { return App.saveFile(fileName(lev, 'Propuesta Solmei', 'docx'), data); })
      .then(function (r) { fin(r, 'Propuesta en Word guardada. Al abrirla, acepta actualizar el índice.'); })
      .catch(function (e) { App.toast('No se pudo armar el Word: ' + (e.message || e), 'error'); });
  };
  A.lmcot = function () {
    var lev = cur(); if (!lev || !lev.procesado) return;
    App.toast('Llenando el Excel LM y COT…');
    var avisos = [];
    App.excelLmCot(lev).then(function (r) { avisos = r.avisos; return App.saveFile(fileName(lev, 'LM y COT', 'xlsm'), r.data); })
      .then(function (r) { fin(r, 'Excel LM y COT guardado. Al abrirlo, habilita el contenido para que recalcule.'); if (avisos.length) App.toast(avisos.join(' '), 'error'); })
      .catch(function (e) { App.toast('No se pudo armar el Excel: ' + (e.message || e), 'error'); });
  };
  A.html = function () { var lev = cur(); App.saveFile(fileName(lev, 'Propuesta', 'html'), E.docToHTML(docActual(lev), true)).then(function (r) { fin(r, 'HTML guardado. Ábrelo en el navegador para imprimir o guardar como PDF.'); }); };
  A.md = function () {
    var lev = cur(), md = E.docToMarkdown(docActual(lev));
    ui.modal({ title: 'Vista previa en .md', wide: true, ok: 'Cerrar', sinCancelar: true, html: '<p class="muted small" style="margin-bottom:8px">Revisa el texto antes de armar el documento final.</p><textarea readonly id="md-txt" rows="18" style="font-family:var(--font-mono);font-size:12.5px">' + esc(md) + '</textarea><div class="row" style="margin-top:8px">' + btn('copiarMd', 'Copiar texto', { icon: 'copy' }) + btn('descargarMd', 'Descargar .md', { icon: 'download' }) + '</div>' });
  };
  A.copiarMd = function () { var t = App.$('#md-txt'); App.copyText(t.value).then(function (ok) { if (ok) App.toast('Texto copiado.', 'ok'); else { t.focus(); t.select(); App.toast('Tu navegador bloqueó el copiado. El texto quedó seleccionado: usa Ctrl+C.', 'error'); } }); };
  A.descargarMd = function () { var lev = cur(); App.saveFile(fileName(lev, 'Propuesta', 'md'), E.docToMarkdown(docActual(lev))).then(function (r) { fin(r, 'Archivo .md guardado.'); }); };
  A.correo = function () {
    var lev = cur(), c = lev.cotizacion; if (!c) return;
    var costo = E.costosCotizacion(lev), env = c.enviada;
    var asunto = env ? env.asunto : 'Propuesta ' + c.folio + ' ' + lev.titulo;
    var cuerpo = 'Buen día,\n\nAdjunto la propuesta ' + c.folio + ' para ' + lev.titulo + '. Incluye alcance, lista de materiales, personal, condiciones comerciales y garantía.\n\nCosto total de la propuesta: ' + money(costo.totalPropuesta) + ' más IVA. Vigencia de ' + c.condiciones.vigenciaDias + ' días naturales.\n\nQuedo al pendiente de tus comentarios.\n\nSaludos,\nSolmei';
    var para = env ? env.para : (/@/.test(lev.contacto || '') ? lev.contacto : '');
    ui.modal({ title: env ? 'Envío registrado' : 'Preparar envío por correo', wide: true, ok: env ? 'Cerrar' : 'Registrar envío', sinCancelar: !!env,
      html: (env ? '<div class="banner">' + ico('check') + '<span>Enviada a ' + esc(env.para) + ' el ' + esc(fechaCorta(env.en)) + ' por ' + esc(rolCorto(env.por)) + '.</span></div>' : '<div class="banner warn">' + ico('alert') + '<span>La app no envía el correo por sí sola. Descarga el Excel y el documento, adjúntalos en tu correo y después registra el envío aquí.</span></div>') +
        '<div class="form-grid" style="margin-top:10px"><label class="f full"><span>Para</span><input type="email" name="para" value="' + esc(para) + '" ' + (env ? 'readonly' : '') + ' placeholder="correo@cliente.com"></label><label class="f full"><span>Asunto</span><input type="text" id="mail-asunto" name="asunto" value="' + esc(asunto) + '"></label><label class="f full"><span>Cuerpo</span><textarea id="mail-cuerpo" rows="9">' + esc(cuerpo) + '</textarea></label></div>' +
        '<div class="row" style="margin-top:8px">' + btn('copiarAsunto', 'Copiar asunto', { icon: 'copy' }) + btn('copiarCuerpo', 'Copiar cuerpo', { icon: 'copy' }) + '<a class="btn" id="mail-link" href="mailto:' + esc(para) + '?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(cuerpo) + '">' + ico('mail') + '<span>Abrir en mi correo</span></a></div>',
      onSubmit: function (fd) {
        if (env) return;
        return mutar(function (l) { return E.marcarEnviada(l, { para: fd.get('para'), asunto: fd.get('asunto') }, actor(), App.now()); }).then(function (r) { if (!r.ok) return r.error; App.toast('Envío registrado en la bitácora.', 'ok'); });
      } });
  };
  A.copiarAsunto = function () { App.copyText(App.$('#mail-asunto').value).then(function (ok) { App.toast(ok ? 'Asunto copiado.' : 'No se pudo copiar. Selecciónalo y usa Ctrl+C.', ok ? 'ok' : 'error'); }); };
  A.copiarCuerpo = function () { App.copyText(App.$('#mail-cuerpo').value).then(function (ok) { App.toast(ok ? 'Cuerpo copiado.' : 'No se pudo copiar. Selecciónalo y usa Ctrl+C.', ok ? 'ok' : 'error'); }); };
  A.exportDash = function () {
    var rows = [['Número', 'Cliente', 'Proyecto', 'Estado', 'Creado', 'Enviada', 'Horas hasta el envío', 'Total (MXN)', 'Partidas propuestas', 'Partidas sin cambios']];
    S.levs.forEach(function (l) {
      var sc = l.partidas ? E.listaPartidas(l).filter(function (p) { return p.origen === 'propuesta' && !p.editada; }).length : '';
      var env = l.cotizacion && l.cotizacion.enviada;
      rows.push([l.numero || l.id, l.cliente, l.titulo, (D.ESTADOS.filter(function (e) { return e.id === l.estado; })[0] || {}).label, l.creadoEn, env ? env.en : '', env ? E.round2((new Date(env.en) - new Date(l.creadoEn)) / 3600000) : '', l.procesado ? E.totales(l).total : '', l.propuestasIniciales || '', sc]);
    });
    App.saveFile('Levantamientos Solmei.csv', '﻿' + E.csv(rows)).then(function (r) { fin(r, 'CSV guardado.'); });
  };
  A.exportAct = function () {
    ui.refrescarActividad();
    var rows = [['Cuándo', 'Quién', 'Acción', 'Detalle', 'Levantamiento']].concat((ui._actRows || []).map(function (r) { return [r.b.en, r.b.quien, r.b.accion, r.b.detalle, r.l.numero || r.l.id]; }));
    App.saveFile('Actividad Solmei.csv', '﻿' + E.csv(rows)).then(function (r) { fin(r, 'CSV guardado.'); });
  };

  /* ------------------------------------------------------------------------- formularios */
  var F = {};
  F.nuevo = function (form, ev) {
    if (S.guardando) return;
    if (App.voz.activo) { App.voz.detener(); App.toast('Se detuvo la grabación. Revisa las notas y vuelve a guardar.'); return; }
    var fd = new FormData(form), accion = (ev.submitter && ev.submitter.value) || 'guardar', err = App.$('#nuevo-err'), d = S.draft || { fotos: [], pdfs: [], audios: [] }, auds = d.audios || [];
    var maxN = 0; S.levs.forEach(function (l) { var m = /(\d+)$/.exec(l.numero || ''); if (m) maxN = Math.max(maxN, Number(m[1])); });
    var adj = d.fotos.map(function (f) { return { id: f.id, tipo: 'foto', nombre: f.nombre }; }).concat(d.pdfs.map(function (p) { return { id: p.id, tipo: 'pdf', nombre: p.nombre, tam: p.tam }; })).concat(auds.map(function (a) { return { id: a.id, tipo: 'audio', nombre: a.nombre, seg: a.seg }; }));
    var lev;
    var dc = ui.datosCliente(fd);
    try { lev = E.crearLevantamiento({ cliente: dc.cliente, empresaId: dc.empresaId, contacto: dc.contacto, contactoId: dc.contactoId, departamento: dc.departamento, correo: dc.correo, atendio: dc.atendio, planta: fd.get('planta'), titulo: fd.get('titulo'), ubicacion: fd.get('ubicacion'), notas: fd.get('notas'), pdfTexto: fd.get('pdfTexto'), adjuntos: adj, numero: 'LEV-' + String(maxN + 1).padStart(4, '0') }, actor(), App.now()); }
    catch (e) { err.textContent = e.message; return; }
    err.textContent = ''; S.guardando = true;
    Promise.all([App.guardarFotos(lev.id, d.fotos), App.guardarAudios(lev.id, auds)]).then(function () { return App.persistLev(lev); }).then(function () {
      S.draft = null; S.tab = 'levantamiento'; S.guardando = false;
      App.toast('Levantamiento ' + lev.numero + ' guardado.', 'ok'); ui.go('lev', lev.id);
      if (accion === 'procesar') App.generarPropuesta(lev.id);
    }).catch(function (e) { S.guardando = false; err.textContent = 'No se pudo guardar: ' + (e && e.message); });
  };
  F.resolver = function (form) { var fd = new FormData(form); mutarT(function (l) { return E.resolverSupuesto(l, form.dataset.id, fd.get('resp'), actor(), App.now()); }, 'Listo, quedó registrado.'); };
  F.cotizar = function (form) {
    var fd = new FormData(form), err = App.$('#cot-err');
    var cond = { formaPago: String(fd.get('formaPago')).trim(), tiempoEntregaSemanas: Number(fd.get('tiempoEntregaSemanas')), vigenciaDias: Number(fd.get('vigenciaDias')), garantiaMeses: Number(fd.get('garantiaMeses')), cambiosAlcance: String(fd.get('cambiosAlcance')).trim(), cancelacion: String(fd.get('cancelacion')).trim() };
    if (!cond.formaPago || !cond.cambiosAlcance || !cond.cancelacion) { err.textContent = 'Completa la forma de pago, los cambios de alcance y la cancelación.'; return; }
    if (![cond.tiempoEntregaSemanas, cond.vigenciaDias, cond.garantiaMeses].every(function (n) { return isFinite(n) && n >= 1; })) { err.textContent = 'Tiempo de entrega, vigencia y garantía deben ser números mayores a cero.'; return; }
    var folios = []; S.levs.forEach(function (l) { if (l.cotizacion) folios.push(l.cotizacion.folio); });
    mutar(function (l) { return E.generarCotizacion(l, S.cfg, cond, folios, actor(), App.now(), App.empresaDe(l)); }).then(function (r) {
      if (!r.ok) { err.textContent = r.error; return; }
      App.toast(r.sin ? 'La cotización ya estaba generada.' : 'Cotización generada con folio ' + r.lev.cotizacion.folio + '.', 'ok');
    });
  };
  F.chat = function (form) { var q = String(new FormData(form).get('q') || '').trim(); if (!q) return; var l = cur(); form.reset(); if (l) App.preguntarAsistente(l.id, q); };
  F.comun = function (form) { var q = String(new FormData(form).get('q') || '').trim(); S.comunQ = q; if (q) App.preguntarComun(q); };
  F.config = function (form) {
    var p = E.puede(S.role, 'config'); if (!p.ok) return App.toast(p.msg, 'error');
    var f = {}; new FormData(form).forEach(function (v, k) { f[k] = v; }); var err = App.$('#cfg-err');
    var N = function (k) { return Number(f[k]); }, bad = [];
    var numeros = ['iva', 'anticipoPct', 'polizaAnticipoPct', 'semanasSuministro', 'alertaDiasRevision', 'k_vigenciaDias', 'k_garantiaMeses'].concat(D.CATALOGO.map(function (c) { return 'p_' + c.codigo; }));
    numeros.forEach(function (k) { var v = N(k); if (f[k] === '' || !isFinite(v) || v < 0) bad.push(k); });
    ['lineaBaseHoras', 'metaHoras'].forEach(function (k) { if (f[k] !== '' && (!isFinite(N(k)) || N(k) <= 0)) bad.push(k); });
    if (!bad.length && (N('iva') > 100 || N('anticipoPct') > 100 || N('polizaAnticipoPct') > 100)) bad.push('porcentaje');
    var c = E.clone(S.cfg); bad = bad.concat(ui.leerTarifas(f, c));
    if (bad.length) { err.textContent = 'Revisa los campos con valores no válidos (' + bad.slice(0, 3).join(', ') + (bad.length > 3 ? '…' : '') + '). Usa números mayores o iguales a cero.'; return; }
    c.iva = N('iva') / 100; c.anticipoPct = N('anticipoPct'); c.polizaAnticipoPct = N('polizaAnticipoPct'); c.semanasSuministro = N('semanasSuministro'); c.alertaDiasRevision = N('alertaDiasRevision');
    c.lineaBaseHoras = f.lineaBaseHoras === '' ? null : N('lineaBaseHoras'); c.metaHoras = f.metaHoras === '' ? null : N('metaHoras');
    c.condiciones = { formaPago: String(f.k_formaPago).trim(), vigenciaDias: N('k_vigenciaDias'), garantiaMeses: N('k_garantiaMeses'), cambiosAlcance: String(f.k_cambiosAlcance).trim(), cancelacion: String(f.k_cancelacion).trim() };
    var lines = function (s) { return String(s).split('\n').map(function (x) { return x.trim(); }).filter(Boolean); };
    c.textos = { seguridad: String(f.x_seguridad).trim(), responsabilidades: lines(f.x_responsabilidades), exclusiones: lines(f.x_exclusiones), entrega: String(f.x_entrega).trim(), documentacion: String(f.x_documentacion).trim(), garantia: String(f.x_garantia).trim() };
    c.precios = {}; D.CATALOGO.forEach(function (i) { var v = N('p_' + i.codigo); if (v !== i.precio) c.precios[i.codigo] = v; });
    err.textContent = '';
    App.persistCfg(c).then(function () { App.toast('Configuración guardada. Aplica a propuestas nuevas.', 'ok'); });
  };

  Object.keys(ui.extA || {}).forEach(function (k) { A[k] = ui.extA[k]; });
  Object.keys(ui.extF || {}).forEach(function (k) { F[k] = ui.extF[k]; });

  /* --------------------------------------------------------------------- eventos globales */
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (S.bellOpen && !t.closest('[data-act="bell"]') && !t.closest('[aria-label="Notificaciones"]')) { S.bellOpen = false; ui.render(); }
    var sr = App.$('#search-results'); if (sr && !t.closest('.search')) sr.hidden = true;
    if (t.closest && t.closest('[data-scrim]') && t.hasAttribute('data-scrim')) { ui.cerrarModal(); return; }
    var el = t.closest('[data-act]'); if (!el) return;
    var fn = A[el.dataset.act]; if (!fn) return;
    if (el.tagName === 'A') ev.preventDefault();
    try { fn(el, ev); } catch (e) { App.toast('Ocurrió un error: ' + e.message, 'error'); if (window.console) console.error(e); }
    if (sr && el.dataset.act !== 'nav') sr.hidden = true;
  });
  document.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var form = ev.target;
    if (form.id === 'modal-form') {
      var res = ui._modalSubmit ? ui._modalSubmit(new FormData(form), form) : null;
      Promise.resolve(res).then(function (e) { if (typeof e === 'string') { var m = App.$('#modal-err'); if (m) m.textContent = e; } else ui.cerrarModal(); });
      return;
    }
    var k = form.dataset.form; if (k && F[k]) { try { F[k](form, ev); } catch (e) { App.toast('Ocurrió un error: ' + e.message, 'error'); if (window.console) console.error(e); } }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') { if (App.$('#modal-root').firstChild) ui.cerrarModal(); else if (S.bellOpen) { S.bellOpen = false; ui.render(); } }
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('tr.click')) { ev.preventDefault(); A.goLev(ev.target); }
  });
  function buscarGlobal(q) {
    var t = E.norm(q).trim(), box = App.$('#search-results'); if (!box) return;
    if (t.length < 2) { box.hidden = true; return; }
    var ls = S.levs.filter(function (l) { return E.norm([l.cliente, l.titulo, l.numero, l.cotizacion && l.cotizacion.folio].join(' ')).indexOf(t) >= 0; }).slice(0, 6);
    var cs = D.CATALOGO.filter(function (c) { return E.norm(c.codigo + ' ' + c.descripcion).indexOf(t) >= 0; }).slice(0, 5);
    box.innerHTML = (ls.length ? '<div class="grp">Levantamientos</div>' + ls.map(function (l) { return '<button type="button" data-act="goLev" data-id="' + esc(l.id) + '"><b>' + esc(l.titulo) + '</b><br><span class="small muted">' + esc(l.cliente) + ' · ' + esc(l.numero || '') + (l.cotizacion ? ' · ' + esc(l.cotizacion.folio) : '') + '</span></button>'; }).join('') : '') +
      (cs.length ? '<div class="grp">Catálogo</div>' + cs.map(function (c) { return '<button type="button" data-act="goComun" data-q="' + esc(c.codigo) + '"><span class="mono">' + esc(c.codigo) + '</span> ' + esc(c.descripcion) + '</button>'; }).join('') : '') || '<p class="muted" style="padding:12px">Sin resultados.</p>';
    box.hidden = false;
  }
  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (t.id === 'buscador') buscarGlobal(t.value);
    else if (t.id === 'filtro-q') { S.filtro.q = t.value; ui.refrescarLista(); }
    else if (t.id === 'comun-q') { S.comunQ = t.value; ui.refrescarComun(); }
    else if (t.id === 'act-q') { S.actFiltro.q = t.value; ui.refrescarActividad(); }
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.id === 'periodo') { S.periodo = Number(t.value); ui.render(); }
    else if (t.id === 'rol') { S.role = t.value; try { localStorage.setItem('solmei_rol', S.role); } catch (e) { } ui.render(); }
    else if (t.id === 'act-rol') { S.actFiltro.rol = t.value; ui.refrescarActividad(); }
    else if (t.id === 'add-codigo') { var c = App.$('#add-custom'); if (c) c.hidden = t.value !== '__otra'; }
    else if (t.id === 'in-fotos') {
      S.draft = S.draft || { fotos: [], pdfs: [], audios: [] };
      var files = Array.prototype.slice.call(t.files || []);
      files.forEach(function (f) {
        if (S.draft.fotos.length >= 6) { App.toast('Máximo 6 fotos por levantamiento.', 'error'); return; }
        App.reducirFoto(f).then(function (u) { S.draft.fotos.push({ id: nid(), nombre: f.name, dataUrl: u }); var b = App.$('#draft-adj'); if (b) b.innerHTML = ui.draftAdjHtml(); }).catch(function () { App.toast('No se pudo leer la foto ' + f.name + '.', 'error'); });
      });
      t.value = '';
    } else if (t.id === 'in-pdf') {
      S.draft = S.draft || { fotos: [], pdfs: [], audios: [] };
      Array.prototype.slice.call(t.files || []).forEach(function (f) {
        if (S.draft.pdfs.length >= 5) return App.toast('Máximo 5 PDF por levantamiento.', 'error');
        var pdf = { id: nid(), nombre: f.name, tam: f.size, estado: 'leyendo' }; S.draft.pdfs.push(pdf);
        var pinta = function () { var b = App.$('#draft-adj'); if (b) b.innerHTML = ui.draftAdjHtml(); };
        var poner = function (txt) { var ta = App.$('textarea[name=pdfTexto]'); if (ta) ta.value = (ta.value.trim() ? ta.value.trim() + '\n\n' : '') + txt; };
        App.leerPdf(f, 8).then(function (r) {
          if (S.draft.pdfs.indexOf(pdf) < 0) return;
          pdf.paginas = r.paginas; pdf.estado = 'resumiendo'; pinta();
          return App.resumirPdf(f.name, r).then(function (res) {
            if (S.draft.pdfs.indexOf(pdf) < 0) return;
            if (res) {
              poner('--- Resumen de ' + f.name + ' ---\n' + res);
              pdf.estado = 'resumido';
              App.toast('Listo: se resumió ' + f.name + ' con lo que sirve para cotizar. Revísalo en el campo del requerimiento.', 'ok');
            } else {
              var lugar = Math.max(0, App.MAX_FOTOS_IA - S.draft.fotos.length), usadas = r.imagenes.slice(0, lugar);
              return Promise.all(usadas.map(function (x) { return App.comprimirDataUrl(x.dataUrl, 170000).then(function (u) { S.draft.fotos.push({ id: nid(), nombre: f.name.replace(/\.pdf$/i, '') + ' pág. ' + x.pag + '.jpg', dataUrl: u, dePdf: true }); }); })).then(function () {
              pdf.estado = 'sinia'; pdf.imgs = usadas.length;
              App.toast('No se pudo resumir ' + f.name + ': la IA no está disponible (' + (S.ia.motivo || 'sin IA') + '). No se copió nada al campo del requerimiento. Abre la app en claude.ai desde Chrome y vuelve a subir el PDF.', 'error');
              pinta();
              });
            }
            pinta();
          });
        }).catch(function () { pdf.estado = 'error'; pinta(); App.toast('No se pudo leer ' + f.name + '. Se guarda como adjunto; pega el texto importante a mano.', 'error'); });
      });
      var b = App.$('#draft-adj'); if (b) b.innerHTML = ui.draftAdjHtml(); t.value = '';
    }
  });
  window.addEventListener('hashchange', function () { ui.syncHash(); ui.render(); });

  /* -------------------------------------------------------------------------- arranque */
  ui.syncHash();
  ui.renderChrome();
  ui.render();
  (window.SOLMEI_LISTO || Promise.resolve()).then(function () { App.boot(); });
  App._A = A; App._F = F;
})();
