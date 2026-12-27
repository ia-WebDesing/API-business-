/* Pruebas de navegador del país (España/Colombia). Sin red real: la web se sirve desde esta carpeta y el servidor del robot se simula.
   Uso: PLAYWRIGHT=<carpeta de node_modules/playwright> node scripts/prueba-pais.js [filtro] [carpeta-de-capturas] */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { execSync } = require('child_process');
const { chromium, webkit } = require(process.env.PLAYWRIGHT || 'playwright');
const enRaiz = require('./dentro-de-raiz');
const RAIZ = path.resolve(__dirname, '..'), WEB = 'https://www.apibusiness.app';
const filtro = process.argv[2] || '', capturas = process.argv[3] || '';
const RESPUESTA = 'Claro que sí. Api atiende el WhatsApp de tu negocio, responde preguntas frecuentes, da cita y avisa a una persona cuando hace falta. Puedes probarlo con la demo antes de decidir nada.';
const pruebas = [];
const prueba = (nombre, fn) => pruebas.push([nombre, fn]);
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const lee = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');

let navegador;
async function abre({ zona = 'Europe/Madrid', ancho = 390, sinAlmacen = false, iphone = false, raiz = RAIZ, motor = navegador, mic = '' } = {}) {
  const movil = ancho < 500;
  const c = await motor.newContext({ viewport: { width: ancho, height: movil ? 844 : 900 }, timezoneId: zona, hasTouch: movil, isMobile: movil,
    userAgent: iphone ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' : undefined });
  const envios = [];
  await c.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.pathname.endsWith('/v1/api-web') && r.request().method() === 'POST') {
      envios.push(JSON.parse(r.request().postData()));
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ texto: RESPUESTA, enlaces: [], gesto: 'explica' }) });
    }
    if (u.origin === WEB && !/\.(glb|mp3)$|api3d(-web)?\.js$/.test(u.pathname)) {
      const f = enRaiz(raiz, u.pathname === '/' ? '/index.html' : u.pathname);
      if (f && fs.existsSync(f) && fs.statSync(f).isFile()) {
        /* modo-de-prueba.html redirige a la demo (fuera de la web): sin quitar la redirección se probaba la pantalla de error de Chrome, a veces con tiempo agotado */
        if (u.pathname === '/modo-de-prueba.html') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: fs.readFileSync(f, 'utf8').replace(/<script>location\.replace[^<]*<\/script>|<meta http-equiv="refresh"[^>]*>/g, '') });
        return r.fulfill({ path: f });
      }
    }
    return r.abort();
  });
  if (sinAlmacen) await c.addInitScript(() => { Storage.prototype.getItem = Storage.prototype.setItem = () => { throw new Error('sin almacén'); }; });
  /* Micrófono simulado: qué pasa al abrirlo */
  if (mic) await c.addInitScript(modo => {
    window.SpeechRecognition = window.webkitSpeechRecognition = function () {
      const r = this; const avisa = f => setTimeout(() => f && f(), 50);
      this.start = () => {
        if (modo === 'fin-frase') { /* la primera escucha acaba sin nada; las siguientes oyen una pregunta */
          if (!window.__oidas) { window.__oidas = 1; avisa(() => r.onend && r.onend()); return; }
          avisa(() => { r.onstart(); r.onresult({ results: [Object.assign([{ transcript: 'qué hace api' }], { isFinal: true })] }); r.onend(); });
        }
        else if (modo === 'escucha') avisa(() => r.onstart && r.onstart());
        else if (modo === 'fin') avisa(() => r.onend && r.onend());
        else if (modo !== 'mudo') avisa(() => r.onerror && r.onerror({ error: modo }));
      };
      this.stop = this.abort = () => {};
    };
  }, mic);
  else if (iphone) await c.addInitScript(() => {
    window.webkitSpeechRecognition = function () { this.start = () => {}; this.stop = this.abort = () => {}; };
  });
  else await c.addInitScript(() => { for (const k of ['SpeechRecognition', 'webkitSpeechRecognition']) Object.defineProperty(window, k, { value: undefined, configurable: true }); });
  const p = await c.newPage(); p.setDefaultTimeout(8000);
  let cargas = 0; p.on('framenavigated', f => { if (f === p.mainFrame()) cargas++; });
  return { c, p, envios, cargas: () => cargas,
    va: async ruta => { await p.goto(WEB + ruta, { waitUntil: 'load' }); await p.waitForTimeout(350); } };
}
/* En las portadas el robot se aparta en la primera pantalla si taparía texto (lo comprueba «E primera pantalla»): se baja, como haría la persona, antes de tocarlo */
const robot = async p => {
  await p.locator('#api-voz-btn').waitFor({ state: 'attached' });
  if (await p.evaluate(() => { const b = document.getElementById('api-voz-btn'); if (!b.classList.contains('apimo-aparte')) return false; scrollTo({ top: innerHeight, behavior: 'instant' }); return true; }))
    await p.waitForFunction(() => !document.getElementById('api-voz-btn').classList.contains('apimo-aparte'), null, { polling: 100 });
  return p.locator('#api-voz-btn');
};
const donde = p => new URL(p.url()).pathname;
const elige = async (p, pais) => { await p.locator(`.api-pais button[data-pais="${pais}"]`).click(); await p.waitForTimeout(700); };
const marcado = p => p.locator('.api-pais button[aria-pressed="true"]').getAttribute('data-pais');
const foto = async (p, nombre) => { if (capturas) await p.screenshot({ path: path.join(capturas, nombre + '.png') }); };

/* ---------- A: selector ---------- */
for (const sinAlmacen of [false, true]) {
  const s = sinAlmacen ? ' (localStorage roto)' : '';
  prueba('A sin elección como hoy' + s, async () => {
    let n = await abre({ zona: 'America/Bogota', sinAlmacen }); await n.va('/?x=1#packs');
    ok(n.p.url() === WEB + '/colombia.html?x=1#packs', 'Bogotá no fue a Colombia: ' + n.p.url()); await n.c.close();
    n = await abre({ sinAlmacen }); await n.va('/'); ok(donde(n.p) === '/', 'Madrid salió del inicio'); await n.va('/colombia.html'); ok(donde(n.p) === '/colombia.html', 'Madrid no puede ver colombia.html'); await n.c.close();
  });
  prueba('A la elección manda en las dos direcciones' + s, async () => {
    for (const [zona, elegido, ruta] of [['America/Bogota', 'ES', '/'], ['Europe/Madrid', 'CO', '/colombia.html']]) {
      for (const ancho of [390, 1440]) {
        const n = await abre({ zona, ancho, sinAlmacen }); await n.va('/');
        ok(await n.p.locator('.api-pais').isVisible(), 'selector no visible ' + ancho);
        await elige(n.p, elegido); ok(donde(n.p) === ruta, `elegido ${elegido}: está en ${donde(n.p)}`);
        const antes = n.cargas(); await n.p.reload(); await n.p.waitForTimeout(500); ok(donde(n.p) === ruta, 'al recargar cambió');
        await n.va('/'); ok(donde(n.p) === ruta, `volver al inicio con ${elegido}: ${donde(n.p)}`);
        ok(await marcado(n.p) === elegido, 'botón mal marcado'); ok(n.cargas() - antes < 6, 'bucle de redirecciones');
        await n.c.close();
      }
    }
  });
}
prueba('A selector usable con teclado y en páginas de precios', async () => {
  const n = await abre(); await n.va('/preguntas-frecuentes.html');
  await n.p.locator('.api-pais button[data-pais="CO"]').focus(); await n.p.keyboard.press('Enter'); await n.p.waitForTimeout(700);
  ok(await marcado(n.p) === 'CO', 'Enter no elige Colombia');
  await n.va('/'); ok(donde(n.p) === '/colombia.html', 'la elección en una página común no llega al inicio'); await n.c.close();
});
prueba('A desde España, elegir Colombia en una página interior pasa a pesos y volver a España a euros', async () => {
  const n = await abre({ zona: 'Europe/Madrid' }); await n.va('/cuanto-cuesta-chatbot-whatsapp-pyme.html');
  const texto = () => n.p.evaluate(() => document.querySelector('main').innerText);
  const antes = await texto(); ok(antes.includes('€') && !antes.includes('COP'), 'no empieza en euros');
  await elige(n.p, 'CO');
  const co = await texto(), tabla = lee('pais.js').split('var COP = {')[1].split('};')[0];
  const quedan = [...tabla.matchAll(/'([\d.,]+)': \d+/g)].map(m => m[1]).filter(x => new RegExp('(^|[^\\d.,])' + x.replace(/\./g, '\\.') + '\\s?€').test(co));
  ok(co.includes('COP') && !quedan.length && await marcado(n.p) === 'CO', `quedan ${quedan.join(' ')}; marcado ${await marcado(n.p)}`);
  await elige(n.p, 'ES'); ok(await texto() === antes && await marcado(n.p) === 'ES', 'no vuelve a euros');
  await n.va('/index.html'); await elige(n.p, 'CO'); ok(donde(n.p) === '/colombia.html', 'desde /index.html está en ' + donde(n.p)); await n.c.close();
});

