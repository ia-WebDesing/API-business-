/* Pruebas de los «Casos reales». Sin red real: la web se sirve desde esta carpeta.
   Uso: PLAYWRIGHT=<carpeta de node_modules/playwright> node scripts/prueba-casos.js [carpeta-de-capturas] */
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const enRaiz = require('./dentro-de-raiz');
const RAIZ = path.resolve(__dirname, '..'), WEB = 'https://www.apibusiness.app';
const capturas = process.argv[2] || '';
const ENTRADILLA = /^Resultados publicados de /;
/* Nombres y dominios de la competencia: aquí solo van sus huellas, nunca escritos (GitHub Pages publica scripts/).
   Cada fila: largo, huella de las 3 primeras letras, huella completa (sha256 en minúsculas), ¿exige inicio de palabra?, ¿exige final? */
const MARCAS = [
  [8, 'd99fee3718dbdd41', '9335eb388b444bdc38b97beb4e493b0c5081fe7b192e654191d5a3c934a045c6', 0, 1],
  [8, 'd99fee3718dbdd41', '0144236b047ec8e51749b8d83031a2fe0b22cca4a7a4b07652bed5ea41345360', 0, 1],
  [8, 'd99fee3718dbdd41', '307719be1f71ceb4d17a8453c22fe54c5e92f906f5ae7bade07370f03770a5bb', 0, 1],
  [7, 'd99fee3718dbdd41', 'c15938ccb5cb1338e0ee1c3382b43d4599835ea57e2c3139ef1155f5452abcf9', 0, 1],
  [5, 'd1a8e7cf606c3f99', '7a867a1a048398f2f3aa4759357c371fb93d0d2ac85a0c67989b750e3a3aa38c', 0, 0],
  [12, '5f44712b7d71ded7', 'c363f15718d47778bcd02fa8f6710fded152a60b99eaeeba762eaf05889b27e5', 0, 0],
  [11, '5f44712b7d71ded7', '84ebce601aefd03b774db57481ada283a160594cf2ced288cced0a442212c55f', 0, 0],
  [9, '6d04789ba034590e', '7ce76d69ab731a4c7e7814f798a6f4038a0147d701931e7639b78a7c48a260e4', 0, 0],
  [5, '63a68958cbf802a9', 'ce8781f69a2e8283bef4c07f4a5ba8cedaae2145c70ec71f0b6fe1b769dc2722', 0, 0],
  [7, '2901529c22b10096', '95a7687f71ea58caa64c4604d983463a1b89123e6ecd697aaf9859c016f0edac', 1, 0],
  [11, 'cac4e74fa24fd257', 'dea118e008382a19c82b93c9cd87d1a656f887c2caa6ae782d21a08cf7a23e43', 0, 1],
  [10, '760176194068f302', 'cf5a1664a58724b78c804b29e5cd4efbe93ececf5eafde4927de6b3f4eebd383', 0, 0],
  [18, 'e4d00226255e697d', 'e968b6c8c3ff6449b786afc2e5517ac4db1c1b03de6ccbbfa41110d3633ad2e4', 0, 0],
  [17, 'e4d00226255e697d', '3658fe9985b76898d8f4fdd4d7d06aadc0a8896e9d7e95d740d3708c002acda0', 0, 0],
  [17, 'e4d00226255e697d', '54a93b04e370660959451d2fa4a5cf99fc41b83620b239175f22e64193576c31', 0, 0],
  [16, 'e4d00226255e697d', '99e79b2fce7e2384bc606abc16ca6579e1be7ab012e18865e3383d34dfb73a61', 0, 0],
  [8, '973325ca043f664d', '858837c33d1117172965e225cfe093c10092852c3adc1b2663b6e2794341ac3e', 0, 0],
  [8, '48b676e2b107da67', '3e9dae7ad8981a3896462384e51e03ae072350a464cfe63b1e13ab97babbfaed', 0, 0],
  [7, '094a367b026246fb', '7c12e92e03a413f75ddf5180d8a48e25abb0566205c1c1de69b39ec929f41d73', 0, 0],
  [8, '9d74932bdb6f21dc', '041019dec57e90ce0e4eea84529e3b432697ac935f99ff6fd59e572258493d51', 0, 0],
  [9, 'cdd28ff1530967cd', '9588374fb68cf14596a8eaaa44f2c9031b7291f35d540ff0382790a6f341ac2a', 0, 0],
  [7, 'ed1f57a0af343b9e', '612c31938c932a0e1782dda56e601a572919208f1bbcf1b4536266aac8a42181', 0, 0],
  [7, 'e99270c4fa9f6ea7', 'e2657581fe469aaafbd93d93124a1de94671af12d8b65cc6c97eb2356e2518bd', 0, 0],
  [9, '838f461c2fa673ce', '00706b7ab7028fba6848c1f53155593d964bbeaa9c56ff2cef0fb0ea040a195d', 0, 0],
  [7, 'b9f6da279ec59af9', '1033c8cfcff6bb8974e874a0b1f141341a2f0910cf7e97dc4409fa3085f8aec2', 0, 0],
  [7, 'ac0214fe00f84d22', '15c772885cfa4fa3f534f37918554d5258c3b645a4d9accef2b92cdf004c6d33', 0, 0],
  [7, '11507a0e2f5e69d5', 'fbf69e961816a497dc01727f06f72d3e81cc90758ce1a4fb4fe96200441ec1b6', 0, 0],
  [9, '52f14fc33ef45dd8', 'f1109aac2679d45ddc9e7d7ad10ace34ffb2e4e99806be58758cd8d610e9f115', 0, 0],
  [10, '464167ad1996eb8a', '0720d0ec73d1f8b628549d9b80823ce76e529f048379b2c80d264217b831cafd', 0, 0],
  [7, 'ef337e157cd18674', '87c32d1c05b950627fbe02c99635c7b8a7f18fc6ef989870494328ffb8028830', 0, 0],
  [8, '6446d58d6dfafd58', '7b1b8b307721773dd973986802dbbb2ce2315b0065d6d5d569d6f0a52ba25601', 0, 0],
  [9, 'f38e4123063fc1a3', '46026abb34df8187022704f7039c99101fc6c5e92ea66724ff8c10176147e749', 0, 0],
  [6, '26ae784d194a5760', '9ae449b4836cf905e4f46954f04a0a2fda1612786c8203c14176268b63bb4193', 0, 0],
  [8, '1a325e9af1de76dc', '96844adbf8b631408f8d9f2cac674740e6d32f5702088523961f0c2a2220b17f', 0, 0],
  [12, '68d753f055b1a15b', '015364363a7ede0cc8fd15ecf6289779856307b11296174a7b9acf24a4e1ba4a', 0, 0],
  [12, '558211ed72b2d696', '72c2b4ea6c34ee66f1dc323911d62066e877ac4b83e0649b21c82d56737381d5', 0, 0],
  [7, 'ae1cd33015b06703', 'c75177f491b108f90ca4819e4b444e398d2d9c3d3c143507c78fed99da39105a', 0, 0],
  [5, 'd1e75aca758154ee', 'b2e8d1d86b1e3733be78ce98f2700e17854da47de97000058069b8fc20505b7a', 0, 0],
  [10, '24522fe056c31f95', '287c577039817b470e318568d82e6b2692137d64d291459bc6a2d5a2eb41266e', 0, 0],
  [8, '9dfbc63747c6ec4e', '96b7cba6fc0601588e56f94c6a1bdc5e924eddd0ba2e7aecc2bbc07878f79415', 0, 0],
  [12, 'a9f74d1ec36ebdeb', 'ac34cf97fe85bfc7613715482fb952d2863d296654c930572356e6cb6053b2ed', 0, 0],
  [8, 'e1608f75c5d7813f', '97dcc562051b3b4b014ca6651f41ddf06a49116604d6bfe781a798b1551c468e', 0, 0],
  [8, '7c512b48ba8aba50', 'd285bc59dffb317c50d3309ec052f2aa542ccfb51bb81c14467cfd02bf76f877', 0, 0],
  [8, 'c08c0d279a7fc15d', 'ab176c1fb274aace004a0c41d0f9700853c51e7b01b8925f5baa0421b9e4205a', 0, 0],
  [7, '6551fb9688a72df0', 'f55a31c4bf4ed6e6164b30bd7029ef935f8243e01939550f65ce7b7cecc15a15', 0, 0],
  [6, '92e4accd3d41d63f', '469889c7a27aed81654895231eacf1ec99c8b3636dbcfd58e9eebb4683b90512', 0, 0],
  [11, '2998b3232d29e8dc', '124d44571133c89ecfd1ff34ecbca079d43eda8d7648100e1a6068fb4c8e8cf4', 0, 0],
];
const huella = s => require('crypto').createHash('sha256').update(s).digest('hex');
const INICIOS = new Map(); for (const m of MARCAS) INICIOS.set(m[1], (INICIOS.get(m[1]) || []).concat([m]));
const trozos = new Map(), LETRA = /[a-z0-9_]/;
function esCompetencia(texto) {
  const t = texto.toLowerCase();
  for (let i = 0; i + 3 <= t.length; i++) {
    const p = t.slice(i, i + 3);
    let filas = trozos.get(p);
    if (filas === undefined) trozos.set(p, filas = INICIOS.get(huella(p).slice(0, 16)) || null);
    if (filas && filas.some(([n, , h, antes, despues]) => i + n <= t.length && !(antes && LETRA.test(t[i - 1] || '')) && !(despues && LETRA.test(t[i + n] || '')) && huella(t.slice(i, i + n)) === h)) return texto.slice(i, i + 24);
  }
  return '';
}
const FUENTE = /^https:\/\/(whatsappbusiness\.com\/resources\/success-stories\/|www\.facebook\.com\/business\/success\/|developers\.facebook\.com\/(success-stories|documentation\/business-messaging)\/|faq\.whatsapp\.com\/|telnyx\.com\/customer-stories\/)/;
const P = 'asistente-ia-para-';
const CON_BLOQUE = ['index.html', 'colombia.html', ...['autoescuelas', 'bicicletas-y-patinetes', 'talleres-mecanicos', 'centros-de-estetica', 'clinicas', 'clinicas-veterinarias',
  'gimnasios-y-entrenadores', 'inmobiliarias', 'restaurantes-y-pizzerias', 'salud-con-cita'].map(s => P + s + '.html'),
  'mas-funciones-de-api.html', 'como-funciona-api.html', 'posicionamiento-y-redes.html', 'resultados-whatsapp-y-voz.html'];
