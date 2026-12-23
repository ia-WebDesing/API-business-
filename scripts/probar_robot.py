"""Prueba del robot (W3): respuesta escrita, escribir sin microfono, tope de espera y etiquetas que no tapan.

Uso: python scripts/probar_robot.py [URL_BASE]   (sin URL sirve esta carpeta en local)
El Worker se simula siempre: no se llama al de verdad ni se usa ningun token.
"""
import functools, http.server, os, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

FALSO = """
window.__modo = 'normal';
const real = window.fetch.bind(window);
window.fetch = (u, o) => {
  if (!String(u).includes('/v1/api-web')) return real(u, o);
  const m = window.__modo;
  if (String(u).includes('/voz')) return new Promise((ok, ko) => o.signal.addEventListener('abort', () => { window.__vozFin = performance.now(); ko(new Error('abortado')); }));
  if (m === 'voz') return new Promise(ok => setTimeout(() => ok(new Response(JSON.stringify({ texto: 'RESPUESTA DE PRUEBA', vozToken: 'falso', enlaces: [] }), { headers: { 'content-type': 'application/json' } })), 11000));
  const bien = t => new Response(JSON.stringify({ texto: t, enlaces: [] }), { headers: { 'content-type': 'application/json' } });
  if (m === 'caido') return Promise.reject(new TypeError('sin red'));
  if (m === 'lento') return new Promise((ok, ko) => o.signal.addEventListener('abort', () => ko(new Error('abortado'))));
  if (m === 'muytarde') return new Promise(ok => setTimeout(() => ok(bien('RESPUESTA VIEJA')), 14000));
  if (m === 'tarde') return new Promise(ok => setTimeout(() => ok(bien('RESPUESTA VIEJA')), 2500));
  return Promise.resolve(bien('RESPUESTA DE PRUEBA'));
};
"""
SIN_MICRO = "delete window.SpeechRecognition; delete window.webkitSpeechRecognition; window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined;"
CON_MICRO = "window.SpeechRecognition = class { start() {} stop() {} abort() {} };"

fallos = []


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


def abrir(nav, base, ruta, ancho, micro, antes=''):
    ctx = nav.new_context(viewport={'width': ancho, 'height': 768}, timezone_id='America/Bogota' if 'colombia' in ruta else 'Europe/Madrid', locale='es-ES', reduced_motion='reduce')  # sin 3D: en el navegador de pruebas va a 4 fps y falsea los tiempos
    ctx.add_init_script(FALSO + (CON_MICRO if micro else SIN_MICRO) + antes)
    pag = ctx.new_page()
    pag.goto(base + ruta)
    pag.wait_for_selector('#api-voz-btn')
    return ctx, pag


def pregunta(pag, texto):
    pag.fill('#apimo-pregunta', texto)
    pag.press('#apimo-pregunta', 'Enter')


def sub(pag):
    return pag.inner_text('#api-modo .apimo-sub') if pag.is_visible('#api-modo .apimo-sub') else ''


def esperar(pag, cond, seg):
    fin = time.time() + seg
    while time.time() < fin:
        if cond():
            return True
        pag.wait_for_timeout(150)
    return False


