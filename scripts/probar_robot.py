"""Prueba del robot (W3): Api contesta hablando (texto solo si la voz no suena), saludo inicial visible, solo se le habla (nada donde escribirle) y tope de espera.

Uso: python scripts/probar_robot.py [URL_BASE]   (sin URL sirve esta carpeta en local)
El Worker se simula siempre: no se llama al de verdad ni se usa ningun token.

COMO ESPERA API (el codigo y estas pruebas salen de aqui; todos los tiempos cuentan desde la pregunta)
 1. PENSANDO: espera la respuesta hasta 9 s. Si vence: aviso escrito «Api esta tardando...» y Reintentar; lo que llegue despues se tira.
 2. Si la red falla antes de los 9 s: respuesta preparada, sin aviso. Tres fallos de red seguidos: solo respuestas preparadas. Tardar no cuenta como fallo.
 3. PREPARANDO LA VOZ: con la respuesta en la mano, espera a que suene hasta los 11,5 s. Si vence: se corta la voz y la respuesta queda escrita, sin aviso ni Reintentar.
 4. HABLANDO: en cuanto suena no hay ningun reloj; Api termina su frase aunque pase de 11,5 s, y no se ve texto.
 5. Los dos relojes van uno detras de otro, nunca a la vez.
 6. Cada pregunta acaba en una sola cosa: voz, respuesta escrita, aviso o cancelada por la persona.
 7. La cancela: cerrar, preguntar otra cosa, tocar a Api o irse de la pestana. Nada de lo cancelado aparece despues.
 8. Una pregunta que se quedo sin respuesta se recuerda en la siguiente, en pareja usuario-api; al reintentarla no va repetida.
 9. Si el panel esta recogido, se despliega para ensenar la respuesta escrita o el aviso.
10. Si el navegador no puede hablar, la respuesta sale escrita al momento.
"""
import concurrent.futures, functools, http.server, os, socketserver, subprocess, sys, threading, time
from playwright.sync_api import sync_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

FALSO = """
window.__modo = 'normal';
Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [], cancel() {}, speak(u) { setTimeout(() => u.onstart && u.onstart(), 50); setTimeout(() => u.onend && u.onend(), 2500); } } });
const real = window.fetch.bind(window);
window.fetch = (u, o) => {
  if (!String(u).includes('/v1/api-web')) return real(u, o);
  const m = window.__modo;
  if (!String(u).includes('/voz')) window.__t0 = performance.now(), (window.__roles = JSON.parse(o.body).historial.map(x => x.rol).join()), window.__historial = JSON.parse(o.body).historial.filter(x => x.rol === 'usuario').map(x => x.texto);
  if (String(u).includes('/voz')) return new Promise((ok, ko) => o.signal.addEventListener('abort', () => { window.__vozFin = performance.now(); ko(new Error('abortado')); }));
  if (m === 'voz') return new Promise(ok => setTimeout(() => ok(new Response(JSON.stringify({ texto: 'RESPUESTA DE PRUEBA', vozToken: 'falso', enlaces: [] }), { headers: { 'content-type': 'application/json' } })), 8000));
  const bien = t => new Response(JSON.stringify({ texto: t, enlaces: [] }), { headers: { 'content-type': 'application/json' } });
  if (m === 'caido') return Promise.reject(new TypeError('sin red'));
  if (m === 'redtarde') return new Promise((ok, ko) => setTimeout(() => ko(new TypeError('sin red')), 1300));
  if (m === 'lento') return new Promise((ok, ko) => o.signal.addEventListener('abort', () => ko(new Error('abortado'))));
  if (m === 'muytarde') return new Promise(ok => setTimeout(() => ok(bien('RESPUESTA VIEJA')), 14000));
  if (m === 'tarde') return new Promise(ok => setTimeout(() => ok(bien('RESPUESTA VIEJA')), 2500));
  return Promise.resolve(bien('RESPUESTA DE PRUEBA'));
};
"""
SIN_MICRO = "delete window.SpeechRecognition; delete window.webkitSpeechRecognition; window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined;"
# Microfono falso: window.__oye('texto') es la persona hablando; devuelve false si Api no esta escuchando
CON_MICRO = """window.__mic = null; window.webkitSpeechRecognition = undefined;
window.SpeechRecognition = class {
  start() { if (window.__sinPermiso) return void setTimeout(() => this.onerror({ error: 'not-allowed' }), 20); window.__mic = this; setTimeout(() => this.onstart && this.onstart(), 20); }
  stop() {} abort() { if (window.__mic === this) window.__mic = null; } };
window.__oye = t => { const m = window.__mic; if (!m) return false; window.__mic = null; m.onresult({ results: [Object.assign([{ transcript: t }], { isFinal: true })] }); if (m.onend) m.onend(); return true; };"""

