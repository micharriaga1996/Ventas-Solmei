/* Motor de reglas de negocio: permisos, flujo de revisión, propuesta, totales, métricas y documentos.
   Son funciones puras sobre el objeto del levantamiento. La app las usa como "backend". */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data.js'));
  else root.Engine = factory(root.SOLMEI_DATA);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  var norm = function (s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var _n = 0;
  var uid = function (p) { return p + Date.now().toString(36).slice(-4) + (++_n).toString(36) + Math.random().toString(36).slice(2, 5); };
  var iso = function (ts) { return new Date(ts).toISOString(); };
  var round2 = function (n) { return Math.round((Number(n) || 0) * 100) / 100; };
  var money = function (n) { return '$' + round2(n).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var fail = function (code, msg) { var e = new Error(msg); e.code = code; throw e; };
  var DAY = 86400000;

  /* ---------------------------------------------------------------- permisos */
  var SECC_EDIT = {
    aplicaciones: [],
    controles: ['controles'],
    automatizacion: ['automatizacion', 'mecanica'],
    proyectos: ['proyectos'],
    gerencia: ['controles', 'automatizacion', 'mecanica', 'proyectos']
  };

  function puede(rol, accion, ctx) {
    ctx = ctx || {};
    var R = D.ROLES[rol];
    if (!R) return { ok: false, msg: 'Rol desconocido.' };
    var ok = { ok: true };
    var deny = function (m) { return { ok: false, msg: m }; };
    var enAlcance = SECC_EDIT[rol].indexOf(ctx.seccion) >= 0;
    var nombreSec = ctx.seccion && D.SECCIONES[ctx.seccion] ? D.SECCIONES[ctx.seccion].label : 'esa sección';
    var revisor = ctx.seccion && D.SECCIONES[ctx.seccion] ? D.ROLES[D.SECCIONES[ctx.seccion].revisor].corto : 'ingeniería';
    switch (accion) {
      case 'crear': case 'procesar': case 'cotizar': case 'enviar': case 'eliminar':
        var verbos = { crear: 'cargar levantamientos', procesar: 'generar la propuesta', cotizar: 'generar la cotización', enviar: 'registrar el envío al cliente', eliminar: 'eliminar levantamientos' };
        return (rol === 'aplicaciones' || rol === 'gerencia') ? ok : deny('Tu rol (' + R.label + ') no puede ' + verbos[accion] + '. Pídelo a Aplicaciones o Gerencia.');
      case 'editar': case 'confirmar_seccion':
        return enAlcance ? ok : deny('Tu rol (' + R.label + ') no puede ' + (accion === 'editar' ? 'modificar' : 'confirmar') + ' ' + nombreSec + '. Esa parte la revisa ' + revisor + ' o Gerencia.');
      case 'agregar':
        if (enAlcance) return ok;
        if (rol === 'aplicaciones' && ctx.origen === 'similar') return ok;
        return deny('Tu rol (' + R.label + ') no puede agregar partidas en ' + nombreSec + '. Esa parte la revisa ' + revisor + ' o Gerencia.');
      case 'precio':
        return rol === 'gerencia' ? ok : deny('Solo Gerencia de ingeniería cambia precios y tarifas. Pide el cambio a Gerencia.');
      case 'resolver':
        if (!ctx.seccion || ctx.seccion === 'general' || rol === 'aplicaciones' || rol === 'gerencia' || enAlcance) return ok;
        return deny('Tu rol (' + R.label + ') no puede resolver datos de ' + nombreSec + '. Pídelo a Aplicaciones o a ' + revisor + '.');
      case 'confirmar_final': case 'config': case 'reabrir':
        var v2 = { confirmar_final: 'confirmar la propuesta final', config: 'cambiar la configuración', reabrir: 'reabrir la revisión' };
        return rol === 'gerencia' ? ok : deny('Solo Gerencia de ingeniería puede ' + v2[accion] + '.');
      default:
        return ok;
    }
  }
  function chk(r) { if (!r.ok) fail('permiso', r.msg); }

  /* ----------------------------------------------------------------- catálogo */
  function catalogoMap(cfg) {
    var m = {};
    D.CATALOGO.forEach(function (c) {
      var precio = cfg && cfg.precios && typeof cfg.precios[c.codigo] === 'number' ? cfg.precios[c.codigo] : c.precio;
      m[c.codigo] = { codigo: c.codigo, disciplina: c.disciplina, descripcion: c.descripcion, unidad: c.unidad, precio: precio };
    });
    return m;
  }

  /* --------------------------------------------------------- análisis por reglas */
  var NUMW = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12 };
  function prep(t) { return t.replace(/\b(uno|una|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|doce)\b(?=\s+[a-z])/g, function (m) { return NUMW[m]; }); }
  function qtyOf(t, words) {
    var m = t.match(new RegExp('(\\d+(?:\\.\\d+)?)\\s*(?:x\\s*)?(?:' + words + ')'));
    return m ? Number(m[1]) : null;
  }
  function textoDe(input) { return prep(norm([input.titulo, input.notas, input.pdfTexto].filter(Boolean).join('\n'))); }

  function detectTags(input) {
    var t = textoDe(input), tags = [];
    var map = [
      ['banda', /\bbanda|transportador|conveyor|rodillo/], ['robot', /robot|paletiz|pick ?(and|&) ?place/],
      ['vision', /vision|camara|inspeccion visual|codigo de barras|\bocr\b|\bqr\b/], ['neumatica', /neumatic|cilindro|valvula|aire comprimido|pinza/],
      ['sensores', /sensor|deteccion|detectar|presencia/], ['servo', /servo|posicionamiento|motion/],
      ['pesaje', /bascula|pesaje|celda de carga|dosific/], ['seguridad', /seguridad|paro de emergencia|cortina|guarda|malla|resguardo/],
      ['hmi', /\bhmi\b|pantalla|panel (tactil|de operador)|interfaz de operador/], ['comunicacion', /profinet|ethernet|modbus|opc|scada|\bmes\b|\berp\b|trazabilidad/],
      ['retrofit', /retrofit|modernizacion|migracion|reemplazo de plc|actualizar (el )?plc|plc obsoleto|equipo existente/], ['variador', /variador|vfd|velocidad variable/],
      ['estructura', /estructura|bastidor|\bmesa\b|bancada|gabinete/]
    ];
    map.forEach(function (p) { if (p[1].test(t)) tags.push(p[0]); });
    return tags;
  }

  function faltantesGenerales(input, movimiento) {
    var t = textoDe(input), out = [];
    var add = function (seccion, texto) { out.push({ tipo: 'faltante', seccion: seccion, texto: texto }); };
    if (!/\d{3}\s*v\b|\bvac\b|\bvolts?\b|trifasic|monofasic|alimentacion electrica|\b(127|220|440|480)\b/.test(t)) add('controles', 'Voltaje y fases de la alimentación eléctrica disponible en el punto de instalación.');
    if (!/plano|layout|dimension|medidas|\d+\s*(mm|cm|m|mts|metros)\b|croquis/.test(t)) add('mecanica', 'Planos, croquis o dimensiones del área de instalación.');
    if (movimiento && !/piezas|pzas|por minuto|por hora|ciclo|velocidad|produccion|capacidad|cajas|tarimas/.test(t)) add('general', 'Capacidad de producción o tiempo de ciclo que debe cumplir el equipo.');
    if (!/siemens|allen|rockwell|omron|mitsubishi|schneider|delta|beckhoff|\babb\b|keyence|\bmarca\b|estandar de planta/.test(t)) add('controles', 'Marca de PLC y pantalla que exige el cliente (estándar de planta).');
    if (!/paro de planta|ventana|fecha|semana|dias? de paro|programad[ao]/.test(t)) add('proyectos', 'Ventana de instalación o fechas de paro de planta disponibles.');
    if (!input.ubicacion || input.ubicacion === 'sin_definir') add('proyectos', 'Si la planta es local o foránea respecto a la base de Solmei. De eso dependen hospedaje y viajes.');
    return out;
  }

  function heuristicRaw(input) {
    var t = textoDe(input);
    var has = function (re) { return re.test(t); };
    var mats = [], horas = [], sups = [], expl = { controles: [], automatizacion: [], mecanica: [] }, alc = { controles: [], automatizacion: [], mecanica: [] };
    var feats = [];
    var m = function (codigo, cantidad, motivo) { if (cantidad > 0) mats.push({ codigo: codigo, cantidad: cantidad, motivo: motivo || '' }); };
    var horasArr = horas;
    var sup = function (s, texto) { sups.push({ tipo: 'supuesto', seccion: s, texto: texto }); };
    var fal = function (s, texto) { sups.push({ tipo: 'faltante', seccion: s, texto: texto }); };

    var banda = has(/\bbanda|transportador|conveyor|rodillo/);
    var robot = has(/robot|brazo robotico|pick ?(and|&) ?place|paletiz/);
    var vision = has(/vision|camara|inspeccion visual|codigo de barras|lectura de codigo|\bocr\b|\bqr\b/);
    var neumMention = has(/neumatic|cilindro|valvula|aire comprimido/) || (has(/pinza|gripper/) && !robot);
    var servoMention = has(/servo|posicionamiento|motion|eje lineal/);
    var pesaje = has(/bascula|pesaje|peso exacto|celda de carga|dosific/);
    var hmi = has(/\bhmi\b|pantalla|panel (tactil|de operador)|interfaz de operador|touch/);
    var com = has(/profinet|ethernet|modbus|opc|scada|\bmes\b|\berp\b|red industrial|comunicacion|trazabilidad|base de datos/);
    var retro = has(/retrofit|modernizacion|migracion|reemplazo de plc|actualizar (el )?plc|plc obsoleto|equipo existente|actualizacion de plc/);
    var estr = has(/estructura|bastidor|\bbase\b|\bmesa\b|soporte|gabinete|bancada/);
    var variadorM = has(/variador|vfd|velocidad variable|arranque suave/);
    var sensM = has(/sensor|detectar|deteccion|presencia|fotocelda/);

    /* Banda */
    var metros = 0;
    if (banda) {
      var mm = t.match(/(\d+(?:\.\d+)?)\s*(?:m|mts|metros)\b(?:\s+de)?\s+(?:largo\s+)?(?:de\s+)?(?:banda|transportador|conveyor|rodillos?)/) || t.match(/(?:banda|transportador|conveyor)[^.\n]{0,40}?(\d+(?:\.\d+)?)\s*(?:m|mts|metros)\b/);
      metros = mm ? Number(mm[1]) : 0;
      if (!metros) { metros = 4; sup('mecanica', 'Se asumieron 4 metros de transportador porque el levantamiento no indica el largo.'); }
      m(has(/rodillo/) ? 'MEC-ROD' : 'MEC-BAN', metros, 'Transporte del producto entre estaciones');
      m('MEC-MOT', 1, 'Mueve la banda');
      m('MEC-TRA', 1, 'Transmisión de la banda');
      m('MEC-EST', Math.round(metros * 45), 'Estructura que soporta la banda');
      m('MEC-TOR', 1, 'Tornillería y accesorios');
      m('MEC-PIN', 1, 'Acabado de la estructura');
      sup('mecanica', 'La estructura se estimó en 45 kg de acero por metro de transportador.');
      horasArr.push({ disciplina: 'mecanica', rol: 'diseno', horas: 10 + 2 * metros, concepto: 'Diseño mecánico del transportador y estructura' });
      horasArr.push({ disciplina: 'mecanica', rol: 'tecnicos', horas: 12 + 5 * metros, concepto: 'Montaje mecánico del transportador' });
      horasArr.push({ disciplina: 'mecanica', rol: 'ayudantes', horas: 12 + 5 * metros, concepto: 'Apoyo en montaje mecánico' });
      expl.mecanica.push('Hay que mover producto de un punto a otro. Para eso se instala un transportador de ' + metros + ' metros con su motor, su estructura y la transmisión que lo hace girar.');
      alc.mecanica.push('Diseño, fabricación e instalación de transportador de ' + metros + ' m con estructura de acero y motorreductor.');
      feats.push('transportador');
    }

    /* Motores y variadores */
    var motores = qtyOf(t, 'motor(?:es)?');
    var hp = qtyOf(t, 'hp');
    var motorQty = motores != null ? motores : (banda ? 1 : 0);
    if (variadorM && !motorQty) motorQty = 1;
    if (motorQty > 0 && (variadorM || banda)) {
      var vfd = (hp == null || hp <= 1.5) ? 'CTL-VFD-1' : (hp <= 5 ? 'CTL-VFD-3' : 'CTL-VFD-10');
      m(vfd, motorQty, 'Arranque suave y control de velocidad del motor');
      if (hp == null) sup('controles', 'Se asumieron variadores de hasta 1.5 HP porque el levantamiento no indica la potencia de los motores.');
      horasArr.push({ disciplina: 'controles', rol: 'programacion', horas: 6 * motorQty, concepto: 'Programación y ajuste de variadores' });
      horasArr.push({ disciplina: 'controles', rol: 'tecnicos', horas: 4 * motorQty, concepto: 'Instalación y parametrización de variadores' });
      expl.controles.push('El variador de frecuencia es el equipo que arranca el motor sin golpes y permite subir o bajar su velocidad.');
      alc.controles.push('Suministro, instalación y parametrización de ' + motorQty + ' variador(es) de frecuencia.');
      feats.push('variador');
    }

    /* Robot */
    var pesoKg = qtyOf(t, 'kg');
    if (robot) {
      m('AUT-ROB', 1, 'Manipulación o paletizado de producto');
      m('AUT-GRIP', 1, 'Herramienta para tomar el producto');
      if (pesoKg == null) sup('automatizacion', 'Se asumió un robot de 6 ejes y 10 kg de carga porque el levantamiento no indica el peso del producto.');
      else if (pesoKg > 10) sup('automatizacion', 'El producto pesa ' + pesoKg + ' kg y el robot cotizado carga 10 kg. Validar si se requiere un robot mayor.');
      horasArr.push({ disciplina: 'automatizacion', rol: 'programacion', horas: 40, concepto: 'Programación de trayectorias y rutina del robot' });
      horasArr.push({ disciplina: 'automatizacion', rol: 'diseno', horas: 24, concepto: 'Diseño de celda robotizada y herramienta' });
      horasArr.push({ disciplina: 'automatizacion', rol: 'tecnicos', horas: 24, concepto: 'Instalación y puesta en marcha del robot' });
      horasArr.push({ disciplina: 'automatizacion', rol: 'ayudantes', horas: 16, concepto: 'Apoyo en instalación del robot' });
      expl.automatizacion.push('Un robot de brazo articulado toma el producto y lo coloca donde se necesita. Lleva una pinza y un programa que define cada movimiento.');
      alc.automatizacion.push('Suministro, instalación y programación de robot articulado con pinza neumática.');
      if (has(/paletiz|palet/)) sups.push({ tipo: 'faltante', seccion: 'automatizacion', texto: 'Patrón de acomodo de las cajas y dimensiones de la tarima.' });
      feats.push('robot');
    }

    /* Visión */
    if (vision) {
      m('AUT-CAM', qtyOf(t, 'camaras?') || 1, 'Inspección o lectura con cámara');
      horasArr.push({ disciplina: 'automatizacion', rol: 'programacion', horas: 28, concepto: 'Configuración y programación del sistema de visión' });
      horasArr.push({ disciplina: 'automatizacion', rol: 'diseno', horas: 8, concepto: 'Diseño de montaje de cámara e iluminación' });
      horasArr.push({ disciplina: 'automatizacion', rol: 'tecnicos', horas: 8, concepto: 'Instalación y pruebas con producto real' });
      expl.automatizacion.push('Una cámara industrial revisa el producto y le avisa al PLC si cumple o no. Se ajusta con muestras reales del cliente.');
      alc.automatizacion.push('Suministro, instalación y programación de sistema de visión con cámara e iluminación.');
      sups.push({ tipo: 'faltante', seccion: 'automatizacion', texto: 'Muestras de producto bueno y malo, y el criterio de aceptación que debe detectar la cámara.' });
      feats.push('visión');
    }

    /* Neumática */
    var cil = qtyOf(t, 'cilindros?'), valv = qtyOf(t, 'valvulas?'), nNeum = 0;
    if (neumMention) {
      nNeum = cil != null ? cil : (valv != null ? valv : 2);
      if (cil == null && valv == null) sup('automatizacion', 'Se asumieron 2 cilindros neumáticos porque el levantamiento no indica cuántos.');
      m('AUT-CIL', cil != null ? cil : nNeum, 'Movimientos lineales con aire');
      m('AUT-VAL', valv != null ? valv : nNeum, 'Una válvula por cilindro');
      m('AUT-FRL', 1, 'Acondiciona el aire comprimido');
      horasArr.push({ disciplina: 'automatizacion', rol: 'diseno', horas: 4 + nNeum, concepto: 'Diseño del circuito neumático' });
      horasArr.push({ disciplina: 'automatizacion', rol: 'programacion', horas: 2 + nNeum, concepto: 'Programación de secuencias neumáticas' });
      horasArr.push({ disciplina: 'automatizacion', rol: 'tecnicos', horas: 6 + 2 * nNeum, concepto: 'Instalación de cilindros, válvulas y tubería' });
      horasArr.push({ disciplina: 'automatizacion', rol: 'ayudantes', horas: 4 + nNeum, concepto: 'Apoyo en instalación neumática' });
      expl.automatizacion.push('Los cilindros neumáticos empujan o jalan usando aire comprimido. Cada uno se controla con una válvula que el PLC abre y cierra.');
      alc.automatizacion.push('Suministro e instalación de ' + nNeum + ' cilindro(s) con válvulas y unidad de mantenimiento de aire.');
      feats.push('neumática');
    }
    if (has(/pinza|gripper/) && !robot) m('AUT-GRIP', qtyOf(t, 'pinzas?') || 1, 'Pinza para tomar piezas');

    /* Sensores */
    var sensQty = qtyOf(t, 'sensores?|fotoceldas?');
    var sensN = 0;
    if (sensM) sensN = sensQty != null ? sensQty : 6;
    else sensN = (banda ? 3 : 0) + nNeum;
    if (sensN > 0) {
      if (sensM && sensQty == null) sup('automatizacion', 'Se asumieron 6 sensores porque el levantamiento no indica la cantidad.');
      if (!sensM) sup('automatizacion', 'Se incluyeron ' + sensN + ' sensores base (presencia en banda y posición de cilindros) aunque el levantamiento no los menciona.');
      var fot = Math.ceil(sensN * 0.6), ind = sensN - fot;
      m('AUT-SEN-FOT', fot, 'Detección de presencia de producto');
      if (ind > 0) m('AUT-SEN-IND', ind, 'Detección de posición de partes metálicas');
      horasArr.push({ disciplina: 'automatizacion', rol: 'tecnicos', horas: sensN, concepto: 'Instalación y ajuste de sensores' });
      horasArr.push({ disciplina: 'automatizacion', rol: 'programacion', horas: sensN, concepto: 'Integración de señales de sensores' });
      expl.automatizacion.push('Los sensores le dicen al PLC dónde está el producto o si una pieza llegó a su posición.');
      alc.automatizacion.push('Suministro e instalación de ' + sensN + ' sensores de presencia y posición.');
      if (sensM) feats.push('sensores');
    }
    if (has(/encoder|conteo de longitud/)) m('AUT-SEN-ENC', 1, 'Medición de posición o velocidad');

    /* Servos */
    var servoN = 0;
    if (servoMention) {
      var sq = qtyOf(t, 'servos?|servomotor(?:es)?');
      servoN = sq != null ? sq : 1;
      if (sq == null) sup('controles', 'Se asumió 1 servomotor porque el levantamiento no indica cuántos ejes.');
      m('CTL-SRV', servoN, 'Posicionamiento preciso');
      horasArr.push({ disciplina: 'controles', rol: 'programacion', horas: 14 * servoN, concepto: 'Programación de ejes servo' });
      horasArr.push({ disciplina: 'controles', rol: 'diseno', horas: 4 * servoN, concepto: 'Dimensionamiento de servos' });
      horasArr.push({ disciplina: 'controles', rol: 'tecnicos', horas: 4 * servoN, concepto: 'Instalación y ajuste de servos' });
      expl.controles.push('Un servomotor se mueve a una posición exacta y vuelve a ella las veces que haga falta. Se usa cuando la precisión importa.');
      alc.controles.push('Suministro, instalación y programación de ' + servoN + ' servomotor(es) con su servo drive.');
      feats.push('servo');
    }

    /* Pesaje */
    if (pesaje) {
      var nb = qtyOf(t, 'basculas?|celdas?') || 1;
      m('AUT-BAL', nb, 'Medición de peso');
      horasArr.push({ disciplina: 'automatizacion', rol: 'programacion', horas: 10 * nb, concepto: 'Programación de pesaje y calibración' });
      horasArr.push({ disciplina: 'automatizacion', rol: 'diseno', horas: 4, concepto: 'Diseño de montaje de celdas de carga' });
      horasArr.push({ disciplina: 'automatizacion', rol: 'tecnicos', horas: 6 * nb, concepto: 'Instalación y calibración de pesaje' });
      expl.automatizacion.push('La celda de carga mide el peso del producto y manda el valor al PLC para decidir o dosificar.');
      alc.automatizacion.push('Suministro, instalación y calibración de ' + nb + ' sistema(s) de pesaje.');
      sups.push({ tipo: 'faltante', seccion: 'automatizacion', texto: 'Rango de peso, precisión requerida y si el equipo necesita certificación metrológica.' });
      feats.push('pesaje');
    }

    /* Seguridad */
    var movimiento = banda || robot || neumMention || servoN > 0 || motorQty > 0;
    var segM = has(/seguridad|paro de emergencia|cortina|barrera|guarda|resguardo|nom-?00|iso ?13849|iso ?12100|malla|perimetr|jaula/);
    var cortina = has(/cortina|barrera de luz/), guardas = has(/guarda|malla|perimetr|resguardo|jaula/) || robot, guardaM = 0;
    if (movimiento || segM) {
      m('CTL-ESTOP', 2, 'Paro de emergencia');
      m('CTL-RELE-SEG', 1, 'Supervisión de los circuitos de seguridad');
      if (!segM) sup('controles', 'Se incluyó seguridad básica (2 paros de emergencia y 1 relevador de seguridad) porque el equipo tiene movimiento.');
      if (cortina) m('CTL-CORT', qtyOf(t, 'cortinas?') || 1, 'Protección de acceso a zona de riesgo');
      if (guardas) {
        var gq = t.match(/(\d+(?:\.\d+)?)\s*(?:m|mts|metros)\b(?:\s+de)?\s+(?:guardas?|malla|perimetro)/);
        guardaM = gq ? Number(gq[1]) : (robot ? 12 : 8);
        if (!gq) sup('mecanica', 'Se asumieron ' + guardaM + ' metros de guarda perimetral porque el levantamiento no indica la longitud.');
        m('MEC-GUA', guardaM, 'Resguardo de la zona de movimiento');
        m('CTL-GUARD-SW', 2, 'Detecta apertura de puertas de la guarda');
        horasArr.push({ disciplina: 'mecanica', rol: 'tecnicos', horas: 8 + guardaM, concepto: 'Instalación de guardas perimetrales' });
        horasArr.push({ disciplina: 'mecanica', rol: 'ayudantes', horas: 8 + guardaM, concepto: 'Apoyo en instalación de guardas' });
        alc.mecanica.push('Suministro e instalación de ' + guardaM + ' m de guarda perimetral de malla.');
      }
      horasArr.push({ disciplina: 'controles', rol: 'diseno', horas: 6, concepto: 'Diseño del circuito de seguridad' });
      horasArr.push({ disciplina: 'controles', rol: 'tecnicos', horas: 6, concepto: 'Cableado y pruebas de seguridad' });
      expl.controles.push('El circuito de seguridad detiene la máquina si alguien presiona un paro de emergencia o abre una puerta protegida.');
      alc.controles.push('Circuito de seguridad con paros de emergencia' + (cortina ? ', cortina de luz' : '') + ' y relevador de seguridad.');
      sups.push({ tipo: 'faltante', seccion: 'controles', texto: 'Resultado de la evaluación de riesgos o nivel de desempeño (PL) que exige el cliente.' });
      feats.push('seguridad');
    }

    /* HMI */
    if (hmi) {
      m(has(/10\s*("|pulgadas|in\b)/) ? 'CTL-HMI-10' : 'CTL-HMI-7', 1, 'Interfaz para el operador');
      horasArr.push({ disciplina: 'controles', rol: 'programacion', horas: 14, concepto: 'Programación de pantallas y alarmas de la HMI' });
      horasArr.push({ disciplina: 'controles', rol: 'diseno', horas: 4, concepto: 'Diseño de pantallas de operación' });
      horasArr.push({ disciplina: 'controles', rol: 'tecnicos', horas: 2, concepto: 'Instalación de la HMI' });
      expl.controles.push('La pantalla táctil (HMI) permite al operador arrancar, parar y ver el estado y las alarmas de la máquina.');
      alc.controles.push('Pantalla HMI táctil con pantallas de operación, alarmas y recetas básicas.');
      feats.push('HMI');
    }

    /* Comunicaciones */
    if (com) {
      m('CTL-SW', 1, 'Red industrial entre equipos');
      horasArr.push({ disciplina: 'controles', rol: 'programacion', horas: 12, concepto: 'Programación de comunicación con otros sistemas' });
      horasArr.push({ disciplina: 'controles', rol: 'tecnicos', horas: 4, concepto: 'Instalación de red y pruebas de comunicación' });
      expl.controles.push('Se conecta la máquina a la red de la planta para intercambiar datos con otros equipos o sistemas.');
      alc.controles.push('Red industrial y comunicación con sistemas del cliente.');
      sups.push({ tipo: 'faltante', seccion: 'controles', texto: 'Sistema destino (SCADA, MES o ERP), protocolo de comunicación y responsable de TI del cliente.' });
      feats.push('comunicación');
    }

    /* Retrofit */
    if (retro) {
      horasArr.push({ disciplina: 'controles', rol: 'programacion', horas: 30, concepto: 'Migración y pruebas del programa existente' });
      horasArr.push({ disciplina: 'controles', rol: 'diseno', horas: 16, concepto: 'Levantamiento eléctrico del equipo existente' });
      horasArr.push({ disciplina: 'controles', rol: 'tecnicos', horas: 12, concepto: 'Desmontaje y reemplazo de componentes' });
      expl.controles.push('Se moderniza un equipo que ya existe: se cambia el control y se traslada su programa, reutilizando lo que siga en buen estado.');
      alc.controles.push('Migración del control existente a plataforma nueva, con pruebas.');
      sups.push({ tipo: 'faltante', seccion: 'controles', texto: 'Planos eléctricos y respaldo del programa actual del equipo.' });
      sup('controles', 'Se asume que el tablero existente se reutiliza, por eso no se incluye un tablero nuevo.');
      feats.push('retrofit');
    }

    /* Estructura / mesa */
    if (estr && !banda) {
      if (has(/\bmesa\b/)) m('MEC-MES', 1, 'Mesa de trabajo');
      else { m('MEC-EST', 180, 'Estructura de soporte'); sup('mecanica', 'Se estimaron 180 kg de estructura porque el levantamiento no da dimensiones.'); }
      m('MEC-SOP', 1, 'Bases y soportes');
      m('MEC-TOR', 1, 'Tornillería y accesorios');
      horasArr.push({ disciplina: 'mecanica', rol: 'diseno', horas: 12, concepto: 'Diseño de estructura y soportes' });
      horasArr.push({ disciplina: 'mecanica', rol: 'tecnicos', horas: 14, concepto: 'Montaje de estructura' });
      horasArr.push({ disciplina: 'mecanica', rol: 'ayudantes', horas: 14, concepto: 'Apoyo en montaje de estructura' });
      expl.mecanica.push('Se fabrica la estructura o mesa que sostiene los equipos y las deja a la altura de trabajo correcta.');
      alc.mecanica.push('Diseño, fabricación e instalación de estructura de soporte.');
      feats.push('estructura');
    }

    /* Base de control */
    var di = sensN + 4 + (cortina ? 2 : 0) + (guardaM ? 2 : 0);
    var dout = (valv != null ? valv : nNeum) + motorQty + 3;
    var ioUser = qtyOf(t, 'entradas|salidas|e/s|i/o|puntos');
    var mod = di > 24 || dout > 16 || (ioUser != null && ioUser > 40) || servoN >= 2 || (robot && vision);
    if (mod) {
      m('CTL-PLC-M', 1, 'Controlador principal de la máquina');
      m('CTL-IO-DI', Math.max(1, Math.ceil(di * 1.2 / 16)), 'Entradas digitales adicionales');
      m('CTL-IO-DO', Math.max(1, Math.ceil(dout * 1.2 / 16)), 'Salidas digitales adicionales');
    } else m('CTL-PLC-S', 1, 'Controlador principal de la máquina');
    m('CTL-PS', 1, 'Alimentación de 24 VDC');
    if (!retro) m('CTL-TAB', mod ? 2 : 1, 'Tablero eléctrico de control');
    m('CTL-CAB', mod ? 2 : 1, 'Cableado y canalización');
    m('CTL-COL', 1, 'Indicación visual del estado');
    sup('controles', 'Entradas y salidas digitales estimadas: ' + di + ' entradas y ' + dout + ' salidas. Se confirman con el diseño eléctrico.');
    horasArr.push({ disciplina: 'controles', rol: 'diseno', horas: mod ? 16 : 12, concepto: 'Diseño eléctrico y planos' });
    horasArr.push({ disciplina: 'controles', rol: 'programacion', horas: mod ? 24 : 16, concepto: 'Programación base del PLC' });
    horasArr.push({ disciplina: 'controles', rol: 'tecnicos', horas: mod ? 30 : 20, concepto: 'Armado de tablero y cableado' });
    horasArr.push({ disciplina: 'controles', rol: 'ayudantes', horas: mod ? 24 : 16, concepto: 'Apoyo en cableado y canalización' });
    horasArr.push({ disciplina: 'controles', rol: 'tecnicos', horas: 16, concepto: 'Puesta en marcha y pruebas con el cliente' });
    horasArr.push({ disciplina: 'controles', rol: 'ayudantes', horas: 8, concepto: 'Apoyo en puesta en marcha' });
    expl.controles.unshift('El PLC es la computadora que ordena la secuencia de la máquina: recibe señales de sensores y botones y decide qué motor o válvula activar. Se arma en un tablero eléctrico con fuente, protecciones y cableado.');
    alc.controles.unshift('PLC ' + (mod ? 'modular' : 'compacto') + ', ' + (retro ? 'cableado' : 'tablero eléctrico, cableado') + ' y programa de control.');
    alc.controles.push('Puesta en marcha y pruebas con el cliente.');

    if (!feats.length) sups.push({ tipo: 'faltante', seccion: 'general', texto: 'El levantamiento no describe qué debe hacer el equipo ni menciona movimientos, sensores o cantidades. Solo se cotizó la base de control. Describe el proceso o agrega fotos y el PDF del cliente.' });

    var gen = faltantesGenerales(input, movimiento);
    gen.forEach(function (g) { sups.push(g); });
    if (!input.ubicacion || input.ubicacion === 'sin_definir') sup('proyectos', 'Mientras no se defina la ubicación, los viáticos se calculan como planta foránea.');

    var explic = {};
    D.DISCIPLINAS.forEach(function (d) { explic[d] = expl[d].length ? expl[d].join(' ') : 'Sin trabajos de esta disciplina según el levantamiento.'; });
    var resumen = (input.cliente || 'El cliente') + ' solicita: ' + (input.titulo || 'equipo') + '. ' +
      (feats.length ? 'Del levantamiento se identificaron: ' + feats.join(', ') + '. ' : '') +
      'La propuesta incluye ' + mats.length + ' partidas de materiales y ' + horasArr.length + ' conceptos de horas.';
    return { resumen: resumen, explicaciones: explic, alcance: alc, materiales: mats, horas: horasArr, supuestos: sups, tags: detectTags(input) };
  }

  /* ------------------------------------------------------------ IA: prompt y validación */
  function promptFor(input, cfg) {
    var cat = Object.keys(catalogoMap(cfg)).map(function (k) { var c = catalogoMap(cfg)[k]; return c.codigo + ' | ' + c.disciplina + ' | ' + c.descripcion + ' | ' + c.unidad; }).join('\n');
    return [
      'Eres un ingeniero de aplicaciones senior de Solmei, empresa mexicana de automatización industrial. Analiza el levantamiento técnico y propón el alcance para cotizar.',
      'Responde SOLO con un objeto JSON válido, sin texto antes ni después, con esta forma exacta:',
      '{"resumen": string, "explicaciones": {"controles": string, "automatizacion": string, "mecanica": string}, "alcance": {"controles": [string], "automatizacion": [string], "mecanica": [string]}, "materiales": [{"codigo": string, "cantidad": number, "motivo": string}], "horas": [{"disciplina": "controles"|"automatizacion"|"mecanica", "rol": "programacion"|"diseno"|"tecnicos"|"ayudantes", "horas": number, "concepto": string}], "supuestos": [{"tipo": "supuesto"|"faltante", "seccion": "controles"|"automatizacion"|"mecanica"|"proyectos"|"general", "texto": string}]}',
      'Reglas: usa solo códigos del catálogo. No inventes precios. Las explicaciones van en español claro, para alguien sin formación en controles, con máximo 3 oraciones por disciplina; si una disciplina no aplica escribe "Sin trabajos de esta disciplina según el levantamiento.". Todo dato que no esté en el levantamiento y que hayas tenido que suponer va en supuestos con tipo "supuesto". Todo dato necesario que no puedas suponer con seguridad va con tipo "faltante". Incluye horas de diseño, programación, técnicos y ayudantes por disciplina. No uses guiones largos.',
      'CATÁLOGO (codigo | disciplina | descripción | unidad):', cat,
      'LEVANTAMIENTO',
      'Cliente: ' + input.cliente, 'Planta: ' + (input.planta || 'sin dato'), 'Ubicación respecto a Solmei: ' + (input.ubicacion || 'sin definir'),
      'Título: ' + input.titulo, 'Notas del levantamiento:', String(input.notas || '').slice(0, 6000),
      'Texto del requerimiento del cliente (PDF):', String(input.pdfTexto || '').slice(0, 6000)
    ].join('\n');
  }

  function validarRaw(raw) {
    if (!raw || typeof raw !== 'object') fail('validacion', 'La respuesta de la IA no tiene el formato esperado.');
    var cat = catalogoMap({});
    var out = { resumen: String(raw.resumen || '').slice(0, 1200), explicaciones: {}, alcance: {}, materiales: [], horas: [], supuestos: [] };
    D.DISCIPLINAS.forEach(function (d) {
      var e = raw.explicaciones && raw.explicaciones[d];
      out.explicaciones[d] = typeof e === 'string' && e.trim() ? e.trim().slice(0, 1500) : 'Sin trabajos de esta disciplina según el levantamiento.';
      var a = raw.alcance && raw.alcance[d];
      out.alcance[d] = Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && x.trim(); }).map(function (x) { return x.slice(0, 300); }).slice(0, 12) : [];
    });
    (Array.isArray(raw.materiales) ? raw.materiales : []).slice(0, 80).forEach(function (x) {
      if (!x || typeof x.codigo !== 'string') return;
      var q = Number(x.cantidad);
      if (!isFinite(q) || q <= 0) return;
      out.materiales.push({ codigo: x.codigo.trim(), cantidad: round2(q), motivo: String(x.motivo || '').slice(0, 200), descripcion: x.descripcion ? String(x.descripcion).slice(0, 200) : undefined });
    });
    (Array.isArray(raw.horas) ? raw.horas : []).slice(0, 60).forEach(function (x) {
      if (!x || !D.ROLES_HORAS[x.rol] || D.DISCIPLINAS.indexOf(x.disciplina) < 0) return;
      var hh = Number(x.horas);
      if (!isFinite(hh) || hh <= 0) return;
      out.horas.push({ disciplina: x.disciplina, rol: x.rol, horas: Math.round(hh), concepto: String(x.concepto || D.ROLES_HORAS[x.rol]).slice(0, 200) });
    });
    (Array.isArray(raw.supuestos) ? raw.supuestos : []).slice(0, 40).forEach(function (x) {
      if (!x || typeof x.texto !== 'string' || !x.texto.trim()) return;
      var sec = (D.SECCIONES[x.seccion] || x.seccion === 'general') ? x.seccion : 'general';
      out.supuestos.push({ tipo: x.tipo === 'faltante' ? 'faltante' : 'supuesto', seccion: sec, texto: x.texto.trim().slice(0, 400) });
    });
    if (!out.materiales.length && !out.horas.length) fail('validacion', 'La respuesta de la IA no trae materiales ni horas.');
    void cat;
    return out;
  }

  /* ------------------------------------------------------------- normalizar propuesta */
  function nuevaPartida(tipo, seccion, extra) {
    return Object.assign({ id: uid(tipo.charAt(0)), tipo: tipo, seccion: seccion, origen: 'propuesta', confirmada: false, editada: false }, extra);
  }

  function construirPersonal(horasLines) {
    var Ht = 0, Ha = 0;
    horasLines.forEach(function (l) { if (l.rol === 'tecnicos') Ht += l.horas; if (l.rol === 'ayudantes') Ha += l.horas; });
    var out = [];
    if (Ht > 0) {
      var n = Ht <= 40 ? 1 : (Ht <= 120 ? 2 : (Ht <= 240 ? 3 : 4));
      var dias = Math.max(1, Math.ceil(Ht / (n * 8)));
      out.push({ clave: 'tecnicos', rol: 'tecnicos', personas: n, dias: dias, horas: Ht });
      if (Ha > 0) out.push({ clave: 'ayudantes', rol: 'ayudantes', personas: Math.min(n + 1, Math.max(1, Math.ceil(Ha / (dias * 8)))), dias: dias, horas: Ha });
    } else if (Ha > 0) out.push({ clave: 'ayudantes', rol: 'ayudantes', personas: 1, dias: Math.max(1, Math.ceil(Ha / 8)), horas: Ha });
    return out;
  }

  function planViaticos(personal, ubicacion, cfg) {
    var v = (cfg && cfg.viaticos) || D.CONFIG_DEFAULT.viaticos;
    var personas = 0, dias = 0;
    personal.forEach(function (p) { personas += Number(p.personas) || 0; dias = Math.max(dias, Number(p.dias) || 0); });
    if (!personas || !dias) return [];
    var foraneo = ubicacion !== 'local';
    var supU = ubicacion === 'sin_definir' ? ' La ubicación no está definida, se calculó como planta foránea.' : '';
    var out = [
      { clave: 'alim', concepto: 'Alimentos', unidad: 'persona-día', cantidad: personas * dias, tarifa: v.alimentos, supuesto: personas + ' persona(s) por ' + dias + ' día(s) en sitio.' },
      { clave: 'trans', concepto: 'Transporte local', unidad: 'persona-día', cantidad: personas * dias, tarifa: v.transporteLocal, supuesto: 'Traslados diarios entre hotel o base y la planta del cliente.' }
    ];
    if (foraneo) {
      var noches = dias > 1 ? dias : 0;
      var viajes = dias > 10 ? 2 : 1;
      if (noches > 0) out.splice(1, 0, { clave: 'hosp', concepto: 'Hospedaje', unidad: 'persona-noche', cantidad: personas * noches, tarifa: v.hospedaje, supuesto: 'Una noche por cada día en sitio cuando el trabajo dura más de un día.' + supU });
      out.push({ clave: 'viaje', concepto: 'Viaje redondo', unidad: 'persona-viaje', cantidad: personas * viajes, tarifa: v.viajeRedondo, supuesto: viajes + ' viaje(s) redondo(s) por persona. Se agrega un segundo viaje cuando la obra pasa de 10 días.' + supU });
    }
    return out;
  }

  function normalizar(raw, cfg, input, ts) {
    var cat = catalogoMap(cfg);
    var P = { materiales: [], horas: [], personal: [], viaticos: [] };
    var sups = [];
    var seen = {};
    var addSup = function (s) {
      var k = norm(s.texto).replace(/\W+/g, ' ').trim();
      if (!k || seen[k]) return;
      seen[k] = 1;
      sups.push({ id: uid('s'), tipo: s.tipo === 'faltante' ? 'faltante' : 'supuesto', seccion: s.seccion || 'general', texto: s.texto, estado: 'abierto', resolucion: null });
    };
    (raw.supuestos || []).forEach(addSup);

    var merged = {};
    (raw.materiales || []).forEach(function (r) {
      var c = cat[r.codigo];
      var k = r.codigo + (c ? '' : '|' + (r.descripcion || ''));
      if (merged[k]) { merged[k].cantidad = round2(merged[k].cantidad + r.cantidad); return; }
      var p;
      if (c) p = nuevaPartida('materiales', c.disciplina, { codigo: c.codigo, descripcion: c.descripcion, unidad: c.unidad, cantidad: r.cantidad, precio: c.precio, motivo: r.motivo || '' });
      else {
        p = nuevaPartida('materiales', 'controles', { codigo: r.codigo, descripcion: r.descripcion || ('Partida no catalogada ' + r.codigo), unidad: 'pza', cantidad: r.cantidad, precio: 0, motivo: r.motivo || '', noCatalogado: true });
        addSup({ tipo: 'faltante', seccion: 'controles', texto: 'Precio por definir de la partida no catalogada ' + r.codigo + '.' });
      }
      merged[k] = p;
      P.materiales.push(p);
    });
    (raw.horas || []).forEach(function (r) {
      P.horas.push(nuevaPartida('horas', r.disciplina, { rol: r.rol, concepto: r.concepto, horas: r.horas, tarifa: cfg.tarifas[r.rol] }));
    });
    construirPersonal(P.horas).forEach(function (p) {
      P.personal.push(nuevaPartida('personal', 'proyectos', { clave: p.clave, rol: p.rol, personas: p.personas, dias: p.dias, horas: p.horas }));
    });
    planViaticos(P.personal, input.ubicacion || 'sin_definir', cfg).forEach(function (v) {
      P.viaticos.push(nuevaPartida('viaticos', 'proyectos', { clave: v.clave, concepto: v.concepto, unidad: v.unidad, cantidad: v.cantidad, tarifa: v.tarifa, supuesto: v.supuesto, auto: true }));
    });
    var disciplinas = {};
    D.DISCIPLINAS.forEach(function (d) { disciplinas[d] = { explicacion: raw.explicaciones[d], alcance: (raw.alcance && raw.alcance[d]) || [] }; });
    return {
      resumen: raw.resumen || '', disciplinas: disciplinas, partidas: P, supuestos: sups,
      propuestasIniciales: P.materiales.length + P.horas.length + P.personal.length + P.viaticos.length,
      eliminadas: 0
    };
  }

  /* ------------------------------------------------------------------ bitácora y estado */
  function log(lev, actor, accion, detalle, ts) {
    lev.bitacora = lev.bitacora || [];
    lev.bitacora.push({ id: uid('b'), en: iso(ts), rol: actor.rol, quien: D.ROLES[actor.rol].corto, accion: accion, detalle: detalle || '' });
    if (lev.bitacora.length > 250) lev.bitacora = lev.bitacora.slice(-250);
    lev.actualizadoEn = iso(ts);
  }

  function listaPartidas(lev) {
    var P = lev.partidas || { materiales: [], horas: [], personal: [], viaticos: [] };
    return [].concat(P.materiales, P.horas, P.personal, P.viaticos);
  }
  function seccionesTodas() { return ['controles', 'automatizacion', 'mecanica', 'proyectos']; }
  function recomputeEstado(lev) {
    var prev = lev.estado, s;
    var rev = lev.rev || {};
    var todas = lev.procesado && seccionesTodas().every(function (k) { return rev[k] && rev[k].confirmado; });
    if (!lev.procesado) s = 'cargado';
    else if (lev.cotizacion && lev.cotizacion.enviada && !lev.cotizacion.obsoleta) s = 'enviado';
    else if (lev.cotizacion && !lev.cotizacion.obsoleta) s = 'cotizado';
    else if (lev.gerencia && lev.gerencia.confirmado) s = 'confirmado';
    else if (todas) s = 'lista_gerencia';
    else {
      var hay = listaPartidas(lev).some(function (p) { return p.confirmada || p.editada; }) || seccionesTodas().some(function (k) { return rev[k] && rev[k].confirmado; });
      s = hay ? 'en_revision' : 'propuesta';
    }
    lev.estado = s;
    return prev !== s;
  }

  function bloqueado(lev) {
    if (!lev.procesado) fail('estado', 'Primero genera la propuesta del levantamiento.');
    if (lev.cotizacion && !lev.cotizacion.obsoleta) fail('estado', 'La cotización ya se generó. Gerencia debe reabrir la revisión para cambiar partidas.');
  }
  function invalidar(lev, seccion) {
    lev.rev = lev.rev || {};
    lev.rev[seccion] = { confirmado: false };
    lev.gerencia = { confirmado: false };
  }

  /* --------------------------------------------------------------------- acciones */
  function crearLevantamiento(input, actor, ts, id) {
    chk(puede(actor.rol, 'crear'));
    var cliente = String(input.cliente || '').trim(), titulo = String(input.titulo || '').trim();
    if (cliente.length < 2) fail('validacion', 'Escribe el nombre del cliente.');
    if (titulo.length < 3) fail('validacion', 'Escribe un título para el levantamiento.');
    var notas = String(input.notas || '').trim(), pdf = String(input.pdfTexto || '').trim();
    var adj = Array.isArray(input.adjuntos) ? input.adjuntos : [];
    if (notas.length < 15 && pdf.length < 15 && !adj.length) fail('validacion', 'Agrega notas del levantamiento (mínimo 15 caracteres), fotos o el PDF del cliente.');
    var ub = ['local', 'foraneo', 'sin_definir'].indexOf(input.ubicacion) >= 0 ? input.ubicacion : 'sin_definir';
    var lev = {
      id: id || uid('lev'), numero: input.numero || '', cliente: cliente, planta: String(input.planta || '').trim(), contacto: String(input.contacto || '').trim(),
      titulo: titulo, ubicacion: ub, notas: notas, pdfTexto: pdf, adjuntos: adj,
      creadoPor: actor.rol, creadoEn: iso(ts), actualizadoEn: iso(ts), estado: 'cargado', procesado: null, bitacora: []
    };
    log(lev, actor, 'Levantamiento cargado', adj.length + ' adjunto(s), ' + notas.length + ' caracteres de notas', ts);
    return lev;
  }

  function procesar(lev, raw, motor, cfg, actor, ts) {
    chk(puede(actor.rol, 'procesar'));
    if (lev.cotizacion && !lev.cotizacion.obsoleta) fail('estado', 'La cotización ya se generó. No se puede volver a procesar.');
    if (lev.procesado) {
      var rev = listaPartidas(lev).some(function (p) { return p.confirmada || p.editada; }) || (lev.eliminadas || 0) > 0 || (lev.gerencia && lev.gerencia.confirmado);
      if (rev) fail('estado', 'Ya hay revisión en curso. Si necesitas volver a procesar, pide a Gerencia que reabra y elimina la revisión.');
    }
    var prop = normalizar(raw, cfg, lev, ts);
    Object.assign(lev, prop);
    lev.tags = raw.tags || detectTags(lev);
    lev.motor = motor;
    lev.procesado = { en: iso(ts), por: actor.rol, motor: motor };
    lev.rev = { controles: { confirmado: false }, automatizacion: { confirmado: false }, mecanica: { confirmado: false }, proyectos: { confirmado: false } };
    lev.gerencia = { confirmado: false };
    lev.cotizacion = null;
    recomputeEstado(lev);
    log(lev, actor, 'Propuesta generada', (motor === 'ia' ? 'Con IA' : 'Con motor de reglas') + ': ' + prop.propuestasIniciales + ' partidas, ' + prop.supuestos.length + ' supuestos y datos faltantes', ts);
    return lev;
  }

  function buscar(lev, tipo, id) {
    var arr = lev.partidas && lev.partidas[tipo];
    if (!arr) fail('validacion', 'Tipo de partida desconocido.');
    var p = arr.filter(function (x) { return x.id === id; })[0];
    if (!p) fail('validacion', 'La partida ya no existe. Actualiza la pantalla.');
    return p;
  }
  var CAMPOS = { materiales: ['cantidad', 'descripcion', 'precio', 'motivo'], horas: ['horas', 'concepto', 'tarifa'], personal: ['personas', 'dias'], viaticos: ['cantidad', 'concepto', 'tarifa', 'supuesto'] };
  var NUM = { cantidad: 1, precio: 1, horas: 1, tarifa: 1, personas: 1, dias: 1 };

  function editarPartida(lev, tipo, id, cambios, cfg, actor, ts) {
    bloqueado(lev);
    var p = buscar(lev, tipo, id);
    chk(puede(actor.rol, 'editar', { seccion: p.seccion }));
    var diffs = [];
    Object.keys(cambios).forEach(function (k) {
      if (CAMPOS[tipo].indexOf(k) < 0) fail('validacion', 'El campo "' + k + '" no se puede editar.');
      var nuevo = cambios[k];
      if (NUM[k]) {
        nuevo = Number(nuevo);
        if (!isFinite(nuevo) || nuevo < 0 || ((k === 'cantidad' || k === 'horas' || k === 'personas' || k === 'dias') && nuevo === 0)) fail('validacion', 'Escribe un número válido mayor a cero en "' + k + '".');
        nuevo = round2(nuevo);
      } else { nuevo = String(nuevo).trim(); if (!nuevo && k !== 'motivo' && k !== 'supuesto') fail('validacion', 'El campo "' + k + '" no puede quedar vacío.'); }
      if (p[k] !== nuevo) {
        if (k === 'precio' || k === 'tarifa') chk(puede(actor.rol, 'precio'));
        diffs.push(k + ': ' + p[k] + ' → ' + nuevo);
        p[k] = nuevo;
      }
    });
    if (!diffs.length) return { changed: false };
    p.editada = true; p.editadaPor = actor.rol; p.editadaEn = iso(ts);
    p.confirmada = false; delete p.confirmadaPor; delete p.confirmadaEn;
    invalidar(lev, p.seccion);
    var extra = '';
    if (tipo === 'personal') extra = recalcViaticos(lev, cfg, actor, ts) ? ' Viáticos recalculados.' : '';
    recomputeEstado(lev);
    log(lev, actor, 'Partida editada', (p.descripcion || p.concepto || p.rol) + ' (' + diffs.join('; ') + ').' + extra, ts);
    return { changed: true };
  }

  function recalcViaticos(lev, cfg, actor, ts) {
    var plan = planViaticos(lev.partidas.personal, lev.ubicacion, cfg), tocado = 0;
    plan.forEach(function (pl) {
      var v = lev.partidas.viaticos.filter(function (x) { return x.clave === pl.clave && x.auto && !x.editada; })[0];
      if (v && v.cantidad !== pl.cantidad) { v.cantidad = pl.cantidad; v.supuesto = pl.supuesto; v.confirmada = false; delete v.confirmadaPor; delete v.confirmadaEn; tocado++; }
    });
    if (tocado) invalidar(lev, 'proyectos');
    return tocado;
  }

  function agregarPartida(lev, tipo, datos, cfg, actor, ts) {
    bloqueado(lev);
    var origen = datos.origen === 'similar' ? 'similar' : 'manual';
    var cat = catalogoMap(cfg), p;
    if (tipo === 'materiales') {
      var c = cat[datos.codigo];
      var sec = c ? c.disciplina : datos.seccion;
      if (D.DISCIPLINAS.indexOf(sec) < 0) fail('validacion', 'Elige la disciplina de la partida.');
      chk(puede(actor.rol, 'agregar', { seccion: sec, origen: origen }));
      var q = Number(datos.cantidad);
      if (!isFinite(q) || q <= 0) fail('validacion', 'Escribe una cantidad mayor a cero.');
      if (!c && String(datos.descripcion || '').trim().length < 3) fail('validacion', 'Escribe la descripción de la partida.');
      if (c && lev.partidas.materiales.some(function (x) { return x.codigo === c.codigo && x.origen === origen && !x.editada && origen === 'similar'; })) return { changed: false };
      p = nuevaPartida('materiales', sec, c ? { codigo: c.codigo, descripcion: c.descripcion, unidad: c.unidad, cantidad: round2(q), precio: c.precio, motivo: datos.motivo || '' } :
        { codigo: 'MANUAL', descripcion: String(datos.descripcion).trim(), unidad: datos.unidad || 'pza', cantidad: round2(q), precio: 0, motivo: datos.motivo || '', noCatalogado: true });
      p.origen = origen;
      lev.partidas.materiales.push(p);
      if (!c) lev.supuestos.push({ id: uid('s'), tipo: 'faltante', seccion: sec, texto: 'Precio por definir de la partida agregada: ' + p.descripcion + '.', estado: 'abierto', resolucion: null });
    } else if (tipo === 'horas') {
      chk(puede(actor.rol, 'agregar', { seccion: datos.seccion, origen: origen }));
      var hh = Number(datos.horas);
      if (!D.ROLES_HORAS[datos.rol]) fail('validacion', 'Elige el rol.');
      if (!isFinite(hh) || hh <= 0) fail('validacion', 'Escribe horas mayores a cero.');
      if (D.DISCIPLINAS.indexOf(datos.seccion) < 0) fail('validacion', 'Elige la disciplina.');
      p = nuevaPartida('horas', datos.seccion, { rol: datos.rol, concepto: String(datos.concepto || D.ROLES_HORAS[datos.rol]).trim(), horas: Math.round(hh), tarifa: cfg.tarifas[datos.rol] });
      p.origen = origen;
      lev.partidas.horas.push(p);
    } else if (tipo === 'viaticos') {
      chk(puede(actor.rol, 'agregar', { seccion: 'proyectos', origen: origen }));
      var cq = Number(datos.cantidad), tf = Number(datos.tarifa);
      if (!isFinite(cq) || cq <= 0 || !isFinite(tf) || tf < 0) fail('validacion', 'Escribe cantidad y tarifa válidas.');
      if (String(datos.concepto || '').trim().length < 3) fail('validacion', 'Escribe el concepto.');
      p = nuevaPartida('viaticos', 'proyectos', { clave: 'manual', concepto: String(datos.concepto).trim(), unidad: datos.unidad || 'pza', cantidad: round2(cq), tarifa: round2(tf), supuesto: datos.supuesto || 'Agregado a mano.', auto: false });
      p.origen = origen;
      lev.partidas.viaticos.push(p);
    } else fail('validacion', 'No se pueden agregar partidas de este tipo.');
    invalidar(lev, p.seccion);
    recomputeEstado(lev);
    log(lev, actor, origen === 'similar' ? 'Partida sugerida agregada' : 'Partida agregada', p.descripcion || p.concepto, ts);
    return { changed: true, partida: p };
  }

  function eliminarPartida(lev, tipo, id, actor, ts) {
    bloqueado(lev);
    var p = buscar(lev, tipo, id);
    chk(puede(actor.rol, 'editar', { seccion: p.seccion }));
    lev.partidas[tipo] = lev.partidas[tipo].filter(function (x) { return x.id !== id; });
    if (p.origen === 'propuesta') lev.eliminadas = (lev.eliminadas || 0) + 1;
    invalidar(lev, p.seccion);
    recomputeEstado(lev);
    log(lev, actor, 'Partida eliminada', p.descripcion || p.concepto || p.rol, ts);
    return { changed: true };
  }

  function confirmarPartida(lev, tipo, id, actor, ts) {
    bloqueado(lev);
    var p = buscar(lev, tipo, id);
    chk(puede(actor.rol, 'confirmar_seccion', { seccion: p.seccion }));
    if (p.confirmada) return { changed: false };
    p.confirmada = true; p.confirmadaPor = actor.rol; p.confirmadaEn = iso(ts);
    recomputeEstado(lev);
    log(lev, actor, 'Partida confirmada', p.descripcion || p.concepto || p.rol, ts);
    return { changed: true };
  }

  function confirmarSeccion(lev, seccion, actor, ts) {
    bloqueado(lev);
    if (!D.SECCIONES[seccion]) fail('validacion', 'Sección desconocida.');
    chk(puede(actor.rol, 'confirmar_seccion', { seccion: seccion }));
    lev.rev = lev.rev || {};
    var n = 0;
    listaPartidas(lev).forEach(function (p) {
      if (p.seccion === seccion && !p.confirmada) { p.confirmada = true; p.confirmadaPor = actor.rol; p.confirmadaEn = iso(ts); n++; }
    });
    if (lev.rev[seccion] && lev.rev[seccion].confirmado && !n) return { changed: false };
    lev.rev[seccion] = { confirmado: true, por: actor.rol, en: iso(ts) };
    var antes = lev.estado;
    recomputeEstado(lev);
    log(lev, actor, 'Sección confirmada', D.SECCIONES[seccion].label + ' (' + n + ' partida(s) confirmadas ahora)', ts);
    if (antes !== 'lista_gerencia' && lev.estado === 'lista_gerencia') log(lev, { rol: actor.rol }, 'Automatización: lista para gerencia', 'Las cuatro secciones están confirmadas. Gerencia debe confirmar la propuesta final.', ts);
    return { changed: true };
  }

  function faltantesAbiertos(lev) { return (lev.supuestos || []).filter(function (s) { return s.tipo === 'faltante' && s.estado === 'abierto'; }); }

  function resolverSupuesto(lev, id, resolucion, actor, ts) {
    var s = (lev.supuestos || []).filter(function (x) { return x.id === id; })[0];
    if (!s) fail('validacion', 'El dato ya no existe. Actualiza la pantalla.');
    chk(puede(actor.rol, 'resolver', { seccion: s.seccion }));
    if (lev.cotizacion && !lev.cotizacion.obsoleta) fail('estado', 'La cotización ya se generó. Gerencia debe reabrir la revisión.');
    resolucion = String(resolucion || '').trim();
    if (s.tipo === 'faltante' && resolucion.length < 2) fail('validacion', 'Escribe el dato que faltaba para resolverlo.');
    if (s.estado === 'resuelto' && s.resolucion === resolucion) return { changed: false };
    s.estado = 'resuelto'; s.resolucion = resolucion || 'Aceptado'; s.resueltoPor = actor.rol; s.resueltoEn = iso(ts);
    if (lev.gerencia && lev.gerencia.confirmado) { lev.gerencia = { confirmado: false }; }
    recomputeEstado(lev);
    log(lev, actor, s.tipo === 'faltante' ? 'Dato faltante resuelto' : 'Supuesto aceptado', s.texto + ' → ' + s.resolucion, ts);
    return { changed: true };
  }
  function reabrirSupuesto(lev, id, actor, ts) {
    var s = (lev.supuestos || []).filter(function (x) { return x.id === id; })[0];
    if (!s) fail('validacion', 'El dato ya no existe.');
    chk(puede(actor.rol, 'resolver', { seccion: s.seccion }));
    bloqueado(lev);
    if (s.estado === 'abierto') return { changed: false };
    s.estado = 'abierto'; s.resolucion = null; delete s.resueltoPor; delete s.resueltoEn;
    lev.gerencia = { confirmado: false };
    recomputeEstado(lev);
    log(lev, actor, 'Dato reabierto', s.texto, ts);
    return { changed: true };
  }

  function confirmarFinal(lev, actor, ts) {
    bloqueado(lev);
    chk(puede(actor.rol, 'confirmar_final'));
    var rev = lev.rev || {};
    var faltan = seccionesTodas().filter(function (k) { return !(rev[k] && rev[k].confirmado); });
    if (faltan.length) fail('estado', 'Faltan secciones por confirmar: ' + faltan.map(function (k) { return D.SECCIONES[k].label; }).join(', ') + '.');
    var fa = faltantesAbiertos(lev);
    if (fa.length) fail('estado', 'Hay ' + fa.length + ' dato(s) faltante(s) sin resolver. Resuélvelos antes de confirmar la propuesta final.');
    if (lev.gerencia && lev.gerencia.confirmado) return { changed: false };
    lev.gerencia = { confirmado: true, por: actor.rol, en: iso(ts) };
    recomputeEstado(lev);
    log(lev, actor, 'Propuesta confirmada por gerencia', 'La propuesta queda lista para generar la cotización.', ts);
    return { changed: true };
  }

  function reabrir(lev, actor, ts) {
    chk(puede(actor.rol, 'reabrir'));
    if (!lev.procesado || !(lev.gerencia && lev.gerencia.confirmado) && !(lev.cotizacion)) fail('estado', 'Solo se puede reabrir una propuesta confirmada o cotizada.');
    lev.gerencia = { confirmado: false };
    lev.rev = { controles: { confirmado: false }, automatizacion: { confirmado: false }, mecanica: { confirmado: false }, proyectos: { confirmado: false } };
    listaPartidas(lev).forEach(function (p) { p.confirmada = false; delete p.confirmadaPor; delete p.confirmadaEn; });
    if (lev.cotizacion) lev.cotizacion.obsoleta = true;
    recomputeEstado(lev);
    log(lev, actor, 'Revisión reabierta', lev.cotizacion ? 'La cotización anterior queda obsoleta; se genera una nueva revisión al confirmar de nuevo.' : 'Se quitaron las confirmaciones.', ts);
    return { changed: true };
  }

  /* ------------------------------------------------------------------- totales */
  function totales(lev) {
    var P = lev.partidas || { materiales: [], horas: [], personal: [], viaticos: [] };
    var T = { materiales: 0, horas: 0, viaticos: 0, total: 0, porSeccion: { controles: 0, automatizacion: 0, mecanica: 0, proyectos: 0 }, horasPorRol: { programacion: 0, diseno: 0, tecnicos: 0, ayudantes: 0 }, horasTotal: 0 };
    P.materiales.forEach(function (p) { var i = p.cantidad * p.precio; T.materiales += i; T.porSeccion[p.seccion] += i; });
    P.horas.forEach(function (p) { var i = p.horas * p.tarifa; T.horas += i; T.porSeccion[p.seccion] += i; T.horasPorRol[p.rol] += p.horas; T.horasTotal += p.horas; });
    P.viaticos.forEach(function (p) { var i = p.cantidad * p.tarifa; T.viaticos += i; T.porSeccion.proyectos += i; });
    T.materiales = round2(T.materiales); T.horas = round2(T.horas); T.viaticos = round2(T.viaticos);
    T.total = round2(T.materiales + T.horas + T.viaticos);
    return T;
  }

  /* ------------------------------------------------------------------ cotización */
  function folioDe(lev, ts, existentes) {
    var base = norm(lev.cliente).replace(/\(.*?\)/g, '').replace(/[^a-z]/g, '').toUpperCase();
    var abbr = (base + 'XXX').slice(0, 3);
    var d = new Date(ts);
    var yy = String(d.getFullYear()).slice(2), mm = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
    var pref = 'PRO' + abbr + yy + mm + dd;
    for (var i = 0; i < 26; i++) { var f = pref + String.fromCharCode(65 + i); if ((existentes || []).indexOf(f) < 0) return f; }
    return pref + 'Z';
  }

  function tiempoEntregaSemanas(lev, cfg) {
    var T = totales(lev);
    var dias = 0;
    lev.partidas.personal.forEach(function (p) { dias = Math.max(dias, p.dias); });
    var ing = Math.ceil((T.horasPorRol.diseno + T.horasPorRol.programacion) / 40);
    return Math.max(1, (cfg.semanasSuministro || 0) + ing + Math.ceil(dias / 5));
  }

  function generarCotizacion(lev, cfg, condiciones, existentes, actor, ts) {
    chk(puede(actor.rol, 'cotizar'));
    if (!lev.procesado) fail('estado', 'Primero genera la propuesta del levantamiento.');
    if (!(lev.gerencia && lev.gerencia.confirmado)) fail('estado', 'Gerencia debe confirmar la propuesta final antes de generar la cotización.');
    if (lev.cotizacion && !lev.cotizacion.obsoleta) return { changed: false };
    var prev = lev.cotizacion;
    var cond = Object.assign({}, cfg.condiciones, { tiempoEntregaSemanas: tiempoEntregaSemanas(lev, cfg) }, condiciones || {});
    lev.cotizacion = {
      folio: prev ? prev.folio : folioDe(lev, ts, existentes), revision: prev ? prev.revision + 1 : 1,
      generadaEn: iso(ts), generadaPor: actor.rol, obsoleta: false, enviada: null,
      condiciones: cond, textos: clone(cfg.textos),
      parametros: { iva: cfg.iva, polizaPct: cfg.polizaAnticipoPct, anticipoPct: cfg.anticipoPct },
      totales: totales(lev)
    };
    recomputeEstado(lev);
    log(lev, actor, 'Cotización generada', 'Folio ' + lev.cotizacion.folio + ', revisión ' + lev.cotizacion.revision + ', total ' + money(lev.cotizacion.totales.total), ts);
    return { changed: true };
  }

  function marcarEnviada(lev, datos, actor, ts) {
    chk(puede(actor.rol, 'enviar'));
    if (!lev.cotizacion || lev.cotizacion.obsoleta) fail('estado', 'Primero genera la cotización.');
    if (lev.cotizacion.enviada) return { changed: false };
    var para = String(datos.para || '').trim();
    if (!/^\S+@\S+\.\S+$/.test(para)) fail('validacion', 'Escribe un correo de destino válido.');
    lev.cotizacion.enviada = { en: iso(ts), por: actor.rol, para: para, asunto: String(datos.asunto || '') };
    recomputeEstado(lev);
    log(lev, actor, 'Cotización enviada al cliente', 'Para ' + para + '. Folio ' + lev.cotizacion.folio, ts);
    return { changed: true };
  }

  function costosCotizacion(lev) {
    var c = lev.cotizacion, par = c.parametros, T = c.totales;
    var anticipo = round2(T.total * par.anticipoPct / 100);
    var poliza = round2(anticipo * par.polizaPct / 100);
    return { total: T.total, poliza: poliza, totalPropuesta: round2(T.total + poliza), anticipo: anticipo };
  }

  function cotizacionDoc(lev, cfg, foto) {
    var c = lev.cotizacion, borrador = !c || c.obsoleta;
    var T = totales(lev);
    var cond = c ? c.condiciones : Object.assign({}, cfg.condiciones, { tiempoEntregaSemanas: tiempoEntregaSemanas(lev, cfg) });
    var tx = c ? c.textos : cfg.textos;
    var P = lev.partidas;
    var costo = c ? costosCotizacion(lev) : (function () { var a = round2(T.total * cfg.anticipoPct / 100), p = round2(a * cfg.polizaAnticipoPct / 100); return { total: T.total, poliza: p, totalPropuesta: round2(T.total + p), anticipo: a }; })();
    var secciones = [];
    D.DISCIPLINAS.forEach(function (d) {
      var items = (lev.disciplinas[d].alcance || []).slice();
      if (items.length) secciones.push({ titulo: D.SECCIONES[d].label, items: items });
    });
    var diasMax = 0, personasTot = 0;
    P.personal.forEach(function (p) { diasMax = Math.max(diasMax, p.dias); personasTot += p.personas; });
    var perso = Object.keys(D.ROLES_HORAS).map(function (r) {
      var horas = T.horasPorRol[r];
      var pl = P.personal.filter(function (x) { return x.rol === r; })[0];
      return { rol: D.ROLES_HORAS[r], horas: horas, personas: pl ? pl.personas : (horas ? 1 : 0), dias: pl ? pl.dias : (horas ? Math.ceil(horas / 8) : 0), sitio: !!pl };
    }).filter(function (x) { return x.horas > 0; });
    var supuestos = (lev.supuestos || []).filter(function (s) { return s.tipo === 'supuesto' || s.estado === 'resuelto'; }).map(function (s) {
      return s.tipo === 'faltante' ? 'Dato confirmado: ' + s.texto.replace(/\.$/, '') + '. Respuesta: ' + s.resolucion + '.' : s.texto;
    });
    var sem = cond.tiempoEntregaSemanas;
    var fechaIso = c ? c.generadaEn : new Date().toISOString();
    return {
      borrador: borrador, folio: c ? c.folio : 'Borrador sin folio', revision: c ? c.revision : 0, fecha: fechaIso,
      cliente: lev.cliente, planta: lev.planta, contacto: lev.contacto, titulo: lev.titulo, foto: foto || null,
      objetivo: 'Suministrar, programar e instalar ' + lev.titulo.charAt(0).toLowerCase() + lev.titulo.slice(1) + ' para ' + lev.cliente + (lev.planta ? ' en ' + lev.planta : '') + ', conforme al alcance descrito en este documento.',
      descripcion: lev.resumen,
      disciplinas: D.DISCIPLINAS.filter(function (d) { return lev.disciplinas[d].alcance.length || !/^Sin trabajos/.test(lev.disciplinas[d].explicacion); }).map(function (d) { return { titulo: D.SECCIONES[d].label, texto: lev.disciplinas[d].explicacion }; }),
      alcance: secciones.map(function (s, i) { return { num: String(i + 1), titulo: s.titulo, items: s.items }; }),
      materiales: P.materiales.map(function (m) { return { seccion: D.SECCIONES[m.seccion].label, codigo: m.codigo, descripcion: m.descripcion, unidad: m.unidad, cantidad: m.cantidad, precio: m.precio, importe: round2(m.cantidad * m.precio) }; }),
      materialesTotal: T.materiales,
      personal: perso,
      viaticosTexto: T.viaticos > 0 ? ('Viáticos y viajes incluidos en el costo total: ' + money(T.viaticos) + ' para ' + personasTot + ' persona(s) en sitio durante ' + diasMax + ' día(s).') : 'No se incluyen viáticos ni viajes.',
      seguridad: tx.seguridad, responsabilidades: tx.responsabilidades, exclusiones: tx.exclusiones, entrega: tx.entrega, documentacion: tx.documentacion,
      supuestos: supuestos,
      costo: costo,
      iva: c ? c.parametros.iva : cfg.iva,
      condiciones: [
        ['Forma de pago', cond.formaPago],
        ['Tiempo de entrega', sem + ' semana(s) a partir del anticipo y la orden de compra firmada.'],
        ['Vigencia', cond.vigenciaDias + ' días naturales a partir de la fecha de emisión.'],
        ['Cambios de alcance', cond.cambiosAlcance],
        ['Cancelación', cond.cancelacion]
      ],
      garantia: cond.garantiaMeses + ' meses a partir de la fecha de aceptación, ' + tx.garantia,
      firmas: ['Por Solmei', 'Por el cliente']
    };
  }

  function fechaLarga(iso) { return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }); }
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  function docToMarkdown(d) {
    var L = [];
    L.push('# Propuesta ' + d.folio + (d.revision > 1 ? ' (revisión ' + d.revision + ')' : ''));
    if (d.borrador) L.push('', '> BORRADOR. La propuesta aún no tiene la confirmación final de gerencia o la cotización no se ha generado.');
    L.push('', '**Cliente:** ' + d.cliente + (d.planta ? ' | **Planta:** ' + d.planta : ''), '**Proyecto:** ' + d.titulo, '**Fecha:** ' + fechaLarga(d.fecha));
    if (d.contacto) L.push('**Contacto:** ' + d.contacto);
    L.push('', '## Objetivo', '', d.objetivo, '', '## Descripción del equipo', '', d.descripcion);
    d.disciplinas.forEach(function (x) { L.push('', '**' + x.titulo + ':** ' + x.texto); });
    L.push('', '## Alcance');
    d.alcance.forEach(function (s) { L.push('', '### ' + s.num + '. ' + s.titulo, ''); s.items.forEach(function (i, k) { L.push('- ' + s.num + '.' + (k + 1) + ' ' + i); }); });
    L.push('', '## Materiales', '', '| Sección | Código | Descripción | Cantidad | Unidad | P. unitario | Importe |', '|---|---|---|---:|---|---:|---:|');
    d.materiales.forEach(function (m) { L.push('| ' + m.seccion + ' | ' + m.codigo + ' | ' + m.descripcion + ' | ' + m.cantidad + ' | ' + m.unidad + ' | ' + money(m.precio) + ' | ' + money(m.importe) + ' |'); });
    L.push('| | | | | | **Total materiales** | **' + money(d.materialesTotal) + '** |');
    L.push('', '## Personal especializado', '', '| Rol | Horas | Personas | Días |', '|---|---:|---:|---:|');
    d.personal.forEach(function (p) { L.push('| ' + p.rol + ' | ' + p.horas + ' | ' + p.personas + ' | ' + p.dias + ' |'); });
    L.push('', d.viaticosTexto);
    L.push('', '## Condiciones de seguridad', '', d.seguridad, '', '## Responsabilidades del cliente', ''); d.responsabilidades.forEach(function (x) { L.push('- ' + x); });
    L.push('', '## Exclusiones', ''); d.exclusiones.forEach(function (x) { L.push('- ' + x); });
    L.push('', '## Entrega y aceptación', '', d.entrega, '', '## Documentación para usuario', '', d.documentacion);
    if (d.supuestos.length) { L.push('', '## Supuestos considerados', ''); d.supuestos.forEach(function (x) { L.push('- ' + x); }); }
    L.push('', '## Costo de cotización', '', '> **Costo total:** ' + money(d.costo.total), '> **Póliza del anticipo:** ' + money(d.costo.poliza), '> **Costo total de la propuesta:** ' + money(d.costo.totalPropuesta), '>', '> Importes en pesos mexicanos (MXN) más IVA (' + Math.round(d.iva * 100) + '%).');
    L.push('', '## Condiciones comerciales', '', '| Concepto | Condición |', '|---|---|');
    d.condiciones.forEach(function (r) { L.push('| ' + r[0] + ' | ' + r[1] + ' |'); });
    L.push('', '## Garantía', '', d.garantia, '', '## Firmas', '', '| ' + d.firmas[0] + ' | ' + d.firmas[1] + ' |', '|---|---|', '| Nombre y firma: | Nombre y firma: |');
    return L.join('\n');
  }

  function docToHTML(d, standalone) {
    var h = [];
    var tabla = function (cab, filas, num) {
      return '<div class="tw"><table><thead><tr>' + cab.map(function (c, i) { return '<th' + (num && num.indexOf(i) >= 0 ? ' class="n"' : '') + '>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        filas.map(function (f) { return '<tr>' + f.map(function (c, i) { return '<td' + (num && num.indexOf(i) >= 0 ? ' class="n"' : '') + '>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    };
    h.push('<article class="cot' + (d.borrador ? ' es-borrador' : '') + '">');
    h.push('<header class="cot-portada">' + (d.foto ? '<img src="' + esc(d.foto) + '" alt="Imagen del proyecto">' : '<div class="cot-img" role="img" aria-label="Espacio para la imagen del proyecto">Imagen del proyecto</div>') +
      '<div><p class="cot-kicker">Propuesta comercial Solmei' + (d.borrador ? ' · BORRADOR' : '') + '</p><h1>' + esc(d.titulo) + '</h1>' +
      '<p class="cot-meta"><span>Folio <b class="mono">' + esc(d.folio) + '</b>' + (d.revision > 1 ? ' · rev. ' + d.revision : '') + '</span><span>' + esc(fechaLarga(d.fecha)) + '</span></p>' +
      '<p class="cot-meta"><span>Cliente: <b>' + esc(d.cliente) + '</b></span>' + (d.planta ? '<span>Planta: ' + esc(d.planta) + '</span>' : '') + (d.contacto ? '<span>Contacto: ' + esc(d.contacto) + '</span>' : '') + '</p></div></header>');
    h.push('<section><h2>Objetivo</h2><p>' + esc(d.objetivo) + '</p></section>');
    h.push('<section><h2>Descripción del equipo</h2><p>' + esc(d.descripcion) + '</p>' + d.disciplinas.map(function (x) { return '<p><b>' + esc(x.titulo) + '.</b> ' + esc(x.texto) + '</p>'; }).join('') + '</section>');
    h.push('<section><h2>Alcance</h2>' + d.alcance.map(function (s) { return '<h3>' + esc(s.num) + '. ' + esc(s.titulo) + '</h3><ul class="num">' + s.items.map(function (i, k) { return '<li><span class="mono">' + esc(s.num + '.' + (k + 1)) + '</span> ' + esc(i) + '</li>'; }).join('') + '</ul>'; }).join('') + '</section>');
    h.push('<section><h2>Materiales</h2>' + tabla(['Sección', 'Código', 'Descripción', 'Cant.', 'Unidad', 'P. unitario', 'Importe'],
      d.materiales.map(function (m) { return [esc(m.seccion), '<span class="mono">' + esc(m.codigo) + '</span>', esc(m.descripcion), esc(m.cantidad), esc(m.unidad), esc(money(m.precio)), esc(money(m.importe))]; }).concat([['', '', '', '', '', '<b>Total materiales</b>', '<b>' + esc(money(d.materialesTotal)) + '</b>']]), [3, 5, 6]) + '</section>');
    h.push('<section><h2>Personal especializado</h2>' + tabla(['Rol', 'Horas', 'Personas', 'Días'], d.personal.map(function (p) { return [esc(p.rol), esc(p.horas), esc(p.personas), esc(p.dias)]; }), [1, 2, 3]) + '<p class="nota">' + esc(d.viaticosTexto) + '</p></section>');
    h.push('<section><h2>Condiciones de seguridad</h2><p>' + esc(d.seguridad) + '</p></section>');
    h.push('<section><h2>Responsabilidades del cliente</h2><ul>' + d.responsabilidades.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>');
    h.push('<section><h2>Exclusiones</h2><ul>' + d.exclusiones.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>');
    h.push('<section><h2>Entrega y aceptación</h2><p>' + esc(d.entrega) + '</p></section>');
    h.push('<section><h2>Documentación para usuario</h2><p>' + esc(d.documentacion) + '</p></section>');
    if (d.supuestos.length) h.push('<section><h2>Supuestos considerados</h2><ul>' + d.supuestos.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>');
    h.push('<section><h2>Costo de cotización</h2><div class="cot-costo" role="group" aria-label="Costo de cotización"><div><span>Costo total</span><b>' + esc(money(d.costo.total)) + '</b></div><div><span>Póliza del anticipo</span><b>' + esc(money(d.costo.poliza)) + '</b></div><div class="tot"><span>Costo total de la propuesta</span><b>' + esc(money(d.costo.totalPropuesta)) + '</b></div><p>Importes en pesos mexicanos (MXN) más IVA (' + Math.round(d.iva * 100) + '%).</p></div></section>');
    h.push('<section><h2>Condiciones comerciales</h2>' + tabla(['Concepto', 'Condición'], d.condiciones.map(function (r) { return ['<b>' + esc(r[0]) + '</b>', esc(r[1])]; })) + '</section>');
    h.push('<section><h2>Garantía</h2><p>' + esc(d.garantia) + '</p></section>');
    h.push('<section class="firmas"><h2>Firmas</h2><div>' + d.firmas.map(function (f) { return '<div class="firma"><span class="linea"></span><p>' + esc(f) + '</p><p class="nota">Nombre y firma</p></div>'; }).join('') + '</div></section>');
    h.push('</article>');
    var body = h.join('\n');
    if (!standalone) return body;
    return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>' + esc(d.folio) + '</title><meta name="viewport" content="width=device-width, initial-scale=1"><style>' +
      'body{font:14px/1.5 system-ui,sans-serif;color:#14202b;max-width:860px;margin:24px auto;padding:0 20px}h1{font-size:26px;margin:.2em 0}h2{font-size:17px;border-bottom:2px solid #0f6b8f;padding-bottom:4px;margin-top:28px}h3{font-size:14px}' +
      'table{border-collapse:collapse;width:100%;font-size:13px}th,td{border:1px solid #c9d1d8;padding:6px 8px;text-align:left;vertical-align:top}th{background:#eef2f5}.n{text-align:right}.mono{font-family:ui-monospace,monospace}' +
      '.cot-img{height:160px;background:#eef2f5;display:flex;align-items:center;justify-content:center;color:#5c6b78;margin-bottom:12px}.cot-portada img{max-width:100%;max-height:260px}.cot-kicker{color:#0f6b8f;font-weight:600}.cot-meta span{margin-right:16px}' +
      '.cot-costo{border:2px solid #14202b;padding:14px 18px;max-width:460px}.cot-costo div{display:flex;justify-content:space-between;padding:4px 0}.cot-costo .tot{border-top:1px solid #14202b;font-size:16px;margin-top:6px;padding-top:8px}.cot-costo p{font-size:12px;margin:8px 0 0}' +
      '.firmas>div{display:flex;gap:48px;margin-top:48px}.firma{flex:1;text-align:center}.linea{display:block;border-top:1px solid #14202b;margin-bottom:6px}.nota{color:#5c6b78;font-size:12px}ul.num{list-style:none;padding-left:0}' +
      '@media print{body{margin:0}}</style></head><body>' + body + '</body></html>';
  }

  /* -------------------------------------------------------------- hoja de Excel */
  function excelSheets(lev, cfg) {
    var P = lev.partidas, T = totales(lev), S = {};
    var estado = (D.ESTADOS.filter(function (e) { return e.id === lev.estado; })[0] || {}).label || lev.estado;
    var matRows = [['Sección', 'Código', 'Descripción', 'Unidad', 'Cantidad', 'Precio unitario (MXN)', 'Importe (MXN)', 'Estado', 'Origen']];
    P.materiales.forEach(function (m, i) { matRows.push([D.SECCIONES[m.seccion].label, m.codigo, m.descripcion, m.unidad, m.cantidad, m.precio, { t: 'n', f: 'E' + (i + 2) + '*F' + (i + 2), v: round2(m.cantidad * m.precio) }, m.confirmada ? 'Confirmada' : 'Por confirmar', m.origen]); });
    var nm = P.materiales.length;
    matRows.push(['', '', '', '', '', 'Total materiales', { t: 'n', f: nm ? 'SUM(G2:G' + (nm + 1) + ')' : '0', v: T.materiales }, '', '']);
    var horRows = [['Sección', 'Rol', 'Concepto', 'Horas', 'Tarifa por hora (MXN)', 'Importe (MXN)', 'Estado']];
    P.horas.forEach(function (x, i) { horRows.push([D.SECCIONES[x.seccion].label, D.ROLES_HORAS[x.rol], x.concepto, x.horas, x.tarifa, { t: 'n', f: 'D' + (i + 2) + '*E' + (i + 2), v: round2(x.horas * x.tarifa) }, x.confirmada ? 'Confirmada' : 'Por confirmar']); });
    var nh = P.horas.length;
    horRows.push(['', '', 'Total horas', { t: 'n', f: nh ? 'SUM(D2:D' + (nh + 1) + ')' : '0', v: T.horasTotal }, 'Total (MXN)', { t: 'n', f: nh ? 'SUM(F2:F' + (nh + 1) + ')' : '0', v: T.horas }, '']);
    var perRows = [['Rol', 'Personas en sitio', 'Días en sitio', 'Horas del rol', 'Estado']];
    P.personal.forEach(function (x) { perRows.push([D.ROLES_HORAS[x.rol], x.personas, x.dias, x.horas, x.confirmada ? 'Confirmada' : 'Por confirmar']); });
    var viaRows = [['Concepto', 'Unidad', 'Cantidad', 'Tarifa (MXN)', 'Importe (MXN)', 'Supuesto', 'Estado']];
    P.viaticos.forEach(function (x, i) { viaRows.push([x.concepto, x.unidad, x.cantidad, x.tarifa, { t: 'n', f: 'C' + (i + 2) + '*D' + (i + 2), v: round2(x.cantidad * x.tarifa) }, x.supuesto, x.confirmada ? 'Confirmada' : 'Por confirmar']); });
    var nv = P.viaticos.length;
    viaRows.push(['', '', '', 'Total viáticos', { t: 'n', f: nv ? 'SUM(E2:E' + (nv + 1) + ')' : '0', v: T.viaticos }, '', '']);
    var supRows = [['Tipo', 'Sección', 'Texto', 'Estado', 'Resolución']];
    (lev.supuestos || []).forEach(function (s) { supRows.push([s.tipo === 'faltante' ? 'Dato faltante' : 'Supuesto', s.seccion === 'general' ? 'General' : D.SECCIONES[s.seccion].label, s.texto, s.estado === 'resuelto' ? 'Resuelto' : 'Abierto', s.resolucion || '']); });
    var resRows = [
      ['Levantamiento', lev.numero || lev.id], ['Cliente', lev.cliente], ['Planta', lev.planta], ['Proyecto', lev.titulo], ['Estado', estado],
      ['Folio de cotización', lev.cotizacion ? lev.cotizacion.folio : 'Sin generar'], ['Exportado', new Date().toLocaleString('es-MX')], [],
      ['Concepto', 'Importe (MXN)'],
      ['Materiales', { t: 'n', f: 'Materiales!G' + (nm + 2), v: T.materiales }],
      ['Horas de ingeniería e instalación', { t: 'n', f: 'Horas!F' + (nh + 2), v: T.horas }],
      ['Viáticos y viajes', { t: 'n', f: 'Viáticos!E' + (nv + 2), v: T.viaticos }],
      ['Costo total (más IVA)', { t: 'n', f: 'SUM(B10:B12)', v: T.total }]
    ];
    if (!(lev.gerencia && lev.gerencia.confirmado)) resRows.splice(6, 0, ['Aviso', 'BORRADOR: la propuesta aún no tiene confirmación final de gerencia.']);
    S['Resumen'] = resRows; S['Materiales'] = matRows; S['Horas'] = horRows; S['Personal'] = perRows; S['Viáticos'] = viaRows; S['Supuestos'] = supRows;
    if (!(lev.gerencia && lev.gerencia.confirmado)) { /* la fila de aviso desplaza una fila: reajustar referencias */
      S['Resumen'][10][1].f = 'Materiales!G' + (nm + 2); S['Resumen'][11][1].f = 'Horas!F' + (nh + 2); S['Resumen'][12][1].f = 'Viáticos!E' + (nv + 2); S['Resumen'][13][1].f = 'SUM(B11:B13)';
    }
    return S;
  }

  function csv(rows) {
    return rows.map(function (r) { return r.map(function (c) { var s = String(c == null ? '' : c); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(','); }).join('\n');
  }

  /* --------------------------------------------- pendientes, alertas, métricas, similares */
  function pendientesPara(rol, levs) {
    var out = [];
    levs.forEach(function (l) {
      var base = { levId: l.id, titulo: l.titulo, cliente: l.cliente };
      if (rol === 'aplicaciones' || rol === 'gerencia') {
        if (l.estado === 'cargado') out.push(Object.assign({ tipo: 'procesar', texto: 'Generar la propuesta' }, base));
      }
      if (rol === 'aplicaciones') {
        if (l.estado === 'confirmado') out.push(Object.assign({ tipo: 'cotizar', texto: 'Generar la cotización' }, base));
        if (l.estado === 'cotizado') out.push(Object.assign({ tipo: 'enviar', texto: 'Enviar la cotización al cliente' }, base));
        if (['propuesta', 'en_revision', 'lista_gerencia'].indexOf(l.estado) >= 0) { var n = faltantesAbiertos(l).length; if (n) out.push(Object.assign({ tipo: 'resolver', texto: 'Resolver ' + n + ' dato(s) faltante(s)' }, base)); }
      }
      if (rol === 'gerencia' && l.estado === 'lista_gerencia') out.push(Object.assign({ tipo: 'confirmar_final', texto: 'Confirmar la propuesta final' }, base));
      if (['controles', 'automatizacion', 'proyectos', 'gerencia'].indexOf(rol) >= 0 && rol !== 'gerencia' && (l.estado === 'propuesta' || l.estado === 'en_revision')) {
        var pend = SECC_EDIT[rol].filter(function (s) { return !(l.rev && l.rev[s] && l.rev[s].confirmado); });
        if (pend.length) out.push(Object.assign({ tipo: 'revisar', secciones: pend, texto: 'Revisar ' + pend.map(function (s) { return D.SECCIONES[s].label; }).join(' y ') }, base));
      }
    });
    return out;
  }

  function alertas(levs, cfg, now) {
    var out = [], dias = cfg.alertaDiasRevision || 2;
    levs.forEach(function (l) {
      var edad = (now - new Date(l.actualizadoEn || l.creadoEn).getTime()) / DAY;
      if ((l.estado === 'propuesta' || l.estado === 'en_revision') && edad > dias) out.push({ id: 'lenta-' + l.id, tipo: 'revision_lenta', nivel: 'alta', levId: l.id, texto: l.titulo + ' lleva ' + Math.floor(edad) + ' día(s) en revisión sin movimiento.', destinatarios: ['gerencia', 'controles', 'automatizacion', 'proyectos'] });
      if (['propuesta', 'en_revision', 'lista_gerencia'].indexOf(l.estado) >= 0) { var f = faltantesAbiertos(l).length; if (f) out.push({ id: 'falt-' + l.id, tipo: 'faltantes', nivel: 'media', levId: l.id, texto: l.titulo + ' tiene ' + f + ' dato(s) faltante(s) sin resolver. Bloquean la confirmación final.', destinatarios: ['aplicaciones', 'gerencia'] }); }
      if (l.estado === 'confirmado' && l.gerencia && l.gerencia.en && (now - new Date(l.gerencia.en).getTime()) > DAY) out.push({ id: 'sincot-' + l.id, tipo: 'sin_cotizar', nivel: 'media', levId: l.id, texto: l.titulo + ' está confirmado hace más de un día y no tiene cotización.', destinatarios: ['aplicaciones'] });
      if (l.estado === 'cotizado' && l.cotizacion && (now - new Date(l.cotizacion.generadaEn).getTime()) > DAY) out.push({ id: 'sinenv-' + l.id, tipo: 'sin_enviar', nivel: 'media', levId: l.id, texto: 'La cotización ' + l.cotizacion.folio + ' lleva más de un día sin enviarse al cliente.', destinatarios: ['aplicaciones'] });
    });
    return out;
  }

  function metricas(levs, cfg, now, periodoDias) {
    var L = levs.filter(function (l) { return !periodoDias || (now - new Date(l.creadoEn).getTime()) <= periodoDias * DAY; });
    var porEstado = {};
    D.ESTADOS.forEach(function (e) { porEstado[e.id] = 0; });
    L.forEach(function (l) { porEstado[l.estado] = (porEstado[l.estado] || 0) + 1; });
    var env = L.filter(function (l) { return l.cotizacion && l.cotizacion.enviada && !l.cotizacion.obsoleta; }).map(function (l) {
      return { id: l.id, titulo: l.titulo, cliente: l.cliente, horas: round2((new Date(l.cotizacion.enviada.en) - new Date(l.creadoEn)) / 3600000) };
    });
    var prom = env.length ? round2(env.reduce(function (a, x) { return a + x.horas; }, 0) / env.length) : null;
    var acep = 0, tot = 0;
    L.forEach(function (l) {
      if (l.gerencia && l.gerencia.confirmado && l.propuestasIniciales) {
        tot += l.propuestasIniciales;
        acep += listaPartidas(l).filter(function (p) { return p.origen === 'propuesta' && !p.editada; }).length;
      }
    });
    return { total: L.length, porEstado: porEstado, enviadas: env, tiempoPromedioHoras: prom, aceptacion: { aceptadas: acep, total: tot, pct: tot ? Math.round(acep * 1000 / tot) / 10 : null }, baseHoras: cfg.lineaBaseHoras, metaHoras: cfg.metaHoras };
  }

  function similares(lev, levs, cfg, topN) {
    var cat = catalogoMap(cfg), tags = lev.tags || detectTags(lev), fuentes = [];
    D.HIST.forEach(function (h) {
      var tot = 0;
      var partidas = h.partidas.map(function (p) { var c = cat[p[0]]; tot += c ? c.precio * p[1] : 0; return { codigo: p[0], descripcion: c ? c.descripcion : p[0], cantidad: p[1], unidad: c ? c.unidad : 'pza' }; });
      fuentes.push({ id: h.id, folio: h.folio, cliente: h.cliente, titulo: h.titulo, tags: h.tags, total: round2(tot), partidas: partidas, hist: true });
    });
    levs.forEach(function (o) {
      if (o.id === lev.id || !o.cotizacion || !o.partidas) return;
      fuentes.push({ id: o.id, folio: o.cotizacion.folio, cliente: o.cliente, titulo: o.titulo, tags: o.tags || [], total: o.cotizacion.totales.total, partidas: o.partidas.materiales.map(function (m) { return { codigo: m.codigo, descripcion: m.descripcion, cantidad: m.cantidad, unidad: m.unidad }; }), hist: false });
    });
    var propios = {};
    ((lev.partidas && lev.partidas.materiales) || []).forEach(function (m) { propios[m.codigo] = 1; });
    return fuentes.map(function (f) {
      var inter = f.tags.filter(function (t) { return tags.indexOf(t) >= 0; }).length;
      var uni = tags.concat(f.tags.filter(function (t) { return tags.indexOf(t) < 0; })).length;
      f.similitud = uni ? Math.round(inter * 100 / uni) : 0;
      f.partidas = f.partidas.map(function (p) { return Object.assign({ enLev: !!propios[p.codigo] }, p); });
      return f;
    }).filter(function (f) { return f.similitud > 0; }).sort(function (a, b) { return b.similitud - a.similitud; }).slice(0, topN || 3);
  }

  return {
    clone: clone, norm: norm, uid: uid, iso: iso, money: money, round2: round2, esc: esc, csv: csv, fail: fail, fechaLarga: fechaLarga,
    puede: puede, SECC_EDIT: SECC_EDIT, catalogoMap: catalogoMap, detectTags: detectTags, faltantesGenerales: faltantesGenerales,
    heuristicRaw: heuristicRaw, promptFor: promptFor, validarRaw: validarRaw, normalizar: normalizar,
    crearLevantamiento: crearLevantamiento, procesar: procesar, editarPartida: editarPartida, agregarPartida: agregarPartida, eliminarPartida: eliminarPartida,
    confirmarPartida: confirmarPartida, confirmarSeccion: confirmarSeccion, resolverSupuesto: resolverSupuesto, reabrirSupuesto: reabrirSupuesto,
    confirmarFinal: confirmarFinal, reabrir: reabrir, generarCotizacion: generarCotizacion, marcarEnviada: marcarEnviada,
    recomputeEstado: recomputeEstado, recalcViaticos: recalcViaticos, listaPartidas: listaPartidas, faltantesAbiertos: faltantesAbiertos, log: log,
    totales: totales, costosCotizacion: costosCotizacion, cotizacionDoc: cotizacionDoc, docToMarkdown: docToMarkdown, docToHTML: docToHTML, excelSheets: excelSheets,
    pendientesPara: pendientesPara, alertas: alertas, metricas: metricas, similares: similares, tiempoEntregaSemanas: tiempoEntregaSemanas, folioDe: folioDe
  };
});
