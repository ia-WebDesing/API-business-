/* Grabadora del micrófono de la web para iPhone/iPad (copia adaptada de la de la app). Habla como SpeechRecognition (start, stop, abort y sus
   avisos) para que la máquina del micrófono de api-voz.js no cambie. El dictado de Safari comparte la sesión de audio con la voz de Api y deja de oír
   tras la primera respuesta hablada: aquí el micrófono se abre y se suelta en cada turno, se corta solo cuando la persona calla (medidor de volumen)
   o a los 10 s, y el audio se transcribe en el Worker de la web (no se guarda). */
(function (raiz) {
  'use strict';
  var MAX_MS = 10000, SILENCIO_MS = 1200, SIN_VOZ_MS = 6000, UMBRAL = 0.018;   // calla 1,2 s tras hablar → fin; 6 s sin voz → fin
  function esIOS() { var n = raiz.navigator; return !!(n && ((n.userAgent && /iP(hone|ad|od)/.test(n.userAgent)) || (n.platform === 'MacIntel' && n.maxTouchPoints > 1))); }
  function tipoDe(mime) { return /mp4|aac/.test(mime) ? 'mp4' : /ogg/.test(mime) ? 'ogg' : (!mime && esIOS() ? 'mp4' : 'webm'); }   // iOS siempre graba mp4, aunque no diga el tipo
  function disponible() { return !!(raiz.MediaRecorder && raiz.navigator && raiz.navigator.mediaDevices && raiz.navigator.mediaDevices.getUserMedia); }
  function leer(blob) {
    if (typeof blob.arrayBuffer === 'function') return blob.arrayBuffer();
    return new Promise(function (ok, mal) { var f = new raiz.FileReader(); f.onload = function () { ok(f.result); }; f.onerror = function () { mal(f.error); }; f.readAsArrayBuffer(blob); });
  }
  // enviar(bytes, tipo) → promesa con el texto (bytes: ArrayBuffer con el audio).
  function crear(enviar) {
    function Grabadora() { this._rec = null; this._flujo = null; this._corte = null; this._medidor = null; this._ctx = null; this._abortada = false; this._parar = false; }
    Grabadora.prototype.esperaFinal = 14000;   // tras stop() hay que subir el audio: la app espera más que con el dictado del navegador
    Grabadora.prototype._soltar = function () {
      clearTimeout(this._corte); clearInterval(this._medidor); this._medidor = null;
      if (this._ctx) { try { this._ctx.close(); } catch (e) {} this._ctx = null; }
      if (this._flujo) this._flujo.getTracks().forEach(function (t) { t.stop(); });
      this._flujo = null;
    };
    Grabadora.prototype._fin = function (error) {
      this._soltar();
      if (error && this.onerror) this.onerror({ error: error });
      if (this.onend) this.onend();
    };
    Grabadora.prototype.start = function () {
      var yo = this;
      raiz.navigator.mediaDevices.getUserMedia({ audio: true }).then(function (flujo) {
        yo._flujo = flujo;
        if (yo._abortada || yo._parar) { yo._fin(); return; }
        var trozos = [], rec = yo._rec = new raiz.MediaRecorder(flujo, { audioBitsPerSecond: 32000 });
        rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) trozos.push(ev.data); };
        rec.onstop = function () {
          yo._soltar();
          if (yo._abortada) { yo._fin(); return; }
          var mime = rec.mimeType || (trozos[0] && trozos[0].type) || '';
          // El audio se lee ENTERO a memoria antes de subirlo: en iPhone, subir directamente el Blob de la grabadora corta la petición a medias.
          leer(new raiz.Blob(trozos, { type: mime })).then(function (bytes) {
            if (!bytes || !bytes.byteLength) return '';
            return enviar(bytes, tipoDe(mime)).then(null, function () { return yo._abortada ? '' : enviar(bytes, tipoDe(mime)); });   // un reintento si la red falla (no si ya se canceló)
          }).then(function (texto) {
            if (yo._abortada) return;
            if (!texto) { yo._fin('no-speech'); return; }
            var alternativa = [{ transcript: texto, confidence: 0 }]; alternativa.isFinal = true;
            if (yo.onresult) yo.onresult({ resultIndex: 0, results: [alternativa] });
            yo._fin();
          }, function () { if (!yo._abortada) yo._fin('network'); });
        };
        rec.start();
        if (yo.onstart) yo.onstart();
        yo._medir(flujo);
        yo._corte = setTimeout(function () { yo.stop(); }, MAX_MS);
      }, function () { if (!yo._abortada) yo._fin('not-allowed'); });
    };
    // Fin por silencio: mide el volumen del micrófono; si no se puede medir (sin AudioContext), queda el corte por tiempo y el toque.
    Grabadora.prototype._medir = function (flujo) {
      var yo = this, AC = raiz.AudioContext || raiz.webkitAudioContext;
      if (!AC) return;
      try {
        var ctx = yo._ctx = new AC(), an = ctx.createAnalyser(), datos, t0 = Date.now(), hablo = 0, callado = 0;
        an.fftSize = 1024; datos = new Uint8Array(an.fftSize);
        ctx.createMediaStreamSource(flujo).connect(an);
        if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
        yo._medidor = setInterval(function () {
          if (ctx.state && ctx.state !== 'running') { t0 = Date.now(); return; }   // medidor parado (iOS lo suspende sin toque): no se decide nada con él; queda el tope de tiempo
          an.getByteTimeDomainData(datos);
          var suma = 0; for (var i = 0; i < datos.length; i++) { var v = (datos[i] - 128) / 128; suma += v * v; }
          var ahora = Date.now(), fuerte = Math.sqrt(suma / datos.length) > UMBRAL;
          if (fuerte) { if (!hablo) { hablo = ahora; if (yo.onspeechstart) yo.onspeechstart(); } callado = 0; }
          else if (!callado) callado = ahora;
          if ((hablo && callado && ahora - callado >= SILENCIO_MS) || (!hablo && ahora - t0 >= SIN_VOZ_MS)) yo.stop();
        }, 100);
      } catch (e) {}
    };
    Grabadora.prototype.stop = function () {
      this._parar = true; clearTimeout(this._corte);
      if (this._rec && this._rec.state === 'recording') this._rec.stop();
    };
    Grabadora.prototype.abort = function () {
      this._abortada = true;
      if (this._rec && this._rec.state === 'recording') this._rec.stop();
      this._soltar();
    };
    return Grabadora;
  }
  var api = { crear: crear, disponible: disponible, tipoDe: tipoDe, MAX_MS: MAX_MS, SILENCIO_MS: SILENCIO_MS, SIN_VOZ_MS: SIN_VOZ_MS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.VozGrabadora = api;
})(typeof window !== 'undefined' ? window : this);
