/* Pruebas de navegador de «Qué ganas tú» con la conexión oficial. Sin red real: la web se sirve desde esta carpeta.
   Uso: PLAYWRIGHT=<carpeta de node_modules/playwright> node scripts/prueba-meta.js [filtro] [carpeta-de-capturas] */
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const enRaiz = require('./dentro-de-raiz');
const RAIZ = path.resolve(__dirname, '..'), WEB = 'https://www.apibusiness.app';
const filtro = process.argv[2] || '', capturas = process.argv[3] || '';
const GUIA = 'api-oficial-whatsapp-o-whatsapp-business.html';
const PORTADAS = [['ES', '/', 'Europe/Madrid'], ['CO', '/colombia.html', 'America/Bogota']];
const PREGUNTAS = [['verificado', '¿Qué significa que seáis un negocio verificado por Meta?'], ['ganoapi', '¿Qué gano con la API oficial de WhatsApp?'], ['bloqueo', '¿Me pueden bloquear el número?']];
const PROHIBIDO = /\bsocios?\b|partner|certificad|avalad|avala\b|recomendado por meta|insignia|marca azul|nunca (habrá|te|os)\b|sin bloqueos|extremo a extremo|conservar? (tu|el|su) número|cambiar de proveedor|en España|clientas|[K]amilo|[O]pen[A]I|[C]hat[G]PT|[A]nthropic|[G]emini|\b\d+ (días|mensajes)\b/i;
const pruebas = [];
const prueba = (nombre, fn) => pruebas.push([nombre, fn]);
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
let navegador;
async function abre({ zona = 'Europe/Madrid', ancho = 390 } = {}) {
  const movil = ancho < 500;
  const c = await navegador.newContext({ viewport: { width: ancho, height: movil ? 844 : 900 }, timezoneId: zona, hasTouch: movil, isMobile: movil });
  await c.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.origin === WEB && !/\.(glb|mp3)$|api3d(-web)?\.js$/.test(u.pathname)) {
      const f = enRaiz(RAIZ, u.pathname === '/' ? '/index.html' : u.pathname);
      if (f && fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ path: f });
    }
    return r.abort();
  });
  const p = await c.newPage(); p.setDefaultTimeout(8000);
  return { c, p, va: async ruta => { await p.goto(WEB + ruta, { waitUntil: 'load' }); await p.waitForTimeout(400); } };
}
const desborda = p => p.evaluate(() => {
  const mal = [];
  if (document.documentElement.scrollWidth > innerWidth) mal.push('la página desborda ' + document.documentElement.scrollWidth);
  for (const e of document.querySelectorAll('#confianza-meta, #confianza-meta *, details[data-meta], details[data-meta] *')) {
    const r = e.getBoundingClientRect();
    if (r.width && (r.left < -0.5 || r.right > innerWidth + 0.5 || (e.clientWidth && e.scrollWidth > e.clientWidth + 1))) mal.push(e.tagName + ' «' + e.textContent.trim().slice(0, 30) + '»');
  }
  return mal.slice(0, 5);
});