prueba('A Tab y Mayús+Tab dentro de la ventana del robot, con la respuesta escrita', async () => {
  for (const [zona, ruta] of [['Europe/Madrid', '/como-funciona-api.html'], ['America/Bogota', '/colombia.html']]) for (const sinEnlaces of [false, true]) {
    const n = await abre({ zona, ancho: 1440 }); await n.va(ruta);
    await (await robot(n.p)).click({ force: true }); await n.p.waitForTimeout(500);
    await n.p.evaluate(() => window.__apivoz.preguntar('cuánto cuesta')); await n.p.locator('.apimo-sub').waitFor(); await n.p.waitForTimeout(500);
    /* sin botones ni campo detrás, la respuesta escrita queda la última */
    if (sinEnlaces) await n.p.evaluate(() => { const s = document.querySelector('.apimo-sub'); for (let x = s.nextElementSibling; x; x = x.nextElementSibling) x.hidden = true; });
    const lista = await n.p.evaluate(() => { const l = document.querySelector('.apimo-sub').closest('#api-modo');
      window.foco = [...l.querySelectorAll('button,a[href],input,[tabindex="0"]')].filter(x => !x.disabled && !x.closest('[hidden]') && x.offsetParent !== null);
      return window.foco.map(x => x.className); });
    ok(lista.includes('apimo-sub'), 'la respuesta no está visible');
    const donde_ = () => n.p.evaluate(() => { const a = document.activeElement; return a.closest('#api-modo') ? window.foco.indexOf(a) : 'fuera'; });
    const foco = i => n.p.evaluate(i => window.foco.at(i).focus(), i);
    await foco(-1); await n.p.keyboard.press('Tab'); ok(await donde_() === 0, `${ruta}: Tab desde el último va a ${await donde_()} ${lista}`);
    await foco(0); await n.p.keyboard.press('Shift+Tab'); ok(await donde_() === lista.length - 1, `${ruta}: Mayús+Tab desde el primero va a ${await donde_()} ${lista}`);
    for (const tecla of ['Tab', 'Shift+Tab']) { await foco(lista.indexOf('apimo-sub'));
      for (let i = 0; i <= lista.length; i++) { await n.p.keyboard.press(tecla); ok(await donde_() !== 'fuera', `${ruta}: ${tecla} desde la respuesta saca el foco`); } }
    await n.c.close();
  }
});
prueba('B con Colombia en una página común, el saludo grabado se pide junto al guion y existe', async () => {
  const n = await abre({ zona: 'America/Bogota', ancho: 1440 }); const pedidos = [];
  await n.c.route('**/*.mp3', r => { const f = enRaiz(RAIZ, new URL(r.request().url()).pathname); const hay = !!f && fs.existsSync(f); pedidos.push([r.request().url(), hay ? 200 : 404]); return hay ? r.fulfill({ path: f }) : r.fulfill({ status: 404 }); });
  await n.va('/como-funciona-api.html'); await (await robot(n.p)).click({ force: true }); await n.p.waitForTimeout(1500);
  const guion = await n.p.evaluate(() => document.querySelector('script[src*="api-voz-co.js"]').src);
  const hola = pedidos.filter(x => x[0].includes('api-hola'));
  ok(hola.length && hola.every(x => x[0].split('?')[0] === guion.replace(/api-voz-co\.js.*$/, 'voz/api-hola.mp3') && x[1] === 200), guion + ' ' + JSON.stringify(pedidos)); await n.c.close();
});

prueba('el servidor local de las pruebas no sirve nada de fuera de la raíz', async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'raiz-')), raiz = path.join(base, 'web');
  try {
    fs.mkdirSync(raiz); fs.writeFileSync(path.join(raiz, 'index.html'), '<!doctype html>dentro'); fs.writeFileSync(path.join(base, 'fuera.txt'), 'FUERA');
    const n = await abre({ raiz }); await n.p.goto(WEB + '/');
    const r = await n.p.evaluate(rutas => Promise.all(rutas.map(u => fetch(u).then(x => x.text(), () => null))), ['/index.html', '/%2e%2e%2ffuera.txt', '/..%5cfuera.txt', '/%2e%2e%5cfuera.txt']);
    ok(r[0].includes('dentro') && r.slice(1).every(x => x === null), JSON.stringify(r)); await n.c.close();
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
});