const pruebas = [];
const prueba = (nombre, fn) => pruebas.push([nombre, fn]);
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
let navegador;

const ficheros = fs.readdirSync(RAIZ).filter(f => /\.(html|js|txt|json|xml)$/.test(f));
const lee = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');

prueba('ningún nombre ni dominio de competencia en html, js, txt, json o xml', async () => {
  const mal = ficheros.flatMap(f => { const m = esCompetencia(lee(f)); return m ? [f + ': ' + m] : []; });
  ok(!mal.length, mal.join(' · '));
});
prueba('cada enlace de fuente es de Meta o Telnyx', async () => {
  const mal = [];
  for (const f of ficheros.filter(f => f.endsWith('.html'))) {
    for (const [, href, texto] of lee(f).matchAll(/<a\b[^>]*href="(https?:[^"]+)"[^>]*>((?:Fuente|Ver fuente|Ver caso|Caso publicado)[^<]*)<\/a>/g)) {
      if (!FUENTE.test(href)) mal.push(f + ': ' + href);
      if (/Telnyx/.test(texto) !== /telnyx\.com/.test(href) && /^(Fuente:|Caso publicado)/.test(texto)) mal.push(f + ': rótulo cambiado ' + href);
    }
    for (const [, href] of lee(f).matchAll(/url:'(https?:[^']+)'/g)) if (!FUENTE.test(href)) mal.push(f + ' (calculadora): ' + href);
  }
  ok(!mal.length, mal.slice(0, 8).join(' · '));
});
prueba('datos corregidos y sin promesas retiradas', async () => {
  const mal = ficheros.flatMap(f => { const m = lee(f).match(/hong kong|cifrados de extremo|extremo a extremo durante|conservas tu número habitual|puede costarte un cliente|suele ser un cliente que llama|tres meses · caso publicado|empresas del sector, no clientes/i); return m ? [f + ': ' + m[0]] : []; });
  ok(!mal.length, mal.join(' · '));
});