prueba('bloque «Qué ganas tú» en las dos portadas, con el sello publicado intacto', async () => {
  for (const [pais, ruta, zona] of PORTADAS) {
    const n = await abre({ zona }); await n.va(ruta);
    const s = n.p.locator('#confianza-meta');
    ok(await s.count() === 1, pais + ': la sección no es única');
    ok(await s.locator('h3').textContent() === 'Qué ganas tú', pais + ': falta el título');
    ok(JSON.stringify(await s.locator('li strong').allTextContents()) === JSON.stringify(['Conexión oficial', 'Empresa comprobada', 'Tu móvil y Api, a la vezEn preparación']), pais + ': tarjetas');
    ok(JSON.stringify(await s.locator('thead th[scope="col"]').allTextContents()) === JSON.stringify(['En qué cambia', 'Conexión oficial', 'Aplicación no oficial']), pais + ': columnas');
    ok(await s.locator('tbody th[scope="row"]').count() === 3 && await s.locator('caption').isVisible(), pais + ': tabla sin cabeceras de fila o título');
    ok(await n.p.locator('.meta-sello img[src$="meta-developers.webp"]').count() === 1 && /Negocio verificado por Meta/.test(await n.p.locator('.meta-sello').textContent()), pais + ': el sello cambió');
    const href = await s.locator(`a[href="${GUIA}"]`).getAttribute('href');
    const estado = await n.p.evaluate(h => fetch(h).then(r => r.status), href);
    ok(estado === 200, pais + ': la guía responde ' + estado);
    await n.c.close();
  }
});
prueba('preguntas frecuentes: lo visible es idéntico al JSON-LD', async () => {
  const n = await abre(); await n.va('/preguntas-frecuentes.html');
  const r = await n.p.evaluate(() => ({
    ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => JSON.parse(s.textContent)).filter(j => j['@type'] === 'FAQPage').flatMap(j => j.mainEntity).map(q => [q.name, q.acceptedAnswer.text]),
    visto: [...document.querySelectorAll('details[data-meta]')].map(d => [d.querySelector('summary').textContent, d.querySelector('p').textContent]),
  }));
  ok(JSON.stringify(r.visto.map(x => x[0])) === JSON.stringify(PREGUNTAS.map(x => x[1])), 'preguntas visibles: ' + r.visto.map(x => x[0]).join(' / '));
  for (const [q, a] of r.visto) {
    const l = r.ld.filter(x => x[0] === q);
    ok(l.length === 1 && l[0][1] === a, 'JSON-LD distinto en ' + q);
  }
  await n.c.close();
});
prueba('sin palabras prohibidas en lo nuevo', async () => {
  const textos = [];
  let n = await abre(); await n.va('/preguntas-frecuentes.html');
  /* La aclaración de la verificación solo puede estar en esta pregunta */
  textos.push(...(await n.p.locator('details[data-meta]').allTextContents()).map(t => t.replace('Meta no patrocina ni avala el servicio', ''))); await n.c.close();
  for (const [, ruta, zona] of PORTADAS) {
    n = await abre({ zona }); await n.va(ruta);
    textos.push(await n.p.evaluate(() => { const s = document.getElementById('confianza-meta').cloneNode(true); return [...s.querySelectorAll('h2,h3,li,caption,th,td,a')].map(e => e.textContent).join(' | '); }));
    await n.p.waitForFunction(() => window.__apivoz);
    textos.push(...await n.p.evaluate(ids => window.__apivoz.kb.filter(e => ids.includes(e.id)).map(e => e.q + ' ' + e.t), PREGUNTAS.map(x => x[0])));
    await n.c.close();
  }
  ok(textos.length === 11, 'faltan textos: ' + textos.length);
  for (const t of textos) { const m = t.match(PROHIBIDO); ok(!m, `«${m && m[0]}» en ${t.slice(0, 80)}`); }
});
const CASOS = {
  verificado: ['¿Qué significa que seáis un negocio verificado por Meta?', 'sois un negocio verificado', 'estais verificados', 'es una empresa verificada?', 'que es la verificacion de meta'],
  ganoapi: ['¿Qué gano con la API oficial de WhatsApp?', 'que gano yo con la conexion oficial', 'que ventajas tiene la api oficial', 'ventajas de la API de whatsapp', 'por que la api oficial'],
  bloqueo: ['¿Me pueden bloquear el número?', 'me pueden bloquear el numero de whatsapp', 'pueden bloquear mi numero?', 'me van a banear el wasap', 'hay riesgo de bloqueo?'],
  /* Preguntas ajenas y las de antes: siguen donde estaban */
  noent: ['¿estáis abiertos?', 'a que hora abris'],
  empresa: ['donde estais'],
  numero: ['¿Puedo conservar mi número de WhatsApp?', 'quiero cambiar de numero'],
  apioficial: ['¿Qué es la API oficial de WhatsApp?', 'que diferencia hay entre la app y meta'],
  calculadora: ['cuanto podria ganar con api'],
};
prueba('el robot responde a las tres preguntas en España y Colombia sin capturar otras', async () => {
  for (const [pais, ruta, zona] of PORTADAS) {
    const n = await abre({ zona });
    /* Sin reconocimiento de voz en el navegador de pruebas: la caja de escribir sale siempre */
    await n.c.addInitScript(() => { window.SpeechRecognition = window.webkitSpeechRecognition = undefined; });
    await n.va(ruta); await n.p.waitForFunction(() => window.__apivoz);
    const mal = await n.p.evaluate(casos => Object.entries(casos).flatMap(([id, qs]) => qs.map(q => [q, window.__apivoz.match(q), id]).filter(x => x[1] !== x[2])), CASOS);
    ok(!mal.length, pais + ': ' + mal.map(x => `${x[0]} -> ${x[1]} (esperado ${x[2]})`).join('; '));
    /* Sin servidor, la respuesta preparada se lee en pantalla */
    /* En las portadas el robot se aparta en la primera pantalla si taparía texto: se baja antes de tocarlo */
    if (await n.p.evaluate(() => { const b = document.getElementById('api-voz-btn'); if (!b.classList.contains('apimo-aparte')) return false; scrollTo({ top: innerHeight, behavior: 'instant' }); return true; }))
      await n.p.waitForFunction(() => !document.getElementById('api-voz-btn').classList.contains('apimo-aparte'), null, { polling: 100 });
    await n.p.locator('#api-voz-btn').click({ force: true }); await n.p.waitForTimeout(500);
    const i = n.p.locator('#api-modo input');
    for (const [id, q] of PREGUNTAS) {
      await i.fill(q); await i.press('Enter');
      const t = await n.p.evaluate(id => window.__apivoz.kb.find(e => e.id === id).t, id);
      await n.p.waitForFunction(t => document.querySelector('.apimo-sub').textContent === t, t);
      const frases = t.split(/\.\s/).length; ok(frases >= 2 && frases <= 3, id + ': ' + frases + ' frases');
    }
    await n.c.close();
  }
});
for (const ancho of [360, 390, 1000, 1440]) prueba('sin desbordamiento a ' + ancho, async () => {
  for (const [pais, ruta, zona] of PORTADAS) {
    const n = await abre({ zona, ancho }); await n.va(ruta); await n.p.locator('#confianza-meta').scrollIntoViewIfNeeded();
    const mal = await desborda(n.p); ok(!mal.length, pais + ': ' + mal.join('; '));
    if (capturas && (ancho === 390 || ancho === 1440)) await foto(n.p, '#confianza-meta', `bloque-${pais}-${ancho}`);
    await n.c.close();
  }
  const n = await abre({ ancho }); await n.va('/preguntas-frecuentes.html');
  await n.p.evaluate(() => document.querySelectorAll('details[data-meta]').forEach(d => { d.open = true; }));
  const mal = await desborda(n.p); ok(!mal.length, 'preguntas: ' + mal.join('; '));
  if (capturas && (ancho === 390 || ancho === 1440)) await foto(n.p, 'details[data-meta] >> xpath=..', 'faq-' + ancho, 'details[data-meta]');
  await n.c.close();
});
/* Captura solo lo nuevo, sin cabecera ni botones flotantes encima */
async function foto(p, donde, nombre, solo) {
  await p.addStyleTag({ content: '#site-header,.site-header,.header-reopen-tab,#api-voz-btn,.whatsapp-float{display:none!important}' });
  if (!solo) return p.locator(donde).screenshot({ path: path.join(capturas, nombre + '.png') });
  await p.locator(solo).first().scrollIntoViewIfNeeded();
  const clip = await p.evaluate(s => { const r = [...document.querySelectorAll(s)].map(e => e.getBoundingClientRect()), a = r[0], b = r[r.length - 1]; return { x: 0, y: a.top + scrollY - 16, width: innerWidth, height: b.bottom - a.top + 32 }; }, solo);
  await p.screenshot({ path: path.join(capturas, nombre + '.png'), fullPage: true, clip });
}

(async () => {
  navegador = await chromium.launch(); let fallos = 0, hechas = 0;
  try {
    for (const [nombre, fn] of pruebas) {
      if (!new RegExp(filtro).test(nombre)) continue;
      hechas++;
      try { await fn(); console.log('BIEN  ' + nombre); } catch (e) { fallos++; console.log('FALLO ' + nombre + '\n      ' + e.message.split('\n').slice(0, 6).join('\n      ')); }
      finally { for (const c of navegador.contexts()) await c.close(); }
    }
  } finally { await navegador.close(); }
  console.log(`${hechas - fallos}/${hechas} pruebas bien`); process.exit(fallos || !hechas ? 1 : 0);
})();
