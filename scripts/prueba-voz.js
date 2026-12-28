/* Pruebas de navegador de la voz de Api: trozos, cortes, memoria de audio, Colombia, saludo y texto escrito. Sin red real: la web sale de la carpeta y el Worker se simula.
   Uso: PLAYWRIGHT=<carpeta de node_modules/playwright> node scripts/prueba-voz.js [filtro] [carpeta-de-la-web] */
'use strict';
const fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require(process.env.PLAYWRIGHT || 'playwright')); }
catch (e) { console.log('AVISO prueba-voz: no ejecutada, falta Playwright (variable PLAYWRIGHT)'); process.exit(0); }
const enRaiz = require('./dentro-de-raiz');
const RAIZ = path.resolve(process.argv[3] || path.join(__dirname, '..')), WEB = 'https://www.apibusiness.app', filtro = process.argv[2] || '';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' };
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const pruebas = [], prueba = (n, fn) => pruebas.push([n, fn]);
const ok = (c, m) => { if (!c) throw new Error(m); };
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' en vez de ' + JSON.stringify(b));
const espera = ms => new Promise(r => setTimeout(r, ms));

/* Silencio en WAV: cada trozo se reconoce por su duración */
function wav(seg) {
  const n = Math.round(seg * 8000), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  return b;
}
const DUR = { t1: 1.2, t2: 0.9, t3: 0.6, todo: 1.0 };
const T = ['Api atiende tu WhatsApp.', 'Da citas y responde preguntas.', 'Puedes probarlo en la demo.'];
const conTrozos = n => ({ texto: T.slice(0, n).join(' '), enlaces: [], gesto: 'explica', vozToken: 'todo', vozTrozos: T.slice(0, n).map((texto, i) => ({ texto, token: 't' + (i + 1) })) });
const antiguo = { texto: T.join(' '), enlaces: [], gesto: 'explica', vozToken: 'todo' };