# iPhone con grabadora: un microfono que se calla solo a los 300 ms y un Worker que contesta HTML con codigo 200
IPHONE = """
Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
window.__subidas = 0; window.__sueltos = 0; addEventListener('unhandledrejection', () => window.__sueltos++);
Object.defineProperty(navigator, 'mediaDevices', { get: () => ({ getUserMedia: () => Promise.resolve({ getTracks: () => [{ stop() {} }] }) }) });
window.MediaRecorder = class { constructor() { this.mimeType = 'audio/mp4'; this.state = 'inactive'; }
  start() { this.state = 'recording'; setTimeout(() => this.stop(), 300); }
  stop() { if (this.state === 'inactive') return; this.state = 'inactive'; this.ondataavailable({ data: new Blob(['audio']) }); this.onstop(); } };
{ const antes = window.fetch; window.fetch = (u, o) => {
  if (String(u).endsWith('/config')) return Promise.resolve(new Response('{"transcribir":true}'));
  if (String(u).includes('/transcribir')) { window.__subidas++; return Promise.resolve(new Response('<html></html>', { headers: { 'content-type': 'text/html' } })); }
  return antes(u, o); }; }
"""

# Lista de lo que esta mal en el panel de Api (vacia = bien)
PANEL = """() => {
  const p = document.querySelector('.apimo-panel'), r = p.getBoundingClientRect(), mal = [], v = x => x.checkVisibility({ visibilityProperty: true }) && x.getBoundingClientRect().width > 0;
  const pisa = x => { const c = x.getBoundingClientRect(); return c.left < r.right && c.right > r.left && c.top < r.bottom && c.bottom > r.top; };
  if (!/^rgb[(]/.test(getComputedStyle(p).backgroundColor)) mal.push('transparente');
  if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) mal.push('se sale de la pantalla');
  for (const x of document.querySelectorAll('#api-modo .apimo-est,#api-modo .apimo-sub,#api-modo .apimo-acc,#api-modo .apimo-mas,#api-modo .apimo-cerrar')) {
    const c = x.getBoundingClientRect();
    if (v(x) && !(p.contains(x) && c.left >= r.left - 5 && c.right <= r.right + 5 && c.top >= r.top - 5)) mal.push('suelto: ' + x.className);
  }
  if (p.scrollWidth > p.clientWidth + 1) mal.push('desborda a lo ancho');
  const lineas = x => { if (!x.matches('h1,.hero-gancho')) return [x]; const g = document.createRange(); g.selectNodeContents(x); return [...g.getClientRects()].map(c => ({ getBoundingClientRect: () => c })); };
  for (const x of document.querySelectorAll('h1,.hero-gancho,.hero a[href],.whatsapp-float')) if (v(x) && lineas(x).some(pisa)) mal.push('tapa: ' + (x.className || x.tagName));
  if ([...document.querySelectorAll('.rv:not(.rv-logo),.whatsapp-float-mascot')].some(v)) mal.push('otro robot a la vista');
  return mal; }"""

# Botones de la portada que pisa el cuerpo de Api (la imagen trae margen transparente alrededor)
ROBOT = """() => {
  const q = [...document.querySelectorAll('.apimo-r')].find(x => x.getBoundingClientRect().width); if (!q) return ['no se ve a Api'];
  const r = q.getBoundingClientRect(), l = r.left + r.width * .2175, d = r.right - r.width * .2175, a = r.top + r.height * .112, b = r.bottom - r.height * .112;
  return [...document.querySelectorAll('.hero a[href]')].filter(x => { const c = x.getBoundingClientRect(); return c.width && c.left < d && c.right > l && c.top < b && c.bottom > a; }).map(x => x.textContent.trim() || x.className); }"""

# Todo lo que se pulsa o se rellena y pisa, aunque sea por un borde, el cuerpo de Api, su saludo o su panel; y el aviso del telefono de la portada
SOLAPE = """parado => {
  const ve = x => x.checkVisibility({ visibilityProperty: true, opacityProperty: true }), zonas = [], mal = new Set();
  const q = [...document.querySelectorAll('.apimo-r')].find(x => x.getBoundingClientRect().width); if (!q) return ['no se ve a Api'];
  const r = q.getBoundingClientRect(); zonas.push(['Api', r.left + r.width * .2175, r.top + r.height * .112, r.right - r.width * .2175, r.bottom - r.height * .112]);
  for (const [n, s] of [['saludo', '.apimo-bur.on'], ['panel', '#api-modo .apimo-panel']]) { const e = document.querySelector(s), c = e && ve(e) && e.getBoundingClientRect(); if (c && c.width) zonas.push([n, c.left, c.top, c.right, c.bottom]); }
  for (const z of zonas) if (z[1] < -1 || z[2] < -1 || z[3] > innerWidth + 1 || z[4] > innerHeight + 1) mal.add(z[0] + ' fuera de la pantalla');
  const cajas = [];
  for (const x of document.querySelectorAll('a[href],button,input,select,textarea,summary,[role="button"],h1,.hero-phone,.hero-gancho')) {
    if (x.closest('#api-voz-btn,#api-modo') || !ve(x)) continue;
    let lineas = x.getClientRects(); if (x.matches('h1,.hero-phone,.hero-gancho')) { const g = document.createRange(); g.selectNodeContents(x); lineas = g.getClientRects(); }
    if (x.getBoundingClientRect().width) cajas.push(...(x.matches('h1,.hero-phone,.hero-gancho') ? lineas : [x.getBoundingClientRect()]));
    for (const c of lineas) for (const z of zonas) if (c.width && c.height && c.left < z[3] - .5 && c.right > z[1] + .5 && c.top < z[4] - .5 && c.bottom > z[2] + .5) mal.add(z[0] + (x.matches('h1,.hero-phone,.hero-gancho') ? ' pisa texto ' : ' pisa ') + (x.textContent.trim() || x.getAttribute('aria-label') || x.className).slice(0, 30));
  }
  /* un boton pisado al entrar es siempre un fallo; al bajar, o si es solo texto, se perdona cuando de verdad no hay ninguna altura libre en toda la pantalla */
  if (mal.size && (parado || [...mal].every(m => m.includes(' pisa texto ')))) {
    const alto = Math.min(...zonas.map(z => z[2])), bajo = Math.max(...zonas.map(z => z[4])); let hueco = false;
    for (let s = 10 - alto; s <= innerHeight - 6 - bajo && !hueco; s += 2) hueco = !cajas.some(c => zonas.some(z => c.left < z[3] && c.right > z[1] && c.top < z[4] + s + 3 && c.bottom > z[2] + s - 3));
    if (!hueco) return ['SIN HUECO', ...mal];
  }
  return [...mal]; }"""

