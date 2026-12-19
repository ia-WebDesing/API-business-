/* Llamada de demo desde el navegador: pegar en la web de la demo con
   <div id="llamada-demo"></div><script src="llamada-demo.js" data-api="https://app.apibusiness.app/api"></script>
   Pide el negocio, avisa al servidor, recibe un token de un solo uso (2 min) y llama a Api por WebRTC con el micrófono. Máximo 3 minutos. Sin cookies ni secretos en la página.
   CSP mínima: script-src https://cdn.jsdelivr.net/npm/@telnyx/webrtc@2.29.0/; connect-src <api> wss://rtc.telnyx.com; Permissions-Policy: microphone=(self). */
(function () {
  var s = document.currentScript, api = (s && s.dataset.api || '').replace(/\/$/, ''), raiz = document.getElementById('llamada-demo');
  if (!api || !raiz) return;
  var SDK = 'https://cdn.jsdelivr.net/npm/@telnyx/webrtc@2.29.0/lib/bundle.js';
  var SDK_INTEGRITY = 'sha384-l69JUjxI6oRzKIMUFE5iNfkyvRZ9gpwJFz6rfjSNEWp+Ismvri6zj0TBfxk2/gFC';
  var cel = function (t, p, x) { var e = document.createElement(t); if (p) for (var k in p) e[k] = p[k]; if (x) e.textContent = x; return e; };
  var neg = cel('input', { type: 'text', placeholder: 'Nombre de tu negocio', maxLength: 120 });
  var sec = cel('input', { type: 'text', placeholder: 'A qué se dedica (opcional)', maxLength: 120 });
  var ser = cel('input', { type: 'text', placeholder: 'Servicios principales (opcional)', maxLength: 400 });
  var ir = cel('button', { type: 'button' }, 'Llama a Api');
  var silenciar = cel('button', { type: 'button', hidden: true }, 'Silenciar');
  var colgar = cel('button', { type: 'button', hidden: true }, 'Colgar');
  var msg = cel('p', { role: 'status' });
  var audio = cel('audio', { autoplay: true }); audio.setAttribute('playsinline', '');
  raiz.append(neg, sec, ser, ir, silenciar, colgar, msg, audio);
  var cliente = null, llamada = null, reloj = null, silenciada = false;
  var texto = {
    negocio: 'Escribe el nombre de tu negocio.',
    cupo_visitante: 'Has preparado demasiadas pruebas hoy. Vuelve mañana.',
    cupo_diario: 'Hoy hemos llegado al máximo de llamadas de prueba. Vuelve mañana.',
    demasiados_intentos: 'Demasiados intentos. Espera un minuto.',
    microfono: 'Necesitamos el micrófono para hablar con Api. Permítelo en el navegador y vuelve a pulsar.',
    sin_microfono: 'No encuentro ningún micrófono en este dispositivo.',
    fin: 'La llamada de prueba ha terminado (máximo 3 minutos).',
    error: 'No se ha podido llamar ahora. Inténtalo de nuevo.'
  };
  var sinRespuesta = null;
  function reposo(m) {
    clearInterval(reloj); clearTimeout(sinRespuesta);
    try { if (llamada) llamada.hangup(); } catch (e) {}
    try { if (cliente) cliente.disconnect(); } catch (e) {}
    cliente = llamada = null; silenciada = false; silenciar.textContent = 'Silenciar';
    ir.disabled = false; ir.hidden = false; silenciar.hidden = colgar.hidden = true;
    msg.textContent = m || '';
  }
  function cargarSdk() {
    if (window.TelnyxWebRTC) return Promise.resolve();
    return new Promise(function (ok, ko) {
      var t = cel('script', { src: SDK, integrity: SDK_INTEGRITY, crossOrigin: 'anonymous', referrerPolicy: 'no-referrer' });
      t.onload = ok; t.onerror = ko; document.head.appendChild(t);
    });
  }
  function pedir(ruta, cuerpo) {
    return fetch(api + ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'error'); return j; }); });
  }
  function cuentaAtras(seg) {
    var fin = Date.now() + seg * 1000;
    reloj = setInterval(function () {
      var q = Math.max(0, Math.round((fin - Date.now()) / 1000));
      msg.textContent = 'En llamada · quedan ' + Math.floor(q / 60) + ':' + String(q % 60).padStart(2, '0');
      if (q === 0) reposo(texto.fin);
    }, 500);
  }
  ir.addEventListener('click', function () {
    if (!neg.value.trim()) { msg.textContent = texto.negocio; return; }
    ir.disabled = true; msg.textContent = 'Conectando…';
    var gm = navigator.mediaDevices && navigator.mediaDevices.getUserMedia ? navigator.mediaDevices.getUserMedia({ audio: true }) : Promise.reject({ name: 'NotFoundError' });
    gm.then(function (flujo) {
      flujo.getTracks().forEach(function (p) { p.stop(); });
      return pedir('/demo-llamada/preparar', { negocio: neg.value, sector: sec.value, servicios: ser.value, idioma: (navigator.language || 'es').slice(0, 2) === 'en' ? 'en' : 'es' });
    }, function (e) { throw new Error(e && e.name === 'NotFoundError' ? 'sin_microfono' : 'microfono'); })
      .then(function (p) { return pedir('/demo-llamada/token', { id: p.id }); })
      .then(function (t) {
        return cargarSdk().then(function () {
          cliente = new window.TelnyxWebRTC.TelnyxRTC({ login_token: t.token });
          cliente.on('telnyx.ready', function () {
            llamada = cliente.newCall({ destinationNumber: t.destino, remoteElement: audio, audio: true, video: false });
            // Si Api no contesta en 15 s, se cuelga desde aquí (el servidor también corta).
            sinRespuesta = setTimeout(function () { reposo(texto.error); }, 15000);
          });
          cliente.on('telnyx.notification', function (n) {
            var c = n && n.call; if (!c || n.type !== 'callUpdate') return;
            if (c.state === 'active') { clearTimeout(sinRespuesta); ir.hidden = true; silenciar.hidden = colgar.hidden = false; clearInterval(reloj); cuentaAtras(t.limite_segundos); }
            else if (c.state === 'hangup' || c.state === 'destroy') reposo(texto.fin);
          });
          cliente.on('telnyx.error', function (e) { reposo(e && e.error && e.error.code === 42001 ? texto.microfono : texto.error); });
          cliente.connect();
        });
      })
      .catch(function (e) { reposo(texto[e && e.message] || texto.error); });
  });
  silenciar.addEventListener('click', function () {
    if (!llamada) return;
    silenciada = !silenciada;
    try { silenciada ? llamada.muteAudio() : llamada.unmuteAudio(); } catch (e) {}
    silenciar.textContent = silenciada ? 'Quitar silencio' : 'Silenciar';
  });
  colgar.addEventListener('click', function () { reposo(texto.fin); });
  window.addEventListener('pagehide', function () { reposo(''); });
})();