/* En móvil el robot se aparta mientras tapa contenido: se le toca por código */
const abrir = p => p.evaluate(() => document.getElementById('api-voz-btn').click());
let navegador;
async function abre({ ruta = '/', zona = 'Europe/Madrid', respuesta = conTrozos(2), falla = [], tarda = 100, ancho = 1280, mudo = false } = {}) {
  const c = await navegador.newContext({ viewport: { width: ancho, height: 900 }, timezoneId: zona });
  const voz = [], preguntas = [], w = { respuesta, mudo };
  await c.addInitScript(() => {
    window.APIVOZ_CFG = { sin3d: true };
    const reg = window.__reg = [], ids = new Map(); const t0 = performance.now();
    const anota = (ev, x) => reg.push(Object.assign({ ev, t: Math.round(performance.now() - t0) }, x));
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const a = this;
      if (a.src.startsWith('data:')) return play.call(a); /* desbloqueo de audio */
      if (!ids.has(a)) {
        ids.set(a, ids.size);
        a.addEventListener('playing', () => { a.__dur = Math.round(a.duration * 10) / 10; anota('suena', { el: ids.get(a), dur: a.__dur, src: a.src }); });
        a.addEventListener('ended', () => anota('acaba', { el: ids.get(a), dur: a.__dur }));
        a.addEventListener('pause', () => { if (!a.ended) anota('pausa', { el: ids.get(a), en: a.currentTime }); });
      }
      return play.call(a);
    };
    window.SpeechRecognition = window.webkitSpeechRecognition = function () { this.start = () => anota('micro', {}); this.stop = this.abort = () => {}; };
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [], cancel: () => {}, speak: u => { if (window.__mudo) { setTimeout(() => u.onerror && u.onerror(), 10); return; } anota('navegador', { texto: u.text }); setTimeout(() => u.onstart && u.onstart(), 10); setTimeout(() => u.onend && u.onend(), 300); } } });
  });
  await c.route('**/*', async r => {
    const u = new URL(r.request().url()), m = r.request().method();
    if (u.pathname.startsWith('/v1/')) {
      if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
      const b = JSON.parse(r.request().postData());
      if (u.pathname === '/v1/api-web') { preguntas.push(b); return r.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(w.respuesta) }); }
      voz.push(b.token); await espera(tarda);
      if (falla.includes(b.token)) return r.fulfill({ status: 500, contentType: 'application/json', headers: CORS, body: '{}' }).catch(() => {});
      return r.fulfill({ status: 200, contentType: 'audio/wav', headers: CORS, body: wav(DUR[b.token]) }).catch(() => {});
    }
    if (u.origin === WEB && !/\.glb$|api3d(-web)?\.js$/.test(u.pathname)) {
      if (w.mudo && u.pathname.endsWith('.mp3')) return r.fulfill({ status: 404, body: '' });
      const f = enRaiz(RAIZ, u.pathname === '/' ? '/index.html' : u.pathname);
      if (f && fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ status: 200, contentType: TIPOS[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    }
    return r.fulfill({ status: 404, body: '' });
  });
  if (mudo) await c.addInitScript(() => { window.__mudo = true; });
  const p = await c.newPage();
  await p.goto(WEB + ruta, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__apivoz);
  await abrir(p);
  const reg = () => p.evaluate(() => window.__reg.slice());
  /* Pregunta cortando el saludo y deja el registro limpio */
  const pregunta = async q => { await p.evaluate(q => { window.__apivoz.setSpeak(true); window.__reg.length = 0; window.__apivoz.preguntar(q); }, q); };
  const hasta = (ev, n = 1) => p.waitForFunction(([ev, n]) => window.__reg.filter(x => x.ev === ev).length >= n, [ev, n], { timeout: 9000 }).catch(async e => { throw new Error('no llegó ' + ev + ' x' + n + ' ' + JSON.stringify(await reg()) + ' voz ' + voz); });
  return { c, p, w, voz, preguntas, reg, pregunta, hasta };
}
const de = (reg, ev) => reg.filter(x => x.ev === ev);