/* ---------- B: precios ---------- */
const conPrecios = fs.readdirSync(RAIZ).filter(f => f.endsWith('.html') && !['index.html', 'colombia.html'].includes(f) && /€|[Aa]utónom/.test(lee(f)));
const miles = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); /* sin toLocaleString: depende del ICU instalado */
prueba('B cada precio en pesos está publicado en colombia.html', async () => {
  const tabla = lee('pais.js').split('var COP = {')[1].split('};')[0];
  const co = lee('colombia.html'), malos = [...tabla.matchAll(/'([\d.,]+)': (\d+)/g)]
    .filter(m => m[1] !== '1.020' /* 12 x 320.000 */ && !co.includes(miles(m[2]))).map(m => m[2]);
  ok(!malos.length, 'no publicados: ' + malos.join(' '));
});
prueba('B con Colombia las páginas comunes van en pesos', async () => {
  const n = await abre({ zona: 'America/Bogota' }), mal = [];
  for (const f of conPrecios) {
    await n.va('/' + f);
    const t = await n.p.evaluate(() => document.body.innerText);
    const resto = t.match(/.{0,30}(€|[Aa]utónom).{0,20}/);
    if (resto) mal.push(f + ': ' + resto[0].replace(/\s+/g, ' '));
    const ocultos = await n.p.evaluate(() => [document.title, ...[...document.querySelectorAll('meta[content],[alt],[aria-label],[title]')]
      .flatMap(e => ['content', 'alt', 'aria-label', 'title'].map(a => e.getAttribute(a) || ''))].filter(v => /€|\beuros?\b|utónom/i.test(v)));
    if (ocultos.length) mal.push(f + ' (atributo): ' + ocultos[0].slice(0, 90));
  }
  ok(!mal.length, mal.join('\n')); await n.c.close();
});
const paginas = fs.readdirSync(RAIZ).filter(f => f.endsWith('.html'));
/* Excepciones con «€» visible en Colombia: ninguna */
prueba('B con Colombia no queda ningún € en ninguna página', async () => {
  const n = await abre({ zona: 'America/Bogota' }), mal = [];
  for (const f of paginas) {
    await n.va('/' + f);
    const r = await n.p.evaluate(() => {
      const c = document.body.cloneNode(true); c.querySelectorAll('script,style,#api-modo').forEach(x => x.remove());
      return { t: c.textContent + ' ' + document.body.innerText, svg: [...document.querySelectorAll('img[src*=".svg"]')].map(i => new URL(i.src).pathname.slice(1)) };
    });
    const resto = r.t.match(/.{0,40}€.{0,20}/); if (resto) mal.push(f + ': ' + resto[0].replace(/\s+/g, ' '));
    for (const s of r.svg) if (fs.existsSync(path.join(RAIZ, s)) && /€|\beuros?\b/i.test(lee(s))) mal.push(f + ': imagen en euros ' + s);
  }
  ok(!mal.length, mal.join('\n')); await n.c.close();
});
/* Único texto que cambia respecto a lo publicado */
const CAMBIOS = [['Pruébalo gratis, sin crear cuenta', 'Pruébalo gratis, sin contraseña ni pago'], ['Prueba la demo gratis, sin crear cuenta.', 'Prueba la demo gratis, sin contraseña ni pago.'], ['no necesitas registrarte', 'sin contraseña ni pago']];
prueba('B si cambiar los precios falla, siguen el selector, la reserva y la página visible', async () => {
  const n = await abre({ zona: 'America/Bogota' }); const errores = []; n.p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
  await n.c.addInitScript(() => { document.createTreeWalker = () => { throw new Error('forzado'); }; });
  await n.va('/como-funciona-api.html');
  const m = await n.p.evaluate(() => ({ selector: document.querySelectorAll('.api-pais button').length, reserva: document.documentElement.style.scrollPaddingTop, visible: getComputedStyle(document.body).visibility }));
  ok(m.selector === 2 && parseInt(m.reserva, 10) > 0 && m.visible === 'visible', JSON.stringify(m));
  ok(errores.some(e => e.includes('forzado')), 'el error se tragó en silencio'); await n.c.close();
});
prueba('B lo añadido después de cargar va en pesos con Colombia y en euros con España', async () => {
  for (const [zona, ruta, co] of [['America/Bogota', '/como-funciona-api.html', true], ['America/Bogota', '/colombia.html', true], ['Europe/Madrid', '/como-funciona-api.html', false], ['Europe/Madrid', '/', false]]) {
    const n = await abre({ zona }); await n.va(ruta);
    const m = await n.p.evaluate(async () => {
      const x = document.createElement('div'); x.innerHTML = '<p title="85 €/mes">Cuesta 85 €/mes</p><span></span><i>nada</i><textarea>pago 85 €</textarea>'; document.body.appendChild(x);
      const [p, s, i, t] = x.children; s.textContent = 'o 499 € y 77 €'; i.firstChild.nodeValue = '159 €';
      await new Promise(r => setTimeout(r, 100));
      return [p.textContent, p.title, s.textContent, i.textContent, t.value];
    });
    const q = co ? ['Cuesta $320.000 COP/mes', '$320.000 COP/mes', 'o $1.876.000 COP y 77 €', '$598.000 COP', 'pago 85 €']
      : ['Cuesta 85 €/mes', '85 €/mes', 'o 499 € y 77 €', '159 €', 'pago 85 €'];
    ok(JSON.stringify(m) === JSON.stringify(q), `${zona} ${ruta}: ${JSON.stringify(m)}`); await n.c.close();
  }
});
/* Dos nombres de la competencia de las frases antiguas: no se escriben (GitHub Pages publica scripts/); se reconocen por su huella sha256 */
const MARCAS_VIEJAS = {
  '4bc8ce25064a7ad5e511b189bbbe6b7e81a21630a15685b81ccec8875aa0efb4': '«A»',
  'd60a9abb57bb7d10d7415069315fa6d0699f0962f18efc3593cbb3861bd38b08': '«B»'
};
const sinMarcas = t => t.replace(/\p{L}+/gu, p => MARCAS_VIEJAS[require('crypto').createHash('sha256').update(p).digest('hex')] || p);
prueba('B España: el texto es idéntico al publicado y no se oculta la página', async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'base-'));
  try {
    execSync(`git archive origin/gh-pages | tar -x -C "${base.replace(/\\/g, '/')}"`, { cwd: RAIZ, shell: 'bash' });
    /* Los textos de las páginas cambian a propósito (los vigila prueba-textos.js): aquí se comparan las mismas páginas con el código publicado y con el nuevo */
    for (const f of fs.readdirSync(RAIZ).filter(f => f.endsWith('.html'))) fs.copyFileSync(path.join(RAIZ, f), path.join(base, f));
    const hoy = await abre({ raiz: base }), ahora = await abre(), mal = [];
    const leido = n => n.p.evaluate(() => {
      /* lo nuevo de las ventajas de Meta lo comprueba scripts/prueba-meta.js */
      document.querySelectorAll('.api-pais,script,style,#api-modo,#confianza-meta,details[data-meta]').forEach(x => x.remove());
      /* los casos reales (bloques nuevos y los que sustituyen) los comprueba scripts/prueba-casos.js */
      document.querySelectorAll('[data-casos],#casos-reales,#datos-y-calculadora').forEach(x => x.remove());
      document.querySelectorAll('section h2').forEach(h => { if (h.textContent === 'Un resultado publicado de un negocio como el tuyo') h.closest('section').remove(); });
      if (location.pathname === '/resultados-whatsapp-y-voz.html') document.querySelectorAll('h1,h2,h3,.roi-v2-cases').forEach(h => { if (h.matches('h1,.roi-v2-cases') || /^Resultados con WhatsApp|llamada|voz/i.test(h.textContent)) h.closest('section')?.remove(); });
      const meta = document.querySelector('meta[name="description"]');
      let t = document.title + '\n' + (meta ? meta.content : '') + '\n' + document.body.textContent + '\n' + [...document.querySelectorAll('[alt],[aria-label]')].map(e => e.getAttribute('alt') + '|' + e.getAttribute('aria-label')).join('\n');
      return t;
    });
    const texto = async (n, cambios) => {
      /* y las frases corregidas en el mismo cambio */
      cambios = cambios.concat([['los enviados mediante WhatsApp Business están cifrados de extremo a extremo durante el envío', 'los enviados mediante WhatsApp Business viajan cifrados'],
        ['están cifrados de extremo a extremo durante el envío', 'viajan cifrados'],
        ['conservas tu número habitual y cuentas', 'puedes usar tu número si cumple los requisitos de WhatsApp (lo comprobamos antes) y cuentas'],
        ['¿Qué diferencia a Api de «A» o «B»?', '¿Qué diferencia a Api de otras herramientas de chatbot?'],
        ['«A» y «B» ofrecen herramientas distintas de automatización.', 'Otras herramientas de automatización ofrecen cosas distintas.']]);
      let t = sinMarcas(await leido(n));
      for (const [a, b] of cambios) t = t.split(a).join(b);
      return t.replace(/\s+/g, ' ').trim();
    };
    for (const f of paginas.filter(f => fs.existsSync(path.join(base, f)))) {
      await hoy.va('/' + f); await ahora.va('/' + f);
      ok(!await ahora.p.evaluate(() => document.documentElement.classList.contains('api-cambiando')), 'oculta ' + f);
      const a = await texto(hoy, CAMBIOS), b = await texto(ahora, []);
      if (a !== b) { let i = 0; while (a[i] === b[i]) i++; mal.push(`${f}: «${a.slice(i - 30, i + 40)}» / «${b.slice(i - 30, i + 40)}»`); }
    }
    ok(!mal.length, mal.join('\n'));
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
});
prueba('B sin parpadeo: la página no se pinta hasta estar en pesos', async () => {
  const n = await abre({ zona: 'America/Bogota' });
  await n.c.addInitScript(() => new MutationObserver((_, o) => { if (!document.body) return; o.disconnect(); window.visibleAlNacer = getComputedStyle(document.body).visibility; }).observe(document, { childList: true, subtree: true }));
  await n.va('/preguntas-frecuentes.html');
  ok(await n.p.evaluate(() => window.visibleAlNacer) === 'hidden', 'el cuerpo se pinta antes de cambiar precios');
  ok(await n.p.evaluate(() => getComputedStyle(document.body).visibility) === 'visible', 'quedó oculta'); await n.c.close();
});

