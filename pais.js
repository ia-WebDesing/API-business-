/* País del visitante (España/Colombia). Prioridad: elección > página > zona horaria.
   Va en el <head> sin defer: la portada que no toca se cambia antes de pintarse. No usa parámetros en la URL. */
(function () {
  'use strict';
  var w = window, d = document, CLAVE = 'api_pais', RE_NOMBRE = /^api_pais=(ES|CO)$/;
  var ruta = location.pathname;
  var portadaES = /^\/(index\.html)?$/.test(ruta), portadaCO = /\/colombia(\.html)?$/.test(ruta);

  function eleccion() {
    var m = RE_NOMBRE.exec(w.name || '');
    if (m) return m[1]; /* solo se escribe cuando localStorage falla: es lo último que eligió en esta pestaña */
    try { var v = localStorage.getItem(CLAVE); return v === 'ES' || v === 'CO' ? v : null; } catch (e) { return null; }
  }
  function zona() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone === 'America/Bogota' ? 'CO' : 'ES'; } catch (e) { return 'ES'; } }
  function pais() { return eleccion() || (portadaCO ? 'CO' : zona()); }
  function guardar(p) {
    var ok = false;
    try { localStorage.setItem(CLAVE, p); ok = localStorage.getItem(CLAVE) === p; } catch (e) {}
    if (!ok) w.name = CLAVE + '=' + p;
    else if (RE_NOMBRE.test(w.name || '')) w.name = '';
  }
  w.apiPais = pais;

  /* Al llegar con ancla no hay desplazamiento suave hasta que la página carga: la animación a medias se suma al salto final y deja al visitante en otro sitio. */
  var conAncla = location.hash.length > 1;
  if (conAncla) d.documentElement.style.scrollBehavior = 'auto';

  var e = eleccion();
  if (portadaES && (e || zona()) === 'CO') { location.replace('/colombia.html' + location.search + location.hash); return; }
  if (portadaCO && e === 'ES') { location.replace('/' + location.search + location.hash); return; }
  var pintado = pais();
  w.addEventListener('pageshow', function (ev) { if (ev.persisted && pais() !== pintado) location.reload(); });

  /* ---------- Precios: la única tabla. Son los publicados en colombia.html (el euro es la clave). ---------- */
  var COP = {
    /* Independiente (en España, Autónomo): cuota, implantación y primer año de mensajería, llamadas y ambas */
    '85': 320000, '499': 1876000, '1.519': 5716000, '105': 395000, '250': 940000, '1.510': 5680000, '190': 715000, '624': 2346000, '2.904': 10926000,
    /* Empresa */
    '159': 598000, '790': 2970000, '2.698': 10146000, '215': 808000, '550': 2068000, '3.130': 11764000, '374': 1406000, '1.065': 4004000, '5.553': 20876000,
    /* Pyme */
    '299': 1124000, '1.290': 4850000, '4.878': 18338000, '345': 1297000, '800': 3008000, '4.940': 18572000, '644': 2421000, '1.690': 6354000, '9.418': 35406000,
    /* Minuto extra, bloque de 1.000 mensajes y orientación de mercado */
    '0,23': 860, '0,25': 940, '0,26': 980, '25': 94000, '30': 113000, '120': 451000, '150': 564000, '450': 1692000, '3.000': 11280000, '15.000': 56400000,
    /* Doce cuotas de Independiente (12 x 320.000), para la suma explicada en «cuánto cuesta» */
    '1.020': 3840000
  };
  var NUM = '(?:\\d{1,3}(?:\\.\\d{3})+|\\d+(?:,\\d+)?)';
  var UNION = '(?:,\\s+|\\s+(?:o|u|y)\\s+|\\s*[–-]\\s*)';
  var RE_EUR = new RegExp('(^|[^\\d.,])(' + NUM + '(?:' + UNION + NUM + ')*)(\\s*€)', 'g');
  var RE_NUM = new RegExp(NUM, 'g');
  function pesos(n) { return '$' + String(n).replace(/\B(?=(\d{3})+$)/g, '.') + ' COP'; }
  /* Cifras sin precio publicado en pesos: con Colombia se dice sin número */
  var SIN_CIFRA = [['¿Por qué no 30–50 €/mes?', '¿Por qué no un precio mucho más bajo?'],
    ['es de 15 € (precio de ejemplo)', 'tiene un precio fijo (ejemplo)'],
    ['cuesta desde 69 € (precio de ejemplo)', 'tiene un precio que depende del vehículo (ejemplo)']];
  /* Solo en las páginas de sector: en las legales «RGPD» nombra la norma europea y no se cambia */
  var sector = /\/asistente-ia-para-[a-z-]+(\.html)?$/.test(ruta);
  var DE_SECTOR = [[/al RGPD(?: de la Unión Europea)?/g, 'a la Ley 1581 de 2012'], [/en el RGPD/g, 'en la Ley 1581 de 2012'],
    [/RGPD y asistentes de IA/g, 'Protección de datos y asistentes de IA'],
    [/la revisión antes de la ITV/g, 'la revisión técnico-mecánica'], [/\bITV\b/g, 'revisión técnico-mecánica'],
    [/\b([Pp])iso(s?)\b/g, function (_, p, s) { return (p === 'P' ? 'A' : 'a') + 'partamento' + s; }]];
  /* «coche» es «carro»: en los sectores y en «más funciones»; solo la palabra entera, nunca dentro de una dirección */
  var conCoche = sector || /\/mas-funciones-de-api(\.html)?$/.test(ruta);
  var RE_COCHE = /(^|[^-\/\wÁÉÍÓÚáéíóúñ%=.])([Cc])oche(s?)(?![-\wÁÉÍÓÚáéíóúñ])/g;
  /* De vosotros a ustedes */
  var PLURAL = { 'miráis': 'miran', 'tenéis': 'tienen', 'Tenéis': 'Tienen', 'uséis': 'usen', 'Atendéis': 'Atienden', 'recomendáis': 'recomiendan', 'vuestro': 'su' };
  var RE_PLURAL = /(^|[^A-Za-záéíóúñ])(miráis|tenéis|Tenéis|uséis|Atendéis|recomendáis|vuestro)(?![A-Za-záéíóúñ])/g;
  function aColombia(t) {
    if (sector) {
      DE_SECTOR.forEach(function (x) { t = t.replace(x[0], x[1]); });
      t = t.replace(RE_PLURAL, function (_, a, p) { return a + PLURAL[p]; });
    }
    if (conCoche) t = t.replace(RE_COCHE, function (_, a, c, s) { return a + (c === 'C' ? 'C' : 'c') + 'arro' + s; });
    SIN_CIFRA.forEach(function (x) { t = t.replace(x[0], x[1]); });
    /* En Colombia se llaman escuelas de conducción; las direcciones (URL) no se tocan */
    t = t.replace(/(^|[^-\/\wÁÉÍÓÚáéíóúñ%=.])([Aa])utoescuela(s?)(?![-\wáéíóúñ]|\.html)/g, function (_, a, l, s) { return a + (l === 'A' ? 'E' : 'e') + 'scuela' + s + ' de conducción'; });
    return t.replace(RE_EUR, function (todo, antes, lista) {
      var falta = false;
      var r = lista.replace(RE_NUM, function (n) { if (!COP.hasOwnProperty(n)) { falta = true; return n; } return pesos(COP[n]); });
      return falta ? todo : antes + r; /* sin equivalente publicado se deja en euros: no se inventa */
    })
      .replace(/autónomos, independientes/g, 'independientes')
      .replace(/una autónoma/g, 'una trabajadora independiente')
      .replace(/Autónoma(?![a-záéíóúñ])/g, 'Trabajadora independiente')
      .replace(/(^|[^A-Za-zÁÉÍÓÚáéíóúñ])([Aa])utónomo(s?)(?![A-Za-záéíóúñ])/g, function (m, antes, a, s) { return antes + (a === 'A' ? 'I' : 'i') + 'ndependiente' + s; });
  }
  /* Un paso o un nodo que falle no impide los demás; el error queda en la consola */
  function paso(f) { try { f(); } catch (e) { console.error(e); } }
  function cada(lista, f) { Array.prototype.forEach.call(lista, function (x) { paso(function () { f(x); }); }); }
  function texto(n) {
    var p = n.parentNode;
    if (!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName) || p.isContentEditable) return; /* lo que escribe el visitante no se toca */
    var t = aColombia(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t;
  }
  function atributos(el) {
    ['content', 'alt', 'aria-label', 'title'].forEach(function (a) {
      var v = el.getAttribute(a); if (v && aColombia(v) !== v) el.setAttribute(a, aColombia(v));
    });
    /* La imagen de ejemplo del plan tiene su versión en pesos */
    var s = el.nodeName === 'IMG' && el.getAttribute('src');
    if (s && /ejemplo-pack-autonomo\.svg$/.test(s)) el.setAttribute('src', s.replace('pack-autonomo.svg', 'pack-independiente-co.svg'));
  }
  function convertir(raiz) {
    if (raiz.nodeType === 3) { texto(raiz); return; }
    if (raiz.nodeType !== 1) return;
    var nodos = d.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), n, lista = [];
    while ((n = nodos.nextNode())) lista.push(n);
    cada(lista, texto);
    /* Y lo que no se ve como texto: descripciones, textos alternativos e imágenes */
    atributos(raiz); cada(raiz.querySelectorAll('[content],[alt],[aria-label],[title],img'), atributos);
  }
  function cambiarPrecios() {
    paso(function () { d.title = aColombia(d.title); });
    cada(d.querySelectorAll('meta[content]'), atributos);
    convertir(d.body);
  }
  /* Lo que se añade después (robot, respuestas del servidor) también va en pesos. Solo mira lo nuevo; al no quedar € no se repite. */
  function vigilar() {
    new MutationObserver(function (cambios) {
      cada(cambios, function (c) { if (c.type === 'characterData') texto(c.target); else cada(c.addedNodes, convertir); });
    }).observe(d.body, { childList: true, subtree: true, characterData: true });
  }
  /* La portada de España con Colombia ya redirigió arriba */
  var cambiar = pintado === 'CO' && !portadaCO;
  function mostrar() { d.documentElement.classList.remove('api-cambiando'); }
  if (cambiar) { d.documentElement.classList.add('api-cambiando'); setTimeout(mostrar, 3000); }

  var st = d.createElement('style');
  st.textContent = 'html.api-cambiando body{visibility:hidden}' +
    '.api-pais{display:inline-flex;flex:none;align-self:center;justify-self:end;border:1px solid rgba(57,255,20,.55);border-radius:999px;overflow:hidden;background:rgba(3,7,13,.85)}' +
    '.api-pais button{min-height:40px;margin:0;padding:0 11px;border:0;border-radius:0;background:none;color:#f8f8f6;font:700 .85rem/1 inherit;font-family:inherit;cursor:pointer}' +
    '.api-pais button[aria-pressed=true]{background:#39ff14;color:#0e1116}' +
    '.api-pais button:focus-visible{outline:2px solid #c9f7a0;outline-offset:-4px}' +
    '@media(max-width:760px){#site-header .nav>.api-pais{grid-column:2/-1;grid-row:2}' +
    '#site-header .nav{grid-template-columns:minmax(0,1fr) auto 44px!important}' +
    '#site-header .nav>.brand{grid-column:1/3!important}#site-header .nav>.nav-toggle{grid-column:3!important}' +
    '#site-header .nav>.mobile-demo-preview{grid-column:1!important}#site-header .nav>.nav-links{grid-column:1/-1!important}}' +
    '@media(max-width:760px){header .navlinks .api-pais button,header .nav-links .api-pais button{min-height:36px;padding:0 7px;font-size:.78rem}}' +
    '#app-business-section{scroll-margin-top:0!important}';
  d.head.appendChild(st);

  function elegir(p) {
    guardar(p);
    if (portadaES || portadaCO) {
      if (p === 'CO' && !portadaCO) location.assign('/colombia.html' + location.search + location.hash);
      else if (p === 'ES' && !portadaES) location.assign('/' + location.search + location.hash);
      else marcar();
    } else if (p !== pintado) location.reload();
    else marcar();
  }
  function marcar() {
    var b = d.querySelectorAll('.api-pais button'), p = pais();
    for (var i = 0; i < b.length; i++) b[i].setAttribute('aria-pressed', String(b[i].getAttribute('data-pais') === p));
  }
  function selector() {
    var nav = d.querySelector('header .nav'), principal = d.querySelector('main') || d.body;
    if (!nav || !(portadaES || portadaCO || /€|\bCOP\b/.test(principal.textContent))) return;
    var g = d.createElement('div'); g.className = 'api-pais'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'País y moneda');
    [['ES', 'España'], ['CO', 'Colombia']].forEach(function (x) {
      var b = d.createElement('button'); b.type = 'button'; b.textContent = x[1]; b.setAttribute('data-pais', x[0]);
      b.addEventListener('click', function () { elegir(x[0]); });
      g.appendChild(b);
    });
    /* Las portadas tienen botón de menú y el selector va a la vista; en las demás, junto a los enlaces para no alargar la cabecera */
    var enlaces = nav.querySelector('.nav-links, .navlinks');
    if (!nav.querySelector('.nav-toggle') && enlaces) enlaces.appendChild(g); else nav.insertBefore(g, enlaces);
    marcar();
  }
  /* La cabecera fija no tapa las anclas: se reserva su alto real (sin contar el menú desplegado). */
  function reservar() {
    var h = d.querySelector('header');
    if (!h || h.querySelector('.nav-toggle[aria-expanded="true"]')) return;
    var pos = getComputedStyle(h).position;
    d.documentElement.style.scrollPaddingTop = (pos === 'sticky' || pos === 'fixed') ? h.offsetHeight + 'px' : '';
  }
  d.addEventListener('DOMContentLoaded', function () {
    if (cambiar) paso(cambiarPrecios);
    if (pintado === 'CO') paso(vigilar);
    paso(selector); paso(reservar); mostrar();
    var h = d.querySelector('header');
    if (h && w.ResizeObserver) new ResizeObserver(reservar).observe(h);
  });
  w.addEventListener('resize', reservar);
  w.addEventListener('load', function () {
    reservar();
    var id = location.hash.slice(1), el = id && d.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
    if (conAncla) w.requestAnimationFrame(function () { d.documentElement.style.scrollBehavior = ''; });
  });
})();