prueba('trozos: en orden, sin solaparse, el siguiente se pide antes y el micrófono al final', async () => {
  const n = await abre({ respuesta: conTrozos(3) });
  await n.pregunta('qué haces'); await n.hasta('suena'); await espera(400);
  igual(n.voz, ['t1', 't2'], 'con el primero sonando se pide solo el segundo');
  await n.hasta('micro');
  const r = await n.reg();
  igual(n.voz, ['t1', 't2', 't3'], 'peticiones de voz');
  igual(r.filter(x => x.ev === 'suena' || x.ev === 'acaba').map(x => x.ev + ':' + x.dur), ['suena:1.2', 'acaba:1.2', 'suena:0.9', 'acaba:0.9', 'suena:0.6', 'acaba:0.6'], 'orden');
  igual([...new Set(de(r, 'suena').map(x => x.el))].length, 1, 'un solo elemento de audio');
  const hueco = de(r, 'suena')[1].t - de(r, 'acaba')[0].t;
  ok(hueco < 300, 'hueco entre trozos de ' + hueco + ' ms');
  ok(de(r, 'micro')[0].t >= de(r, 'acaba')[2].t, 'el micrófono se abrió antes de acabar');
  await n.c.close();
});
for (const [nombre, corta] of [
  ['silenciar', p => p.evaluate(() => window.__apivoz.setSpeak(false))],
  ['cerrar', p => p.evaluate(() => document.querySelector('.apimo-cerrar').click())],
]) prueba('corte a mitad (' + nombre + '): no suena ningún trozo más', async () => {
  const n = await abre({ respuesta: conTrozos(3), tarda: 600 });
  await n.pregunta('qué haces'); await n.hasta('suena'); await espera(200);
  await corta(n.p); await espera(2500);
  const r = await n.reg();
  igual(de(r, 'suena').length, 1, 'reproducciones'); igual(de(r, 'navegador').length, 0, 'voz del navegador'); igual(de(r, 'micro').length, 0, 'micrófono');
  ok(!n.voz.includes('t3'), 'se pidió el tercer trozo después de cortar');
  await n.c.close();
});
prueba('corte a mitad (nueva pregunta): no suena un trozo viejo', async () => {
  const n = await abre({ respuesta: conTrozos(3), tarda: 600 });
  await n.pregunta('qué haces'); await n.hasta('suena'); await espera(200);
  n.w.respuesta = { texto: 'Otra cosa.', enlaces: [], vozToken: 'todo' };
  await n.p.evaluate(() => window.__apivoz.preguntar('y otra cosa'));
  await n.hasta('micro');
  igual(de(await n.reg(), 'suena').map(x => x.dur), [1.2, 1], 'reproducciones');
  await n.c.close();
});
prueba('falla el trozo 2: el navegador dice solo lo que falta y después escucha', async () => {
  const n = await abre({ respuesta: conTrozos(3), falla: ['t2'] });
  await n.pregunta('qué haces'); await n.hasta('micro');
  const r = await n.reg();
  igual(de(r, 'suena').map(x => x.dur), [1.2], 'audio');
  igual(de(r, 'navegador').map(x => x.texto), [T[1] + ' ' + T[2]], 'voz del navegador');
  ok(de(r, 'navegador')[0].t >= de(r, 'acaba')[0].t - 30, 'la voz del navegador pisó al primer trozo');
  await n.c.close();
});
prueba('Worker publicado (solo vozToken): una petición con el texto entero', async () => {
  const n = await abre({ respuesta: antiguo });
  await n.pregunta('qué haces'); await n.hasta('micro');
  igual(n.voz, ['todo'], 'peticiones'); igual(de(await n.reg(), 'suena').map(x => x.dur), [1], 'audio');
  await n.c.close();
});
prueba('memoria de audio: repetir no vuelve a pedirlo y Colombia no usa el de España', async () => {
  const n = await abre();
  await n.pregunta('qué haces'); await n.hasta('acaba', 2); igual(n.voz, ['t1', 't2'], 'primera vez');
  await n.pregunta('qué haces'); await n.hasta('acaba', 2); igual(n.voz, ['t1', 't2'], 'repetida');
  igual(de(await n.reg(), 'suena').map(x => x.dur), [1.2, 0.9], 'suena desde memoria');
  await n.p.evaluate(() => { window.apiPais = () => 'CO'; });
  await n.pregunta('qué haces'); await n.hasta('acaba', 2); igual(n.voz, ['t1', 't2', 't1', 't2'], 'misma frase en Colombia');
  await n.c.close();
});
prueba('memoria de audio: un error no se guarda', async () => {
  const falla = ['todo'];
  const n = await abre({ respuesta: antiguo, falla });
  await n.pregunta('qué haces'); await n.hasta('navegador');
  falla.length = 0;
  await n.pregunta('qué haces'); await n.hasta('acaba'); igual(n.voz, ['todo', 'todo'], 'peticiones');
  await n.c.close();
});
prueba('Colombia: una respuesta en euros no se ve, no suena y no viaja en el historial', async () => {
  const n = await abre({ ruta: '/colombia.html', zona: 'America/Bogota', respuesta: { texto: 'Cuesta 190 € al mes.', enlaces: [], vozToken: 'todo' } });
  await n.pregunta('cuánto cuesta'); await n.hasta('navegador');
  igual(n.voz, [], 'voz de la IA');
  const t = await n.p.evaluate(() => window.__apivoz.texto());
  ok(!/€|euro/i.test(t) && /COP|pesos/i.test(t), 'texto en pantalla: ' + t);
  await n.pregunta('y la implantación'); await espera(600);
  const h = n.preguntas[1].historial;
  ok(h.length && !h.some(x => /€|euro/i.test(x.texto)), 'historial: ' + JSON.stringify(h));
  await n.c.close();
});