fallos = []
PASOS = int(os.environ.get('PASOS', 4))  # paradas al bajar por cada pagina


def mira(ok, que):
    print(('  bien  ' if ok else '  FALLA ') + que)
    if not ok:
        fallos.append(que)


def servir():
    class Callado(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    socketserver.ThreadingTCPServer.daemon_threads = True
    s = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Callado, directory=RAIZ))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return 'http://127.0.0.1:%d' % s.server_address[1]


def abrir(nav, base, ruta, ancho, micro, antes='', sin_audio=False, alto=0):
    ctx = nav.new_context(viewport={'width': ancho, 'height': alto or (812 if ancho < 481 else 768)}, timezone_id='America/Bogota' if 'colombia' in ruta else 'Europe/Madrid', locale='es-ES', reduced_motion='reduce')  # sin 3D: en el navegador de pruebas va a 4 fps y falsea los tiempos
    ctx.add_init_script(FALSO + (CON_MICRO if micro else SIN_MICRO) + antes)
    if sin_audio:
        ctx.route('**/voz/*.mp3*', lambda r: r.abort())
    pag = ctx.new_page()
    pag.goto(base + ruta)
    # en la portada Api espera fuera mientras taparía texto en la primera pantalla: como una persona, se baja para verla
    pag.wait_for_selector('#api-voz-btn', state='attached')
    pag.wait_for_timeout(1200)
    if not pag.is_visible('#api-voz-btn'): pag.evaluate("window.scrollTo({top: innerHeight * 0.9, behavior: 'instant'})")
    pag.wait_for_selector('#api-voz-btn')
    return ctx, pag


def pregunta(pag, texto):  # de viva voz: si Api no esta escuchando se la toca, como haria una persona
    for _ in range(8):
        if pag.evaluate('t => window.__oye(t)', texto):
            return
        pag.click('#api-modo .apimo-toca', force=True)
        esperar(pag, lambda: pag.evaluate('!!window.__mic'), 1.5)
    raise RuntimeError('Api no se ha puesto a escuchar: ' + texto)


def sub(pag):
    return pag.inner_text('#api-modo .apimo-sub') if pag.is_visible('#api-modo .apimo-sub') else ''


def dicho(pag):
    return pag.text_content('#api-modo .apimo-sub') or ''


def contesta(pag, texto):  # Api lo dice en voz alta y no lo escribe en pantalla
    return hablando(pag) and texto in dicho(pag) and sub(pag) == ''


def hablando(pag):
    return pag.get_attribute('#api-modo', 'data-estado') == 'hablando'


def esperar(pag, cond, seg):
    fin = time.time() + seg
    while time.time() < fin:
        if cond():
            return True
        pag.wait_for_timeout(150)
    return False