/* ---------- C y D: robot ---------- */
async function pregunta(n, texto) {
  await (await robot(n.p)).click({ force: true }); await n.p.waitForTimeout(500);
  const i = n.p.locator('#api-modo input'); await i.fill(texto); await i.press('Enter'); await n.p.waitForTimeout(2500);
}
prueba('C el robot manda el país y en Colombia usa los pesos', async () => {
  for (const [zona, ruta, pais] of [['Europe/Madrid', '/', 'ES'], ['Europe/Madrid', '/preguntas-frecuentes.html', 'ES'], ['America/Bogota', '/', 'CO'], ['America/Bogota', '/preguntas-frecuentes.html', 'CO']]) {
    const n = await abre({ zona }); await n.va(ruta); await pregunta(n, 'hola api');
    ok(n.envios.length === 1 && n.envios[0].pais === pais, `${ruta} ${zona}: enviado ${JSON.stringify(n.envios[0])}`);
    ok((await n.p.locator('script[src$="api-voz-co.js"]').count() > 0) === (pais === 'CO'), 'robot equivocado en ' + ruta); await n.c.close();
  }
});
prueba('C en colombia.html desde España sin elección van pesos y CO; con España elegida, euros y ES', async () => {
  let n = await abre(); await n.va('/colombia.html');
  let t = await n.p.evaluate(() => document.body.innerText);
  ok(/\$[\d.]+ COP/.test(t) && !t.includes('€'), 'colombia.html no está en pesos'); await pregunta(n, 'hola api');
  ok(n.envios.length === 1 && n.envios[0].pais === 'CO', 'enviado ' + JSON.stringify(n.envios[0])); await n.c.close();
  n = await abre(); await n.va('/colombia.html'); await elige(n.p, 'ES'); await n.va('/colombia.html');
  ok(donde(n.p) === '/', 'con España elegida sigue en ' + donde(n.p));
  t = await n.p.evaluate(() => document.body.innerText);
  ok(t.includes('€') && !/\$[\d.]+ COP/.test(t), 'no está en euros'); await pregunta(n, 'hola api');
  ok(n.envios.length === 1 && n.envios[0].pais === 'ES', 'enviado ' + JSON.stringify(n.envios[0])); await n.c.close();
});
prueba('C respuesta de reserva en pesos y con Independiente', async () => {
  const n = await abre({ zona: 'America/Bogota' }); await n.c.route('**/v1/api-web', r => r.abort()); await n.va('/preguntas-frecuentes.html');
  await pregunta(n, 'cuánto cuesta');
  const t = await n.p.locator('.apimo-sub').textContent();
  ok(/pesos|COP/.test(t) && /Independiente/.test(t) && !/€|[Aa]utónom/.test(t), 'reserva: ' + t); await n.c.close();
});
prueba('C si apiPais lanza o falta, se responde con el país de reserva', async () => {
  for (const [zona, ruta, pais] of [['Europe/Madrid', '/', 'ES'], ['America/Bogota', '/colombia.html', 'CO']]) for (const roto of ['lanza', 'falta']) {
    const n = await abre({ zona }); await n.va(ruta);
    await n.p.evaluate(roto => { window.apiPais = roto === 'falta' ? undefined : () => { throw new Error('roto'); }; }, roto);
    await pregunta(n, 'qué hace api');
    ok(n.envios.length === 1 && n.envios[0].pais === pais && await n.p.locator('.apimo-sub').textContent() === RESPUESTA, `${ruta} ${roto}: ` + JSON.stringify(n.envios)); await n.c.close();
  }
  const n = await abre(); await n.c.addInitScript(() => Object.defineProperty(window, 'apiPais', { get: () => () => { throw new Error('roto'); }, set: () => {} }));
  await n.va('/preguntas-frecuentes.html'); await pregunta(n, 'qué hace api');
  ok(n.envios.length === 1 && n.envios[0].pais === 'ES', 'sin robot si apiPais lanza al cargar'); await n.c.close();
});
prueba('C con pais.js bloqueado (404) el robot aparece y responde en su moneda', async () => {
  for (const [ruta, pais] of [['/', 'ES'], ['/preguntas-frecuentes.html', 'ES'], ['/colombia.html', 'CO']]) {
    const n = await abre(); let bloqueos = 0;
    await n.c.route('**/pais.js', r => { bloqueos++; return r.fulfill({ status: 404, body: '' }); });
    await n.va(ruta); ok(bloqueos && await (await robot(n.p)).isVisible(), 'sin robot en ' + ruta);
    const pagina = await n.p.evaluate(() => document.body.innerText);
    ok(pais === 'CO' ? !pagina.includes('€') : !/\$[\d.]+ COP/.test(pagina), 'moneda de la página ' + ruta);
    await pregunta(n, 'qué hace api');
    const s = n.p.locator('.apimo-sub');
    ok(n.envios.length === 1 && n.envios[0].pais === pais && await s.textContent() === RESPUESTA, ruta + ': ' + JSON.stringify(n.envios));
    /* Sin servidor, la respuesta preparada trae el precio */
    await n.c.route('**/v1/api-web', r => r.abort());
    const i = n.p.locator('#api-modo input'); await i.fill('cuánto cuesta'); await i.press('Enter'); await n.p.waitForTimeout(2500);
    const t = await s.textContent();
    ok(pais === 'CO' ? /pesos|COP/.test(t) && !t.includes('€') : /€|euros/.test(t) && !/pesos|COP/.test(t), ruta + ' reserva: ' + t); await n.c.close();
  }
});
prueba('C sin pais.js, api-voz.js en /colombia carga el robot en pesos', async () => {
  const n = await abre();
  await n.c.route('**/pais.js', r => r.fulfill({ status: 404, body: '' }));
  await n.c.route(WEB + '/colombia.html', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: lee('colombia.html').replace('/api-voz-co.js', '/api-voz.js') }));
  await n.va('/colombia.html'); await pregunta(n, 'qué hace api');
  ok(await n.p.locator('script[src$="api-voz-co.js"]').count() === 1 && n.envios.length === 1 && n.envios[0].pais === 'CO', 'enviado ' + JSON.stringify(n.envios)); await n.c.close();
});
prueba('A dos pestañas: el botón manda sobre lo pintado aunque otra ya lo eligiera', async () => {
  const n = await abre(); await n.va('/preguntas-frecuentes.html');
  const otra = await n.c.newPage(); await otra.goto(WEB + '/preguntas-frecuentes.html'); await elige(otra, 'CO');
  await elige(n.p, 'CO');
  const t = await n.p.evaluate(() => document.querySelector('main').textContent);
  ok(/COP/.test(t) && !t.includes('€'), 'la primera pestaña sigue en euros'); await n.c.close();
});
for (const ancho of [390, 1440]) prueba('D la respuesta se lee entera, sin audio ' + ancho, async () => {
  const n = await abre({ ancho }); await n.va('/'); await pregunta(n, 'qué hace api');
  const s = n.p.locator('.apimo-sub');
  ok(await s.isVisible() && await s.textContent() === RESPUESTA, 'la respuesta no se ve');
  const m = await s.evaluate(e => ({ alto: e.getBoundingClientRect().height, desliza: e.scrollHeight > e.clientHeight ? getComputedStyle(e).overflowY : 'no hace falta', arriba: e.getBoundingClientRect().top }));
  ok(m.alto >= 90 && m.desliza !== 'hidden' && m.arriba >= 0, 'mal colocada ' + JSON.stringify(m));
  ok(await n.p.locator('#api-modo input').count() === 1, 'no se añaden cajas'); await foto(n.p, 'despues-respuesta-' + ancho);
  await n.c.close();
});
const LARGA = 'El plan Independiente en Colombia, solo mensajería, cuesta $1.876.000 COP de implantación y $320.000 COP al mes. El primer año suma $5.716.000 COP sin extras. Con llamadas, la cuota es de $715.000 COP al mes. Incluye la puesta en marcha, la guía de tu negocio y soporte; no hay permanencia y puedes probar la demo antes de decidir.';
for (const ancho of [360, 390, 1000, 1440]) prueba('D el globo queda entero, con margen y sin tapar la × ' + ancho, async () => {
  for (const [zona, ruta] of [['Europe/Madrid', '/'], ['America/Bogota', '/colombia.html'], ['America/Bogota', '/preguntas-frecuentes.html']]) for (const texto of [RESPUESTA, LARGA]) {
    const n = await abre({ zona, ancho });
    await n.c.route('**/v1/api-web', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ texto, enlaces: [], gesto: 'explica' }) }));
    await n.va(ruta); await pregunta(n, 'qué hace api');
    const m = await n.p.evaluate(() => {
      const e = document.querySelector('.apimo-sub'), r = e.getBoundingClientRect(), h = document.querySelector('header').getBoundingClientRect();
      const tapa = [...document.querySelectorAll('.apimo-bar button')].some(b => { const q = b.getBoundingClientRect(); return q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; });
      return { izq: r.left, der: innerWidth - r.right, arriba: r.top, cabecera: Math.max(0, h.bottom), tapa, texto: e.textContent, desliza: e.scrollHeight <= e.clientHeight + 1 || /auto|scroll/.test(getComputedStyle(e).overflowY) };
    });
    ok(m.texto === texto && m.izq >= 8 && m.der >= 8 && m.arriba >= m.cabecera && !m.tapa && m.desliza, `${ruta} ${texto.length}: ` + JSON.stringify({ ...m, texto: undefined }));
    if (texto === LARGA && ruta !== '/') await foto(n.p, `final-globo-${ancho}-${ruta.replace(/\W|html/g, '')}`);
    await n.c.close();
  }
});
/* Hoy ningún robot monta el visor (solo la foto): se añade a mano para probar el guion */
prueba('B el guion del visor no escribe euros en Colombia y en España sigue igual', async () => {
  for (const [zona, ruta, co] of [['America/Bogota', '/colombia.html', true], ['Europe/Madrid', '/', false]]) {
    const n = await abre({ zona, ancho: 1440 }); await n.va(ruta);
    const r = n.p.locator('.rv[data-modo="cuenta"]').first(); await r.scrollIntoViewIfNeeded();
    await r.evaluate(e => { e.insertAdjacentHTML('beforeend', '<span class="rv-visor"></span>'); window.visto = []; new MutationObserver(() => { const v = e.querySelector('.rv-visor'); if (v) window.visto.push(v.textContent); }).observe(e, { childList: true, subtree: true, characterData: true }); });
    await n.p.waitForTimeout(5000);
    const v = await n.p.evaluate(() => window.visto);
    ok(v.includes('×12') && (co ? v.includes('$') && !v.some(x => x.includes('€')) : v.includes('45€') && !v.includes('$')), `${ruta}: ${[...new Set(v)].join(' ')}`); await n.c.close();
  }
});