def main():
    base = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else servir()
    with sync_playwright() as p:
        nav = p.chromium.launch()
        for ruta in ('/', '/colombia.html'):
            print(ruta, 'sin microfono')
            ctx, pag = abrir(nav, base, ruta, 1024, False)
            pag.click('#api-voz-btn', force=True)
            mira(pag.is_visible('#apimo-pregunta') and bool(pag.get_attribute('#apimo-pregunta', 'aria-label')), ruta + ' campo visible y con etiqueta')
            pregunta(pag, 'cuanto cuesta')
            mira(esperar(pag, lambda: 'RESPUESTA DE PRUEBA' in sub(pag), 4), ruta + ' respuesta normal por escrito')
            pag.evaluate("window.__modo='caido'")
            pregunta(pag, 'cuanto cuesta')
            mira(esperar(pag, lambda: len(sub(pag)) > 20 and 'PRUEBA' not in sub(pag), 4), ruta + ' Worker caido: respuesta local por escrito')
            ctx.close()

            print(ruta, 'con microfono, Worker lento')
            ctx, pag = abrir(nav, base, ruta, 1024, True)
            pag.click('#api-voz-btn', force=True)
            pag.focus('text=Escribir pregunta')
            pag.keyboard.press('Enter')
            mira(pag.evaluate("document.activeElement.id") == 'apimo-pregunta', ruta + ' Escribir pregunta con teclado lleva al campo')
            pag.evaluate("window.__modo='lento'")
            t0 = time.time()
            pregunta(pag, 'cuanto cuesta')
            re = '#api-modo button:has-text("Reintentar")'
            llego = esperar(pag, lambda: pag.is_visible(re), 13)
            seg = time.time() - t0
            mira(llego and 8 <= seg <= 12, ruta + ' aviso y Reintentar a los %.1f s' % seg)
            mira('tardando' in sub(pag) and pag.is_visible('text=Escribir pregunta'), ruta + ' aviso claro y Escribir pregunta')
            pag.evaluate("window.__modo='normal'")
            pag.click(re)
            mira(esperar(pag, lambda: 'RESPUESTA DE PRUEBA' in sub(pag), 4) and not pag.is_visible(re), ruta + ' Reintentar responde')
            pag.evaluate("window.__modo='tarde'")
            pregunta(pag, 'primera')
            pag.evaluate("window.__modo='normal'")
            pregunta(pag, 'segunda')
            pag.wait_for_timeout(3500)
            mira('RESPUESTA DE PRUEBA' in sub(pag), ruta + ' la respuesta tardia no pisa la siguiente')
            ctx.close()

            print(ruta, 'tope total: respuesta que llega despues')
            ctx, pag = abrir(nav, base, ruta, 1024, True)
            pag.click('#api-voz-btn', force=True)
            pag.click('text=Escribir pregunta')
            pag.evaluate("""() => { const t = window.setTimeout; window.setTimeout = (f, ms, ...a) => t(f, ms === 9000 ? 20000 : ms, ...a); window.__modo = 'muytarde'; }""")
            pregunta(pag, 'primera')
            pag.wait_for_timeout(12000)
            mira('tardando' in sub(pag), ruta + ' tope total: aviso por escrito')
            pag.wait_for_timeout(2500)
            pag.wait_for_timeout(300)
            mira('VIEJA' not in sub(pag) and 'tardando' in sub(pag), ruta + ' tope total: la respuesta tardia no pisa el aviso')
            ctx.close()

            for via in ('j.tarde', 'tope total'):
                print(ruta, 'recogido mientras piensa,', via)
                ctx, pag = abrir(nav, base, ruta, 1024, True)
                pag.click('#api-voz-btn', force=True)
                pag.click('text=Escribir pregunta')
                if via == 'j.tarde':
                    pag.evaluate("window.__modo='lento'")
                else:
                    pag.evaluate("""() => { const t = window.setTimeout; window.setTimeout = (f, ms, ...a) => t(f, ms === 9000 ? 20000 : ms, ...a); window.__modo = 'muytarde'; }""")
                pregunta(pag, 'cuanto cuesta')
                pag.evaluate("() => { document.activeElement.blur(); window.scrollTo(0, 500); }")
                recogido = lambda: 'apimo-mini' in (pag.get_attribute('#api-modo', 'class') or '')
                mira(esperar(pag, recogido, 3), '%s %s: el modo se recoge' % (ruta, via))
                re = '#api-modo button:has-text("Reintentar")'
                llego = esperar(pag, lambda: pag.is_visible(re), 14)
                mira(llego and not recogido() and 'tardando' in sub(pag), '%s %s: recogido, se despliega con aviso y Reintentar' % (ruta, via))
                ctx.close()

            for modo, sigue in (('lento', True), ('caido', False)):
                print(ruta, 'tres preguntas seguidas:', modo)
                ctx, pag = abrir(nav, base, ruta, 1024, False, 'window.APIVOZ_CFG = { timeout: 300 };')
                pag.click('#api-voz-btn', force=True)
                pag.evaluate("window.__modo='%s'" % modo)
                for n in range(3):
                    pregunta(pag, 'cuanto cuesta %d' % n)
                    pag.wait_for_timeout(900)
                pag.evaluate("window.__modo='normal'")
                pregunta(pag, 'otra')
                llega = esperar(pag, lambda: 'RESPUESTA DE PRUEBA' in sub(pag), 3)
                mira(llega == sigue, '%s %s x3: %s' % (ruta, modo, 'la IA sigue encendida' if sigue else 'pasa a respuestas locales'))
                ctx.close()

            print(ruta, 'respuesta casi al tope y voz colgada')
            ctx, pag = abrir(nav, base, ruta, 1024, False, 'window.APIVOZ_CFG = { timeout: 20000 };')
            pag.click('#api-voz-btn', force=True)
            pag.evaluate("window.__modo='voz'")
            pag.evaluate("window.__vozFin = 0; window.__t0 = performance.now()")
            pregunta(pag, 'cuanto cuesta')
            pag.wait_for_timeout(13500)
            fin = pag.evaluate("window.__vozFin ? window.__vozFin - window.__t0 : 0")
            mira(0 < fin <= 11700, '%s respuesta a los 11 s: la voz se corta en el tope total de 11,5 s (%.1f s)' % (ruta, fin / 1000))
            mira('RESPUESTA DE PRUEBA' in sub(pag), ruta + ' la respuesta escrita no se pisa con el aviso')
            ctx.close()

            casos = (('en p', 'p', 'texto', '', True), ('en div', 'div', 'texto', '', True), ('en span', 'span', 'texto', '', True),
                     ('en strong', 'strong', '68,7 %', '', True), ('en div sin texto', 'div', '', '', False),
                     ('visibility:hidden', 'div', 'texto', 'visibility:hidden', False), ('opacity:0', 'div', 'texto', 'opacity:0', False))
            for ancho in (375, 1024):
                for nombre, etiqueta, texto, estilo, tapa in casos:
                    poner = """addEventListener('DOMContentLoaded', () => {
                      [...document.body.children].forEach(x => { if (!x.matches('script,#api-voz-btn,#api-modo')) x.style.display = 'none'; });
                      const largo = document.createElement('div'); largo.style.height = '4000px'; document.body.prepend(largo);
                      const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:400px;%s';
                      d.innerHTML = '<%s style="display:block;height:400px;margin:0">%s</%s>'; document.body.prepend(d); });""" % (estilo, etiqueta, texto, etiqueta)
                    ctx, pag = abrir(nav, base, ruta, ancho, False, poner)
                    pag.wait_for_timeout(300)
                    pag.evaluate("window.scrollTo(0, 1500)")
                    pag.wait_for_timeout(1500)
                    puesto = pag.evaluate("document.querySelector('#api-voz-btn .apimo-bur').classList.contains('on')")
                    mira(puesto != tapa, '%s %d bajo el globo, texto %s: el globo %s' % (ruta, ancho, nombre, 'no sale' if tapa else 'sale'))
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
                pag.evaluate("const s = document.createElement('span'); s.textContent = 'texto'; s.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:400px;display:block'; document.body.append(s); window.scrollBy(0, 20)")
                pag.wait_for_timeout(400)
                mira(antes and not pag.evaluate(puesto), '%s %d al desplazar, el globo se quita si llega un texto debajo' % (ruta, ancho))
                ctx.close()

            for ancho in (375, 768, 1024):
                ctx, pag = abrir(nav, base, ruta, ancho, True)
                pag.wait_for_timeout(2600)
                malo = pag.evaluate("""() => {
                  const b = document.querySelector('#api-voz-btn .apimo-bur');
                  if (!b.classList.contains('on')) return false;
                  const r = b.getBoundingClientRect();
                  return [...document.querySelectorAll('h1,h2,h3,p,li,a,button,label,summary')].some(x => {
                    if (x.closest('#api-voz-btn,#api-modo,.whatsapp-float')) return false;
                    const c = x.getBoundingClientRect();
                    return c.width && c.height && c.left < r.right && c.right > r.left && c.top < r.bottom && c.bottom > r.top; }); }""")
                mira(not malo, '%s %d el globo no tapa nada' % (ruta, ancho))
                pag.click('#api-voz-btn', force=True)
                dentro = pag.evaluate("""() => {
                  const m = document.querySelector('#api-modo'), e = m.querySelector('.apimo-est'), r = m.querySelector('.apimo-escena');
                  m.setAttribute('data-estado', 'hablando'); e.textContent = 'Hablando';
                  const a = e.getBoundingClientRect(), b = r.getBoundingClientRect();
                  return a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1; }""")
                mira(dentro, '%s %d Hablando queda dentro del hueco del robot' % (ruta, ancho))
                libre = pag.evaluate("""() => [...document.querySelectorAll('#api-modo .apimo-sub, #api-modo .apimo-mas button, #api-modo .apimo-esc:not([hidden])')]
                  .every(x => { const c = x.getBoundingClientRect(); return c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.bottom <= innerHeight; })""")
                mira(libre, '%s %d texto y botones de Api caben en pantalla' % (ruta, ancho))
                pag.screenshot(path=os.path.join(os.environ.get('CAPTURAS', os.environ.get('TEMP', '.')), 'robot-%s-%d.png' % ('co' if 'colombia' in ruta else 'es', ancho)))
                ctx.close()
        nav.close()
    print('FALLOS: %d' % len(fallos) if fallos else 'VERDE')
    sys.exit(1 if fallos else 0)


main()
