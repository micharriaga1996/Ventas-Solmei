/* Formatos de Solmei: propuesta en Word (FORMATO DE PROPUESTA) y Excel LM y COT.
   Llenan las plantillas de datos/plantillas (que genera herramientas/plantillas.py) sin tocar su diseño:
   se edita el XML de cada archivo con JSZip (vendor/jszip.min.js, cargado solo al descargar). */
(function () {
  'use strict';
  var App = window.App, E = window.Engine, D = window.SOLMEI_DATA, S = App.S;
  var RUTA = 'datos/plantillas/';

  var zipLib = null;
  function cargarZip() {
    if (window.JSZip) return Promise.resolve(window.JSZip);
    if (zipLib) return zipLib;
    zipLib = new Promise(function (ok, ko) {
      var sc = document.createElement('script'); sc.src = 'vendor/jszip.min.js';
      sc.onload = function () { window.JSZip ? ok(window.JSZip) : ko(new Error('JSZip no cargó')); };
      sc.onerror = function () { zipLib = null; ko(new Error('No se pudo cargar el generador de archivos')); };
      document.head.appendChild(sc);
    });
    return zipLib;
  }
  function plantilla(nombre) {
    return Promise.all([cargarZip(), fetch(RUTA + nombre).then(function (r) {
      if (!r.ok) throw new Error('No está la plantilla ' + nombre + ' en la app.');
      return r.arrayBuffer();
    })]).then(function (r) { return r[0].loadAsync(r[1]); });
  }
  function xml(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function dinero(n) { return (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function fechaSolmei(iso) {
    var d = new Date(iso), m = d.toLocaleDateString('es-MX', { month: 'long' });
    return d.getDate() + ' de ' + m.charAt(0).toUpperCase() + m.slice(1) + ' del ' + d.getFullYear() + '.';
  }
  function frases(t) { return String(t || '').split(/\.\s+(?=[A-ZÁÉÍÓÚÑ])/).map(function (x) { x = x.trim(); return x && !/\.$/.test(x) ? x + '.' : x; }).filter(Boolean); }
  function semanasDe(lev, d) {
    var c = lev.cotizacion && lev.cotizacion.condiciones;
    if (c && c.tiempoEntregaSemanas) return c.tiempoEntregaSemanas;
    var t = d.condiciones[1] ? parseInt(d.condiciones[1][1], 10) : 0;
    return t || '';
  }

  /* Número a letras para la leyenda del importe (hasta millones). */
  function letras(n) {
    var U = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIÚN', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
    var DEC = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
    var CEN = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];
    function c999(x) {
      if (x === 0) return ''; if (x === 100) return 'CIEN';
      var c = Math.floor(x / 100), r = x % 100, t = CEN[c];
      if (r) t += (t ? ' ' : '') + (r < 30 ? U[r] : DEC[Math.floor(r / 10)] + (r % 10 ? ' Y ' + U[r % 10] : ''));
      return t;
    }
    var e = Math.floor(n), cent = Math.round((n - e) * 100), mill = Math.floor(e / 1e6), mil = Math.floor((e % 1e6) / 1000), res = e % 1000, out = [];
    if (mill) out.push(mill === 1 ? 'UN MILLÓN' : c999(mill) + ' MILLONES');
    if (mil) out.push(mil === 1 ? 'MIL' : c999(mil) + ' MIL');
    if (res) out.push(c999(res));
    var t = out.join(' ') || 'CERO';
    return t + (mill && !mil && !res ? ' DE' : '') + ' PESOS ' + (cent < 10 ? '0' : '') + cent + '/100 M.N.';
  }
  App.numeroALetras = letras;

  /* ------------------------------------------------------------------ datos comunes */
  function datos(lev) {
    var emp = App.empresaDe(lev), d = E.cotizacionDoc(lev, S.cfg, null, emp), pv = E.precioDe(lev, S.cfg, emp);
    var at = lev.atendio || {};
    return { lev: lev, emp: emp, doc: d, pv: pv, at: at, fecha: d.fecha, folio: lev.cotizacion ? lev.cotizacion.folio : (lev.numero || 'BORRADOR') };
  }

  /* ------------------------------------------------------------------ Word */
  function listaParrafos(docXml, clave, items) {
    var marca = '«L:' + clave + '»', i = docXml.indexOf(marca);
    if (i < 0) return docXml;
    var a = docXml.lastIndexOf('<w:p ', i), a2 = docXml.lastIndexOf('<w:p>', i); a = Math.max(a, a2);
    var b = docXml.indexOf('</w:p>', i) + 6, p = docXml.slice(a, b);
    var nuevos = items.map(function (t) { return p.replace(marca, xml(t)); }).join('');
    return docXml.slice(0, a) + nuevos + docXml.slice(b);
  }
  App.propuestaWord = function (lev) {
    var x = datos(lev), d = x.doc, sem = semanasDe(lev, d);
    var cond = lev.cotizacion ? lev.cotizacion.condiciones : S.cfg.condiciones;
    var diasSitio = 0; lev.partidas.personal.forEach(function (p) { diasSitio = Math.max(diasSitio, Number(p.dias) || 0); });
    var consid = [d.descripcion].concat(d.supuestos).filter(Boolean);
    var alcance = []; d.alcance.forEach(function (s) { s.items.forEach(function (i) { alcance.push(i); }); });
    var seg = frases(d.seguridad).concat([d.viaticosTexto]);
    var mats = d.materiales.map(function (m) { return m.cantidad + ' ' + m.unidad + ' ' + m.descripcion + ([m.marca, m.modelo].filter(Boolean).length ? ' (' + [m.marca, m.modelo].filter(Boolean).join(' ') + ')' : '') + '.'; });
    var pago = String(cond.formaPago || '').split(/\s+y\s+(?=\d)/).map(function (t) { t = t.trim().replace(/\.$/, ''); return t.charAt(0).toUpperCase() + t.slice(1) + '.'; });
    var entrega = [];
    if (diasSitio) { var semSitio = Math.max(1, Math.ceil(diasSitio / 5)); entrega.push(Math.max(1, sem - semSitio) + ' semana(s) para adquisición de materiales, fabricación y programación.'); entrega.push(diasSitio + ' día(s) de instalación y puesta en marcha en planta.'); }
    else entrega.push(sem + ' semana(s) para adquisición de materiales, fabricación y entrega.');
    var V = {
      TITULO: String(lev.titulo || '').toUpperCase(), SUBTITULO: String(lev.titulo || '').toUpperCase(),
      EMPRESA: x.emp ? x.emp.nombre : lev.cliente, DIRECCION: lev.planta || '', ATENCION: lev.contacto || '', EMAIL: lev.correo || '',
      FECHA: fechaSolmei(x.fecha), FOLIO: x.folio,
      TOTAL: dinero(d.costo.total), POLIZA: dinero(d.costo.poliza), TOTALPROP: dinero(d.costo.totalPropuesta),
      SEMANAS: String(sem), VIGENCIA: String(cond.vigenciaDias || 30), GARANTIA: String(cond.garantiaMeses || 6),
      ING_NOMBRE: x.at.nombre || 'Ing. Ana Karen Torres Pérez', ING_EMAIL: x.at.email || 'karen.torres@solmeiautomation.com', ING_CEL: x.at.celular || ''
    };
    return plantilla('propuesta-solmei.docx').then(function (zip) {
      return zip.file('word/document.xml').async('string').then(function (s) {
        s = listaParrafos(s, 'consideraciones', consid);
        s = listaParrafos(s, 'alcance', alcance.length ? alcance : ['Por definir en la revisión de ingeniería.']);
        s = listaParrafos(s, 'seguridad', seg);
        s = listaParrafos(s, 'materiales', mats.length ? mats : ['No se consideran materiales.']);
        s = listaParrafos(s, 'documentacion', String(d.documentacion || '').split(/,\s+/).map(function (t) { t = t.trim().replace(/\.$/, ''); return t ? t.charAt(0).toUpperCase() + t.slice(1) + '.' : ''; }).filter(Boolean));
        s = listaParrafos(s, 'pago', pago);
        s = listaParrafos(s, 'entrega', entrega);
        s = s.replace(/«([A-Z_]+)»/g, function (m, k) { return V[k] != null ? xml(V[k]) : ''; });
        zip.file('word/document.xml', s);
        return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
      });
    });
  };

  /* ------------------------------------------------------------------ Excel LM y COT */
  function colN(c) { var n = 0; for (var i = 0; i < c.length; i++) n = n * 26 + c.charCodeAt(i) - 64; return n; }
  function partes(ref) { var m = /^([A-Z]+)(\d+)$/.exec(ref); return { c: m[1], r: Number(m[2]) }; }
  /* Escribe una celda en el XML de la hoja conservando su estilo. v: número, texto o null para vaciar. */
  function celda(s, ref, v) {
    var p = partes(ref), re = new RegExp('<c r="' + ref + '"([^>]*?)(/>|>[\\s\\S]*?</c>)');
    var m = re.exec(s), est = '';
    if (m) { var st = /\ss="(\d+)"/.exec(m[1]); est = st ? ' s="' + st[1] + '"' : ''; }
    var nueva = v == null || v === '' ? '<c r="' + ref + '"' + est + '/>'
      : typeof v === 'number' ? '<c r="' + ref + '"' + est + '><v>' + v + '</v></c>'
      : '<c r="' + ref + '"' + est + ' t="inlineStr"><is><t xml:space="preserve">' + xml(v) + '</t></is></c>';
    if (m) return s.slice(0, m.index) + nueva + s.slice(m.index + m[0].length);
    var rr = new RegExp('<row r="' + p.r + '"[^>]*?(/>|>[\\s\\S]*?</row>)'), rm = rr.exec(s);
    if (!rm) {
      var filas = /<sheetData>([\s\S]*?)<\/sheetData>|<sheetData\/>/.exec(s);
      var fila = '<row r="' + p.r + '">' + nueva + '</row>', pos = s.indexOf('</sheetData>');
      var sig = new RegExp('<row r="(\\d+)"', 'g'), mm;
      while ((mm = sig.exec(s))) { if (Number(mm[1]) > p.r) return s.slice(0, mm.index) + fila + s.slice(mm.index); }
      void filas; return s.slice(0, pos) + fila + s.slice(pos);
    }
    var row = rm[0];
    if (/\/>$/.test(row) && row.indexOf('</row>') < 0) row = row.replace(/\/>$/, '></row>');
    var cre = /<c r="([A-Z]+)\d+"/g, cm, ins = row.lastIndexOf('</row>');
    while ((cm = cre.exec(row))) { if (colN(cm[1]) > colN(p.c)) { ins = cm.index; break; } }
    row = row.slice(0, ins) + nueva + row.slice(ins);
    return s.slice(0, rm.index) + row + s.slice(rm.index + rm[0].length);
  }
  function hojas(zip) {
    return Promise.all([zip.file('xl/workbook.xml').async('string'), zip.file('xl/_rels/workbook.xml.rels').async('string')]).then(function (r) {
      var out = {}, re = /<sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/g, m;
      while ((m = re.exec(r[0]))) { var t = new RegExp('Id="' + m[2] + '"[^>]*Target="([^"]+)"').exec(r[1]) || new RegExp('Target="([^"]+)"[^>]*Id="' + m[2] + '"').exec(r[1]); if (t) out[m[1].replace(/&amp;/g, '&')] = 'xl/' + t[1].replace(/^\/?xl\//, ''); }
      return { mapa: out, wb: r[0] };
    });
  }
  function categoriaMat(p) {
    if (p.refId && S.mat) { var m = S.mat.filas.filter(function (f) { return f.id === p.refId; })[0]; if (m) return m.categoria === 1 ? 'mec' : 'ele'; }
    return p.seccion === 'mecanica' ? 'mec' : 'ele';
  }
  App.excelLmCot = function (lev) {
    var x = datos(lev), P = lev.partidas, pv = x.pv, avisos = [];
    var f = new Date(x.fecha), dd = ('0' + f.getDate()).slice(-2), mm = ('0' + (f.getMonth() + 1)).slice(-2), yy = String(f.getFullYear()).slice(-2);
    var sem = semanasDe(lev, x.doc);
    var pct = {}; (pv.pasos || []).forEach(function (s) { pct[s.id] = s.pct / 100; });
    return plantilla('lm-cot.xlsm').then(function (zip) {
      return hojas(zip).then(function (h) {
        var fC = h.mapa['COTIZACION'], fL = h.mapa['LM PARTIDA A'];
        if (!fC || !fL) throw new Error('La plantilla de Excel no tiene las hojas COTIZACION y LM PARTIDA A.');
        return Promise.all([zip.file(fC).async('string'), zip.file(fL).async('string')]).then(function (r) {
          var c = r[0], l = r[1], k;
          /* LM PARTIDA A: encabezado */
          var W = function (ref, v) { l = celda(l, ref, v); };
          W('C3', x.emp ? x.emp.nombre : lev.cliente); if (x.emp && x.emp.clave) W('F3', x.emp.clave); W('G3', dd); W('H3', mm); W('I3', yy); W('K1', 'A'); W('K2', 'N/A'); W('K3', x.folio);
          W('C4', lev.contacto || ''); W('C5', lev.correo || ''); W('C6', lev.departamento || '');
          W('H4', x.at.nombre || ''); W('H5', x.at.email || ''); W('H6', x.at.celular || '');
          W('C9', 1); W('D9', 'Servicio'); W('G9', lev.titulo); W('J9', sem ? sem + ' semanas' : '');
          /* materiales: eléctrico 15 a 26, mecánico 31 a 49 */
          var ele = [], mec = [];
          P.materiales.forEach(function (p) { (categoriaMat(p) === 'mec' ? mec : ele).push(p); });
          var filasE = []; for (k = 15; k <= 26; k++) filasE.push(k);
          var filasM = []; for (k = 31; k <= 49; k++) filasM.push(k);
          while (ele.length > filasE.length && mec.length < filasM.length) mec.push(ele.pop());
          while (mec.length > filasM.length && ele.length < filasE.length) ele.push(mec.pop());
          var sobran = ele.slice(filasE.length).concat(mec.slice(filasM.length));
          if (sobran.length) avisos.push(sobran.length + ' material(es) no cupieron en la hoja LM PARTIDA A: ' + sobran.map(function (p) { return p.descripcion; }).join(', ') + '.');
          var matFila = function (fila, p) {
            W('B' + fila, Number(p.cantidad) || 0); W('C' + fila, p.descripcion || ''); W('D' + fila, p.modelo || ''); W('E' + fila, p.marca || '');
            W('F' + fila, p.proveedor || ''); W('G' + fila, p.entrega || ''); W('H' + fila, Number(p.precio) || 0); W('I' + fila, null); W('J' + fila, p.iva ? 1.16 : 1);
          };
          ele.slice(0, filasE.length).forEach(function (p, i) { matFila(filasE[i], p); });
          mec.slice(0, filasM.length).forEach(function (p, i) { matFila(filasM[i], p); });
          /* mano de obra 54 a 62 */
          var grupos = {}, mo = [];
          P.horas.forEach(function (h) {
            if (!((Number(h.horas) || 0) > 0)) return;
            var key = (h.personal || h.concepto) + '|' + h.tarifa + '|' + (h.personas || 1), g = grupos[key];
            if (!g) { g = grupos[key] = { concepto: [], personal: h.personal || h.concepto, tarifa: Number(h.tarifa) || 0, personas: Number(h.personas) || 1, horas: 0 }; mo.push(g); }
            g.horas += Number(h.horas) || 0; if (h.concepto && g.concepto.indexOf(h.concepto) < 0) g.concepto.push(h.concepto);
          });
          mo.forEach(function (g) { g.concepto = g.concepto.join('; ').slice(0, 250); });
          if (mo.length > 9) avisos.push((mo.length - 9) + ' renglón(es) de mano de obra no cupieron en la hoja LM PARTIDA A.');
          mo.slice(0, 9).forEach(function (hh, i) {
            var fila = 54 + i;
            W('B' + fila, hh.concepto || hh.personal); W('E' + fila, hh.personal); W('G' + fila, hh.tarifa);
            W('H' + fila, hh.personas); W('I' + fila, Math.round(hh.horas * 100) / 100);
          });
          /* viáticos 67 a 69 y transporte 74 a 77 */
          var otros = 0;
          P.viaticos.forEach(function (v) {
            var cant = Number(v.cantidad) || 0, tar = Number(v.tarifa) || 0, cl = v.clave, u = v.unidad;
            if (u === 'km' || cl === 'km') { W('B74', 1); W('D74', cant); W('E74', tar); }
            else if (cl === 'local-1t') { W('I74', cant); W('J74', tar); }
            else if (cl === 'local-35t') { W('I75', cant); W('J75', tar); }
            else if (u === 'viaje' && cl === 'foraneo') { W('I76', cant); W('J76', tar); }
            else if (cl === 'comida-slp') { W('B67', 1); W('G67', cant); W('I67', tar); }
            else if (cl === 'foraneo') { W('B68', 1); W('G68', cant); W('I68', tar); }
            else if (cl === 'hotel') { W('B69', 1); W('G69', cant); W('I69', tar); }
            else otros += cant * tar;
          });
          if (otros) { W('I77', 1); W('J77', Math.round(otros * 100) / 100); }
          /* porcentajes del precio (los de la app, que ya consideran la empresa y los cambios) */
          W('H83', pct.ganancia || 0); W('H85', pct.riesgo || 0); W('H87', pct.colchon || 0); W('H89', pct.marketing || 0);

          /* COTIZACION */
          var C = function (ref, v) { c = celda(c, ref, v); };
          C('H2', 'N/A'); C('H3', x.folio);
          C('C7', x.emp ? x.emp.nombre : lev.cliente); C('G7', lev.contacto || ''); C('C8', lev.correo || ''); C('G8', lev.departamento || '');
          C('C10', x.at.nombre || ''); C('F10', x.at.email || ''); C('H10', x.at.celular || '');
          C('B15', 1); C('C15', 'Servicio'); C('F15', lev.titulo); C('G15', pv.subtotal); C('H15', pv.subtotal); C('I15', sem ? sem + ' semanas' : '');
          C('G34', (pv.descuentoPct || 0) / 100);
          C('A32', '(' + letras(pv.total) + ')');
          /* sin resultados guardados en las fórmulas: así cualquier programa las vuelve a calcular al abrir */
          var limpiar = function (t) { return t.replace(/(<c [^>]*?)\st="(?:e|str|b|n)"([^>]*>\s*<f)/g, '$1$2').replace(/(<f[^>]*\/>|<f[^>]*>[^<]*<\/f>)\s*<v>[^<]*<\/v>/g, '$1').replace(/(<f[^>]*\/>|<f[^>]*>[^<]*<\/f>)\s*<v xml:space="preserve">[^<]*<\/v>/g, '$1'); };
          c = limpiar(c); l = limpiar(l);
          zip.file(fC, c); zip.file(fL, l);
          /* que Excel recalcule al abrir; sin calcChain para que no marque error por las celdas cambiadas */
          var wb = h.wb.replace(/<calcPr([^>]*?)\/>/, function (m, a) { return '<calcPr' + a.replace(/\sfullCalcOnLoad="[^"]*"/, '') + ' fullCalcOnLoad="1"/>'; });
          zip.file('xl/workbook.xml', wb);
          if (zip.file('xl/calcChain.xml')) {
            zip.remove('xl/calcChain.xml');
            return Promise.all([zip.file('[Content_Types].xml').async('string'), zip.file('xl/_rels/workbook.xml.rels').async('string')]).then(function (t) {
              zip.file('[Content_Types].xml', t[0].replace(/<Override [^>]*PartName="\/xl\/calcChain.xml"[^>]*\/>/, ''));
              zip.file('xl/_rels/workbook.xml.rels', t[1].replace(/<Relationship [^>]*Target="calcChain.xml"[^>]*\/>/, ''));
            });
          }
        });
      }).then(function () { return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' }); })
        .then(function (data) { return { data: data, avisos: avisos }; });
    });
  };
})();