/* ---------- E: la cabecera no tapa las anclas ---------- */
/* Las imágenes se sueltan cuando el navegador ya va camino del ancla: así la carga termina a mitad del desplazamiento, como en un equipo lento */
for (const ancho of [390, 1440]) prueba('E llegar con ancla y carga lenta deja la sección en su sitio ' + ancho, async () => {
  for (const [zona, ruta] of [['Europe/Madrid', '/'], ['America/Bogota', '/colombia.html']]) {
    for (const id of ['soluciones', 'agente-de-voz']) {
      const n = await abre({ zona, ancho }); let suelta; const espera = new Promise(z => { suelta = z; });
      await n.c.route(/\.(webp|png|jpe?g|svg)(\?|$)/i, async r => { await espera; await r.fallback(); });
      await n.p.goto(WEB + ruta + '#' + id, { waitUntil: 'domcontentloaded' });
      await n.p.waitForFunction(() => scrollY > 0, null, { polling: 'raf' }); suelta();
      await n.p.waitForLoadState('load'); await n.p.waitForTimeout(2000);
      const r = await n.p.evaluate(id => { const s = document.getElementById(id); return [(s.querySelector('.eyebrow,h2,h3') || s).getBoundingClientRect().top, document.querySelector('header').getBoundingClientRect().bottom].map(Math.round); }, id);
      ok(r[0] >= r[1] - 1 && r[0] <= r[1] + 200, `${ruta}#${id}: título en ${r[0]}, cabecera hasta ${r[1]}`);
      await n.c.close();
    }
  }
});

for (const ancho of [390, 1440]) prueba('E anclas libres de la cabecera ' + ancho, async () => {
  for (const [zona, ruta] of [['Europe/Madrid', '/'], ['America/Bogota', '/colombia.html']]) {
    const n = await abre({ zona, ancho }); const mal = [];
    for (const id of ['packs', 'soluciones', 'agente-de-voz']) {
      const tapa = () => n.p.evaluate(id => {
        const s = document.getElementById(id), t = (s.querySelector('.eyebrow,h2,h3') || s).getBoundingClientRect(), h = document.querySelector('header').getBoundingClientRect();
        return t.top < h.bottom - 1 ? `${id}: título en ${Math.round(t.top)}, cabecera hasta ${Math.round(h.bottom)}` : '';
      }, id);
      /* Carga de verdad: cambiar solo el ancla en la misma página no recarga y se mediría a mitad del desplazamiento suave */
      await n.p.goto('about:blank');
      await n.va(ruta + '#' + id); await n.p.waitForTimeout(900); let r = await tapa(); if (r) mal.push('carga ' + r);
      /* subiendo desde abajo (en móvil la cabecera reaparece) */
      await n.p.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })); await n.p.waitForTimeout(400);
      const antes = await n.p.evaluate(() => scrollY);
      await n.p.evaluate(id => { const a = document.createElement('a'); a.href = '#' + id; history.replaceState(null, '', location.pathname); document.body.appendChild(a); a.click(); a.remove(); }, id);
      /* Se mide cuando el desplazamiento suave ha terminado: la posición ha cambiado y lleva 1 s quieta (tope 20 s) */
      await n.p.evaluate(antes => new Promise(fin => { let y = antes, desde = performance.now(); const t0 = desde, f = () => { const t = performance.now(); if (scrollY !== y) { y = scrollY; desde = t; } if ((y !== antes && t - desde > 1000) || t - t0 > 20000) fin(); else requestAnimationFrame(f); }; requestAnimationFrame(f); }), antes);
      r = await tapa(); if (r) mal.push('clic ' + r);
      if (id === 'packs') await foto(n.p, `despues-packs-${ancho}-${zona.split('/')[1]}`);
    }
    ok(!mal.length, ruta + ' ' + mal.join('; ')); await n.c.close();
  }
});

