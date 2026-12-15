/* Interfaz, parte 3: clientes y personal, base de precios, selector de materiales, mano de obra, viáticos y precio de venta.
   Se carga entre ui1.js y ui2.js. ui2.js copia ui.extA y ui.extF a sus mapas de acciones y formularios. */
(function () {
  'use strict';
  var App = window.App, D = App.D, E = App.E, S = App.S, ui = App.ui;
  var esc = E.esc, money = E.money, ico = ui.ico, btn = ui.btn;
  var A = ui.extA = {}, F = ui.extF = {};
  var actor = function () { return { rol: S.role }; };
  var cur = function () { return S.levs.filter(function (l) { return l.id === S.levId; })[0]; };
  var nombreSec = function (s) { return D.SECCIONES[s].label; };
  var pctTxt = function (n) { return (Math.round((Number(n) || 0) * 100) / 100).toString().replace('.', ',') + ' %'; };
  var UNI = { dia: 'Días', hora: 'Horas', libre: 'Monto libre' };
  var UNI1 = { dia: 'día', hora: 'hora', libre: 'servicio' };
  var opt = function (v, t, sel) { return '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(t) + '</option>'; };
  S.cliTab = S.cliTab || 'empresas'; S.cliQ = S.cliQ || ''; S.baseQ = S.baseQ || ''; S.baseCat = S.baseCat || '';

  /* ============================================================ formulario de nuevo levantamiento */
  ui.hayCatalogo = function () { return App.lista('empresas').length > 0; };
  ui.camposCliente = function () {
    if (!ui.hayCatalogo()) {
      return '<label class="f"><span>Cliente *</span><input type="text" name="cliente" required autocomplete="off"></label>' +
        '<label class="f"><span>Contacto del cliente</span><input type="text" name="contacto" placeholder="Nombre" autocomplete="off"></label>' +
        '<label class="f"><span>Departamento</span><input type="text" name="departamento" autocomplete="off"></label>' +
        '<label class="f"><span>Correo del contacto</span><input type="email" name="correo" autocomplete="off"></label>';
    }
    var em = App.lista('empresas');
    return '<div class="f"><label for="f-empresa">Empresa *</label><div class="row nowrap"><select id="f-empresa" name="empresaId" required class="grow">' + opt('', 'Elige la empresa') +
      em.map(function (e) { return opt(e.id, e.nombre + (e.clave ? ' (' + e.clave + ')' : '')); }).join('') + '</select>' + btn('nuevaEmpresa', '', { icon: 'plus', aria: 'Agregar empresa', title: 'Agregar empresa' }) + '</div></div>' +
      '<div class="f"><label for="f-contacto">Contacto</label><div class="row nowrap"><select id="f-contacto" name="contactoId" class="grow" disabled>' + opt('', 'Primero elige la empresa') + '</select>' + btn('nuevoContacto', '', { icon: 'plus', aria: 'Agregar contacto', title: 'Agregar contacto' }) + '</div></div>' +
      '<label class="f"><span>Departamento</span><input type="text" id="f-depto" name="departamento" autocomplete="off"><span class="hint">Se llena al elegir el contacto. Puedes corregirlo.</span></label>' +
      '<label class="f"><span>Correo del contacto</span><input type="email" id="f-correo" name="correo" autocomplete="off"></label>';
  };
  ui.campoAtendio = function () {
    var P = App.lista('personal');
    if (!P.length) return '';
    var yo = P.filter(function (p) { return /michelle/i.test(p.nombre); })[0];
    return '<label class="f"><span>Atendió</span><select name="atendioId" id="f-atendio">' + opt('', 'Sin asignar') + P.map(function (p) { return opt(p.id, p.nombre.replace(/\s+$/, ''), false); }).join('') + '</select><span class="hint" id="f-atendio-dato">' + (yo ? '' : '') + '</span></label>';
  };
  function opcionesContacto(empresaId, sel) {
    var L = App.contactosDe(empresaId);
    return opt('', L.length ? 'Elige el contacto' : 'Sin contactos: agrega uno con +') + L.map(function (c) { return opt(c.id, c.nombre + (c.departamento ? ' · ' + c.departamento : ''), c.id === sel); }).join('');
  }
  function refrescarContactos(sel) {
    var se = App.$('#f-empresa'), sc = App.$('#f-contacto'); if (!se || !sc) return;
    sc.innerHTML = se.value ? opcionesContacto(se.value, sel) : opt('', 'Primero elige la empresa');
    sc.disabled = !se.value;
    if (sel) llenarContacto(sel);
  }
  function llenarContacto(id) {
    var c = App.item('contactos', id), d = App.$('#f-depto'), m = App.$('#f-correo');
    if (d) d.value = c ? (c.departamento || '') : ''; if (m) m.value = c ? (c.email || '') : '';
  }
  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.id === 'f-empresa') { refrescarContactos(); llenarContacto(''); }
    else if (t.id === 'f-contacto') llenarContacto(t.value);
    else if (t.id === 'f-atendio') { var p = App.item('personal', t.value), h = App.$('#f-atendio-dato'); if (h) h.textContent = p ? [p.email, p.celular].filter(Boolean).join(' · ') : ''; }
    else if (t.id === 'base-cat') { S.baseCat = t.value; refrescarBase(); }
    else if (t.id === 'h-tarifa') ajustarHoras();
    else if (t.id === 'v-concepto') ajustarViatico();
    else if (t.id === 'm-manual') { var b = App.$('#m-manual-box'); if (b) b.hidden = !t.checked; var r = App.$('#mat-buscar'); if (r) r.hidden = t.checked; }
  });
  /* Datos de cliente del formulario para crear el levantamiento. */
  ui.datosCliente = function (fd) {
    var out = { cliente: fd.get('cliente'), contacto: fd.get('contacto'), departamento: fd.get('departamento'), correo: fd.get('correo') };
    var e = App.item('empresas', fd.get('empresaId'));
    if (e) { out.cliente = e.nombre; out.empresaId = e.id; }
    var c = App.item('contactos', fd.get('contactoId'));
    if (c) { out.contacto = c.nombre; out.contactoId = c.id; }
    var p = App.item('personal', fd.get('atendioId'));
    if (p) out.atendio = { id: p.id, nombre: p.nombre.trim(), email: p.email || '', celular: p.celular || '' };
    return out;
  };

  /* ============================================================ altas y cambios de clientes */
  var slug = function (s) { return E.norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || ('x' + Date.now().toString(36)); };
  function unico(tipo, base) { var id = base, n = 2; while (App.item(tipo, id)) id = base + '-' + (n++); return id; }
  function modalEmpresa(e, alGuardar) {
    var pm = E.puede(S.role, 'clientes'); if (!pm.ok) return App.toast(pm.msg, 'error');
    e = e || {};
    ui.modal({ title: e.id ? 'Editar empresa' : 'Agregar empresa', ok: 'Guardar', html: '<div class="form-grid">' +
      '<label class="f full"><span>Nombre *</span><input type="text" name="nombre" value="' + esc(e.nombre || '') + '" required></label>' +
      '<label class="f"><span>Clave para el folio</span><input type="text" name="clave" value="' + esc(e.clave || '') + '" maxlength="8" style="text-transform:uppercase"><span class="hint">Ejemplo: VIK. Se usa al inicio del folio.</span></label>' +
      '<label class="f"><span>Marketing (%)</span><input type="number" name="marketing" min="0" max="99" step="any" value="' + esc(e.marketing || 0) + '"><span class="hint">Columna "Gastos R." del Excel.</span></label>' +
      '<label class="f"><span>Colchón para descuento (%)</span><input type="number" name="colchon" min="0" max="99" step="any" value="' + esc(e.colchon || 0) + '"><span class="hint">Columna "Descuento" del Excel. Sube el precio.</span></label>' +
      (e.id ? '<label class="f chk"><input type="checkbox" name="activo"' + (e.activo === false ? '' : ' checked') + '> <span>Activa (aparece en la lista)</span></label>' : '') + '</div>', onSubmit: function (fd) {
      var nombre = String(fd.get('nombre') || '').trim(); if (nombre.length < 2) return 'Escribe el nombre de la empresa.';
      var mk = Number(fd.get('marketing')), co = Number(fd.get('colchon'));
      if (!isFinite(mk) || mk < 0 || mk >= 100 || !isFinite(co) || co < 0 || co >= 100) return 'Los porcentajes deben estar entre 0 y 99.';
      var clave = String(fd.get('clave') || '').trim().toUpperCase();
      var dup = clave && App.lista('empresas').filter(function (x) { return x.clave === clave && x.id !== e.id; })[0];
      var obj = Object.assign({}, e, { id: e.id || unico('empresas', slug(nombre)), nombre: nombre, clave: clave, marketing: E.round2(mk), colchon: E.round2(co), activo: e.id ? !!fd.get('activo') : true });
      return App.guardarCat('empresas', obj).then(function () {
        App.toast('Empresa guardada.' + (dup ? ' Ojo: la clave ' + clave + ' también la usa ' + dup.nombre + '.' : ''), dup ? '' : 'ok');
        if (alGuardar) alGuardar(obj);
      });
    } });
  }
  function modalContacto(c, empresaId, alGuardar) {
    var pm = E.puede(S.role, 'clientes'); if (!pm.ok) return App.toast(pm.msg, 'error');
    c = c || {}; var eid = c.empresaId || empresaId || '';
    ui.modal({ title: c.id ? 'Editar contacto' : 'Agregar contacto', ok: 'Guardar', html: '<div class="form-grid">' +
      '<label class="f full"><span>Empresa *</span><select name="empresaId" required>' + opt('', 'Elige la empresa') + App.lista('empresas').map(function (e) { return opt(e.id, e.nombre, e.id === eid); }).join('') + '</select></label>' +
      '<label class="f full"><span>Nombre del contacto *</span><input type="text" name="nombre" value="' + esc(c.nombre || '') + '" required></label>' +
      '<label class="f"><span>Departamento</span><input type="text" name="departamento" value="' + esc(c.departamento || '') + '"></label>' +
      '<label class="f"><span>Correo</span><input type="email" name="email" value="' + esc(c.email || '') + '"></label>' +
      (c.id ? '<label class="f chk"><input type="checkbox" name="activo"' + (c.activo === false ? '' : ' checked') + '> <span>Activo (aparece en la lista)</span></label>' : '') + '</div>', onSubmit: function (fd) {
      var nombre = String(fd.get('nombre') || '').trim(), em = String(fd.get('empresaId') || '');
      if (!em) return 'Elige la empresa.'; if (nombre.length < 2) return 'Escribe el nombre del contacto.';
      var mail = String(fd.get('email') || '').trim(); if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return 'El correo no parece válido.';
      var obj = Object.assign({}, c, { id: c.id || unico('contactos', 'c-' + slug(em).slice(0, 16) + '-' + slug(nombre).slice(0, 24)), empresaId: em, nombre: nombre, departamento: String(fd.get('departamento') || '').trim(), email: mail, activo: c.id ? !!fd.get('activo') : true });
      return App.guardarCat('contactos', obj).then(function () { App.toast('Contacto guardado.', 'ok'); if (alGuardar) alGuardar(obj); });
    } });
  }
  function modalPersona(p) {
    var pm = E.puede(S.role, 'clientes'); if (!pm.ok) return App.toast(pm.msg, 'error');
    p = p || {};
    ui.modal({ title: p.id ? 'Editar persona' : 'Agregar persona de Solmei', ok: 'Guardar', html: '<div class="form-grid">' +
      '<label class="f full"><span>Nombre *</span><input type="text" name="nombre" value="' + esc(p.nombre || '') + '" required></label>' +
      '<label class="f"><span>Correo</span><input type="email" name="email" value="' + esc(p.email || '') + '"></label>' +
      '<label class="f"><span>Celular</span><input type="tel" name="celular" value="' + esc(p.celular || '') + '"></label>' +
      (p.id ? '<label class="f chk"><input type="checkbox" name="activo"' + (p.activo === false ? '' : ' checked') + '> <span>Activo</span></label>' : '') + '</div>', onSubmit: function (fd) {
      var nombre = String(fd.get('nombre') || '').trim(); if (nombre.length < 3) return 'Escribe el nombre.';
      var obj = Object.assign({}, p, { id: p.id || unico('personal', slug(nombre)), nombre: nombre, email: String(fd.get('email') || '').trim(), celular: String(fd.get('celular') || '').trim(), activo: p.id ? !!fd.get('activo') : true });
      return App.guardarCat('personal', obj).then(function () { App.toast('Persona guardada.', 'ok'); });
    } });
  }
  A.nuevaEmpresa = function () {
    modalEmpresa(null, function (e) { var se = App.$('#f-empresa'); if (se) { se.insertAdjacentHTML('beforeend', opt(e.id, e.nombre + (e.clave ? ' (' + e.clave + ')' : ''))); se.value = e.id; refrescarContactos(); llenarContacto(''); } });
  };
  A.nuevoContacto = function () {
    var se = App.$('#f-empresa');
    modalContacto(null, se ? se.value : '', function (c) { if (se) { se.value = c.empresaId; refrescarContactos(c.id); } });
  };

  /* ============================================================ pantalla Clientes */
  function filtra(arr, q, campos) { var w = E.norm(q).trim().split(/\s+/).filter(Boolean); return arr.filter(function (x) { var t = E.norm(campos.map(function (k) { return x[k]; }).join(' ')); return w.every(function (p) { return t.indexOf(p) >= 0; }); }); }
  function tablaClientes() {
    var t = S.cliTab, q = S.cliQ, pe = E.puede(S.role, 'clientes');
    var lk = { locked: !pe.ok, title: pe.ok ? '' : pe.msg };
    if (t === 'empresas') {
      var L = filtra(App.lista('empresas', true), q, ['nombre', 'clave']);
      return '<div class="tw"><table><thead><tr><th>Empresa</th><th>Clave</th><th class="n">Marketing</th><th class="n">Colchón descuento</th><th class="n">Contactos</th><th>Estado</th><th></th></tr></thead><tbody>' +
        (L.length ? L.map(function (e) { return '<tr><td><b>' + esc(e.nombre) + '</b></td><td class="mono">' + (e.clave ? esc(e.clave) : '<span class="pill warn plain">Sin clave</span>') + '</td><td class="n">' + pctTxt(e.marketing) + '</td><td class="n">' + pctTxt(e.colchon) + '</td><td class="n">' + App.contactosDe(e.id).length + '</td><td>' + (e.activo === false ? '<span class="pill plain">Inactiva</span>' : '<span class="pill ok">Activa</span>') + '</td><td>' + btn('editEmpresa', 'Editar', Object.assign({ cls: 'sm', icon: 'edit', data: { id: e.id } }, lk)) + '</td></tr>'; }).join('') : '<tr><td colspan="7" class="muted">Sin resultados.</td></tr>') + '</tbody></table></div>';
    }
    if (t === 'contactos') {
      var C = App.lista('contactos', true).map(function (c) { var e = App.item('empresas', c.empresaId); return Object.assign({ empresa: e ? e.nombre : c.empresaId }, c); });
      C = filtra(C, q, ['empresa', 'nombre', 'departamento', 'email']).sort(function (a, b) { return E.norm(a.empresa).localeCompare(E.norm(b.empresa)) || E.norm(a.nombre).localeCompare(E.norm(b.nombre)); });
      return '<div class="tw"><table class="stack"><thead><tr><th>Empresa</th><th>Contacto</th><th>Departamento</th><th>Correo</th><th>Estado</th><th></th></tr></thead><tbody>' +
        (C.length ? C.map(function (c) { return '<tr><td>' + esc(c.empresa) + '</td><td><b>' + esc(c.nombre) + '</b></td><td>' + esc(c.departamento || '') + '</td><td class="small">' + esc(c.email || '') + '</td><td>' + (c.activo === false ? '<span class="pill plain">Inactivo</span>' : '<span class="pill ok">Activo</span>') + '</td><td>' + btn('editContacto', 'Editar', Object.assign({ cls: 'sm', icon: 'edit', data: { id: c.id } }, lk)) + '</td></tr>'; }).join('') : '<tr><td colspan="6" class="muted">Sin resultados.</td></tr>') + '</tbody></table></div>';
    }
    var P = filtra(App.lista('personal', true), q, ['nombre', 'email', 'celular']);
    return '<div class="tw"><table><thead><tr><th>Nombre</th><th>Correo</th><th>Celular</th><th>Estado</th><th></th></tr></thead><tbody>' +
      (P.length ? P.map(function (p) { return '<tr><td><b>' + esc(p.nombre) + '</b></td><td class="small">' + esc(p.email || '') + '</td><td class="mono">' + (p.celular ? esc(p.celular) : '<span class="muted">Sin dato</span>') + '</td><td>' + (p.activo === false ? '<span class="pill plain">Inactivo</span>' : '<span class="pill ok">Activo</span>') + '</td><td>' + btn('editPersona', 'Editar', Object.assign({ cls: 'sm', icon: 'edit', data: { id: p.id } }, lk)) + '</td></tr>'; }).join('') : '<tr><td colspan="5" class="muted">Sin resultados.</td></tr>') + '</tbody></table></div>';
  }
  ui.refrescarClientes = function () { var b = App.$('#cli-res'); if (b) b.innerHTML = tablaClientes(); };
  ui.viewClientes = function () {
    var tabs = [['empresas', 'Empresas', App.lista('empresas').length], ['contactos', 'Contactos', App.lista('contactos').length], ['personal', 'Personal Solmei', App.lista('personal').length]];
    var add = { empresas: ['addEmpresa', 'Agregar empresa'], contactos: ['addContacto', 'Agregar contacto'], personal: ['addPersona', 'Agregar persona'] }[S.cliTab];
    return '<div class="page-head"><div class="grow"><h1>Clientes</h1><p>Empresas, contactos y personal de Solmei. Alimentan las listas desplegables del levantamiento y los porcentajes de precio por empresa.</p></div>' + btn(add[0], add[1], { cls: 'primary', icon: 'plus', locked: !E.puede(S.role, 'clientes').ok }) + '</div>' +
      avisoDatos('base') +
      '<div class="tabs" role="tablist" aria-label="Catálogos">' + tabs.map(function (t) { return '<button type="button" role="tab" aria-selected="' + (S.cliTab === t[0]) + '" data-act="cliTab" data-t="' + t[0] + '">' + esc(t[1]) + ' <span class="muted small">(' + t[2] + ')</span></button>'; }).join('') + '</div>' +
      '<div class="card" style="margin:12px 0"><label class="f"><span>Buscar</span><input type="search" id="cli-q" value="' + esc(S.cliQ) + '" placeholder="Nombre, clave, departamento o correo" autocomplete="off"></label></div>' +
      '<div id="cli-res">' + tablaClientes() + '</div>';
  };
  A.cliTab = function (el) { S.cliTab = el.dataset.t; ui.render(); };
  A.addEmpresa = function () { modalEmpresa(null); };
  A.addContacto = function () { modalContacto(null, ''); };
  A.addPersona = function () { modalPersona(null); };
  A.editEmpresa = function (el) { modalEmpresa(App.item('empresas', el.dataset.id)); };
  A.editContacto = function (el) { modalContacto(App.item('contactos', el.dataset.id)); };
  A.editPersona = function (el) { modalPersona(App.item('personal', el.dataset.id)); };

  function avisoDatos(cual) {
    var st = S.datos[cual];
    if (st === 'ok') return '';
    if (st === 'cargando') return '<div class="banner" role="status">' + ico('refresh') + '<span>Cargando datos…</span></div><div style="height:10px"></div>';
    return '<div class="banner warn" role="alert">' + ico('alert') + '<span>No se encontró el archivo <span class="mono">datos/' + (cual === 'base' ? 'base' : 'materiales') + '.json</span>. Se generan desde los Excel con <span class="mono">herramientas/importar_excel.py</span>. Mientras tanto se usan los datos de ejemplo.</span></div><div style="height:10px"></div>';
  }

  /* ============================================================ pantalla Base de precios */
  function filaBase(m, accion) {
    var p27 = E.round2(m.precio2026 * (1 + (m.pctEspecifico != null ? m.pctEspecifico : (Number(S.cfg.aumento2027) || 0)) / 100));
    return '<tr><td class="mono small">' + esc(m.id) + '</td><td>' + esc(m.descripcion) + '<div class="small muted">' + esc([m.modelo, m.marca].filter(Boolean).join(' · ')) + '</div></td><td>' + esc(m.proveedor) + '</td>' +
      '<td class="n">' + esc(money(m.precio2026)) + (m.moneda === 'USD' ? '<div class="small muted">USD ' + esc(m.usd) + '</div>' : '') + '</td><td class="n">' + esc(money(p27)) + '</td><td class="small">' + esc(m.entrega || '') + '</td><td class="n">' + esc(m.veces) + '</td><td class="small">' + esc(m.folio || '') + (m.fecha ? '<div class="muted">' + esc(App.fmtDia(m.fecha)) + '</div>' : '') + '</td>' + (accion ? '<td>' + accion(m) + '</td>' : '') + '</tr>';
  }
  function resultadosBase() {
    if (!S.mat) return S.datos.materiales === 'cargando' ? '<p class="muted">Cargando la base de precios…</p>' : '';
    var R = App.buscarMat(S.baseQ, S.baseCat, 100);
    return '<p class="small muted" style="margin:6px 0">' + (S.baseQ ? R.length + (R.length === 100 ? '+' : '') + ' resultado(s).' : 'Mostrando los primeros 100 de ' + S.mat.filas.length + ' renglones. Escribe para buscar.') + ' Precios unitarios en MXN sin IVA.</p>' +
      '<div class="tw"><table aria-label="Base de precios"><thead><tr><th>ID</th><th>Descripción</th><th>Proveedor</th><th class="n">Precio 2026</th><th class="n">2027 proyectado</th><th>Entrega</th><th class="n">Veces cotizado</th><th>Última referencia</th></tr></thead><tbody>' +
      (R.length ? R.map(function (m) { return filaBase(m); }).join('') : '<tr><td colspan="8" class="muted">Sin resultados.</td></tr>') + '</tbody></table></div>';
  }
  function refrescarBase() { var b = App.$('#base-res'); if (b) b.innerHTML = resultadosBase(); }
  ui.viewBase = function () {
    var cats = S.mat ? S.mat.categorias : [];
    return '<div class="page-head"><div class="grow"><h1>Base de precios</h1><p>Materiales cotizados en 2026 con su proveedor, tiempo de entrega y precio. Al agregar un material a un levantamiento se busca aquí.</p></div></div>' +
      avisoDatos('materiales') +
      '<div class="card"><div class="form-grid"><label class="f"><span>Buscar</span><input type="search" id="base-q" value="' + esc(S.baseQ) + '" placeholder="Descripción, número de parte, marca o proveedor" autocomplete="off"></label>' +
      '<label class="f"><span>Categoría</span><select id="base-cat">' + opt('', 'Todas') + cats.map(function (c, i) { return opt(String(i), c, String(i) === String(S.baseCat)); }).join('') + '</select></label></div>' +
      '<p class="small muted" style="margin-top:6px">Aumento proyectado 2027: <b>' + pctTxt(S.cfg.aumento2027) + '</b>. Precio que se usa al cotizar: <b>' + (Number(S.cfg.anioPrecio) === 2027 ? '2027 proyectado' : '2026') + '</b>. Se cambian en Configuración.</p></div>' +
      '<div id="base-res" style="margin-top:12px">' + resultadosBase() + '</div>';
  };
  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (t.id === 'base-q') { S.baseQ = t.value; refrescarBase(); }
    else if (t.id === 'cli-q') { S.cliQ = t.value; ui.refrescarClientes(); }
    else if (t.id === 'mat-q') pintarPicker(t.value);
  });

  /* ============================================================ selector de material de la base */
  var picker = { lista: [], sel: null, modo: 'agregar', partida: null };
  function seccionDeCat(c) { return c === 1 ? 'mecanica' : (c === 0 ? 'controles' : 'automatizacion'); }
  function pintarPicker(q) {
    var box = App.$('#mat-res'); if (!box) return;
    picker.lista = q && q.trim() ? App.buscarMat(q, '', 30) : (picker.sugeridos || []);
    box.innerHTML = picker.lista.length ? picker.lista.map(function (m, i) {
      return '<button type="button" class="pick' + (picker.sel === m ? ' on' : '') + '" data-act="pickMat" data-i="' + i + '"><b>' + esc(m.descripcion) + '</b><span class="small muted">' + esc([m.modelo, m.marca, m.proveedor].filter(Boolean).join(' · ')) + '</span><span class="n mono">' + esc(money(App.precioMat(m))) + '</span></button>';
    }).join('') : '<p class="muted small" style="padding:8px">' + (S.mat ? (q ? 'Sin resultados. Prueba con otra palabra o el número de parte.' : 'Escribe para buscar en la base de precios.') : 'La base de precios no está cargada.') + '</p>';
  }
  function resumenSel() {
    var m = picker.sel, b = App.$('#mat-sel'); if (!b) return;
    if (!m) { b.innerHTML = '<span class="muted small">Ningún material elegido.</span>'; return; }
    var ops = App.opcionesMat(m.id);
    b.innerHTML = '<div><b>' + esc(m.descripcion) + '</b><div class="small muted">' + esc([m.id, m.modelo, m.marca].filter(Boolean).join(' · ')) + '</div></div>' +
      (ops.length > 1 ? '<label class="f" style="margin-top:6px"><span>Proveedor (' + ops.length + ' opciones)</span><select id="mat-prov">' + ops.map(function (o, i) { return opt(String(i), o.proveedor + ' · ' + money(App.precioMat(o)) + (o.entrega ? ' · ' + o.entrega : ''), o === m); }).join('') + '</select></label>'
        : '<p class="small" style="margin-top:6px">Proveedor: <b>' + esc(m.proveedor) + '</b> · Precio: <b>' + esc(money(App.precioMat(m))) + '</b>' + (m.entrega ? ' · Entrega: ' + esc(m.entrega) : '') + '</p>');
    var ps = App.$('#mat-prov'); if (ps) ps.addEventListener('change', function () { picker.sel = ops[Number(ps.value)]; });
    var sec = App.$('#mat-sec'); if (sec && picker.modo === 'agregar') sec.value = seccionDeCat(m.categoria);
  }
  A.pickMat = function (el) { picker.sel = picker.lista[Number(el.dataset.i)]; pintarPicker((App.$('#mat-q') || {}).value || ''); resumenSel(); };
  function baseDeSel() {
    var m = picker.sel;
    return { refId: m.id, descripcion: m.descripcion, modelo: m.modelo, marca: m.marca, proveedor: m.proveedor, entrega: m.entrega, precio: App.precioMat(m) };
  }
  ui.modalAgregarMat = function () {
    picker.sel = null; picker.modo = 'agregar'; picker.sugeridos = [];
    var secs = D.DISCIPLINAS.map(function (d) { return opt(d, nombreSec(d)); }).join('');
    ui.modal({ title: 'Agregar material', ok: 'Agregar', wide: true, html:
      '<div id="mat-buscar"><label class="f"><span>Buscar en la base de precios</span><input type="search" id="mat-q" placeholder="Descripción, número de parte, marca o proveedor" autocomplete="off"></label>' +
      '<div class="picklist" id="mat-res" role="listbox" aria-label="Resultados"></div><div class="card" id="mat-sel" style="margin-top:8px"></div></div>' +
      '<label class="f chk" style="margin-top:8px"><input type="checkbox" id="m-manual" name="manual"> <span>El material no está en la base: lo escribo a mano</span></label>' +
      '<div class="form-grid" id="m-manual-box" hidden>' + '<label class="f full"><span>Descripción</span><input type="text" name="descripcion"></label>' +
      '<label class="f"><span>Modelo / No. parte</span><input type="text" name="modelo"></label><label class="f"><span>Marca</span><input type="text" name="marca"></label>' +
      '<label class="f"><span>Proveedor</span><input type="text" name="proveedor"></label><label class="f"><span>Precio unitario (MXN)</span><input type="number" name="precio" min="0" step="any" value="0"><span class="hint">En 0 queda como dato faltante para Gerencia.</span></label>' +
      '<label class="f"><span>Tiempo de entrega</span><input type="text" name="entrega"></label></div>' +
      '<div class="form-grid" style="margin-top:8px"><label class="f"><span>Disciplina</span><select name="seccion" id="mat-sec">' + secs + '</select></label>' +
      '<label class="f"><span>Cantidad</span><input type="number" name="cantidad" min="0" step="any" value="1"></label><label class="f"><span>Unidad</span><input type="text" name="unidad" value="pza"></label>' +
      '<label class="f chk"><input type="checkbox" name="iva"> <span>Agregar IVA (× 1.16)</span></label>' +
      '<label class="f full"><span>Nota o motivo</span><input type="text" name="motivo"></label></div>',
      onOpen: function () { pintarPicker(''); resumenSel(); },
      onSubmit: function (fd) {
        var manual = !!fd.get('manual'), d = { seccion: fd.get('seccion'), cantidad: fd.get('cantidad'), unidad: String(fd.get('unidad') || 'pza').trim() || 'pza', iva: !!fd.get('iva'), motivo: fd.get('motivo') };
        if (!manual) { if (!picker.sel) return 'Elige un material de la lista o marca que lo escribes a mano.'; d.base = baseDeSel(); }
        else {
          var precio = Number(fd.get('precio')), desc = String(fd.get('descripcion') || '').trim();
          if (desc.length < 3) return 'Escribe la descripción del material.';
          if (!isFinite(precio) || precio < 0) return 'Escribe un precio válido.';
          if (precio > 0) d.base = { refId: null, descripcion: desc, modelo: fd.get('modelo'), marca: fd.get('marca'), proveedor: fd.get('proveedor'), entrega: fd.get('entrega'), precio: precio };
          else { d.descripcion = desc; d.codigo = null; }
        }
        return ui.mutar(function (l) { return E.agregarPartida(l, 'materiales', d, S.cfg, actor(), App.now()); }).then(function (r) { if (!r.ok) return r.error; App.toast('Material agregado. Queda por confirmar.', 'ok'); });
      } });
  };
  /* Cambiar una partida (por ejemplo, una genérica de la propuesta) por un material real de la base. */
  A.matBase = function (el) {
    var lev = cur(), p = lev && lev.partidas.materiales.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!p) return;
    var pe = E.puede(S.role, 'editar', { seccion: p.seccion }); if (!pe.ok) return App.toast(pe.msg, 'error');
    picker.sel = null; picker.modo = 'cambiar'; picker.sugeridos = App.sugerirMat(p.descripcion + ' ' + (p.modelo || ''), 12);
    ui.modal({ title: 'Elegir material de la base', ok: 'Usar este material', wide: true, html:
      '<p class="small muted">Partida actual: <b>' + esc(p.descripcion) + '</b> · ' + esc(money(p.precio)) + '. Abajo están los materiales de la base más parecidos; también puedes buscar.</p>' +
      '<div id="mat-buscar"><label class="f"><span>Buscar en la base de precios</span><input type="search" id="mat-q" placeholder="Descripción, número de parte, marca o proveedor" autocomplete="off"></label>' +
      '<div class="picklist" id="mat-res" role="listbox" aria-label="Resultados"></div><div class="card" id="mat-sel" style="margin-top:8px"></div></div>',
      onOpen: function () { pintarPicker(''); resumenSel(); },
      onSubmit: function () {
        if (!picker.sel) return 'Elige un material de la lista.';
        var b = baseDeSel();
        return ui.mutar(function (l) { return E.editarPartida(l, 'materiales', p.id, { base: b }, S.cfg, actor(), App.now()); }).then(function (r) { if (!r.ok) return r.error; App.toast('Partida actualizada con la base de precios. Queda por confirmar.', 'ok'); });
      } });
  };
  A.ivaMat = function (el) {
    var lev = cur(), p = lev && lev.partidas.materiales.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!p) return;
    ui.mutarT(function (l) { return E.editarPartida(l, 'materiales', p.id, { iva: !p.iva }, S.cfg, actor(), App.now()); }, p.iva ? 'Se quitó el IVA de la partida.' : 'Se agregó IVA (× 1.16) a la partida.');
  };
  A.ivaTodos = function (el) {
    var lev = cur(); if (!lev) return; var on = el.dataset.on === '1';
    var ids = lev.partidas.materiales.filter(function (m) { return !!m.iva !== on && E.puede(S.role, 'editar', { seccion: m.seccion }).ok; }).map(function (m) { return m.id; });
    if (!ids.length) return App.toast('No hay partidas que cambiar en tus secciones.');
    ui.mutarT(function (l) { var ch = false; ids.forEach(function (id) { var r = E.editarPartida(l, 'materiales', id, { iva: on }, S.cfg, actor(), App.now()); ch = ch || r.changed; }); return { changed: ch }; }, on ? 'IVA agregado a ' + ids.length + ' partida(s).' : 'IVA quitado de ' + ids.length + ' partida(s).');
  };

  /* ============================================================ mano de obra y viáticos */
  function selManoObra(sel) {
    return (S.cfg.manoObra || []).map(function (m) { return opt(m.id, m.concepto + ' · ' + (m.unidad === 'libre' ? 'monto libre' : money(m.monto) + ' por ' + UNI1[m.unidad]), m.id === sel); }).join('');
  }
  function ajustarHoras() {
    var s = App.$('#h-tarifa'); if (!s) return;
    var m = E.manoObraDe(S.cfg, s.value) || {}, l = App.$('#h-cant-l'), mt = App.$('#h-monto');
    if (l) l.textContent = m.unidad === 'dia' ? 'Días' : (m.unidad === 'libre' ? 'Cantidad' : 'Horas');
    if (mt) mt.hidden = m.unidad !== 'libre';
  }
  function formHoras(p) {
    p = p || {};
    return '<div class="form-grid">' + (p.id ? '' : '<label class="f"><span>Disciplina</span><select name="seccion">' + D.DISCIPLINAS.map(function (d) { return opt(d, nombreSec(d)); }).join('') + '</select></label>') +
      '<label class="f full"><span>Actividad</span><input type="text" name="concepto" value="' + esc(p.concepto || '') + '" placeholder="Ejemplo: instalación de tablero"></label>' +
      '<label class="f full"><span>Personal</span><select name="tarifaId" id="h-tarifa">' + selManoObra(p.tarifaId || (S.cfg.manoObra[0] || {}).id) + '</select></label>' +
      '<label class="f"><span>Cant. personal</span><input type="number" name="personas" min="1" step="1" value="' + esc(p.personas || 1) + '"></label>' +
      '<label class="f"><span id="h-cant-l">Días</span><input type="number" name="horas" min="0" step="any" value="' + esc(p.horas || 1) + '"></label>' +
      '<label class="f" id="h-monto"><span>Monto del servicio (MXN)</span><input type="number" name="tarifa" min="0" step="any" value="' + esc(p.tarifa || 0) + '"></label></div>';
  }
  ui.modalAgregarHoras = function () {
    ui.modal({ title: 'Agregar mano de obra', ok: 'Agregar', html: formHoras(), onOpen: ajustarHoras, onSubmit: function (fd) {
      var d = { seccion: fd.get('seccion'), concepto: fd.get('concepto'), tarifaId: fd.get('tarifaId'), personas: fd.get('personas'), horas: fd.get('horas'), tarifa: fd.get('tarifa') };
      return ui.mutar(function (l) { return E.agregarPartida(l, 'horas', d, S.cfg, actor(), App.now()); }).then(function (r) { if (!r.ok) return r.error; App.toast('Mano de obra agregada. Queda por confirmar.', 'ok'); });
    } });
  };
  ui.modalEditarHoras = function (p) {
    ui.modal({ title: 'Editar mano de obra', ok: 'Guardar cambios', html: formHoras(p) + '<p class="small muted" style="margin-top:8px">Al guardar, la partida y su sección vuelven a quedar por confirmar.</p>', onOpen: ajustarHoras, onSubmit: function (fd) {
      var c = { concepto: fd.get('concepto'), tarifaId: fd.get('tarifaId'), personas: fd.get('personas'), horas: fd.get('horas') };
      var m = E.manoObraDe(S.cfg, c.tarifaId); if (m && m.unidad === 'libre') c.tarifa = fd.get('tarifa');
      return ui.mutar(function (l) { return E.editarPartida(l, 'horas', p.id, c, S.cfg, actor(), App.now()); }).then(function (r) { if (!r.ok) return r.error; App.toast(r.sin ? 'Sin cambios.' : 'Partida editada. Confírmala para dejar constancia.', r.sin ? '' : 'ok'); });
    } });
  };
  function listaViaticos() {
    return [['Viáticos', S.cfg.viaticosLista || []], ['Transporte', S.cfg.transporteLista || []]];
  }
  function ajustarViatico() {
    var s = App.$('#v-concepto'); if (!s) return;
    var v = null; listaViaticos().forEach(function (g) { g[1].forEach(function (x) { if (g[0] + ':' + x.id === s.value) v = x; }); });
    var c = App.$('#v-txt'), t = App.$('#v-tarifa'), u = App.$('#v-unidad');
    if (v) { if (c) c.value = v.concepto; if (t) t.value = v.monto; if (u) u.value = v.unidad; }
  }
  ui.modalAgregarVia = function () {
    ui.modal({ title: 'Agregar viático o transporte', ok: 'Agregar', html: '<div class="form-grid"><label class="f full"><span>Tipo</span><select id="v-concepto">' + opt('', 'Otro (lo escribo a mano)') +
      listaViaticos().map(function (g) { return '<optgroup label="' + esc(g[0]) + '">' + g[1].map(function (x) { return opt(g[0] + ':' + x.id, x.concepto + (x.monto ? ' · ' + money(x.monto) + ' por ' + x.unidad.replace('persona-', 'persona por ') : '')); }).join('') + '</optgroup>'; }).join('') + '</select></label>' +
      '<label class="f full"><span>Concepto</span><input type="text" name="concepto" id="v-txt"></label>' +
      '<label class="f"><span>Cantidad</span><input type="number" name="cantidad" min="0" step="any" value="1"><span class="hint">Personas × días, noches, kilómetros o viajes.</span></label>' +
      '<label class="f"><span>Tarifa (MXN)</span><input type="number" name="tarifa" id="v-tarifa" min="0" step="any" value="0"></label>' +
      '<label class="f"><span>Unidad</span><input type="text" name="unidad" id="v-unidad" value="pza"></label>' +
      '<label class="f full"><span>Supuesto</span><input type="text" name="supuesto" placeholder="Ejemplo: 2 personas por 3 días"></label></div>', onSubmit: function (fd) {
      var d = { concepto: fd.get('concepto'), cantidad: fd.get('cantidad'), tarifa: fd.get('tarifa'), unidad: fd.get('unidad'), supuesto: fd.get('supuesto') };
      return ui.mutar(function (l) { return E.agregarPartida(l, 'viaticos', d, S.cfg, actor(), App.now()); }).then(function (r) { if (!r.ok) return r.error; App.toast('Agregado. Queda por confirmar.', 'ok'); });
    } });
  };

  /* ============================================================ pestaña Precio */
  var FUENTE = { general: 'Configuración general', empresa: 'Valor de la empresa', cotizacion: 'Cambiado en esta cotización' };
  ui.tabPrecio = function (lev) {
    var emp = App.empresaDe(lev), T = E.totales(lev), c = lev.cotizacion, vig = c && !c.obsoleta && c.precio;
    var pp = E.parametrosPrecio(lev, S.cfg, emp), vals = vig ? c.precio.valores : pp.valores, PV = vig ? c.precio : E.precioVenta(T.total, vals);
    var pm = E.puede(S.role, 'margen'), dis = vig || !pm.ok;
    var campo = function (k) {
      var ch = !vig && pp.cambio[k];
      return '<div class="row nowrap pct"><input type="number" name="' + k + '" min="0" max="99.99" step="any" value="' + esc(vals[k]) + '" aria-label="Porcentaje de ' + k + '"' + (dis ? ' disabled' : '') + '><span>%</span>' +
        (ch ? btn('resetPct', '', { cls: 'sm ghost', icon: 'refresh', data: { k: k }, aria: 'Regresar al valor por defecto', title: 'Regresar a ' + pctTxt(pp.defecto[k]) }) : '') + '</div>' +
        '<div class="small muted">' + (vig ? 'Guardado en la cotización' : esc(FUENTE[pp.fuente[k]])) + (ch ? ' · ' + esc(ui.rolCorto(ch.por)) + ', ' + esc(App.fmtFecha(ch.en)) : '') + '</div>';
    };
    var filas = '<tr><td><b>Costo directo</b><div class="small muted">Materiales ' + esc(money(T.materiales)) + ' + mano de obra ' + esc(money(T.horas)) + ' + viáticos y transporte ' + esc(money(T.viaticos)) + '</div></td><td></td><td class="n"></td><td class="n"><b>' + esc(money(PV.costo)) + '</b></td></tr>' +
      PV.pasos.map(function (x) { return '<tr><td>+ ' + esc(x.label) + (x.id === 'colchon' ? '<div class="small muted">Sube el precio para poder conceder un descuento después.</div>' : '') + '</td><td>' + campo(x.id) + '</td><td class="n">' + esc(money(x.monto)) + '</td><td class="n">' + esc(money(x.suma)) + '</td></tr>'; }).join('') +
      '<tr class="sec"><td><b>Subtotal (precio de venta)</b></td><td></td><td></td><td class="n"><b>' + esc(money(PV.subtotal)) + '</b></td></tr>' +
      '<tr><td>− Descuento al cliente<div class="small muted">Se resta al final, como en la hoja COTIZACIÓN.</div></td><td>' + campo('descuento') + '</td><td class="n">' + (PV.descuento ? '−' + esc(money(PV.descuento)) : esc(money(0))) + '</td><td class="n"></td></tr>';
    var iva = E.round2(PV.total * (S.cfg.iva || 0.16));
    return (vig ? '<div class="banner">' + ico('lock') + '<span>La cotización <b class="mono">' + esc(c.folio) + '</b> se generó con estos porcentajes. Para cambiarlos, Gerencia debe reabrir la revisión.</span></div><div style="height:10px"></div>' :
        (!pm.ok ? '<div class="banner warn">' + ico('lock') + '<span>' + esc(pm.msg) + '</span></div><div style="height:10px"></div>' : '')) +
      '<div class="grid g4" style="margin-bottom:14px"><div class="card kpi"><div class="v">' + esc(money(PV.costo)) + '</div><div class="l">Costo directo</div></div><div class="card kpi"><div class="v">' + esc(money(PV.total)) + '</div><div class="l">Precio de venta (más IVA)</div></div>' +
      '<div class="card kpi"><div class="v">' + esc(money(PV.utilidad)) + '</div><div class="l">Utilidad sobre el costo</div></div><div class="card kpi"><div class="v">' + pctTxt(PV.margenPct) + '</div><div class="l">Margen real sobre el precio</div></div></div>' +
      '<form data-form="precio" class="card" novalidate><div class="row" style="justify-content:space-between;margin-bottom:8px"><div><h2>Cálculo del precio de venta</h2><p class="small muted">Cliente: <b>' + esc(lev.cliente) + '</b>' + (emp ? (emp.clave ? ' (' + esc(emp.clave) + ')' : '') + ' · marketing ' + pctTxt(emp.marketing) + ', colchón ' + pctTxt(emp.colchon) : ' · sin porcentajes de empresa') + '. Cada porcentaje se aplica sobre la suma anterior y se redondea hacia arriba a pesos.</p></div></div>' +
      '<div class="tw"><table aria-label="Cálculo del precio"><thead><tr><th>Concepto</th><th>%</th><th class="n">Monto</th><th class="n">Suma</th></tr></thead><tbody>' + filas + '</tbody>' +
      '<tfoot><tr><td colspan="3"><b>Total (más IVA)</b></td><td class="n"><b>' + esc(money(PV.total)) + '</b></td></tr><tr><td colspan="3" class="muted">IVA ' + Math.round((S.cfg.iva || 0.16) * 100) + ' % (informativo)</td><td class="n muted">' + esc(money(iva)) + '</td></tr><tr><td colspan="3" class="muted">Total con IVA</td><td class="n muted">' + esc(money(PV.total + iva)) + '</td></tr></tfoot></table></div>' +
      (dis ? '' : '<p class="err" id="precio-err" role="alert"></p><div class="row"><button type="submit" class="btn primary">' + ico('check') + '<span>Guardar porcentajes</span></button><span class="small muted">Solo aplican a esta cotización. Los valores generales se cambian en Configuración y los de cada empresa en Clientes.</span></div>') + '</form>';
  };
  F.precio = function (form) {
    var lev = cur(); if (!lev) return;
    var fd = new FormData(form), pp = E.parametrosPrecio(lev, S.cfg, App.empresaDe(lev)), cambios = {};
    ['ganancia', 'riesgo', 'colchon', 'marketing', 'descuento'].forEach(function (k) {
      var v = fd.get(k); if (v == null) return;
      var n = Number(v);
      if (v === '' || n !== Number(pp.valores[k])) cambios[k] = v === '' ? null : n;
    });
    if (!Object.keys(cambios).length) return App.toast('Sin cambios.');
    ui.mutar(function (l) { return E.editarPrecio(l, cambios, actor(), App.now()); }).then(function (r) {
      if (!r.ok) { var e = App.$('#precio-err'); if (e) e.textContent = r.error; else App.toast(r.error, 'error'); return; }
      App.toast('Porcentajes guardados para esta cotización.', 'ok');
    });
  };
  A.resetPct = function (el) {
    var k = el.dataset.k, c = {}; c[k] = null;
    ui.mutarT(function (l) { return E.editarPrecio(l, c, actor(), App.now()); }, 'Se regresó al valor por defecto.');
  };

  /* ============================================================ configuración: márgenes y tarifas */
  ui.configTarifas = function (dis) {
    var c = S.cfg, d = dis ? ' disabled' : '';
    var num = function (name, val, label) { return '<input type="number" name="' + name + '" value="' + esc(val) + '" min="0" step="any" style="width:130px;text-align:right"' + d + ' aria-label="' + esc(label) + '">'; };
    var tabla = function (pref, arr, titulo) {
      return '<h3 style="margin:14px 0 6px">' + esc(titulo) + '</h3><div class="tw"><table><thead><tr><th>Concepto</th><th>Unidad</th><th class="n">Monto (MXN)</th></tr></thead><tbody>' +
        arr.map(function (x, i) { return '<tr><td>' + esc(x.concepto) + '</td><td>' + esc(UNI[x.unidad] || x.unidad) + '</td><td class="n">' + num(pref + i, x.monto, x.concepto) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    };
    return '<section class="card"><h2>Precio de venta: porcentajes generales</h2><p class="muted small" style="margin-bottom:8px">Se aplican a todas las cotizaciones. El marketing y el colchón para descuento se definen por empresa en Clientes. En cada cotización se pueden cambiar en la pestaña Precio.</p><div class="form-grid">' +
      '<label class="f"><span>Ganancia (%)</span>' + num('m_ganancia', (c.margenes || {}).ganancia, 'Ganancia') + '</label><label class="f"><span>Factor de riesgo (%)</span>' + num('m_riesgo', (c.margenes || {}).riesgo, 'Factor de riesgo') + '</label></div></section>' +
      '<section class="card"><h2>Base de precios</h2><div class="form-grid"><label class="f"><span>Precio que se usa al agregar materiales</span><select name="anioPrecio"' + d + '>' + opt('2026', 'Precio 2026 (más alto del proveedor)', Number(c.anioPrecio) !== 2027) + opt('2027', 'Precio 2027 proyectado', Number(c.anioPrecio) === 2027) + '</select></label>' +
      '<label class="f"><span>Aumento proyectado 2027 (%)</span>' + num('aumento2027', c.aumento2027, 'Aumento 2027') + '<span class="hint">Se aplica a los materiales sin % específico.</span></label></div></section>' +
      '<section class="card"><h2>Mano de obra, viáticos y transporte</h2>' + tabla('mo_', c.manoObra || [], 'Mano de obra') + tabla('vl_', c.viaticosLista || [], 'Viáticos') + tabla('tr_', c.transporteLista || [], 'Transporte') + '</section>';
  };
  /* Lee los campos de tarifas del formulario de configuración. Devuelve la lista de campos con error. */
  ui.leerTarifas = function (f, c) {
    var bad = [], N = function (k) { var v = Number(f[k]); if (f[k] === '' || f[k] == null || !isFinite(v) || v < 0) { bad.push(k); return 0; } return v; };
    c.margenes = { ganancia: N('m_ganancia'), riesgo: N('m_riesgo') };
    if (c.margenes.ganancia >= 100 || c.margenes.riesgo >= 100) bad.push('margen');
    c.aumento2027 = N('aumento2027'); c.anioPrecio = Number(f.anioPrecio) === 2027 ? 2027 : 2026;
    [['mo_', 'manoObra'], ['vl_', 'viaticosLista'], ['tr_', 'transporteLista']].forEach(function (x) {
      c[x[1]] = (c[x[1]] || []).map(function (it, i) { return Object.assign({}, it, { monto: N(x[0] + i) }); });
    });
    return bad;
  };
})();
