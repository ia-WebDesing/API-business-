/* Habla con Api: respuestas preparadas (sin IA en directo, sin servidor). Voz con Web Speech API. */
(function () {
  'use strict';
  if (document.getElementById('api-voz-btn')) return;
  var WA = 'https://wa.me/34685758321?text=INFO';
  var wa0 = document.querySelector('.whatsapp-float');
  if (wa0 && wa0.getAttribute('href')) WA = wa0.getAttribute('href');
  var L = {
    wa: ['Escribir por WhatsApp', WA], precios: ['Ver precios', '#packs'], tel: ['Atención telefónica', '#atencion-telefonica'],
    demo: ['Probar gratis', 'modo-de-prueba.html'], priv: ['Privacidad', 'privacidad.html']
  };
  var INTENTS = [
    { id: 'que', k: ['que es api', 'que es', 'que hace', 'para que sirve', 'quien es api', 'a que se dedica'],
      t: 'Api es un asistente de IA para negocios. Atiende a los clientes por WhatsApp y, según lo que tengas conectado, por mensajes de Instagram o Facebook. Además tienes una app para controlar lo que hace.', l: ['wa'] },
    { id: 'cita', k: ['cita', 'reserva', 'reservar', 'contesta', 'responde', 'atiende a un cliente', 'ejemplo', 'paso a paso'],
      t: 'Ejemplo de una cita por WhatsApp. 1) El cliente escribe. 2) Api se presenta como asistente virtual, una IA. 3) Responde solo con el catálogo, el horario y la información que el negocio ha aprobado. 4) Ofrece huecos libres reales de la agenda. 5) Pregunta «¿Te reservo…? Responde SÍ» y solo con un sí claro crea la cita. 6) Avisa al responsable y, si el cliente lo aceptó, le envía un recordatorio.', l: ['demo'] },
    { id: 'nosabe', k: ['no sabe', 'no sepa', 'no entiende', 'no puede responder', 'no conoce', 'derivar', 'no tiene la respuesta'],
      t: 'Si Api no sabe algo, no se lo inventa: lo pasa a una persona. El cliente recibe un aviso de que le atenderá alguien y el equipo recibe el aviso en la app como «cliente para atender».', l: [] },
    { id: 'tel', k: ['llamada', 'llamadas', 'telefono', 'telefonica', 'voz', 'llamar', 'coger el telefono'],
      t: 'Sí. Api también atiende las llamadas de tu negocio con voz: da información, gestiona citas y pasa la llamada a una persona cuando hace falta. Se configura a medida de cada empresa. Mira la sección del teléfono o pregúntanos por WhatsApp.', l: ['tel', 'wa'] },
    { id: 'precio', k: ['precio', 'precios', 'cuesta', 'cuanto', 'coste', 'tarifa', 'tarifas', 'pack', 'packs', 'pagar', 'mensualidad'],
      t: 'Hay tres packs. Autónomo: 499 € de implantación + 85 €/mes. Empresa: 790 € de implantación + 159 €/mes. Pyme: 1.290 € de implantación + 299 €/mes. Precios con IVA incluido.', l: ['precios', 'wa'] },
    { id: 'probar', k: ['probar', 'prueba', 'probarlo', 'demo', 'gratis', 'gratuita', 'ver como funciona', 'test'],
      t: 'Puedes probarlo gratis en la demo de la web, sin compromiso, y ver cómo contesta Api.', l: ['demo'] },
    { id: 'persona', k: ['persona', 'humano', 'contratar', 'contacto', 'contactar', 'hablar con', 'comercial', 'whatsapp', 'quiero empezar'],
      t: 'Para tu caso concreto o para contratar, lo mejor es hablar con una persona del equipo. Escríbenos por WhatsApp.', l: ['wa'] },
    { id: 'priv', k: ['ia', 'inteligencia artificial', 'eres una ia', 'eres un robot', 'robot', 'datos', 'privacidad', 'rgpd'],
      t: 'Este panel solo da respuestas preparadas, no es una IA conversando contigo en directo. El asistente que atiende a los clientes de un negocio sí es una IA y se presenta como tal. Sobre tus datos, aquí no se envía nada a ningún servidor; consulta la política de privacidad.', l: ['priv'] }
  ];
  var SUG = ['¿Qué es Api y qué hace?', '¿Cómo contesta a un cliente que pide cita?', '¿Qué pasa si Api no sabe algo?', '¿Atiende llamadas de teléfono?', '¿Cuánto cuesta?', '¿Puedo probarlo gratis?'];
  var NOENT = 'No he entendido bien la pregunta. Prueba con una de las sugeridas o escríbenos por WhatsApp.';

  function norm(s) { return ' ' + s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' '; }
  function match(q) {
    var n = norm(q), best = null, bs = 0;
    INTENTS.forEach(function (it) {
      var s = 0;
      it.k.forEach(function (k) { if (n.indexOf(' ' + k + ' ') > -1) s += k.length; });
      if (s > bs) { bs = s; best = it; }
    });
    return best;
  }

  var css = '#api-voz-btn,#api-voz-panel{--apivoz-bg:#101722;--apivoz-bg2:#05080e;--apivoz-fg:#f8f8f6;--apivoz-muted:#c1c8d1;--apivoz-acc:var(--verde,#7ddc1f);--apivoz-acc2:var(--verde-claro,#c9f7a0);--apivoz-line:rgba(var(--verde-rgb,125,220,31),.45);--apivoz-bot:#173b78;--apivoz-focus:var(--verde-claro,#c9f7a0);font-family:inherit}' +
    '#api-voz-btn{position:fixed;left:20px;bottom:88px;z-index:41;display:inline-flex;align-items:center;gap:8px;min-height:52px;padding:0 18px 0 8px;border:1px solid var(--apivoz-acc);border-radius:999px;background:var(--apivoz-acc);color:var(--sobre-verde,#0e1116);font:850 .95rem/1 inherit;cursor:pointer;box-shadow:0 9px 26px rgba(0,0,0,.42)}' +
    '#api-voz-btn:hover{background:var(--apivoz-acc2);border-color:var(--apivoz-acc2)}#api-voz-btn img{width:34px;height:42px;object-fit:contain}' +
    '#api-voz-panel{position:fixed;left:20px;bottom:152px;z-index:42;width:min(380px,calc(100vw - 28px));max-height:min(560px,calc(100dvh - 176px));display:flex;flex-direction:column;background:var(--apivoz-bg);color:var(--apivoz-fg);border:1px solid var(--apivoz-line);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.55);overflow:hidden}' +
    '#api-voz-panel[hidden]{display:none}.apivoz-h{display:flex;align-items:center;gap:8px;padding:10px 12px;background:linear-gradient(135deg,var(--apivoz-bot),var(--apivoz-bg2));border-bottom:1px solid var(--apivoz-line)}' +
    '.apivoz-h strong{flex:1;color:var(--apivoz-acc2);font-size:1rem}.apivoz-h button,.apivoz-in button,.apivoz-sug button{font:inherit;cursor:pointer}' +
    '.apivoz-ib{min-width:40px;min-height:40px;border:1px solid var(--apivoz-line);border-radius:10px;background:transparent;color:var(--apivoz-fg)}.apivoz-ib[aria-pressed=true]{background:var(--apivoz-acc);color:var(--sobre-verde,#0e1116)}' +
    '.apivoz-note{margin:0;padding:8px 12px;font-size:.78rem;line-height:1.4;color:var(--apivoz-muted);border-bottom:1px solid var(--apivoz-line)}' +
    '.apivoz-log{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px;min-height:120px}' +
    '.apivoz-m{max-width:92%;padding:9px 12px;border-radius:12px;font-size:.9rem;line-height:1.5;white-space:pre-line}.apivoz-m.bot{align-self:flex-start;background:var(--apivoz-bg2);border:1px solid var(--apivoz-line)}.apivoz-m.me{align-self:flex-end;background:var(--apivoz-acc);color:var(--sobre-verde,#0e1116);font-weight:600}' +
    '.apivoz-m a{display:inline-block;margin:6px 8px 0 0;color:var(--apivoz-acc2);font-weight:700}' +
    '.apivoz-sug{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 10px}.apivoz-sug button{padding:6px 10px;border:1px solid var(--apivoz-line);border-radius:999px;background:transparent;color:var(--apivoz-fg);font-size:.8rem}.apivoz-sug button:hover{border-color:var(--apivoz-acc2)}' +
    '.apivoz-in{display:flex;gap:6px;padding:10px 12px;border-top:1px solid var(--apivoz-line)}.apivoz-in input{flex:1;min-width:0;min-height:42px;padding:0 10px;border:1px solid var(--apivoz-line);border-radius:10px;background:var(--apivoz-bg2);color:var(--apivoz-fg);font:inherit;font-size:16px}' +
    '.apivoz-in .go{padding:0 14px;min-height:42px;border:0;border-radius:10px;background:var(--apivoz-acc);color:var(--sobre-verde,#0e1116);font-weight:800}.apivoz-in .mic[aria-pressed=true]{background:#b3261e;border-color:#b3261e;color:#fff}' +
    '.apivoz-st{min-height:1.2em;padding:0 12px 6px;font-size:.78rem;color:var(--apivoz-acc2)}' +
    '#api-voz-btn:focus-visible,#api-voz-panel :focus-visible{outline:2px solid var(--apivoz-focus);outline-offset:2px}' +
    '@media(max-width:620px){#api-voz-btn{left:14px;bottom:86px;width:50px;height:50px;min-height:50px;padding:0;justify-content:center}#api-voz-btn>span{display:none}#api-voz-btn img{width:28px;height:36px}#api-voz-panel{left:8px;bottom:146px;width:calc(100vw - 16px);max-height:calc(100dvh - 166px)}}' +
    '#api-voz-btn .apivoz-tip{position:absolute;left:0;bottom:calc(100% + 10px);width:max-content;max-width:min(230px,calc(100vw - 96px));padding:9px 12px;border-radius:14px 14px 14px 4px;background:#fff;color:#0e1116;font:700 .84rem/1.3 inherit;font-style:normal;text-align:left;box-shadow:0 8px 22px rgba(0,0,0,.45)}' +
    '#api-voz-btn[aria-expanded="true"] .apivoz-tip,#api-voz-btn.visto .apivoz-tip{display:none}' +
    '@media(prefers-reduced-motion:no-preference){#api-voz-btn{animation:apivozFlota 3.2s ease-in-out infinite}#api-voz-btn[aria-expanded="true"]{animation:none}@keyframes apivozFlota{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}#api-voz-panel{animation:apivozIn .18s ease-out}@keyframes apivozIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}}';
  var st = document.createElement('style'); st.id = 'api-voz-style'; st.textContent = css; document.head.appendChild(st);

  function el(tag, props, kids) {
    var e = document.createElement(tag);
    for (var p in props) { if (p === 'text') e.textContent = props[p]; else e.setAttribute(p, props[p]); }
    (kids || []).forEach(function (k) { e.appendChild(k); });
    return e;
  }
  var btn = el('button', { id: 'api-voz-btn', type: 'button', 'aria-label': 'Habla con Api: tócame y pregúntame lo que quieras', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': 'api-voz-panel' },
    [el('img', { src: 'marca/api3d-frente.webp', width: '34', height: '42', alt: '', 'aria-hidden': 'true', decoding: 'async' }), el('span', { text: 'Habla con Api' }), el('em', { class: 'apivoz-tip', 'aria-hidden': 'true', text: 'Tócame y pregúntame lo que quieras' })]);
  var spk = el('button', { type: 'button', class: 'apivoz-ib', 'aria-pressed': 'false', 'aria-label': 'Respuestas habladas', title: 'Respuestas habladas', text: '🔊' });
  var cls = el('button', { type: 'button', class: 'apivoz-ib', 'aria-label': 'Cerrar', text: '✕' });
  var log = el('div', { class: 'apivoz-log', 'aria-live': 'polite', 'aria-relevant': 'additions', role: 'log' });
  var sug = el('div', { class: 'apivoz-sug' });
  var status = el('div', { class: 'apivoz-st', 'aria-live': 'polite' });
  var inp = el('input', { type: 'text', 'aria-label': 'Escribe tu pregunta sobre Api', placeholder: 'Escribe tu pregunta…', maxlength: '200', autocomplete: 'off', enterkeyhint: 'send' });
  var mic = el('button', { type: 'button', class: 'apivoz-ib mic', 'aria-pressed': 'false', 'aria-label': 'Preguntar con la voz', title: 'Preguntar con la voz', text: '🎤' });
  var go = el('button', { type: 'submit', class: 'go', text: 'Enviar' });
  var form = el('form', { class: 'apivoz-in' }, [inp, mic, go]);
  var panel = el('div', { id: 'api-voz-panel', role: 'dialog', 'aria-label': 'Habla con Api', hidden: '' }, [
    el('div', { class: 'apivoz-h' }, [el('strong', { text: 'Habla con Api' }), spk, cls]),
    el('p', { class: 'apivoz-note', text: 'Respuestas preparadas sobre Api, no una conversación con IA en directo. Para tu caso concreto, escríbenos por WhatsApp.' }),
    log, sug, status, form]);

  function say(text, who, links) {
    var m = el('div', { class: 'apivoz-m ' + who, text: text });
    (links || []).forEach(function (id) {
      var a = el('a', { href: L[id][1], text: L[id][0] });
      if (id === 'wa') { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); a.setAttribute('data-apivoz', 'wa'); }
      m.appendChild(a);
    });
    log.appendChild(m); log.scrollTop = log.scrollHeight;
  }
  SUG.forEach(function (q) { var b = el('button', { type: 'button', text: q }); b.addEventListener('click', function () { ask(q); }); sug.appendChild(b); });

  var aud = null, speakOn = false;
  function stopSpeech() { if (aud) { try { aud.pause(); } catch (e) {} aud = null; } }
  function speak(id) {
    stopSpeech(); if (!speakOn || !id) return;
    try { aud = new Audio('voz/api-' + id + '.mp3'); var p = aud.play(); if (p && p.catch) p.catch(function () {}); } catch (e) { aud = null; }
  }
  function setSpk(on) { speakOn = on; spk.setAttribute('aria-pressed', on ? 'true' : 'false'); spk.textContent = on ? '🔊' : '🔇'; if (!on) stopSpeech(); }
  setSpk(false);
  spk.addEventListener('click', function () { setSpk(!speakOn); });

  function ask(q, viaVoice) {
    q = (q || '').trim(); if (!q) return;
    stopSpeech(); say(q, 'me');
    if (viaVoice && !speakOn) setSpk(true);
    var it = match(q), t = it ? it.t : NOENT;
    say(t, 'bot', it ? it.l : ['wa']);
    speak(it ? it.id : 'noent');
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); var v = inp.value; inp.value = ''; ask(v); });

  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null;
  if (!SR) { mic.hidden = true; } else {
    mic.addEventListener('click', function () {
      if (rec) { try { rec.stop(); } catch (e) {} return; }
      stopSpeech();
      var r = new SR(), got = false; rec = r; r.lang = 'es-ES'; r.interimResults = false; r.maxAlternatives = 1; r.continuous = false;
      function done(msg) { rec = null; mic.setAttribute('aria-pressed', 'false'); status.textContent = msg || ''; }
      r.onstart = function () { mic.setAttribute('aria-pressed', 'true'); status.textContent = 'Escuchando…'; };
      r.onresult = function (e) { got = true; ask(e.results[0][0].transcript, true); };
      r.onerror = function (e) { got = true; done(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Sin permiso de micrófono. Puedes escribir tu pregunta.' : e.error === 'no-speech' ? 'No te he oído. Prueba otra vez o escribe.' : 'No se pudo usar la voz. Puedes escribir.'); };
      r.onend = function () { done(got ? '' : 'No te he oído. Prueba otra vez o escribe.'); };
      try { r.start(); } catch (e) { done('No se pudo usar la voz. Puedes escribir.'); }
    });
  }

  setTimeout(function () { btn.classList.add('visto'); }, 12000);
  function open() {
    panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); btn.classList.add('visto');
    if (!log.children.length) say('Hola, soy Api. Pregúntame qué hago y cómo atiendo a los clientes. Elige una pregunta o escribe la tuya.', 'bot', []);
    inp.focus();
  }
  function close() {
    if (rec) { try { rec.abort(); } catch (e) {} }
    stopSpeech(); panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus();
  }
  btn.addEventListener('click', function () { panel.hidden ? open() : close(); });
  cls.addEventListener('click', close);
  panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  document.body.appendChild(btn); document.body.appendChild(panel);
})();