def dialogo(nav, base, ruta):
    ESCRIBIR = """() => { const m = document.querySelector('#api-modo');
      return [...m.querySelectorAll('input,textarea,form,[contenteditable]')].map(x => x.tagName).concat((m.innerText + document.querySelector('#api-voz-btn').innerText).match(/escr[ií]b(?!ir por WhatsApp)\\S*/gi) || []); }"""
    for que, micro, antes, aviso in (('navegador sin microfono', False, '', 'no me deja'), ('microfono sin permiso', True, 'window.__sinPermiso = true;', 'activa el micr')):
        print(ruta, que)
        for ancho in (375, 1024):
            ctx, pag = abrir(nav, base, ruta, ancho, micro, antes)
            pag.click('#api-voz-btn', force=True)
            pag.wait_for_timeout(500)
            pag.click('#api-modo .apimo-toca', force=True)
            est = lambda: pag.inner_text('#api-modo .apimo-est').lower()
            mira(esperar(pag, lambda: aviso in est(), 4), '%s %d %s: Api lo explica (%s)' % (ruta, ancho, que, est()))
            pag.wait_for_timeout(400)
            enlaces = pag.evaluate("() => [...document.querySelectorAll('#api-modo .apimo-acc a')].map(x => x.href)")
            mira(any('modo-de-prueba' in x for x in enlaces) and any('wa.me' in x for x in enlaces), '%s %d %s: ofrece la demo y WhatsApp' % (ruta, ancho, que))
            mal = pag.evaluate(ESCRIBIR) + pag.evaluate(PANEL)
            mira(not mal, '%s %d %s: nada donde escribirle a Api y el panel en su sitio %s' % (ruta, ancho, que, mal or ''))
            pag.screenshot(path=os.path.join(os.environ.get('CAPTURAS', os.environ.get('TEMP', '.')), 'robot-sinmicro-%s-%d-%s.png' % ('co' if 'colombia' in ruta else 'es', ancho, 'permiso' if micro else 'navegador')))
            if micro:
                pag.evaluate('window.__sinPermiso = false')
                pregunta(pag, 'cuanto cuesta')
                mira(esperar(pag, lambda: contesta(pag, 'RESPUESTA DE PRUEBA'), 4), '%s %d al dar el permiso, tocar a Api basta para hablarle' % (ruta, ancho))
            ctx.close()

    print(ruta, 'hablando con Api')
    ctx, pag = abrir(nav, base, ruta, 1024, True)
    pag.click('#api-voz-btn', force=True)
    mal = pag.evaluate(ESCRIBIR)
    mira(not mal, '%s nada donde escribirle a Api %s' % (ruta, mal or ''))
    pregunta(pag, 'cuanto cuesta')
    mira(esperar(pag, lambda: contesta(pag, 'RESPUESTA DE PRUEBA'), 4), ruta + ' respuesta de la IA hablada y sin texto en pantalla')
    pag.evaluate("window.__modo='caido'")
    pregunta(pag, 'cuanto cuesta')
    mira(esperar(pag, lambda: contesta(pag, '') and 'PRUEBA' not in dicho(pag), 4), ruta + ' Worker caido: respuesta local hablada y sin texto')
    ctx.close()

    print(ruta, 'tocar a Api mientras su voz aun carga')
    ctx, pag = abrir(nav, base, ruta, 375, True, "{ const p = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { return new Promise((s, n) => setTimeout(() => p.call(this).then(s, n), 1500)); }; }")
    pag.click('#api-voz-btn', force=True)
    pag.wait_for_timeout(200)
    pag.click('#api-modo .apimo-toca', force=True)
    mira(not esperar(pag, lambda: hablando(pag), 3) and pag.get_attribute('#api-modo', 'data-estado') == 'escuchando', ruta + ' escucha, y el saludo no suena encima del microfono')
    ctx.close()

    print(ruta, 'saludo hablado y voz que falla')
    ctx, pag = abrir(nav, base, ruta, 375, False)
    pag.click('#api-voz-btn', force=True)
    mira(esperar(pag, lambda: hablando(pag), 4) and sub(pag) == '', ruta + ' al abrir, Api saluda hablando y sin texto')
    ctx.close()
    ctx, pag = abrir(nav, base, ruta, 375, False, "Object.defineProperty(window, 'speechSynthesis', { value: undefined });", sin_audio=True)
    pag.click('#api-voz-btn', force=True)
    mira(esperar(pag, lambda: 'Soy Api' in sub(pag), 6), ruta + ' si la voz no puede sonar, el saludo sale por escrito')
    ctx.close()

    print(ruta, 'con microfono, Worker lento')
    ctx, pag = abrir(nav, base, ruta, 1024, True)
    pag.click('#api-voz-btn', force=True)
    pag.evaluate("window.__modo='lento'")
    pregunta(pag, 'cuanto cuesta')
    t0 = time.time()
    re = '#api-modo button:has-text("Reintentar")'
    llego = esperar(pag, lambda: pag.is_visible(re), 13)
    seg = time.time() - t0
    mira(llego and 8.5 <= seg <= 10.5, ruta + ' aviso y Reintentar a los %.1f s' % seg)
    mira('tardando' in sub(pag) and not pag.evaluate(ESCRIBIR), ruta + ' aviso claro, sin pedir que se escriba')
    pag.evaluate("window.__modo='normal'")
    pag.click(re)
    mira(esperar(pag, lambda: contesta(pag, 'RESPUESTA DE PRUEBA'), 4) and not pag.is_visible(re), ruta + ' Reintentar responde')
    mira(pag.evaluate('window.__historial.length') == 0, ruta + ' al reintentar, la pregunta no va repetida en el historial')
    pag.evaluate("window.__modo='tarde'")
    pregunta(pag, 'primera')
    pag.evaluate("window.__modo='normal'")
    pregunta(pag, 'segunda')
    pag.wait_for_timeout(3500)
    mira('RESPUESTA DE PRUEBA' in dicho(pag) and sub(pag) == '', ruta + ' la respuesta tardia no pisa la siguiente')
    mira(pag.evaluate('window.__historial') == ['cuanto cuesta', 'primera'], ruta + ' la pregunta sin respuesta se recuerda en la siguiente')
    mira(pag.evaluate('window.__roles') == 'usuario,api,usuario,api', ruta + ' el historial alterna siempre usuario y api')
    ctx.close()

    print(ruta, 'respuesta que llega despues del aviso')
    ctx, pag = abrir(nav, base, ruta, 1024, True)
    pag.click('#api-voz-btn', force=True)
    pag.evaluate("window.__modo = 'muytarde'")
    pregunta(pag, 'primera')
    pag.wait_for_timeout(12000)
    mira('tardando' in sub(pag), ruta + ' aviso por escrito')
    pag.wait_for_timeout(2500)
    pag.wait_for_timeout(300)
    mira('VIEJA' not in sub(pag) and 'tardando' in sub(pag), ruta + ' la respuesta tardia no pisa el aviso')
    ctx.close()

    for modo, queda in (('lento', 'el aviso y Reintentar'), ('caido', 'la respuesta escrita')):
        print(ruta, 'recogido mientras espera:', queda)
        ctx, pag = abrir(nav, base, ruta, 1024, True)
        pag.click('#api-voz-btn', force=True)
        pag.evaluate("m => { window.__modo = m; HTMLMediaElement.prototype.play = () => new Promise(() => {}); window.speechSynthesis.speak = () => {}; }", modo)
        pregunta(pag, 'cuanto cuesta')
        pag.evaluate("() => { document.activeElement.blur(); window.scrollTo(0, 500); }")
        recogido = lambda: 'apimo-mini' in (pag.get_attribute('#api-modo', 'class') or '')
        mira(esperar(pag, recogido, 3), '%s %s: el modo se recoge' % (ruta, queda))
        llego = esperar(pag, lambda: sub(pag) != '' and not recogido(), 14)
        aviso = 'tardando' in sub(pag) and pag.is_visible('#api-modo button:has-text("Reintentar")')
        mira(llego and aviso == (modo == 'lento'), '%s recogido, se despliega con %s' % (ruta, queda))
        ctx.close()

    for modo, sigue in (('lento', True), ('caido', False)):
        print(ruta, 'tres preguntas seguidas:', modo)
        ctx, pag = abrir(nav, base, ruta, 1024, True, 'window.APIVOZ_CFG = { timeout: 300 };')
        pag.click('#api-voz-btn', force=True)
        pag.evaluate("window.__modo='%s'" % modo)
        for n in range(3):
            pregunta(pag, 'cuanto cuesta %d' % n)
            pag.wait_for_timeout(900)
        pag.evaluate("window.__modo='normal'")
        pregunta(pag, 'otra')
        llega = esperar(pag, lambda: contesta(pag, 'RESPUESTA DE PRUEBA'), 3)
        mira(llega == sigue, '%s %s x3: %s' % (ruta, modo, 'la IA sigue encendida' if sigue else 'pasa a respuestas locales'))
        ctx.close()

    print(ruta, 'la red falla justo antes del plazo')
    ctx, pag = abrir(nav, base, ruta, 1024, True, 'window.APIVOZ_CFG = { timeout: 1500 };')
    pag.click('#api-voz-btn', force=True)
    pag.evaluate("window.__modo='redtarde'")
    pregunta(pag, 'cuanto cuesta')
    pag.wait_for_timeout(2500)
    mira('tardando' not in sub(pag) and not pag.is_visible('#api-modo button:has-text("Reintentar")') and len(dicho(pag)) > 40, ruta + ' un fallo de red da la respuesta preparada, no el aviso de tardanza')
    ctx.close()

    print(ruta, 'respuesta a los 8 s y voz colgada')
    ctx, pag = abrir(nav, base, ruta, 1024, True)
    pag.click('#api-voz-btn', force=True)
    pag.evaluate("window.__modo='voz'")
    pag.evaluate("window.__vozFin = 0")
    pregunta(pag, 'cuanto cuesta')
    pag.wait_for_timeout(13500)
    fin = pag.evaluate("window.__vozFin ? window.__vozFin - window.__t0 : 0")
    mira(11000 < fin <= 12000, '%s respuesta a los 8 s: la voz se corta en el tope total de 11,5 s (%.1f s)' % (ruta, fin / 1000))
    mira('RESPUESTA DE PRUEBA' in sub(pag), ruta + ' la respuesta escrita no se pisa con el aviso')
    ctx.close()

    print(ruta, 'respuesta guardada y su audio colgado')
    ctx, pag = abrir(nav, base, ruta, 1024, True)
    pag.click('#api-voz-btn', force=True)
    pag.evaluate("() => { window.__modo = 'caido'; HTMLMediaElement.prototype.play = () => new Promise(() => {}); window.speechSynthesis.speak = () => {}; }")
    pregunta(pag, 'cuanto cuesta')
    t0 = time.time()
    mira(esperar(pag, lambda: sub(pag) != '', 13) and 'tardando' not in sub(pag), '%s la voz que nunca empieza acaba en el texto de la respuesta (%.1f s)' % (ruta, time.time() - t0))
    mira(not pag.is_visible('#api-modo button:has-text("Reintentar")'), ruta + ' con la respuesta en pantalla no se pide reintentar')
    ctx.close()

    print(ruta, 'voz cortada mientras se espera su audio')
    ctx, pag = abrir(nav, base, ruta, 1024, True)
    pag.click('#api-voz-btn', force=True)
    pag.evaluate("() => { window.__modo = 'caido'; HTMLMediaElement.prototype.play = () => new Promise(() => {}); }")
    pregunta(pag, 'cuanto cuesta')
    pag.wait_for_timeout(2500)
    pag.evaluate("() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }")
    pag.wait_for_timeout(11000)
    mira(len(dicho(pag)) > 40 and sub(pag) == '', ruta + ' el reloj de una voz ya cortada no saca su texto')
    ctx.close()

    print(ruta, 'respuesta que empieza a hablar antes del tope y sigue despues')
    ctx, pag = abrir(nav, base, ruta, 1024, True)
    pag.click('#api-voz-btn', force=True)
    pag.evaluate("() => { window.__modo = 'normal'; window.speechSynthesis.speak = u => setTimeout(() => u.onstart(), 50); }")
    pregunta(pag, 'cuanto cuesta')
    pag.wait_for_timeout(12500)
    mira(contesta(pag, 'RESPUESTA DE PRUEBA'), ruta + ' el tope no corta a Api mientras habla')
    ctx.close()

    print(ruta, 'iPhone: la transcripcion devuelve una pagina en vez de datos')
    ctx, pag = abrir(nav, base, ruta, 1024, True, IPHONE)
    esperar(pag, lambda: pag.evaluate("!!window.VozGrabadora"), 5)
    pag.click('#api-voz-btn', force=True)
    pag.wait_for_timeout(600)
    pag.click('#api-modo .apimo-toca', force=True)  # calla el saludo
    pag.wait_for_timeout(600)
    if pag.evaluate('window.__subidas') == 0 and pag.get_attribute('#api-modo', 'data-estado') == 'reposo':
        pag.click('#api-modo .apimo-toca', force=True)  # y este abre el microfono
    aviso = lambda: 'No he podido transcribir' in pag.inner_text('#api-modo')
    mira(esperar(pag, aviso, 12), ruta + ' iPhone: Api avisa de que no ha podido transcribir')
    mira(pag.evaluate("window.__subidas") == 2 and pag.evaluate("window.__sueltos") == 0, '%s iPhone: un reintento y ningun error suelto (%s)' % (ruta, pag.evaluate("[window.__subidas, window.__sueltos]")))
    ctx.close()