/* Kamilo, 28/12: la presentación es alegre, explica cómo usar a Api y suena entera */
prueba('saludo al abrir: suena la presentación entera, sin corte, con su texto', async () => {
  const n = await abre();
  await n.hasta('suena'); await espera(4000);
  const r = await n.reg();
  igual(de(r, 'pausa').filter(x => x.en > 1).length, 0, 'cortes');
  ok(de(r, 'suena')[0].dur > 8, 'duración: ' + de(r, 'suena')[0].dur);
  ok(/háblame y pregúntame/.test(await n.p.evaluate(() => window.__apivoz.texto())), 'texto del saludo');
  await n.c.close();
});

/* Texto escrito de lo que dice Api: móvil (hasta 700 px) nada; ordenador, solo el saludo */
const escrito = n => n.p.evaluate(() => { const s = document.querySelector('.apimo-sub'); return s.getClientRects().length ? s.textContent : ''; });
const ve = (n, parte, m) => n.p.waitForFunction(parte => { const s = document.querySelector('.apimo-sub'); return s.getClientRects().length > 0 && s.textContent.includes(parte); }, parte, { timeout: 9000 }).catch(async () => { throw new Error(m + ': se ve «' + await escrito(n) + '»'); });
const PERSONA = 'cómo hablo con una persona';
const cierra = n => n.p.evaluate(() => document.querySelector('.apimo-cerrar').click());
for (const [pais, sitio] of [['ES', {}], ['CO', { ruta: '/colombia.html', zona: 'America/Bogota' }]]) for (const ancho of [390, 1440]) {
  const movil = ancho < 700, donde = pais + ' ' + ancho + ' px';
  prueba('escrito ' + donde + ': saludo, respuesta local, respuesta de la IA y volver a abrir', async () => {
    const n = await abre(Object.assign({ ancho }, sitio));
    await n.hasta('suena');
    const saludo = await n.p.evaluate(() => window.__apivoz.texto());
    ok(/Soy Api|soy Api/.test(saludo), 'saludo: ' + saludo);
    igual(await escrito(n), movil ? '' : saludo, 'saludo al abrir');
    n.w.respuesta = { fallback: true };
    await n.pregunta(PERSONA); await n.hasta('suena'); await espera(200);
    ok((await n.p.evaluate(() => window.__apivoz.texto())) !== saludo, 'no llegó la respuesta local');
    igual(await escrito(n), '', 'respuesta local');
    n.w.respuesta = conTrozos(2);
    await n.pregunta('qué haces'); await n.hasta('acaba', 2);
    igual(await n.p.evaluate(() => window.__apivoz.texto()), conTrozos(2).texto, 'respuesta de la IA');
    igual(await escrito(n), '', 'respuesta de la IA');
    await cierra(n); await abrir(n.p); await espera(300);
    igual(await escrito(n), movil ? '' : saludo, 'saludo al volver a abrir');
    await n.c.close();
  });
  prueba('escrito ' + donde + ': sin audio desde el principio se ve el texto, y se oculta al recuperarse', async () => {
    const n = await abre(Object.assign({ ancho, mudo: true, falla: ['todo'], respuesta: antiguo }, sitio));
    await ve(n, 'Api', 'saludo sin audio');
    await n.pregunta('qué haces'); await ve(n, antiguo.texto, 'respuesta sin audio');
    n.w.mudo = false; await n.p.evaluate(() => { window.__mudo = false; });
    n.w.respuesta = conTrozos(2);
    await n.pregunta('y ahora'); await n.hasta('acaba', 2);
    igual(await escrito(n), '', 'con el audio recuperado');
    await n.c.close();
  });
  prueba('escrito ' + donde + ': si el audio falla a mitad de los trozos se ve la respuesta entera', async () => {
    const n = await abre(Object.assign({ ancho, respuesta: conTrozos(3), falla: ['t2'] }, sitio));
    await n.pregunta('qué haces'); await n.hasta('suena'); igual(await escrito(n), '', 'mientras suena el primero');
    await ve(n, conTrozos(3).texto, 'tras fallar el trozo 2');
    await n.hasta('micro');
    n.w.respuesta = { texto: 'Otra cosa.', enlaces: [], vozToken: 'todo' };
    await n.pregunta('y otra cosa'); await n.hasta('acaba');
    igual(await escrito(n), '', 'en la siguiente respuesta');
    await n.c.close();
  });
  prueba('escrito ' + donde + ': «Ver texto» empieza apagado y encendido se respeta', async () => {
    const n = await abre(Object.assign({ ancho }, sitio));
    const boton = () => n.p.evaluate(() => { const b = document.querySelector('.apimo-vt'); return [b.textContent, b.getAttribute('aria-pressed')]; });
    igual(await boton(), ['Ver texto', 'false'], 'botón de entrada');
    await n.p.evaluate(() => document.querySelector('.apimo-vt').click());
    await n.pregunta('qué haces'); await ve(n, conTrozos(2).texto, 'encendido');
    await cierra(n); await abrir(n.p);
    await ve(n, 'Api', 'encendido tras volver a abrir');
    igual(await boton(), ['Ocultar texto', 'true'], 'botón tras volver a abrir');
    await n.c.close();
  });
  /* A Api solo se le habla: para escribir están la demo y WhatsApp */
  prueba('escrito ' + donde + ': no hay ningún campo para escribirle', async () => {
    const n = await abre(Object.assign({ ancho }, sitio));
    igual(await n.p.evaluate(() => document.querySelectorAll('#api-modo input, #api-modo textarea, #api-modo form, #api-modo [contenteditable]').length), 0, 'campos');
    await n.c.close();
  });
}
for (const [pais, sitio] of [['ES', {}], ['CO', { ruta: '/colombia.html', zona: 'America/Bogota' }]]) prueba('saludo escrito ' + pais + ' 1440 px: semitransparente y en 5 líneas como máximo', async () => {
  const n = await abre(Object.assign({ ancho: 1440 }, sitio));
  await n.hasta('suena');
  const m = await n.p.evaluate(() => {
    const s = document.querySelector('.apimo-sub'), r = document.createRange(); r.selectNodeContents(s);
    return { lineas: new Set([...r.getClientRects()].map(x => Math.round(x.top))).size, fondo: getComputedStyle(s).backgroundColor };
  });
  ok(m.lineas >= 1 && m.lineas <= 5, 'líneas: ' + m.lineas);
  const alfa = Number((m.fondo.match(/^rgba\(.*,\s*([\d.]+)\)$/) || [])[1] || 1);
  ok(alfa < 1, 'fondo opaco: ' + m.fondo);
  await n.c.close();
});
prueba('escrito: al girar el teléfono se aplica el ancho de ese momento', async () => {
  const n = await abre({ ancho: 390 });
  await n.hasta('suena'); igual(await escrito(n), '', 'vertical');
  await n.p.setViewportSize({ width: 844, height: 390 }); await ve(n, 'Soy Api', 'apaisado de 844 px');
  await n.p.setViewportSize({ width: 390, height: 844 }); await espera(200); igual(await escrito(n), '', 'otra vez vertical');
  await n.c.close();
});

(async () => {
  navegador = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  let mal = 0, hechas = 0;
  for (const [nombre, fn] of pruebas) {
    if (filtro && !nombre.includes(filtro)) continue;
    hechas++;
    try { await fn(); console.log('BIEN ' + nombre); } catch (e) { mal++; console.log('FALLO ' + nombre + ': ' + e.message.split('\n')[0]); }
    for (const c of navegador.contexts()) await c.close().catch(() => {});
  }
  await navegador.close();
  console.log(`prueba-voz: ${hechas - mal}/${hechas}`);
  process.exit(mal || !hechas ? 1 : 0);
})();
