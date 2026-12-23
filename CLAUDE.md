# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es

"Asistente de cotización Solmei": app web de una sola página, sin build ni dependencias npm, pensada para publicarse como artifact de Claude. Convierte un levantamiento técnico (notas, PDF, fotos) en una propuesta de alcance, materiales y horas; ingeniería la revisa por sección, gerencia la confirma y se genera la cotización (HTML, Markdown, Excel). Todo el texto de la interfaz está en español de México. Precios, clientes e históricos de `data.js` son ejemplos inventados. Los datos reales (clientes, personal, tarifas, base de precios) viven en `datos/`, que está en `.gitignore` porque el repositorio es público.

## Comandos

No hay `package.json`, linter ni suite de pruebas.

- Servir localmente: `python3 -m http.server 8000` y abrir `http://localhost:8000`. Fuera de Claude no existe `window.claude`, así que la app corre en modo memoria (sin nube ni IA, con datos de ejemplo).
- Probar el motor de reglas sin navegador. `data.js` y `engine.js` son UMD y cargan en Node con `require`:
  ```bash
  node -e "const E=require('./engine.js'); const D=require('./data.js'); const a={rol:'aplicaciones'}; const l=E.crearLevantamiento({cliente:'Demo',titulo:'Prueba',notas:'Banda con sensores y HMI de 7 pulgadas'},a,Date.now()); E.procesar(l,E.heuristicRaw(l),'reglas',D.CONFIG_DEFAULT,a,Date.now()); console.log(l.estado, E.totales(l))"
  ```

## Arquitectura

Scripts clásicos (sin módulos) cargados en este orden por `index.html`; cada uno depende de los globales del anterior:

1. `data.js` → `window.SOLMEI_DATA`: roles, secciones, estados, `CATALOGO` (filas `[codigo, disciplina, descripcion, unidad, precio]`), `CRITERIOS` técnicos, `HIST` (cotizaciones previas para "similares"), `CONFIG_DEFAULT` (tarifas, viáticos, anticipo, textos).
2. `engine.js` → `window.Engine`: reglas de negocio como funciones puras que mutan el objeto levantamiento. Hace de "backend". Toda regla nueva de permisos, estados o totales va aquí, no en la UI.
3. SheetJS desde CDN (`XLSX`), usado solo para exportar Excel en `ui2.js`.
4. `core.js` → `window.App` y el estado global `App.S`: persistencia, arranque, llamadas a IA, descargas.
5. `ui1.js` (estructura, dashboard, lista, formulario, común de ingeniería, actividad, configuración), `ui3.js` (clientes, base de precios, selector de materiales, mano de obra, viáticos y pestaña Precio; registra `ui.extA`/`ui.extF`, que `ui2.js` copia a sus mapas) y `ui2.js` (detalle del levantamiento, modales, cotización, eventos). `ui2.js` llama `App.boot()` al final.

### Flujo de datos

- La UI es render completo por cadena HTML: `ui.render()` (`ui1.js`) reconstruye la vista según `S.view`, `S.levId` y `S.tab`. No hay framework ni DOM diffing.
- Eventos delegados en `document`: los elementos llevan `data-act="nombre"` y se resuelven en el mapa `A` de `ui2.js`; los formularios usan `data-form` y el mapa `F`. Para una acción nueva, agrega la entrada en `A`/`F` y el atributo en el HTML generado.
- Para modificar un levantamiento usa `mutar`/`mutarT` (`ui2.js`): clonan, aplican la función del Engine, y si devuelve `{changed:false}` no persisten. Los errores del Engine se lanzan con `fail(code, msg)` y se muestran como toast.
- `App.persistLev` actualiza primero `S.levs` y vuelve a renderizar; luego escribe en la nube con una cola por id (`enqueue`) para no pisar escrituras.

### Plataforma (window.claude)

`App.cap(name)` envuelve `window.claude.use(name)` y devuelve `null` si no está disponible. Todo debe seguir funcionando con `null`:

- `db`: base estilo Firestore. Colecciones `levantamientos/{id}`, `fotos/{levId}_{fotoId}` y `audios/{levId}_{audioId}` (ambas con dataURL) y documento `config/main`. Se escucha con `onSnapshot`. Si no hay `db` o no responde en 10 s, la app pasa a `S.storage = 'memoria'`/`'sin-conexion'` y carga `App.buildSeeds`.
- `user`: si `can('data.write')` es falso, `S.readOnly = true` y los cambios quedan solo en pantalla.
- `sample`: IA. La propuesta recibe notas, texto del PDF (hasta 12,000 caracteres), hasta `App.MAX_FOTOS_IA` (6) fotos y hasta 200 materiales de la base de precios (`App.candidatosLev`: ids ya escritos en el texto, los 4 mejores de cada renglón y los mejores del texto completo; la búsqueda por palabras de `App.candidatosBase` usa `App.SINONIMOS`). Con base de precios cargada, el prompt no manda el catálogo de ejemplo: cada material se revisa contra la base y lo que no tiene equivalente llega como `NUEVO` (partida sin precio y faltante "cotizar con proveedor"). Al subir un PDF, `App.resumirPdf` arma un resumen fijo (datos de la solicitud, qué se va a hacer, cómo se va a hacer, materiales, pendientes) y `App.revisarEnBase` marca cada renglón de MATERIALES con el id y precio de la base o "No está en la base". Si la IA responde con un id de la base (M#####), `App.resolverBase` lo convierte en partida con proveedor, precio y entrega antes de `E.validarRaw`. El PDF se lee en el navegador con pdf.js (`vendor/`, cargado solo al subir un PDF, `App.leerPdf`); su texto se copia al campo del requerimiento y, si es escaneado, sus primeras páginas se agregan como fotos.
- Antes de esto: `App.generarPropuesta` pide JSON con `E.promptFor`, lo valida con `E.validarRaw` y, si falla, cae a `E.heuristicRaw` (motor de reglas por palabras clave). El chat del levantamiento y la "común de ingeniería" tienen respaldo local (`App.respuestaLocal`, `App.buscarComun`). Mantén siempre ese respaldo.

- `dictation`: dictado de las notas del levantamiento (`App.voz` en `core.js`). `start()` se llama directo desde el clic, sin nada esperado antes; por eso la capacidad se resuelve al arrancar. Fuera de Claude se usa `webkitSpeechRecognition` (es-MX). En paralelo, `MediaRecorder` graba el audio (24 kbps, 3 min y 3 audios por levantamiento como máximo) y se guarda como adjunto `tipo: 'audio'`. Si falta el micrófono o el dictado, la app avisa y sigue con lo que sí funcione. Al publicar como artifact hay que declarar `dictation` además de `db`, `user` y `sample`.

`editing()` en `ui1.js` bloquea el render completo mientras el formulario de nuevo levantamiento tiene datos o hay una grabación activa; así una actualización de la nube no borra lo escrito. La UI de voz se actualiza en su propio contenedor (`ui.renderVoz`, `ui.renderDraftAdj`).

### Reglas de negocio clave (engine.js)

- Permisos por rol en `puede(rol, accion, ctx)` y `SECC_EDIT`. Solo Aplicaciones y Gerencia crean, procesan, cotizan, envían y eliminan. Controles edita `controles`; Automatización edita `automatizacion` y `mecanica`; Proyectos edita `proyectos` (personal, viáticos, viajes); Gerencia edita todo.
- El estado no se asigna a mano: `recomputeEstado` lo deriva de `procesado`, `rev[seccion].confirmado`, `gerencia.confirmado` y `cotizacion` (`cargado → propuesta → en_revision → lista_gerencia → confirmado → cotizado → enviado`).
- Editar una partida invalida la confirmación de su sección y la de gerencia (`invalidar`). Con cotización vigente todo queda bloqueado (`bloqueado`) hasta que Gerencia use `reabrir`.
- Los viáticos se recalculan a partir del personal y la ubicación (`planViaticos`, `recalcViaticos`).
- Las cotizaciones se representan primero como objeto (`cotizacionDoc`) y de ahí salen `docToHTML`, `docToMarkdown` y `excelSheets`.

### Preferencias locales

`localStorage` guarda solo tema (`solmei_theme`), rol activo (`solmei_rol`) y notificaciones vistas (`solmei_seen`). El rol se elige en la interfaz; no hay autenticación real por rol.

## Convenciones

- ES5 en todos los archivos (`var`, `function`, IIFE con `'use strict'`), sin transpilación. Respeta ese estilo.
- Escapa todo texto dinámico con `E.esc` antes de concatenarlo en HTML.
- Dinero con `E.money` y redondeo con `E.round2`; fechas con `App.fmtFecha` y `App.fmtDia` (locale `es-MX`).
- Textos para el usuario y prompts de IA en español, sin guiones largos.

## Datos reales (`datos/`, fuera de git)

- Se generan desde los Excel de Solmei: `python3 -I herramientas/importar_excel.py Base_de_precios.xlsx LM_Y_COT.xlsm datos`. Salen `datos/base.json` (empresas con clave, marketing y colchón; contactos; personal; mano de obra; viáticos; transporte; márgenes) y `datos/materiales.json` (base de precios 2026).
- `App.cargarDatos()` (`core.js`) los lee al arrancar. Si no existen, la app usa los ejemplos de `data.js`. Al publicar el artifact se suben como archivos del artifact; nunca se suben a GitHub.
- Altas y cambios de empresas, contactos y personal se guardan en la db (`empresas/{id}`, `contactos/{id}`, `personal/{id}`) y se sobreponen a `base.json` por id.

## Formatos de Solmei (formatos.js)

- La pestaña Cotización descarga la propuesta en el formato Word de Solmei (`App.propuestaWord`) y el Excel LM y COT (`App.excelLmCot`). Las plantillas están en `datos/plantillas/` (fuera de git) y salen de los archivos originales con `python3 -I herramientas/plantillas.py FORMATO_DE_PROPUESTA.docx LM_Y_COT.xlsm datos/plantillas`.
- Se edita el XML con JSZip (`vendor/jszip.min.js`, cargado solo al descargar), así se conservan diseño, fórmulas y macros. El Word usa marcas `«CAMPO»` y renglones `«L:lista»` que se repiten. El Excel llena COTIZACION (partida A con el precio de venta) y LM PARTIDA A (materiales eléctricos 15 a 26 y mecánicos 31 a 49, mano de obra agrupada 54 a 62, viáticos 67 a 69, transporte 74 a 77 y los % de la cascada en H83 a H89); quita los resultados guardados de las fórmulas y `calcChain.xml` para que Excel recalcule al abrir. El total de K90 coincide con el subtotal de la app.
- Cuando Michelle pida una propuesta en el chat, se arma con estas mismas funciones (por ejemplo con Playwright sobre la app local) o a mano sobre las mismas plantillas.

## Precio de venta (engine.js)

Misma cascada que las hojas LM PARTIDA: costo directo (materiales con IVA opcional × 1.16 por partida + mano de obra + viáticos) → + ganancia (30 %, sin redondeo) → + factor de riesgo (10 %) → + colchón para descuento (% de la empresa) → + marketing (% de la empresa), cada paso con ROUNDUP a pesos. Al final se resta el descuento al cliente (hoja COTIZACIÓN). `parametrosPrecio` resuelve cada % en orden general → empresa → cambio en la cotización (`lev.precio`); `editarPrecio` exige el permiso `margen` (Aplicaciones y Gerencia). La cotización guarda el precio como foto (`cotizacion.precio`). El documento para el cliente no muestra costos de materiales.

Mano de obra: técnicos y ayudantes por día, programación y diseño por hora, servicios terciarios con monto libre (`unidad` en `cfg.manoObra`). Importe = cantidad × personas × monto (`impHor`).

## Versión web (Netlify + Supabase)

- `nube.js` (cargado antes de `data.js`, junto con `vendor/supabase.min.js`) solo se activa fuera de Claude y fuera de localhost (o en localhost con `?nube`). Pide iniciar sesión con Supabase (correo y contraseña o enlace por correo; solo cuentas `@solmeiautomation.com`) y crea un `window.claude` equivalente: `db` sobre la tabla `docs` (col, id, data jsonb; tiempo real con `postgres_changes`), `user`, `sample` (función de Supabase `ia`, que llama a la API de Anthropic con el secreto `ANTHROPIC_API_KEY`, máximo 4 imágenes) y `downloads`. `ui2.js` espera `window.SOLMEI_LISTO` antes de `App.boot()`.
- Los archivos de `datos/` se sirven desde la tabla `archivos` (partes base64), interceptando `fetch('datos/...')`. Nunca se suben a GitHub ni a Netlify.
- Esquema y políticas RLS en `supabase/esquema.sql`; la función en `supabase/functions/ia/index.ts`. Netlify publica la carpeta tal cual (`netlify.toml`, sin build).