def globo(nav, base, ruta):
    casos = (('texto', 'p', 'texto', '', False), ('boton', 'button', 'texto', '', True), ('enlace', 'a href="#"', 'texto', '', True),
             ('campo', 'textarea', '', '', True), ('boton visibility:hidden', 'button', 'texto', 'visibility:hidden', False), ('boton opacity:0', 'button', 'texto', 'opacity:0', False))
    # el obstaculo llena la pantalla: con un hueco libre, Api sube hasta el y el globo si sale
    for ancho in (375, 1024):
        for nombre, etiqueta, texto, estilo, tapa in casos:
            poner = """addEventListener('DOMContentLoaded', () => {
              [...document.body.children].forEach(x => { if (!x.matches('script,#api-voz-btn,#api-modo')) x.style.display = 'none'; });
              const largo = document.createElement('div'); largo.style.height = '4000px'; document.body.prepend(largo);
              const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:100vh;%s';
              d.innerHTML = '<%s style="display:block;width:100%%;height:100vh;margin:0">%s</%s>'; document.body.prepend(d); });""" % (estilo, etiqueta, texto, etiqueta.split()[0])
            ctx, pag = abrir(nav, base, ruta, ancho, False, poner)
            pag.wait_for_timeout(300)
            pag.evaluate("window.scrollTo(0, 1500)")
            pag.wait_for_timeout(1500)
            puesto = pag.evaluate("document.querySelector('#api-voz-btn .apimo-bur').classList.contains('on')")
            mira(puesto != tapa, '%s %d bajo el globo, %s: el globo %s' % (ruta, ancho, nombre, 'no sale' if tapa else 'sale'))
            ctx.close()

    for ancho in (375, 1024):
        ctx, pag = abrir(nav, base, ruta, ancho, False, """addEventListener('DOMContentLoaded', () => {
          [...document.body.children].forEach(x => { if (!x.matches('script,#api-voz-btn,#api-modo')) x.style.display = 'none'; });
          const largo = document.createElement('div'); largo.style.height = '4000px'; document.body.prepend(largo); });""")
        pag.wait_for_timeout(300)
        pag.evaluate("window.scrollTo(0, 1500)")
        pag.wait_for_timeout(1500)
        puesto = "document.querySelector('#api-voz-btn .apimo-bur').classList.contains('on')"
        antes = pag.evaluate(puesto)
        pag.evaluate("const s = document.createElement('button'); s.id = 'estorbo'; s.textContent = 'texto'; s.style.cssText = 'position:fixed;left:0;width:100%;bottom:0;height:400px;display:block'; document.body.append(s); window.scrollBy(0, 20)")
        pag.wait_for_timeout(400)
        mira(antes and not pag.evaluate(puesto), '%s %d al desplazar, el globo se aparta si llega un boton debajo' % (ruta, ancho))
        pag.evaluate("document.querySelector('#estorbo').remove(); window.scrollBy(0, 20)")
        pag.wait_for_timeout(400)
        mira(pag.evaluate(puesto), '%s %d el globo vuelve cuando queda sitio' % (ruta, ancho))
        pag.wait_for_timeout(12000)
        mira(not pag.evaluate(puesto), '%s %d el globo se va solo a los 12 s' % (ruta, ancho))
        ctx.close()

    for ancho in (375, 768, 1024, 1440):
        ctx, pag = abrir(nav, base, ruta, ancho, True)
        pag.wait_for_timeout(700)
        pisa = pag.evaluate(ROBOT)
        mira(not pisa, '%s %d Api en reposo no pisa ningun boton de la portada %s' % (ruta, ancho, pisa or ''))
        pag.wait_for_timeout(1500)
        visto = pag.evaluate("document.querySelector('#api-voz-btn .apimo-bur').classList.contains('on')")
        for _ in range(8):
            if visto:
                break
            pag.evaluate("window.scrollBy(0, 100)")
            pag.wait_for_timeout(200)
            visto = pag.evaluate("document.querySelector('#api-voz-btn .apimo-bur').classList.contains('on')")
        mira(visto, '%s %d el saludo se ve en la pagina real (bajando %d px)' % (ruta, ancho, pag.evaluate("scrollY")))
        pag.wait_for_timeout(500)
        malo = pag.evaluate("""() => {
          const b = document.querySelector('#api-voz-btn .apimo-bur');
          if (!b.classList.contains('on')) return false;
          const r = b.getBoundingClientRect();
          return [...document.querySelectorAll('a[href],button,input,select,textarea,label,summary')].some(x => {
            if (x.closest('#api-voz-btn,#api-modo')) return false;
            const c = x.getBoundingClientRect();
            return c.width && c.height && c.left < r.right && c.right > r.left && c.top < r.bottom && c.bottom > r.top; }); }""")
        mira(not malo, '%s %d el globo no tapa ningun boton' % (ruta, ancho))
        pag.click('#api-voz-btn', force=True)
        for estado in ('escuchando', 'pensando', 'hablando'):
            pag.evaluate("e => document.querySelector('#api-modo').setAttribute('data-estado', e)", estado)
            mal = pag.evaluate(PANEL) + ['Api pisa: ' + x for x in pag.evaluate(ROBOT)]
            mira(not mal, '%s %d %s: panel opaco, todo dentro, sin tapar titulo ni botones principales y un solo robot %s' % (ruta, ancho, estado, mal or ''))
        libre = pag.evaluate("""() => [...document.querySelectorAll('#api-modo .apimo-sub, #api-modo .apimo-mas button')]
          .every(x => { const c = x.getBoundingClientRect(); return c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.bottom <= innerHeight; })""")
        mira(libre, '%s %d texto y botones de Api caben en pantalla' % (ruta, ancho))
        pag.screenshot(path=os.path.join(os.environ.get('CAPTURAS', os.environ.get('TEMP', '.')), 'robot-%s-%d.png' % ('co' if 'colombia' in ruta else 'es', ancho)))
        ctx.close()

    if ruta == '/':  # paginas interiores: no llevan boton de WhatsApp y Api tiene que quedar igual, al pie
        inter = '/asistente-ia-para-clinicas.html'
        ctx, pag = abrir(nav, base, inter, 375, True)
        pag.wait_for_timeout(700)
        for estado in ('reposo', 'escuchando', 'pensando', 'hablando'):
            if estado == 'escuchando':
                pag.click('#api-voz-btn', force=True)
            if estado != 'reposo':
                pag.evaluate("e => document.querySelector('#api-modo').setAttribute('data-estado', e)", estado)
            sep = pag.evaluate("""() => { const r = [...document.querySelectorAll('.apimo-r')].find(x => x.getBoundingClientRect().width).getBoundingClientRect();
              return { pie: innerHeight - (r.bottom - r.height * .112), lado: r.left + r.width * .2175 }; }""")
            mal = pag.evaluate(PANEL) if estado != 'reposo' else []
            mira(not mal and sep['pie'] >= 0 and 0 <= sep['lado'] <= 16, '%s 375 %s: Api y su panel enteros en pantalla y Api en su lado %s %s' % (inter, estado, sep, mal or ''))
        ctx.close()