for (const ancho of [360, 390, 1024, 1440]) prueba('E primera pantalla: ni robot, globo ni WhatsApp tapan texto o botones, y vuelven al bajar ' + ancho, async () => {
  for (const [zona, ruta] of [['Europe/Madrid', '/'], ['America/Bogota', '/colombia.html']]) {
    const n = await abre({ zona, ancho }); await n.va(ruta); await n.p.waitForTimeout(2800);
    const mal = await n.p.evaluate(() => {
      const ve = e => e && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
      const flota = [], btn = document.getElementById('api-voz-btn'), bur = document.querySelector('.apimo-bur'), wa = document.querySelector('.whatsapp-float');
      if (ve(btn)) { const r = btn.getBoundingClientRect(); flota.push(['robot', { left: r.left + r.width * .22, right: r.right - r.width * .22, top: r.top, bottom: r.bottom - r.height * .11 }]); }
      if (ve(bur)) flota.push(['globo', bur.getBoundingClientRect()]);
      if (ve(wa)) flota.push(['whatsapp', wa.getBoundingClientRect()]);
      const textos = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let x;
      while ((x = w.nextNode())) {
        const e = x.parentElement;
        if (!x.textContent.trim() || e.closest('#api-voz-btn,#api-modo,.whatsapp-float,.rv-bocadillo,script,style') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const g = document.createRange(); g.selectNodeContents(x);
        for (const r of g.getClientRects()) if (r.width > 2) textos.push([x.textContent.trim().slice(0, 30), r]);
      }
      for (const e of document.querySelectorAll('a.button,button')) if (!e.closest('#api-voz-btn,#api-modo') && ve(e)) textos.push(['[' + e.textContent.trim().slice(0, 22) + ']', e.getBoundingClientRect()]);
      return flota.flatMap(([q, a]) => textos.filter(([, r]) => r.top < innerHeight && r.bottom > 0 && a.left < r.right - 1 && a.right > r.left + 1 && a.top < r.bottom - 1 && a.bottom > r.top + 1).map(([t]) => q + ' tapa ' + t));
    });
    ok(!mal.length, ruta + ' ' + [...new Set(mal)].join('; '));
    await n.p.evaluate(() => scrollTo({ top: innerHeight, behavior: 'instant' })); await n.p.waitForTimeout(700);
    for (const q of ['#api-voz-btn', '.whatsapp-float']) { ok(await n.p.locator(q).isVisible(), ruta + ' no vuelve ' + q); await n.p.locator(q).click({ trial: true }); }
    await n.c.close();
  }
});

/* La cuenta de cierre, vía por vía, con reloj simulado. Las dos portadas: una usa api-voz.js y la otra api-voz-co.js */
const abierta = async (p, seg) => { await p.clock.fastForward(seg * 1000); await p.waitForTimeout(300); return p.locator('#api-modo').isVisible(); };
/* Para «se cierra»: se espera a que la cuenta esté armada (en reposo) y a que la ventana se oculte, no a un tiempo fijo, que con el equipo cargado no llegaba */
const cierra = async (p, seg) => {
  await p.waitForFunction(() => window.__apivoz.estado() === 'reposo', null, { polling: 100, timeout: 15000 }).catch(() => {});
  await p.clock.fastForward(seg * 1000);
  return p.locator('#api-modo').waitFor({ state: 'hidden', timeout: 5000 }).then(() => true, () => false);
};
const enEstatus = (p, texto) => p.waitForFunction(t => document.querySelector('.apimo-est').textContent.includes(t), texto, { polling: 200, timeout: 20000 });
const enEstado = (p, e) => p.waitForFunction(x => window.__apivoz.estado() === x, e, { polling: 200, timeout: 60000 });
/* El botón está hoy oculto por CSS (desde el modo sin ventana): se simula el toque */
const silencia = async p => { const x = p.locator('.apimo-pausa'); await x.dispatchEvent('pointerdown'); await x.dispatchEvent('click'); };
const callada = async p => { await p.waitForTimeout(3000); await enEstado(p, 'reposo'); };
async function modoAbierto(zona, ruta, mic) {
  const n = await abre({ zona, ancho: 1440, mic }); await n.p.clock.install(); await n.va(ruta);
  await (await robot(n.p)).click({ force: true }); await n.p.waitForTimeout(3000);
  return n;
}
const VIAS = [
  ['sin reconocimiento de voz', '', 'Escríbeme tu pregunta'],
  ['micrófono denegado', 'not-allowed', 'No tengo permiso'],
  ['sin micrófono', 'audio-capture', 'No encuentro un micrófono'],
  ['escritorio tras el saludo sin oír nada', 'no-speech', 'No te he oído'],
  ['escritorio, escucha que acaba sin nada', 'fin', 'No te he oído'],
  ['pausa por error de red', 'network', 'necesita conexión'],
  ['pausa por otro error', 'bad-grammar', 'No he podido usar el micrófono'],
  ['el micrófono no arranca', 'mudo', 'no ha arrancado'],
];
for (const [zona, ruta] of [['Europe/Madrid', '/'], ['America/Bogota', '/colombia.html']]) {
  for (const [via, mic, aviso] of VIAS) prueba('D cierra a los 12 s: ' + via + ' ' + ruta, async () => {
    const n = await modoAbierto(zona, ruta, mic);
    if (mic === 'mudo') await n.p.clock.fastForward(8500);
    await enEstatus(n.p, aviso);
    ok(await abierta(n.p, 5), 'se cerró antes de tiempo'); ok(await cierra(n.p, 10), 'no se cierra: ' + await n.p.evaluate(() => window.__apivoz.estado() + ' | ' + window.__apivoz.estatus()));
  });
  prueba('D sin reconocimiento de voz, la respuesta se cierra a los 60 s ' + ruta, async () => {
    const n = await modoAbierto(zona, ruta, '');
    await n.p.evaluate(() => window.__apivoz.preguntar('qué hace api')); await callada(n.p);
    ok(await abierta(n.p, 45), 'se cerró antes de tiempo'); ok(await cierra(n.p, 20), 'no se cierra');
  });
  prueba('D escuchando no cierra y Silenciar el micrófono cuenta desde ese toque ' + ruta, async () => {
    const n = await modoAbierto(zona, ruta, 'escucha');
    await enEstado(n.p, 'escuchando');
    ok(await abierta(n.p, 15) && await n.p.evaluate(() => window.__apivoz.estado()) === 'escuchando', 'se cerró escuchando');
    await silencia(n.p);
    ok(await abierta(n.p, 5), 'se cerró antes de tiempo'); ok(await cierra(n.p, 10), 'no se cierra tras silenciar');
  });
  prueba('D Silenciar el micrófono en reposo vuelve a contar desde el toque ' + ruta, async () => {
    const n = await modoAbierto(zona, ruta, '');
    await callada(n.p);
    await n.p.evaluate(() => window.__apivoz.preguntar('qué hace api')); await callada(n.p);
    ok(await abierta(n.p, 45), 'se cerró antes'); await silencia(n.p);
    ok(await abierta(n.p, 45), 'el toque no reinició'); ok(await cierra(n.p, 20), 'no se cierra');
  });
  /* Con la cuenta de 12 s ya corriendo, se toca a Api y la respuesta tarda: pensando no se cierra. El límite de la IA (8 s) se alarga
     solo aquí; si no, a los 8 s ya contesta con las respuestas preparadas. */
  prueba('D tocar a Api y pensar más de 12 s no cierra ' + ruta, async () => {
    const n = await abre({ zona, ancho: 1440, mic: 'fin-frase' });
    await n.c.addInitScript(() => { window.APIVOZ_CFG = { timeout: 120000 }; });
    let pedidas = 0; await n.c.route('**/v1/api-web', () => { pedidas++; }); /* nunca contesta */
    await n.p.clock.install(); await n.va(ruta); await (await robot(n.p)).click({ force: true });
    await enEstatus(n.p, 'Tóc'); /* acabado el saludo: «Tócame…», haya habido o no escucha automática */
    ok(await abierta(n.p, 6), 'se cerró antes de tocar');
    await n.p.evaluate(() => { window.__oidas = 1; }); /* lo que se oiga desde este toque es la pregunta */
    await n.p.locator('.apimo-toca').dispatchEvent('click'); await enEstado(n.p, 'pensando');
    ok(await abierta(n.p, 13) && await abierta(n.p, 30), 'se cerró pensando');
    ok(pedidas === 1 && await n.p.evaluate(() => window.__apivoz.estado()) === 'pensando', 'no seguía pensando: ' + pedidas); await n.c.close();
  });
  /* La voz del navegador puede arrancar después de darla por perdida (1,5 s): el turno de escucha se gastaba dos veces y el micrófono no se abría */
  prueba('D voz del navegador que arranca tarde: tras el saludo se escucha igual ' + ruta, async () => {
    const n = await abre({ zona, ancho: 1440, mic: 'escucha' });
    await n.c.addInitScript(() => {
      let t = [];
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
        getVoices: () => [], cancel: () => { t.forEach(clearTimeout); t = []; },
        speak: u => { t = [setTimeout(() => u.onstart && u.onstart(), 2500), setTimeout(() => u.onend && u.onend(), 4000)]; } } });
    });
    await n.va(ruta); await (await robot(n.p)).click({ force: true });
    await n.p.waitForTimeout(6000);
    const [estado, estatus] = await n.p.evaluate(() => [window.__apivoz.estado(), window.__apivoz.estatus()]);
    ok(estado === 'escuchando', 'no escucha: ' + estado + ' | ' + estatus); await n.c.close();
  });
  prueba('D pensando no cierra ' + ruta, async () => {
    const n = await modoAbierto(zona, ruta, '');
    await n.c.route('**/v1/api-web', () => {});
    await enEstado(n.p, 'reposo'); await n.p.clock.fastForward(5000);
    await n.p.evaluate(() => window.__apivoz.preguntar('qué hace api'));
    ok(await abierta(n.p, 6) && await n.p.evaluate(() => window.__apivoz.estado()) === 'pensando', 'se cerró pensando');
  });
  prueba('D hablando no cierra ' + ruta, async () => {
    const n = await abre({ zona, ancho: 1440 });
    await n.c.addInitScript(() => {
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [], cancel: () => {}, speak: u => setTimeout(() => u.onstart(), 50) } });
    });
    const p = await n.c.newPage(); await p.clock.install(); await p.goto(WEB + ruta); await (await robot(p)).click({ force: true });
    await enEstado(p, 'hablando');
    ok(await abierta(p, 90) && await p.evaluate(() => window.__apivoz.estado()) === 'hablando', 'se cerró hablando');
  });
  /* WebKit con perfil de iPhone: la respuesta a los 60 s, y tocar o escribir */
  const iphone = async () => {
    const motor = await webkit.launch();
    try {
      const n = await abre({ iphone: true, motor, zona }); await n.p.clock.install(); await n.va(ruta); await (await robot(n.p)).click({ force: true }); await n.p.waitForTimeout(500);
      await n.p.evaluate(() => window.__apivoz.preguntar('qué hace api')); await n.p.waitForTimeout(3000);
      ok(await n.p.locator('.apimo-sub').textContent() === RESPUESTA, 'la respuesta no se ve');
      return { n, motor };
    } catch (e) { await motor.close(); throw e; }
  };
  prueba('D en WebKit (perfil iPhone) la respuesta se cierra a los 60 s sin actividad, no antes ' + ruta, async () => {
    const { n, motor } = await iphone();
    try {
      ok(await abierta(n.p, 45), 'se cerró antes de tiempo'); ok(await cierra(n.p, 20), 'sigue abierta a los 65 s');
      await (await robot(n.p)).click({ force: true }); await n.p.waitForTimeout(3000);
      /* La cuenta empieza al terminar de hablar */
      await enEstatus(n.p, 'Tócame');
      ok(await abierta(n.p, 5), 'el saludo se cerró antes'); ok(await cierra(n.p, 10), 'el saludo no se cierra a los 12 s');
    } finally { await motor.close(); }
  });
  prueba('D tocar o escribir reinicia la cuenta y con texto a medias no se cierra ' + ruta, async () => {
    const { n, motor } = await iphone();
    try {
      ok(await abierta(n.p, 45), 'se cerró antes');
      await n.p.locator('.apimo-sub').dispatchEvent('pointerdown');
      ok(await abierta(n.p, 45), 'el toque no reinició');
      /* Con reconocimiento de voz la caja solo sale si la voz falla: se muestra a mano */
      await n.p.evaluate(() => { document.querySelector('.apimo-esc').hidden = false; });
      await n.p.locator('#api-modo input').fill('y cuánto');
      ok(await abierta(n.p, 70), 'se cerró mientras escribía'); ok(await abierta(n.p, 70), 'se cerró con texto a medias');
      await n.p.locator('#api-modo input').fill('');
      ok(await cierra(n.p, 65), 'con la caja vacía no se cierra');
    } finally { await motor.close(); }
  });
  prueba('D con solo espacios en la caja se cierra; con texto no ' + ruta, async () => {
    const n = await modoAbierto(zona, ruta, '');
    await enEstatus(n.p, 'Escríbeme tu pregunta');
    await n.p.locator('#api-modo input').fill('y cuánto');
    ok(await abierta(n.p, 70), 'se cerró con texto a medias');
    await n.p.locator('#api-modo input').fill('   ');
    ok(await cierra(n.p, 65), 'con solo espacios no se cierra');
  });
}

