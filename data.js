/* Datos de referencia de la aplicación. Todos los precios, tarifas, clientes y cotizaciones previas son EJEMPLOS INVENTADOS. */
(function (root) {
  'use strict';
  var D = {};

  D.ROLES = {
    aplicaciones: { label: 'Ingeniero en aplicaciones', corto: 'Aplicaciones' },
    controles: { label: 'Ingeniero en controles', corto: 'Controles' },
    automatizacion: { label: 'Ingeniero en automatización', corto: 'Automatización' },
    proyectos: { label: 'Ingeniero en proyectos', corto: 'Proyectos' },
    gerencia: { label: 'Gerencia de ingeniería', corto: 'Gerencia' }
  };

  D.SECCIONES = {
    controles: { label: 'Controles', revisor: 'controles' },
    automatizacion: { label: 'Automatización', revisor: 'automatizacion' },
    mecanica: { label: 'Mecánica', revisor: 'automatizacion' },
    proyectos: { label: 'Proyectos (personal, viáticos y viajes)', revisor: 'proyectos' }
  };

  D.DISCIPLINAS = ['controles', 'automatizacion', 'mecanica'];

  D.ROLES_HORAS = {
    programacion: 'Programación',
    diseno: 'Diseño',
    tecnicos: 'Técnicos',
    ayudantes: 'Ayudantes'
  };

  D.ESTADOS = [
    { id: 'cargado', label: 'Cargado' },
    { id: 'propuesta', label: 'Propuesta lista' },
    { id: 'en_revision', label: 'En revisión' },
    { id: 'lista_gerencia', label: 'Lista para gerencia' },
    { id: 'confirmado', label: 'Confirmado' },
    { id: 'cotizado', label: 'Cotización generada' },
    { id: 'enviado', label: 'Enviada' }
  ];

  /* codigo, disciplina, descripcion, unidad, precio (MXN, ejemplo) */
  D.CATALOGO = [
    ['CTL-PLC-S', 'controles', 'PLC compacto con 24 entradas y 16 salidas digitales', 'pza', 12500],
    ['CTL-PLC-M', 'controles', 'PLC modular con CPU, puerto Ethernet y fuente de rack', 'pza', 38000],
    ['CTL-IO-DI', 'controles', 'Módulo de 16 entradas digitales 24 VDC', 'pza', 3200],
    ['CTL-IO-DO', 'controles', 'Módulo de 16 salidas digitales 24 VDC', 'pza', 3400],
    ['CTL-IO-AI', 'controles', 'Módulo de 8 entradas analógicas', 'pza', 6800],
    ['CTL-HMI-7', 'controles', 'Pantalla HMI táctil de 7 pulgadas', 'pza', 14500],
    ['CTL-HMI-10', 'controles', 'Pantalla HMI táctil de 10 pulgadas', 'pza', 21000],
    ['CTL-VFD-1', 'controles', 'Variador de frecuencia hasta 1.5 HP', 'pza', 4800],
    ['CTL-VFD-3', 'controles', 'Variador de frecuencia hasta 5 HP', 'pza', 7900],
    ['CTL-VFD-10', 'controles', 'Variador de frecuencia hasta 10 HP', 'pza', 16500],
    ['CTL-SRV', 'controles', 'Servomotor con servo drive de 400 W', 'pza', 28500],
    ['CTL-SW', 'controles', 'Switch Ethernet industrial de 8 puertos', 'pza', 5200],
    ['CTL-PS', 'controles', 'Fuente de alimentación 24 VDC 10 A', 'pza', 3600],
    ['CTL-TAB', 'controles', 'Tablero eléctrico de control con montaje y rotulado', 'pza', 18500],
    ['CTL-CAB', 'controles', 'Cableado, canalización y conectores (lote)', 'lote', 6500],
    ['CTL-COL', 'controles', 'Torre de luces de 3 colores', 'pza', 1800],
    ['CTL-ESTOP', 'controles', 'Paro de emergencia con cuerpo y contactos', 'pza', 650],
    ['CTL-RELE-SEG', 'controles', 'Relevador de seguridad', 'pza', 4900],
    ['CTL-GUARD-SW', 'controles', 'Interruptor de seguridad para puerta', 'pza', 2100],
    ['CTL-CORT', 'controles', 'Cortina de luz de seguridad de 1 m', 'pza', 24500],
    ['AUT-SEN-FOT', 'automatizacion', 'Sensor fotoeléctrico difuso', 'pza', 820],
    ['AUT-SEN-IND', 'automatizacion', 'Sensor inductivo M18', 'pza', 380],
    ['AUT-SEN-ENC', 'automatizacion', 'Encoder incremental', 'pza', 2800],
    ['AUT-CAM', 'automatizacion', 'Cámara de visión industrial con lente e iluminación', 'pza', 45000],
    ['AUT-ROB', 'automatizacion', 'Robot articulado de 6 ejes, 10 kg de carga, con controlador', 'pza', 380000],
    ['AUT-GRIP', 'automatizacion', 'Pinza neumática paralela', 'pza', 3800],
    ['AUT-VAL', 'automatizacion', 'Válvula neumática 5/2 con bobina', 'pza', 1450],
    ['AUT-CIL', 'automatizacion', 'Cilindro neumático ISO 32 x 100', 'pza', 1650],
    ['AUT-FRL', 'automatizacion', 'Unidad de mantenimiento de aire (filtro, regulador, lubricador)', 'pza', 1900],
    ['AUT-BAL', 'automatizacion', 'Celda de carga con transmisor de peso', 'pza', 12500],
    ['MEC-BAN', 'mecanica', 'Banda transportadora modular', 'm', 18500],
    ['MEC-ROD', 'mecanica', 'Transportador de rodillos', 'm', 12500],
    ['MEC-MOT', 'mecanica', 'Motorreductor trifásico de 1 HP', 'pza', 6500],
    ['MEC-EST', 'mecanica', 'Estructura de acero al carbono', 'kg', 62],
    ['MEC-GUA', 'mecanica', 'Guarda perimetral de malla con postes', 'm', 3800],
    ['MEC-MES', 'mecanica', 'Mesa de trabajo en acero inoxidable', 'pza', 22000],
    ['MEC-SOP', 'mecanica', 'Soportes y bases para equipos (lote)', 'lote', 4500],
    ['MEC-TRA', 'mecanica', 'Transmisión: cadenas, piñones y chumaceras (lote)', 'lote', 5200],
    ['MEC-TOR', 'mecanica', 'Tornillería y accesorios (lote)', 'lote', 1800],
    ['MEC-PIN', 'mecanica', 'Pintura y acabado (lote)', 'lote', 6000]
  ].map(function (r) {
    return { codigo: r[0], disciplina: r[1], descripcion: r[2], unidad: r[3], precio: r[4] };
  });

  /* Criterios técnicos de ejemplo, simulan la "común de ingeniería" */
  D.CRITERIOS = [
    { id: 'C01', disciplina: 'controles', titulo: 'Selección de PLC', texto: 'Hasta 40 puntos de E/S digitales se usa PLC compacto. Arriba de 40 puntos, con comunicación a otros equipos o con más de un servo, se usa PLC modular. Dejar 20% de reserva de E/S.' },
    { id: 'C02', disciplina: 'controles', titulo: 'Variadores de frecuencia', texto: 'Dimensionar el variador por la corriente del motor, no solo por los HP. Incluir reactor de línea si el cable al motor supera 30 m o si la red de la planta es inestable.' },
    { id: 'C03', disciplina: 'controles', titulo: 'Seguridad en maquinaria', texto: 'Todo equipo con movimiento lleva paro de emergencia y relevador de seguridad. La cortina de luz o las guardas se definen con la evaluación de riesgos del cliente. Pedir el nivel de desempeño requerido antes de cotizar.' },
    { id: 'C04', disciplina: 'automatizacion', titulo: 'Sensores', texto: 'Usar fotoeléctricos para presencia de producto y inductivos para posición de partes metálicas. Si el entorno tiene polvo o lavado, pedir el grado de protección IP al cliente.' },
    { id: 'C05', disciplina: 'automatizacion', titulo: 'Neumática', texto: 'Cada cilindro lleva su válvula. Una unidad de mantenimiento de aire por línea de alimentación. Confirmar la presión disponible en planta, normalmente de 6 bar.' },
    { id: 'C06', disciplina: 'automatizacion', titulo: 'Visión industrial', texto: 'Pedir al cliente muestras buenas y malas del producto. Sin muestras no se puede garantizar el porcentaje de detección. Reservar horas para pruebas con producto real.' },
    { id: 'C07', disciplina: 'mecanica', titulo: 'Transportadores', texto: 'Confirmar ancho útil, velocidad, peso por metro y tipo de producto. Para producto con humedad se prefiere banda modular. El motorreductor se dimensiona con el peso total sobre la banda.' },
    { id: 'C08', disciplina: 'mecanica', titulo: 'Guardas y estructura', texto: 'Las guardas de malla se cotizan por metro lineal. La estructura se estima por kilogramo de acero. Anotar si el cliente exige acabado sanitario.' },
    { id: 'C09', disciplina: 'proyectos', titulo: 'Personal en sitio', texto: 'Un técnico cubre hasta 40 horas de instalación en una semana de trabajo normal. Los ayudantes no firman pruebas. Considerar un viaje adicional cuando la obra pase de 10 días.' },
    { id: 'C10', disciplina: 'proyectos', titulo: 'Viáticos', texto: 'Los viáticos se calculan por persona y por día en sitio. Hospedaje y viaje redondo solo aplican cuando la planta está fuera de la ciudad base de Solmei.' }
  ];

  /* Cotizaciones anteriores de ejemplo, para sugerir partidas parecidas */
  D.HIST = [
    { id: 'H1', folio: 'PROEJA250214A', cliente: 'Envases Ejemplo', titulo: 'Línea de transporte con inspección de nivel', fecha: '2025-02-14', tags: ['banda', 'sensores', 'vision', 'seguridad', 'hmi'], partidas: [['MEC-BAN', 6], ['MEC-MOT', 1], ['CTL-VFD-1', 1], ['AUT-CAM', 1], ['CTL-HMI-7', 1], ['CTL-PLC-S', 1]] },
    { id: 'H2', folio: 'PROEJB250603A', cliente: 'Lácteos Muestra', titulo: 'Paletizado con robot de 10 kg', fecha: '2025-06-03', tags: ['robot', 'seguridad', 'neumatica', 'hmi'], partidas: [['AUT-ROB', 1], ['AUT-GRIP', 1], ['MEC-GUA', 14], ['CTL-CORT', 1], ['CTL-RELE-SEG', 1], ['CTL-PLC-M', 1]] },
    { id: 'H3', folio: 'PROEJC250911A', cliente: 'Autopartes Prueba', titulo: 'Estación de ensamble con cilindros y sensores', fecha: '2025-09-11', tags: ['neumatica', 'sensores', 'estructura', 'hmi', 'seguridad'], partidas: [['AUT-CIL', 6], ['AUT-VAL', 6], ['AUT-SEN-FOT', 6], ['MEC-MES', 1], ['CTL-HMI-7', 1], ['CTL-PLC-S', 1]] },
    { id: 'H4', folio: 'PROEJD251020A', cliente: 'Bebidas Demo', titulo: 'Migración de PLC en llenadora', fecha: '2025-10-20', tags: ['retrofit', 'comunicacion', 'hmi'], partidas: [['CTL-PLC-M', 1], ['CTL-HMI-10', 1], ['CTL-SW', 1], ['CTL-IO-DI', 2], ['CTL-IO-DO', 2]] },
    { id: 'H5', folio: 'PROEJE251105A', cliente: 'Químicos Referencia', titulo: 'Dosificación con báscula y variadores', fecha: '2025-11-05', tags: ['pesaje', 'variador', 'comunicacion', 'hmi'], partidas: [['AUT-BAL', 2], ['CTL-VFD-3', 2], ['CTL-PLC-S', 1], ['CTL-HMI-7', 1], ['CTL-SW', 1]] },
    { id: 'H6', folio: 'PROEJF260122A', cliente: 'Textiles Ensayo', titulo: 'Posicionamiento con servos y transportador', fecha: '2026-01-22', tags: ['servo', 'banda', 'seguridad', 'hmi'], partidas: [['CTL-SRV', 3], ['MEC-BAN', 4], ['MEC-MOT', 1], ['CTL-PLC-M', 1], ['CTL-RELE-SEG', 1]] }
  ];

  D.CONFIG_DEFAULT = {
    iva: 0.16,
    polizaAnticipoPct: 0,
    anticipoPct: 50,
    alertaDiasRevision: 2,
    semanasSuministro: 6,
    lineaBaseHoras: null,
    metaHoras: null,
    tarifas: { programacion: 950, diseno: 850, tecnicos: 650, ayudantes: 350 },
    /* Valores de ejemplo. Los reales salen de datos/base.json (generado desde el Excel, fuera de git) y de Configuración. */
    margenes: { ganancia: 30, riesgo: 10 },
    aumento2027: 3.9,
    anioPrecio: 2026,
    manoObra: [
      { id: 'tecnico-en-planta', concepto: 'Técnico en planta', monto: 2000, unidad: 'dia' },
      { id: 'ayudante-planta', concepto: 'Ayudante planta', monto: 700, unidad: 'dia' },
      { id: 'tecnico-en-taller-solmei', concepto: 'Técnico en taller', monto: 1200, unidad: 'dia' },
      { id: 'ayudante-en-taller-solmei', concepto: 'Ayudante en taller', monto: 500, unidad: 'dia' },
      { id: 'horas-de-programacion-en-taller-solmei', concepto: 'Horas de programación en taller', monto: 1000, unidad: 'hora' },
      { id: 'horas-de-programacion-en-planta', concepto: 'Horas de programación en planta', monto: 1000, unidad: 'hora' },
      { id: 'horas-de-programacion-urgentes', concepto: 'Horas de programación urgentes', monto: 1500, unidad: 'hora' },
      { id: 'horas-de-diseno', concepto: 'Horas de diseño', monto: 350, unidad: 'hora' },
      { id: 'servicios-terciarios', concepto: 'Servicios terciarios', monto: 1, unidad: 'libre' }
    ],
    viaticosLista: [
      { id: 'comida-slp', concepto: 'Viáticos por persona por comida (local)', monto: 350, unidad: 'persona-dia' },
      { id: 'foraneo', concepto: 'Viáticos por persona por día foráneo', monto: 650, unidad: 'persona-dia' },
      { id: 'hotel', concepto: 'Hotel', monto: 1300, unidad: 'persona-noche' }
    ],
    transporteLista: [
      { id: 'km', concepto: 'Kilometraje taller a planta (km redondo)', monto: 5, unidad: 'km' },
      { id: 'local-1t', concepto: 'Transporte de material local (1 tonelada)', monto: 1200, unidad: 'viaje' },
      { id: 'local-35t', concepto: 'Transporte de material local (3.5 toneladas)', monto: 1800, unidad: 'viaje' },
      { id: 'foraneo', concepto: 'Transporte de material foráneo', monto: 0, unidad: 'viaje' },
      { id: 'especial', concepto: 'Equipo especial', monto: 0, unidad: 'viaje' }
    ],
    viaticos: { alimentos: 600, hospedaje: 1500, transporteLocal: 350, viajeRedondo: 3800 },
    precios: {},
    condiciones: {
      formaPago: '50% de anticipo con la orden de compra y 50% contra entrega y aceptación.',
      vigenciaDias: 30,
      garantiaMeses: 12,
      cambiosAlcance: 'Cualquier cambio al alcance se cotiza por separado y requiere aprobación por escrito antes de ejecutarse.',
      cancelacion: 'Si el cliente cancela después del anticipo, se cobran los materiales ya ordenados y las horas de ingeniería ejecutadas.'
    },
    textos: {
      seguridad: 'El equipo se diseña para cumplir con las normas de seguridad aplicables a maquinaria industrial en México y con los requisitos que el cliente indique por escrito antes de iniciar. El personal de Solmei usa el equipo de protección personal que exija la planta. Los trabajos en tableros energizados se hacen con procedimiento de bloqueo y etiquetado.',
      responsabilidades: [
        'Entregar la información técnica faltante antes de iniciar la ingeniería.',
        'Dar acceso a la planta, permisos de trabajo y áreas seguras para el personal de Solmei.',
        'Suministrar energía eléctrica, aire comprimido y red en el punto de conexión acordado.',
        'Designar un responsable para las pruebas y la aceptación.'
      ],
      exclusiones: [
        'Obra civil, anclajes en piso y modificaciones al edificio.',
        'Suministro de energía, aire comprimido y red hasta el punto de conexión.',
        'Equipos y componentes que no estén listados en esta propuesta.',
        'Capacitación adicional a la indicada en la entrega.'
      ],
      entrega: 'La entrega se considera completa cuando el equipo opera conforme al alcance, se realizan las pruebas acordadas con el cliente y se firma el acta de aceptación. El cliente cuenta con 5 días hábiles para hacer observaciones después de las pruebas.',
      documentacion: 'Manual de operación y mantenimiento, planos eléctricos y neumáticos actualizados, lista de materiales final y respaldo del programa del PLC y de la pantalla.',
      garantia: 'contra defectos de mano de obra y de programación. Los componentes conservan la garantía de su fabricante. La garantía no cubre mal uso, modificaciones sin autorización ni condiciones de operación fuera de lo especificado.'
    }
  };

  D.INTEGRACIONES = [
    { id: 'excel', nombre: 'Excel', estado: 'activa', detalle: 'La lista de materiales, horas, personal, viáticos y supuestos se exporta a un archivo .xlsx con fórmulas. La importación desde el Excel actual no está incluida.' },
    { id: 'correo', nombre: 'Correo', estado: 'parcial', detalle: 'La app prepara el asunto y el cuerpo del correo y registra el envío. El envío automático requiere conectar una cuenta de correo (paso pendiente de configuración).' },
    { id: 'comun', nombre: 'Común de ingeniería', estado: 'ejemplo', detalle: 'Hoy consulta datos de ejemplo. Falta definir el tipo de nube y el acceso (carpeta, SharePoint u otra).' },
    { id: 'erp', nombre: 'ERP', estado: 'pendiente', detalle: 'Decisión pendiente del PRD. Sin conexión.' },
    { id: 'whatsapp', nombre: 'WhatsApp', estado: 'pendiente', detalle: 'Decisión pendiente del PRD. Hoy los PDF que llegan por WhatsApp se cargan a mano.' }
  ];

  if (typeof module === 'object' && module.exports) module.exports = D;
  else root.SOLMEI_DATA = D;
})(typeof self !== 'undefined' ? self : this);