def quieta(pag):  # espera a que Api lleve 300 ms sin moverse (tope 3 s): con el equipo cargado, un tiempo fijo media a medio camino
    pag.evaluate("""async () => { const q = [...document.querySelectorAll('.apimo-r')].find(x => x.getBoundingClientRect().width), fin = performance.now() + 3000; if (!q) return;
      let y = NaN, desde = 0; while (performance.now() < fin) { const n = q.getBoundingClientRect().top + scrollY * 1e-6 + document.documentElement.scrollHeight, t = performance.now(); if (n !== y) { y = n; desde = t; } else if (t - desde > 300) return; await new Promise(ok => setTimeout(ok, 50)); } }""")


def solape(nav, base, medida):  # ninguna pagina: ni al entrar (los cuatro estados) ni al pararse a mitad de camino
    ancho, alto = map(int, medida.split('x'))
    for pagina in sorted(f for f in os.listdir(RAIZ) if f.endswith('.html') and 'api-voz' in open(os.path.join(RAIZ, f), encoding='utf-8').read()):
        ctx, pag = abrir(nav, base, '/' + pagina, ancho, True, alto=alto)
        pag.wait_for_timeout(1500)
        mal = {}
        for estado in ('reposo', 'escuchando', 'hablando', 'respuesta con enlaces'):
            if estado == 'escuchando':
                pag.click('#api-voz-btn', force=True)
            if estado == 'respuesta con enlaces':
                pag.evaluate("window.__modo = 'caido'")  # responde lo guardado en la pagina, que trae enlaces
                pregunta(pag, '¿Cuánto cuesta?')
                pag.wait_for_selector('#api-modo .apimo-acc a')
            elif estado != 'reposo':
                pag.evaluate("e => document.querySelector('#api-modo').setAttribute('data-estado', e)", estado)
            pag.wait_for_timeout(400)
            mal[estado] = pag.evaluate(SOLAPE)
        for _ in range(8):  # calla a Api: hablando, al bajar termina la frase antes de cerrarse
            if pag.get_attribute('#api-modo', 'data-estado') not in ('hablando', 'pensando'):
                break
            pag.click('#api-modo .apimo-toca', force=True)
            pag.wait_for_timeout(300)
        pag.evaluate("scrollTo({ top: 200, behavior: 'instant' })")
        if pag.evaluate('scrollY') <= 60:  # pagina que cabe entera: no hay a donde deslizar
            pag.click('#api-modo .apimo-cerrar')
        elif not esperar(pag, lambda: not pag.is_visible('#api-modo'), 3):  # al deslizar, Api se recoge sola y deja ver la pagina
            mal['al deslizar'] = ['Api no se recoge']
            pag.click('#api-modo .apimo-cerrar')
        for parte in range(PASOS + 1):
            pag.evaluate("p => scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * p, behavior: 'instant' })", parte / PASOS)
            pag.wait_for_timeout(450)
            quieta(pag)
            mal['reposo al %d %%' % (100 * parte / PASOS)] = pag.evaluate(SOLAPE, True)
        mal = {k: v for k, v in mal.items() if v}
        lleno = {k: mal.pop(k)[1:] for k in list(mal) if mal[k][0] == 'SIN HUECO'}
        if lleno:
            print('  AVISO %s %s: pantalla llena de botones, sin altura libre para Api %s' % (pagina, medida, lleno))
        mira(not mal, '%s %s: nada que se pulse queda debajo de Api %s' % (pagina, medida, mal or ''))
        ctx.close()