/* ---------- F: fallos del 26/12 ---------- */
const SECTORES = ['autoescuelas', 'bicicletas-y-patinetes', 'centros-de-estetica', 'clinicas-veterinarias', 'clinicas', 'gimnasios-y-entrenadores', 'inmobiliarias', 'restaurantes-y-pizzerias', 'salud-con-cita', 'talleres-mecanicos'].map(x => `asistente-ia-para-${x}.html`);
const PROHIBIDO_CO = /€|\bITV\b|\bpisos?\b|vosotr|vuestr|(?:áis|éis)(?![a-záéíóúñ])|RGPD|autoescuela|Unión Europea/i;
/* Todo lo que lee un visitante: texto (también el plegado), título de pestaña, descripciones, alt y aria-label. El robot se prueba aparte */
const leido = p => p.evaluate(() => {
  const c = document.body.cloneNode(true); c.querySelectorAll('script,style,#api-modo,#api-voz-btn,.api-pais').forEach(x => x.remove());
  return [document.title, c.textContent, ...[...document.querySelectorAll('meta[content],[alt],[aria-label],[title]')]
    .filter(e => !e.closest('#api-modo,#api-voz-btn,.api-pais')).flatMap(e => ['content', 'alt', 'aria-label', 'title'].map(a => e.getAttribute(a) || ''))].join('\n');
});
const enlaces = p => p.evaluate(() => [...document.querySelectorAll('a[href]')].filter(a => !a.closest('#api-modo,.api-pais')).map(a => a.getAttribute('href')).join('\n'));
const malo = (t, re) => { const m = t.match(re); return m && t.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' '); };

