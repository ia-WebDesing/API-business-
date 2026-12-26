// Api en 3D en la web: UN solo robot vivo que salta al sitio que se está mirando; en los demás huecos queda su foto de frente.
// Se carga cuando la página ya está pintada. Con ahorro de datos, 2G o sin WebGL se queda la foto de Api de frente.
(function () {
  const red = navigator.connection;
  if (red && (red.saveData || /(^|-)2g$/.test(red.effectiveType || ''))) return;
  // Equipos justos o con "reducir movimiento": se queda la foto del robot, sin cargar three.js ni el modelo.
  if ((navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)) return;
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const robots = [...document.querySelectorAll('.rv:not(.rv-logo)')];
  if (!robots.length || !('IntersectionObserver' in window)) return;
  const GESTOS = { saluda: 'saluda', aprende: 'idea', piensa: 'piensa', cuenta: 'pensativo' };

  async function arranca() {
    const { montar } = await import('./api3d.js');
    const css = document.createElement('style');
    css.textContent = '.api3d-web .rv:not(.rv-logo){background:url(/marca/api3d-frente.webp) center bottom/contain no-repeat}' +
      '.api3d-web .rv:not(.rv-logo)>:not(.rv-bocadillo):not(.api3d-hueco){visibility:hidden}.api3d-web .rv.con3d{background:none}' +
      '.api3d-hueco{position:absolute;inset:0 -8%;display:block;pointer-events:none}';
    document.head.appendChild(css);
    const hueco = document.createElement('span');
    hueco.className = 'api3d-hueco';
    robots[0].appendChild(hueco);
    const api = montar(hueco, { tamLuz: 1024 });
    if (!api || !(await api.listo)) { api?.destruir(); hueco.remove(); return; }
    document.documentElement.classList.add('api3d-web');
    let activo = null;
    const pon = (r) => {
      if (r === activo) return;
      activo?.classList.remove('con3d');
      activo = r;
      r.appendChild(hueco);
      r.classList.add('con3d');
      api.estado(GESTOS[r.dataset.modo] || 'saluda');
    };
    pon(robots[0]);
    const visto = new Map();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => visto.set(e.target, e.intersectionRatio));
      let mejor = null, cuanto = 0.25;
      robots.forEach((r) => { const x = visto.get(r) || 0; if (x > cuanto) { cuanto = x; mejor = r; } });
      if (mejor && !(visto.get(activo) > 0.75)) pon(mejor);
    }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
    robots.forEach((r) => {
      io.observe(r);
      r.addEventListener('pointerenter', () => pon(r));
      r.addEventListener('click', () => { pon(r); api.estado('celebra'); });
    });
  }

  // La foto fija ya está pintada (mismo robot, mismo sitio). El 3D (three.js + api3d.js + .glb, ~3 MB) se carga cuando:
  // el visitante hace algo (toque, scroll, puntero, tecla) o, si no hace nada, tras 5 s de reposo; y solo si algún robot está a la vista.
  let pedido = false, hecho = false;
  const alguno = new Set();
  const intenta = () => {
    if (hecho || !pedido || !alguno.size) return;
    hecho = true;
    (window.requestIdleCallback || setTimeout)(() => arranca().catch(() => {}), { timeout: 2000 });
  };
  const EVENTOS = ['pointerdown', 'pointermove', 'touchstart', 'scroll', 'keydown', 'wheel'];
  const pide = () => { pedido = true; EVENTOS.forEach((e) => removeEventListener(e, pide)); intenta(); };
  const visibles = new IntersectionObserver((es) => {
    es.forEach((e) => (e.isIntersecting ? alguno.add(e.target) : alguno.delete(e.target)));
    intenta();
  });
  robots.forEach((r) => visibles.observe(r));
  EVENTOS.forEach((e) => addEventListener(e, pide, { passive: true }));
  const reposo = () => setTimeout(pide, 5000);
  if (document.readyState === 'complete') reposo(); else window.addEventListener('load', reposo);
})();