def main():
    base = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else servir()
    parte, ruta = os.environ.get('PARTE'), os.environ.get('RUTA')
    if not parte:  # sin PARTE: todas las partes a la vez, cada una en su proceso
        hijos = [subprocess.Popen([sys.executable, os.path.abspath(__file__), base], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env=dict(os.environ, PARTE=x, RUTA=r, MSYS_NO_PATHCONV='1', PYTHONIOENCODING='utf-8'))
                 for x, r in [(x, r) for r in ('/', '/colombia.html') for x in ('dialogo', 'globo')] + [('solape', m) for m in ('375x812', '375x667', '1366x768')]]
        with concurrent.futures.ThreadPoolExecutor(7) as hilos:
            salidas = list(hilos.map(lambda h: h.communicate()[0].decode('utf-8', 'replace'), hijos))
        print('\n'.join(salidas))
        mal = sum(h.returncode != 0 for h in hijos)
        print('RESULTADO: %s' % ('FALLOS en %d partes' % mal if mal else 'VERDE'))
        sys.exit(1 if mal else 0)
    with sync_playwright() as p:
        nav = p.chromium.launch(args=['--disable-3d-apis'] if parte == 'solape' else [])  # aqui solo se miden rectangulos
        {'dialogo': dialogo, 'globo': globo, 'solape': solape}[parte](nav, base, ruta)
        nav.close()
    print('FALLOS: %d' % len(fallos) if fallos else 'VERDE')
    sys.exit(1 if fallos else 0)


if __name__ == '__main__':
    main()