prueba('F colombia.html sin el aviso de precios en euros', async () => {
  ok(!/muestran precios en euros/.test(lee('colombia.html')), 'sigue el aviso');
});
for (const ancho of [390, 1440]) {
  prueba('F sectores: Colombia sin palabras de España y España como el fichero, por clic ' + ancho, async () => {
    const n = await abre({ zona: 'Europe/Madrid', ancho }), sin = await abre({ zona: 'Europe/Madrid', ancho }), mal = [];
    await sin.c.route('**/pais.js', r => r.abort());
    const menu = async p => { const t = p.locator('header .nav-toggle'); if (!await p.locator('.api-pais').isVisible() && await t.count()) await t.click(); };
    for (const f of SECTORES) {
      await sin.va('/' + f); await n.va('/' + f);
      await menu(n.p); await elige(n.p, 'ES'); const es = await leido(n.p), hrefs = await enlaces(n.p);
      if (es !== await leido(sin.p)) mal.push(f + ': España cambia respecto al fichero');
      await menu(n.p); await elige(n.p, 'CO'); const co = await leido(n.p);
      const r = malo(co, PROHIBIDO_CO); if (r) mal.push(f + ' (CO): ' + r);
      if (await enlaces(n.p) !== hrefs) mal.push(f + ': cambian los enlaces');
      await menu(n.p); await elige(n.p, 'ES'); if (await leido(n.p) !== es) mal.push(f + ': no vuelve a España');
    }
    ok(!mal.length, mal.join('\n')); await n.c.close(); await sin.c.close();
  });
}
prueba('F sectores: desde Bogotá en sesión limpia salen las palabras de Colombia y desde Madrid las de España', async () => {
  const co = await abre({ zona: 'America/Bogota' }), es = await abre(), mal = [];
  for (const [s, deCO, deES] of [['autoescuelas', /escuelas? de conducción/, /autoescuela/], ['talleres-mecanicos', /revisión técnico-mecánica/, /\bITV\b/], ['inmobiliarias', /apartamento/, /\bpiso\b/],
    ['restaurantes-y-pizzerias', /¿tienen mesas/, /¿tenéis mesas/], ['clinicas', /consultar con su delegado/, /consultar con vuestro delegado/], ['salud-con-cita', /Ley 1581 de 2012/, /RGPD/]]) {
    const f = `/asistente-ia-para-${s}.html`; await co.va(f); await es.va(f);
    const a = await leido(co.p), b = await leido(es.p);
    if (!deCO.test(a)) mal.push(s + ': falta en Colombia ' + deCO);
    if (!deES.test(b) || deCO.test(b)) mal.push(s + ': España no está como estaba ' + deES);
  }
  await co.va('/asistente-ia-para-autoescuelas.html');
  ok(/^(?!.*[Aa]utoescuela).*[Ee]scuelas? de conducción/.test(await co.p.title()), 'título: ' + await co.p.title());
  ok(!mal.length, mal.join('\n'));
});
prueba('F con Colombia ninguna página deja leer «autoescuela»', async () => {
  const n = await abre({ zona: 'America/Bogota' }), mal = [];
  for (const f of paginas) { await n.va('/' + f); const r = malo(await leido(n.p), /autoescuela(?!s?\.html|[-\w])/i); if (r && !/https?:|\//.test(r)) mal.push(f + ': ' + r); }
  ok(!mal.length, mal.join('\n'));
});
prueba('F la página legal europea conserva «RGPD» en Colombia', async () => {
  const n = await abre({ zona: 'America/Bogota' }); await n.va('/rgpd-asistentes-ia.html');
  ok(/RGPD/.test(await leido(n.p)), 'se ha cambiado el RGPD fuera de los sectores');
});
for (const ancho of [390, 1440]) {
  prueba('F sectores: botón de llamada sin tapar ni desbordar ' + ancho, async () => {
    const mal = [];
    for (const zona of ['America/Bogota', 'Europe/Madrid']) {
      const n = await abre({ zona, ancho });
      for (const f of SECTORES) {
        await n.va('/' + f);
        const b = n.p.locator('a.btn.secondary[href="tel:+34685758321"]');
        if (await b.count() !== 1) { mal.push(f + ': botones de llamada ' + await b.count()); continue; }
        const r = await b.evaluate(a => {
          a.scrollIntoView({ block: 'center', behavior: 'instant' });
          const q = a.getBoundingClientRect(), otros = [...a.parentNode.querySelectorAll('a.btn')].filter(x => x !== a).map(x => x.getBoundingClientRect());
          const encima = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2);
          return { dentro: q.left >= 0 && q.right <= innerWidth && q.height >= 44, libre: a.contains(encima),
            pisa: otros.some(o => o.left < q.right && o.right > q.left && o.top < q.bottom && o.bottom > q.top),
            desborda: document.documentElement.scrollWidth > innerWidth, texto: a.textContent };
        });
        if (!r.dentro || !r.libre || r.pisa || r.desborda || r.texto !== 'Llama a Api: +34 685 75 83 21') mal.push(f + ' ' + zona + ': ' + JSON.stringify(r));
        if (/autoescuelas|talleres/.test(f) && zona === 'America/Bogota') { await b.evaluate(a => a.scrollIntoView({ block: 'center', behavior: 'instant' })); await n.p.waitForTimeout(400); await foto(n.p, f.slice(18, -5) + '-CO-' + ancho); }
      }
      await n.c.close();
    }
    ok(!mal.length, mal.join('\n'));
  });
}
prueba('F privacidad: Ley 1581 y SIC sin quitar la AEPD, con enlaces correctos', async () => {
  for (const zona of ['America/Bogota', 'Europe/Madrid']) {
    const n = await abre({ zona }); await n.va('/privacidad.html');
    const t = await n.p.evaluate(() => document.body.textContent);
    for (const x of [/Ley 1581 de 2012/, /Decreto 1074 de 2015/, /Superintendencia de Industria y Comercio/, /Agencia Española de Protección de Datos|AEPD/]) ok(x.test(t), zona + ': falta ' + x);
    ok(await n.p.locator('a[href="https://www.sic.gov.co"]').isVisible(), 'falta el enlace a la SIC');
    ok(await n.p.locator('a[href="mailto:info@apibusiness.app"]').count() > 0, 'falta el correo'); await n.c.close();
  }
});
prueba('F Pyme: 5 usuarios con acceso a la app en las tres páginas', async () => {
  for (const f of ['index.html', 'colombia.html', 'como-funciona-api.html']) ok(lee(f).includes('10 a 15 personas; incluye 5 usuarios con acceso a la app.'), 'falta en ' + f);
});
const publicos = () => fs.readdirSync(RAIZ).filter(f => /\.(html|svg)$|^llms.*\.txt$/.test(f));
prueba('F Google Calendar: una sola versión, en preparación', async () => {
  const viejo = /recordatorios y Google Calendar|(conectarse con( tu)?|coordinarse con|citas con|agenda con|conexión se hace con) Google Calendar(?! está en preparación)|Calendar, correo y Telegram|Google Calendar, si se acuerda/i, mal = [];
  for (const f of publicos()) { const r = malo(lee(f).replace(/¿Se puede conectar Api con Google Calendar\?/g, ''), viejo); if (r) mal.push(f + ': ' + r); }
  for (const f of ['index.html', 'colombia.html', 'cuanto-cuesta-chatbot-whatsapp-pyme.html', 'como-funciona-api.html', 'preguntas-frecuentes.html', 'llms.txt', 'llms-full.txt'])
    if (!/Google Calendar[^.]{0,20}en preparación/.test(lee(f))) mal.push(f + ': no dice «en preparación»');
  ok(!mal.length, mal.join('\n'));
});
prueba('F campañas: Empresa y Pyme sí, Autónomo/Independiente no', async () => {
  ok(lee('preguntas-frecuentes.html').split('Las campañas entran en los packs Empresa y Pyme; no en Autónomo.').length === 3, 'preguntas frecuentes (texto y schema)');
  ok(lee('mas-funciones-de-api.html').includes('Incluidas en Empresa y Pyme; no en Autónomo.'), 'más funciones');
  const n = await abre({ zona: 'America/Bogota' }); await n.va('/preguntas-frecuentes.html');
  ok((await leido(n.p)).includes('no en Independiente.'), 'en Colombia no dice Independiente');
});

(async () => {
  let elige_;
  try { elige_ = new RegExp(filtro); } catch (e) { console.error(`Filtro no válido: «${filtro}» no es una expresión regular (${e.message})`); process.exit(2); }
  navegador = await chromium.launch(); let fallos = 0, hechas = 0;
  try {
    for (const [nombre, fn] of pruebas) {
      if (!elige_.test(nombre)) continue;
      hechas++;
      try { await fn(); console.log('BIEN  ' + nombre); } catch (e) { fallos++; console.log('FALLO ' + nombre + '\n      ' + e.message.split('\n').slice(0, 6).join('\n      ')); }
      finally { for (const c of navegador.contexts()) await c.close(); }
    }
  } finally { await navegador.close(); }
  console.log(`${hechas - fallos}/${hechas} pruebas bien`); process.exit(fallos || !hechas ? 1 : 0);
})();
