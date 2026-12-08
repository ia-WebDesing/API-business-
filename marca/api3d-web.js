// Api en 3D en la web: UN solo robot vivo que salta al sitio que se está mirando; en los demás huecos queda su foto de frente.
// Se carga cuando la página ya está pintada. Con ahorro de datos, 2G o sin WebGL se queda el robot 2D de siempre.
(function () {
  const red = navigator.connection;
  if (red && (red.saveData || /(^|-)2g$/.test(red.effectiveType || ''))) return;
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

  const luego = () => (window.requestIdleCallback || setTimeout)(() => arranca().catch(() => {}), { timeout: 3000 });
  if (document.readyState === 'complete') luego(); else window.addEventListener('load', luego);
})();