async function abre(ruta, ancho) {
  const movil = ancho < 500;
  const c = await navegador.newContext({ viewport: { width: ancho, height: movil ? 844 : 900 }, timezoneId: ruta === 'colombia.html' ? 'America/Bogota' : 'Europe/Madrid', hasTouch: movil, isMobile: movil, reducedMotion: 'reduce' });
  await c.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.origin === WEB && !/\.(glb|mp3)$|api3d(-web)?\.js$/.test(u.pathname)) {
      const f = enRaiz(RAIZ, u.pathname === '/' ? '/index.html' : u.pathname);
      if (f && fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ path: f });
    }
    return r.abort();
  });
  const p = await c.newPage(); p.setDefaultTimeout(8000);
  await p.goto(WEB + (ruta === 'index.html' ? '/' : '/' + ruta), { waitUntil: 'load' }); await p.waitForTimeout(300);
  return { c, p };
}

for (const ancho of [360, 390, 1440]) prueba(`entradilla visible en cada bloque, rótulo por fuente y sin desbordes a ${ancho}`, async () => {
  const mal = [];
  for (const f of CON_BLOQUE) {
    const n = await abre(f, ancho);
    const r = await n.p.evaluate(entradilla => {
      const bloques = [...document.querySelectorAll('[data-casos]')], mal = [];
      if (!bloques.length) mal.push('sin bloque de casos');
      for (const b of bloques) {
        const a = [...b.querySelectorAll('.cr-entradilla')].find(e => new RegExp(entradilla).test(e.textContent.trim()));
        if (!a || !a.getBoundingClientRect().height || parseFloat(getComputedStyle(a).fontSize) < 13) mal.push('bloque sin entradilla legible');
        for (const c of b.querySelectorAll('article[data-caso]')) {
          const enlace = c.querySelector('a[href^="http"]');
          if (enlace ? !/^Caso publicado por (WhatsApp|Meta|Telnyx)/.test(enlace.textContent.trim()) : !c.textContent.includes('Caso publicado de otra empresa')) mal.push('caso sin rótulo: ' + c.dataset.caso);
        }
      }
      if (document.documentElement.scrollWidth > innerWidth) mal.push('la página desborda ' + document.documentElement.scrollWidth);
      for (const e of document.querySelectorAll('[data-casos], [data-casos] *, #ejemplo-perdida, #ejemplo-perdida *')) {
        const q = e.getBoundingClientRect();
        if (q.width && (q.left < -0.5 || q.right > innerWidth + 0.5)) mal.push('fuera: ' + e.textContent.trim().slice(0, 30));
      }
      return mal.slice(0, 3);
    }, ENTRADILLA.source);
    if (r.length) mal.push(f + ': ' + r.join(', '));
    if (capturas && ancho !== 360 && ['index.html', 'colombia.html', P + 'centros-de-estetica.html'].includes(f)) {
      // La cabecera y los botones flotantes taparían la página en la captura.
      await n.p.addStyleTag({ content: 'header,#header-reopen-tab,#api-voz-btn,.whatsapp-float,[class*="api-voz"],#api-voz,.api-pais{display:none!important}*{content-visibility:visible!important}' });
      // Las imágenes diferidas salen en blanco si no se cargan antes de capturar.
      await n.p.evaluate(() => Promise.all([...document.images].map(i => { i.loading = 'eager'; return i.decode().catch(() => {}); })));
      // Portadas: de «Qué ganas tú» a la calculadora. Sector: el bloque y sus secciones vecinas.
      const tramo = await n.p.evaluate(portada => {
        const casos = document.querySelector(portada ? '#datos-y-calculadora' : '[data-casos]');
        const desde = portada ? document.querySelector('#confianza-meta') : casos.previousElementSibling || casos;
        const hasta = portada ? casos : casos.nextElementSibling || casos;
        const a = desde.getBoundingClientRect(), z = hasta.getBoundingClientRect();
        const y = Math.min(a.top, z.top) + scrollY;
        return { x: 0, y, width: innerWidth, height: Math.max(a.bottom, z.bottom) + scrollY - y };
      }, !f.startsWith(P));
      await n.p.screenshot({ path: path.join(capturas, `contexto-${f.replace('.html', '')}-${ancho}.png`), fullPage: true, clip: tramo, timeout: 90000, animations: 'disabled' });
    }
    await n.c.close();
  }
  ok(!mal.length, mal.slice(0, 6).join(' · '));
});

prueba('ejemplo de pérdida en las dos portadas, con fórmula y supuestos', async () => {
  for (const [f, total] of [['index.html', /40 €.*4\.800 €/], ['colombia.html', /150\.000 COP.*18\.000\.000 COP/]]) {
    const n = await abre(f, 390);
    const t = await n.p.locator('#ejemplo-perdida').innerText();
    ok(total.test(t.replace(/\s+/g, ' ')) && /25 %/.test(t) && /Supuestos:/.test(t) && /Estimación/.test(t), f + ': ' + t.slice(0, 120));
    await n.c.close();
  }
});

(async () => {
  if (capturas) fs.mkdirSync(capturas, { recursive: true });
  navegador = await chromium.launch();
  let bien = 0;
  try {
    for (const [nombre, fn] of pruebas) {
      try { await fn(); bien++; console.log('BIEN  ' + nombre); }
      catch (e) { console.log('MAL   ' + nombre + ': ' + e.message.split('\n')[0]); }
      finally { for (const c of navegador.contexts()) await c.close(); }
    }
  } finally { await navegador.close(); }
  console.log(`${bien}/${pruebas.length} pruebas bien`);
  process.exit(bien === pruebas.length ? 0 : 1);
})();
