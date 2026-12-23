/* Versión web (Netlify + Supabase).
   Fuera de Claude, pide iniciar sesión con Supabase y crea un window.claude equivalente:
   db (tabla docs), user, sample (función "ia" de Supabase con la API de Anthropic) y downloads.
   También sirve los archivos de datos/ desde la tabla archivos, que solo leen usuarios de Solmei.
   Dentro de Claude, o abierta en localhost sin ?nube, no hace nada. */
(function () {
  'use strict';
  var SUPABASE_URL = 'https://wlpvqwjyzzhvsznqgrwr.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_zAW0Ck-H2fNyDetdrnNF6A_d3oWTmxt';
  var DOMINIO = '@solmeiautomation.com';

  var host = location.hostname, q = location.search;
  var enClaude = !!window.claude || /claude\.ai|claudeusercontent|anthropic/.test(host);
  var local = !host || host === 'localhost' || host === '127.0.0.1';
  if (enClaude || (local && q.indexOf('nube') < 0) || !window.supabase) return;

  var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  var listo, avisar;
  window.SOLMEI_LISTO = new Promise(function (r) { avisar = r; });
  window.SOLMEI_NUBE = sb;

  /* ------------------------------------------------------------------ archivos de datos/ */
  var fetchOriginal = window.fetch.bind(window);
  function b64ABytes(s) { var bin = atob(s), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
  window.fetch = function (url, opts) {
    var u = typeof url === 'string' ? url : (url && url.url) || '';
    var m = /(?:^|\/)datos\/(.+?)(?:\?.*)?$/.exec(u);
    if (!m || /^https?:/.test(u) && u.indexOf(location.origin) !== 0) return fetchOriginal(url, opts);
    var nombre = decodeURIComponent(m[1]);
    return sb.from('archivos').select('parte,contenido').eq('nombre', nombre).order('parte').then(function (r) {
      if (r.error || !r.data || !r.data.length) return new Response('', { status: 404 });
      var bytes = b64ABytes(r.data.map(function (x) { return x.contenido; }).join(''));
      var tipo = /\.json$/.test(nombre) ? 'application/json' : 'application/octet-stream';
      return new Response(bytes, { status: 200, headers: { 'Content-Type': tipo } });
    });
  };

  /* ------------------------------------------------------------------------------ db */
  function partir(path) { var i = path.indexOf('/'); return { col: path.slice(0, i), id: path.slice(i + 1) }; }
  function snapDoc(row) { return { id: row.id, data: function () { return row.data; } }; }
  function snapCol(rows) { var docs = rows.map(snapDoc); return { docs: docs, empty: !docs.length, size: docs.length, metadata: { fromCache: false } }; }
  function fallo(e) { return { code: (e && e.code) || 'db_error', message: (e && e.message) || 'Error de base de datos' }; }
  function leerCol(col, campo, valor) {
    var qy = sb.from('docs').select('id,data').eq('col', col);
    if (campo) qy = campo === 'levId' ? qy.eq('lev_id', valor) : qy.eq('data->>' + campo, String(valor));
    return qy.then(function (r) { if (r.error) throw fallo(r.error); return r.data || []; });
  }
  var canales = 0;
  function escuchar(col, alCambiar) {
    var t = null, ch = sb.channel('docs-' + col + '-' + (++canales))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'col=eq.' + col }, function (p) {
        clearTimeout(t); t = setTimeout(function () { alCambiar(p); }, 250);
      }).subscribe();
    return function () { sb.removeChannel(ch); };
  }
  var db = {
    doc: function (path) {
      var k = partir(path);
      function get() {
        return sb.from('docs').select('id,data').eq('col', k.col).eq('id', k.id).maybeSingle().then(function (r) {
          if (r.error) throw fallo(r.error);
          var row = r.data;
          return { id: k.id, exists: !!row, data: function () { return row ? row.data : undefined; }, metadata: { fromCache: false } };
        });
      }
      return {
        id: k.id,
        get: get,
        set: function (obj) {
          return sb.from('docs').upsert({ col: k.col, id: k.id, data: JSON.parse(JSON.stringify(obj)) }).then(function (r) { if (r.error) throw fallo(r.error); });
        },
        delete: function () { return sb.from('docs').delete().eq('col', k.col).eq('id', k.id).then(function (r) { if (r.error) throw fallo(r.error); }); },
        onSnapshot: function (cb, err) {
          var leer = function () { get().then(cb, function (e) { if (err) err(e); }); };
          leer();
          return escuchar(k.col, function (p) { var id = (p.new && p.new.id) || (p.old && p.old.id); if (!id || id === k.id) leer(); });
        }
      };
    },
    collection: function (col) {
      function consulta(campo, valor) {
        return {
          get: function () { return leerCol(col, campo, valor).then(snapCol); },
          onSnapshot: function (cb, err) {
            var leer = function () { leerCol(col, campo, valor).then(function (rows) { cb(snapCol(rows)); }, function (e) { if (err) err(e); }); };
            leer(); return escuchar(col, leer);
          }
        };
      }
      var base = consulta();
      base.where = function (campo, op, valor) { return consulta(campo, valor); };
      base.doc = function (id) { return db.doc(col + '/' + id); };
      return base;
    }
  };

  /* -------------------------------------------------------------------------------- IA */
  function blobADataUrl(b) {
    if (typeof b === 'string') return Promise.resolve(b);
    return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(b); });
  }
  function llamar(entrada, opts) {
    opts = opts || {};
    return Promise.all((opts.images || []).map(blobADataUrl)).then(function (imgs) {
      return sb.auth.getSession().then(function (s) {
        var token = s.data && s.data.session && s.data.session.access_token;
        var cuerpo = { modelTier: opts.modelTier || 'default', images: imgs };
        if (typeof entrada === 'string') cuerpo.prompt = entrada; else cuerpo.messages = entrada;
        return fetchOriginal(SUPABASE_URL + '/functions/v1/ia', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token },
          body: JSON.stringify(cuerpo)
        });
      });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw { code: j.code || (r.status === 401 || r.status === 403 ? 'not_granted' : 'upstream_error'), message: j.message || ('HTTP ' + r.status) };
        if (opts.onText) { try { opts.onText({ text: j.text || '' }); } catch (e) { } }
        return { text: j.text || '' };
      });
    });
  }
  function sacarJson(t) {
    t = String(t || '').replace(/```(?:json)?/gi, '').trim();
    try { return JSON.parse(t); } catch (e) { }
    var a = t.search(/[\[{]/), b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw { code: 'bad_json', message: 'La IA no respondió JSON' };
  }
  var sample = function (entrada, opts) { return llamar(entrada, opts); };
  sample.json = function (prompt, opts) {
    var extra = '\n\nResponde únicamente con JSON válido, sin texto antes ni después y sin bloques de código.';
    var e = typeof prompt === 'string' ? prompt + extra : prompt.map(function (m, i) { return i === prompt.length - 1 && typeof m.content === 'string' ? { role: m.role, content: m.content + extra } : m; });
    return llamar(e, opts).then(function (r) { return sacarJson(r.text); });
  };
  sample.limits = function () { return Promise.resolve({ maxPromptBytes: 400000, images: { maxCount: 4, maxInputBytes: 5000000, mediaTypes: ['image/jpeg', 'image/png', 'image/webp'] } }); };

  /* ------------------------------------------------------------------------- descargas */
  var downloads = {
    save: function (o) {
      var a = document.createElement('a'), url = URL.createObjectURL(o.data instanceof Blob ? o.data : new Blob([o.data]));
      a.href = url; a.download = o.filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      return Promise.resolve();
    }
  };

  /* ----------------------------------------------------------------------- inicio de sesión */
  function css() {
    var s = document.createElement('style');
    s.textContent = '#nube-login{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:#f7f3f1;font-family:system-ui,Segoe UI,sans-serif}' +
      '#nube-login form{background:#fff;padding:32px;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.08);width:min(380px,92vw);display:flex;flex-direction:column;gap:12px}' +
      '#nube-login h1{margin:0;font-size:22px;color:#7b1e2e}#nube-login p{margin:0;color:#5f5f66;font-size:14px}' +
      '#nube-login input{padding:11px 12px;border:1px solid #d9d4d2;border-radius:8px;font-size:15px}' +
      '#nube-login button{padding:11px;border:0;border-radius:8px;background:#7b1e2e;color:#fff;font-size:15px;font-weight:600;cursor:pointer}' +
      '#nube-login button.sec{background:transparent;color:#7b1e2e;font-weight:500}#nube-login .err{color:#b3261e;font-size:13px;min-height:16px}' +
      '#nube-sesion{position:fixed;right:12px;bottom:10px;z-index:50;font:12px system-ui,sans-serif;background:#fff;border:1px solid #d9d4d2;border-radius:20px;padding:5px 10px;color:#5f5f66}' +
      '#nube-sesion a{color:#7b1e2e;margin-left:8px;cursor:pointer}';
    document.head.appendChild(s);
  }
  function chipSesion(email) {
    var d = document.createElement('div'); d.id = 'nube-sesion';
    d.innerHTML = email.replace(/[<>&]/g, '') + '<a data-n="datos">Cargar datos</a><a data-n="salir">Salir</a><input type="file" multiple hidden accept=".json,.docx,.xlsm">';
    var inp = d.querySelector('input');
    d.querySelector('[data-n=salir]').onclick = function () { sb.auth.signOut().then(function () { location.reload(); }); };
    d.querySelector('[data-n=datos]').onclick = function () {
      alert('Elige los archivos de la carpeta datos de Solmei: base.json, materiales.json, propuesta-solmei.docx y lm-cot.xlsm. Solo una cuenta administradora puede cargarlos.');
      inp.click();
    };
    inp.onchange = function () { cargarArchivos([].slice.call(inp.files)); inp.value = ''; };
    document.body.appendChild(d);
  }
  /* Sube los archivos de datos/ a la tabla archivos (solo administradoras, por RLS). */
  var NOMBRES = { 'base.json': 'base.json', 'materiales.json': 'materiales.json', 'propuesta-solmei.docx': 'plantillas/propuesta-solmei.docx', 'lm-cot.xlsm': 'plantillas/lm-cot.xlsm' };
  function cargarArchivos(files) {
    var validos = files.filter(function (f) { return NOMBRES[f.name]; });
    if (!validos.length) { alert('Ninguno de esos archivos es de datos de Solmei.'); return; }
    var hechos = [];
    validos.reduce(function (pr, f) {
      return pr.then(function () {
        return blobADataUrl(f).then(function (u) {
          var b = u.slice(u.indexOf(',') + 1), partes = [];
          for (var i = 0; i < b.length; i += 200000) partes.push({ nombre: NOMBRES[f.name], parte: partes.length, contenido: b.slice(i, i + 200000) });
          return sb.from('archivos').delete().eq('nombre', NOMBRES[f.name]).then(function (r) {
            if (r.error) throw r.error;
            return sb.from('archivos').insert(partes);
          }).then(function (r) { if (r.error) throw r.error; hechos.push(f.name); });
        });
      });
    }, Promise.resolve()).then(function () {
      alert('Datos cargados: ' + hechos.join(', ') + '. La página se va a recargar.'); location.reload();
    }, function (e) {
      alert('No se pudieron cargar los datos' + (hechos.length ? ' (sí se cargaron: ' + hechos.join(', ') + ')' : '') + '. ' + (e && /row-level|policy/i.test(e.message || '') ? 'Tu cuenta no es administradora.' : ((e && e.message) || '')));
    });
  }
  function entrar(session) {
    var email = (session.user && session.user.email) || '';
    if (email.toLowerCase().slice(-DOMINIO.length) !== DOMINIO) {
      return sb.auth.signOut().then(function () { pedirLogin('Solo pueden entrar cuentas ' + DOMINIO + '.'); });
    }
    if (listo) return; listo = true;
    var caps = { db: db, user: { email: email, can: function () { return true; } }, sample: sample, downloads: downloads };
    window.claude = { use: function (n) { return Promise.resolve(caps[n] || null); } };
    var l = document.getElementById('nube-login'); if (l) l.remove();
    chipSesion(email);
    avisar();
  }
  function pedirLogin(msg) {
    if (document.getElementById('nube-login')) { document.querySelector('#nube-login .err').textContent = msg || ''; return; }
    var d = document.createElement('div'); d.id = 'nube-login';
    d.innerHTML = '<form><h1>Ventas Solmei</h1><p>Entra con tu cuenta de Solmei.</p>' +
      '<input name="email" type="email" placeholder="correo' + DOMINIO + '" autocomplete="username" required>' +
      '<input name="pass" type="password" placeholder="Contraseña" autocomplete="current-password">' +
      '<div class="err"></div><button type="submit">Entrar</button>' +
      '<button type="button" class="sec">Mándame un enlace para entrar</button></form>';
    document.body.appendChild(d);
    var f = d.querySelector('form'), err = d.querySelector('.err');
    err.textContent = msg || '';
    f.onsubmit = function (ev) {
      ev.preventDefault(); err.textContent = 'Entrando…';
      sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.pass.value }).then(function (r) {
        if (r.error) { err.textContent = 'Correo o contraseña incorrectos.'; return; }
        entrar(r.data.session);
      });
    };
    d.querySelector('.sec').onclick = function () {
      var em = f.email.value.trim();
      if (!em) { err.textContent = 'Escribe tu correo.'; return; }
      sb.auth.signInWithOtp({ email: em, options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } }).then(function (r) {
        err.textContent = r.error ? 'No se pudo enviar el enlace. Pide a tu administradora que te dé de alta.' : 'Revisa tu correo y abre el enlace.';
      });
    };
  }
  css();
  function iniciar() {
    sb.auth.getSession().then(function (r) {
      var s = r.data && r.data.session;
      if (s) entrar(s); else pedirLogin();
    });
    sb.auth.onAuthStateChange(function (ev, s) { if (s && !listo) entrar(s); });
  }
  if (document.body) iniciar(); else document.addEventListener('DOMContentLoaded', iniciar);
})();
