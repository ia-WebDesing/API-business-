/* Api 3D · lógica pura (sin three.js ni DOM, se puede probar con node).
   Aquí vive todo lo que decide CÓMO se mueve el robot; api3d.js solo lo dibuja.

   Convenciones (las mismas que usa api3d.js al aplicar los valores al esqueleto):
   - Ángulos en radianes. «I» e «D» son izquierda y derecha DE LA PANTALLA (I = -x, D = +x), no del robot.
   - cabPitch / torsoPitch positivos: inclinan hacia delante (la cara mira abajo).
   - cabYaw / torsoYaw / cuerpoYaw positivos: giran hacia la derecha de la pantalla.
   - cabRoll / torsoRoll / cuerpoRoll positivos: ladean hacia la derecha de la pantalla.
   - Brazo: adelante (levanta hacia delante), abre (separa del cuerpo; 90° = horizontal, 180° = vertical arriba),
     giro (torsión del brazo sobre su eje, cambia el plano en que dobla el codo), codo (flexión), puno e indice (0 abierto, 1 cerrado).
   - agacha: flexión de cadera en radianes; la rodilla dobla el doble y el pie se queda en el suelo.
   - flota: altura sobre el suelo en unidades del modelo. */

export const ESTADOS = Object.freeze(['reposo', 'saluda', 'escucha', 'piensa', 'habla', 'senala', 'celebra', 'duda', 'duerme',
  'atento', 'feliz', 'preocupado', 'niega', 'ansioso', 'pensativo', 'confundido', 'sorprendido', 'enamorado', 'medita', 'bosteza', 'idea', 'baila', 'aburrido', 'estira', 'mira']);
/* Los nombres de emoción del robot 2D (app/web/marca/robot-emociones.js) valen igual aquí: misma interfaz de estados. */
export const ALIAS_ESTADO = Object.freeze({
  neutral: 'reposo', escuchando: 'escucha', pensando: 'piensa', hablando: 'habla', alegre: 'feliz', negar: 'niega', meditando: 'medita',
  r_respirar: 'reposo', r_mirar: 'mira', r_estirar: 'estira', r_bostezar: 'bosteza', r_dormir: 'duerme', r_idea: 'idea', r_bailar: 'baila',
  r_meditar: 'medita', r_saludar: 'saluda', r_aburrido: 'aburrido',
});
export const LADOS = Object.freeze(['izquierda', 'derecha']);
/* Estados de una sola vez: pasado ese tiempo (segundos) vuelven solos a reposo, salvo que se pida «mantener». */
export const DURACION_UNICA = Object.freeze({ saluda: 2.8, celebra: 3.6, duda: 2.6, niega: 2.2, sorprendido: 1.8, bosteza: 3, idea: 2.8, baila: 5, estira: 2.8, mira: 3 });

const TAU = Math.PI * 2;
export const grados = (d) => (d * Math.PI) / 180;
export const limitar = (v, a, b) => (v < a ? a : v > b ? b : v);
const bache = (p) => Math.sin(Math.PI * limitar(p, 0, 1));   // 0 → 1 → 0 a lo largo de p ∈ [0, 1]
const g = grados;

/* ───────────── Estados: nombre, lado y duración ───────────── */

function normaliza(s) {
  return String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');   // «señala» = «senala»
}
const ALIAS_LADO = { izq: 'izquierda', izquierda: 'izquierda', left: 'izquierda', der: 'derecha', derecha: 'derecha', right: 'derecha' };

/* Acepta 'saluda', 'senala:izquierda' o ('senala', { lado: 'izquierda', mantener: true }). Devuelve null si el estado no existe. */
export function interpretaEstado(entrada, opciones = {}) {
  const [pedido, ladoTexto] = normaliza(entrada).split(':');
  const nombre = Object.hasOwn(ALIAS_ESTADO, pedido) ? ALIAS_ESTADO[pedido] : pedido;
  if (!ESTADOS.includes(nombre)) return null;
  const lado = ALIAS_LADO[normaliza(ladoTexto ?? opciones.lado)] || 'derecha';
  return { estado: nombre, lado, mantener: !!opciones.mantener };
}

/* Máquina de estados: solo guarda el estado, el lado y cuánto lleva en él. El movimiento lo calculan los muelles. */
export function crearMaquina(inicial = 'reposo') {
  let estado = ESTADOS.includes(inicial) ? inicial : 'reposo';
  let lado = 'derecha', t = 0, mantener = false;
  return {
    get estado() { return estado; },
    get lado() { return lado; },
    get t() { return t; },
    /* Cambiar a un estado desconocido no hace nada y devuelve false. Pedir el mismo estado lo reinicia (volver a saludar). */
    cambiar(entrada, opciones) {
      const e = interpretaEstado(entrada, opciones);
      if (!e) return false;
      estado = e.estado; lado = e.lado; mantener = e.mantener; t = 0;
      return true;
    },
    /* Avanza el reloj del estado. Devuelve true si un estado de una vez acaba de terminar y ha vuelto a reposo. */
    paso(dt) {
      t += dt;
      const dur = DURACION_UNICA[estado];
      if (dur && !mantener && t >= dur) { estado = 'reposo'; t = 0; return true; }
      return false;
    },
  };
}

/* ───────────── Muelles: transiciones suaves e interrumpibles ───────────── */

/* Cada valor del esqueleto sigue a su objetivo con un muelle amortiguado (w: rad/s, z: amortiguación; z < 1 rebota un poco).
   Cambiar el objetivo en mitad de un movimiento conserva posición y velocidad: nunca hay saltos. */
export function configMuelle(clave) {
  if (/^(cab|ojo)/.test(clave)) return clave.startsWith('ojo') ? { w: 32, z: 0.9 } : { w: 13, z: 0.72 };
  if (/_(puno|indice)$/.test(clave)) return { w: 24, z: 0.85 };
  if (/^[ID]_/.test(clave)) return { w: 12, z: 0.66 };
  if (clave === 'agacha' || clave === 'flota') return { w: 16, z: 0.55 };
  if (clave === 'brillo' || clave === 'orejas') return { w: 8, z: 1 };
  return { w: 10, z: 0.8 };
}

/* Un paso de muelle sobre m = { x, v }. Se subdivide en pasos de 1/240 s para que sea estable con cualquier dt. */
export function pasoMuelle(m, objetivo, dt, cfg) {
  let resto = limitar(dt, 0, 0.1);
  const h = 1 / 240;
  while (resto > 1e-9) {
    const d = Math.min(h, resto);
    m.v += (cfg.w * cfg.w * (objetivo - m.x) - 2 * cfg.z * cfg.w * m.v) * d;
    m.x += m.v * d;
    resto -= d;
  }
}

export function crearMuelles(inicial) {
  const m = {}, valores = {};
  for (const k of Object.keys(inicial)) { m[k] = { x: inicial[k], v: 0 }; valores[k] = inicial[k]; }
  return {
    valores,
    paso(objetivo, dt) { for (const k in m) { pasoMuelle(m[k], objetivo[k] ?? m[k].x, dt, configMuelle(k)); valores[k] = m[k].x; } return valores; },
    fijar(objetivo) { for (const k in m) { if (k in objetivo) { m[k].x = objetivo[k]; m[k].v = 0; valores[k] = objetivo[k]; } } return valores; },
  };
}

/* ───────────── Poses ───────────── */

export const NEUTRA = Object.freeze({
  flota: 0.03, agacha: 0, paso: 0, resp: 0,
  cuerpoYaw: 0, cuerpoRoll: 0, cuerpoPitch: 0,
  torsoPitch: 0, torsoYaw: 0, torsoRoll: 0,
  cabYaw: 0, cabPitch: 0, cabRoll: 0, ojoX: 0, ojoY: 0,
  I_adelante: 0.04, I_abre: 0.16, I_giro: 0, I_codo: 0.22, I_puno: 0.3, I_indice: 0.3,
  D_adelante: 0.04, D_abre: 0.16, D_giro: 0, D_codo: 0.22, D_puno: 0.3, D_indice: 0.3,
  brillo: 1, orejas: 0.3,
});

const brazo = (p, v) => { const o = {}; for (const k in v) o[`${p}_${k}`] = v[k]; return o; };
const prefijo = (lado) => (lado === 'izquierda' ? 'I' : 'D');
const signoLado = (lado) => (lado === 'izquierda' ? -1 : 1);

/* Brazo que saluda (levantado y abierto) y brazo que señala (extendido, con el índice fuera); calibrados con el esqueleto real. */
const BRAZO_SALUDA = { adelante: g(33), abre: g(101), giro: g(96), codo: g(67), puno: 0, indice: 0 };
const BRAZO_SENALA = { adelante: g(64), abre: g(51), giro: g(69), codo: g(42), puno: 1, indice: 0 };
const BRAZO_BARBILLA = { adelante: g(46), abre: g(-11), giro: g(-45), codo: g(69), puno: 0.8, indice: 0.1 };
const BRAZO_APOYO = { adelante: g(36), abre: g(-11), giro: g(-69), codo: g(56), puno: 0.7, indice: 0.7 };   // el otro brazo, cruzado bajo el codo
const BRAZO_ARRIBA = { adelante: g(11), abre: g(137), giro: g(86), codo: g(34), puno: 0, indice: 0 };
const BRAZO_DUDA = { adelante: g(28), abre: g(31), giro: g(9), codo: g(59), puno: 0, indice: 0 };
const ambos = (v) => ({ ...brazo('I', v), ...brazo('D', v) });

/* Pose que se mantiene en cada estado (lo que se vería con movimiento reducido). */
export const POSES = {
  reposo: () => ({}),
  saluda: (lado) => {
    const p = prefijo(lado), s = signoLado(lado);
    return { ...brazo(p, BRAZO_SALUDA), cabRoll: 0.1 * s, cabYaw: 0.12 * s, torsoRoll: 0.04 * s, orejas: 0.6 };
  },
  escucha: () => ({
    cabRoll: 0.18, cabPitch: 0.06, torsoPitch: 0.08, orejas: 1,
    ...brazo('I', { adelante: g(18), abre: g(22), codo: g(35) }), ...brazo('D', { adelante: g(18), abre: g(22), codo: g(35) }),
  }),
  piensa: () => ({
    cabPitch: -0.1, cabYaw: -0.2, cabRoll: -0.12, torsoYaw: -0.08, cuerpoRoll: 0.03,
    ...brazo('D', BRAZO_BARBILLA), ...brazo('I', BRAZO_APOYO),
  }),
  habla: () => ({ cabPitch: -0.02, orejas: 0.5, ...brazo('I', { adelante: g(35), abre: g(25), codo: g(70), puno: 0.1, indice: 0.1 }), ...brazo('D', { adelante: g(35), abre: g(25), codo: g(70), puno: 0.1, indice: 0.1 }) }),
  senala: (lado) => {
    const p = prefijo(lado), s = signoLado(lado);
    return { ...brazo(p, BRAZO_SENALA), cuerpoYaw: 0.2 * s, torsoYaw: 0.14 * s, cabYaw: 0.4 * s, cabPitch: 0.03, torsoRoll: -0.03 * s };
  },
  celebra: () => ({
    cabPitch: -0.12, torsoPitch: -0.06, orejas: 1,
    ...brazo('I', BRAZO_ARRIBA), ...brazo('D', BRAZO_ARRIBA),
  }),
  duda: () => ({
    cabRoll: -0.2, cabPitch: 0.04, torsoPitch: -0.04, torsoRoll: -0.05,
    ...brazo('I', BRAZO_DUDA), ...brazo('D', BRAZO_DUDA),
  }),
  duerme: () => ({
    flota: 0, agacha: 0.12, cabPitch: 0.42, torsoPitch: 0.14, brillo: 0.35, orejas: 0,
    ...brazo('I', { adelante: 0.1, abre: 0.05, codo: 0.1, puno: 0.4, indice: 0.4 }), ...brazo('D', { adelante: 0.1, abre: 0.05, codo: 0.1, puno: 0.4, indice: 0.4 }),
  }),
  atento: () => ({ cabPitch: 0.03, torsoPitch: 0.06, orejas: 0.8 }),
  feliz: () => ({ cabRoll: 0.1, cabPitch: -0.06, torsoPitch: -0.04, orejas: 0.8, ...ambos({ adelante: g(14), abre: g(30), codo: g(32), puno: 0.1, indice: 0.1 }) }),
  preocupado: () => ({ cabPitch: 0.22, cabRoll: 0.12, torsoPitch: 0.09, brillo: 0.85, orejas: 0.1, ...ambos({ adelante: g(32), abre: g(-6), codo: g(62), puno: 0.7, indice: 0.7 }) }),
  niega: () => ({ cabPitch: 0.08, torsoPitch: 0.03 }),
  ansioso: () => ({ cabPitch: 0.1, torsoPitch: 0.07, orejas: 1.2, ...ambos({ ...BRAZO_DUDA, puno: 1, indice: 1 }) }),
  pensativo: () => ({ cabPitch: 0.17, cabYaw: 0.2, cabRoll: 0.1, ...brazo('D', BRAZO_BARBILLA), ...brazo('I', BRAZO_APOYO) }),
  confundido: () => ({ cabRoll: 0.28, torsoRoll: 0.05, ...brazo('D', BRAZO_DUDA) }),
  sorprendido: () => ({ cabPitch: -0.1, torsoPitch: -0.07, flota: 0.1, orejas: 1.3, ...ambos({ adelante: g(30), abre: g(62), giro: g(40), codo: g(60), puno: 0, indice: 0 }) }),
  enamorado: () => ({ cabRoll: 0.22, torsoRoll: 0.05, orejas: 0.9, ...ambos({ adelante: g(42), abre: g(-9), giro: g(-40), codo: g(80), puno: 0.4, indice: 0.4 }) }),
  medita: () => ({ flota: 0.22, cabPitch: 0.1, brillo: 0.8, ...ambos({ adelante: g(30), abre: g(22), codo: g(66), puno: 0.5, indice: 0 }) }),
  bosteza: () => ({ cabPitch: -0.3, torsoPitch: -0.12, brillo: 0.85, ...ambos({ adelante: g(12), abre: g(112), giro: g(80), codo: g(62), puno: 0.6, indice: 0.6 }) }),
  idea: () => ({ cabPitch: -0.1, cabRoll: 0.08, orejas: 1.2, ...brazo('D', { ...BRAZO_SALUDA, puno: 1, indice: 0 }) }),
  baila: () => ({ cabPitch: -0.04, orejas: 1, ...ambos({ adelante: g(30), abre: g(50), giro: g(40), codo: g(60), puno: 0.2, indice: 0.2 }) }),
  aburrido: () => ({ cabPitch: 0.2, cabRoll: 0.16, torsoPitch: 0.1, brillo: 0.75, orejas: 0 }),
  estira: () => ({ cabPitch: -0.16, torsoPitch: -0.11, flota: 0.06, ...ambos({ adelante: g(8), abre: g(92), giro: g(60), codo: g(12), puno: 0, indice: 0 }) }),
  mira: () => ({ orejas: 0.6 }),
};

/* Energía de la voz (0..1): sílabas a golpes con pausas, sin sonido real. Sirve para acompasar cabeza, manos y ojos mientras «habla». */
export function energiaHabla(t) {
  const silaba = Math.max(0, Math.sin(TAU * 3.3 * t)) ** 0.7;
  const frase = 0.55 + 0.45 * Math.sin(TAU * 0.7 * t + 1);
  const pausa = Math.sin(TAU * 0.23 * t) > -0.75 ? 1 : 0.15;
  return limitar(silaba * frase * pausa, 0, 1);
}

/* Movimiento propio de cada estado (se suma a la pose; entra con una rampa de 0,35 s). */
const OSCILA = {
  saluda: (lado, t, r) => {
    const p = prefijo(lado), s = signoLado(lado), onda = Math.sin(TAU * 2.6 * t);
    return { [`${p}_codo`]: g(26) * onda * r, [`${p}_abre`]: g(5) * Math.sin(TAU * 2.6 * t + 1) * r, cabRoll: 0.05 * s * Math.sin(TAU * 1.3 * t) * r };
  },
  escucha: (lado, t, r) => ({ orejas: 0.25 * Math.sin(TAU * 1.1 * t) * r, cabRoll: 0.03 * Math.sin(TAU * 0.5 * t) * r }),
  piensa: (lado, t, r) => ({ D_indice: 0.4 * Math.sin(TAU * 1.4 * t) * r, cabRoll: 0.04 * Math.sin(TAU * 0.3 * t) * r, torsoYaw: 0.04 * Math.sin(TAU * 0.22 * t) * r }),
  habla: (lado, t, r, en) => {
    /* en = volumen real del audio (0..1) si quien usa el robot lo da con energia(); si no, sílabas simuladas */
    const e = en == null ? energiaHabla(t) : en, e2 = en == null ? energiaHabla(t + 0.37) : Math.min(1, en * 0.8 + 0.2 * Math.abs(Math.sin(TAU * 2.3 * t))), lento = Math.sin(TAU * 0.9 * t), lento2 = Math.sin(TAU * 1.3 * t + 2);
    return {
      cabPitch: 0.07 * e * r, cabYaw: 0.06 * lento * r, cabRoll: 0.04 * lento2 * r, torsoPitch: 0.03 * e * r,
      D_adelante: g(18) * e * r, D_codo: g(26) * e2 * r, D_abre: g(8) * lento * r,
      I_adelante: g(14) * e2 * r, I_codo: g(24) * e * r, I_abre: g(8) * lento2 * r,
      paso: 0.05 * lento * r, orejas: 0.5 * e * r,
    };
  },
  senala: (lado, t, r) => {
    const p = prefijo(lado);
    return { [`${p}_abre`]: g(3) * Math.sin(TAU * 1.8 * t) * r, [`${p}_adelante`]: g(2) * Math.sin(TAU * 1.8 * t + 1) * r };
  },
  celebra: (lado, t, r) => {
    // Cuatro saltitos: se agacha antes de cada uno (muelle) y se estira en el aire
    const ciclo = (t * 1.5) % 1, salto = bache(ciclo);
    const agacha = ciclo < 0.2 ? 0.3 * (ciclo / 0.2) : ciclo > 0.8 ? 0.18 * ((ciclo - 0.8) / 0.2) : 0;
    const onda = Math.sin(TAU * 3.6 * t);
    return {
      flota: 0.34 * salto * r, agacha: agacha * r - 0.1 * salto * r,
      I_abre: g(14) * onda * r, D_abre: -g(14) * onda * r, I_codo: g(18) * Math.sin(TAU * 3.6 * t + 1) * r, D_codo: g(18) * Math.sin(TAU * 3.6 * t + 2) * r,
      cabRoll: 0.07 * Math.sin(TAU * 1.5 * t) * r, cuerpoRoll: 0.05 * Math.sin(TAU * 1.5 * t + 1) * r,
    };
  },
  duda: (lado, t, r) => {
    // Menea la cabeza («no sé») con un decaimiento suave
    const decae = Math.exp(-t * 0.5);
    return { cabYaw: 0.22 * decae * Math.sin(TAU * 1.5 * t) * r, torsoYaw: 0.05 * decae * Math.sin(TAU * 1.5 * t - 0.5) * r, I_codo: g(10) * Math.sin(TAU * 1.5 * t) * r, D_codo: g(10) * Math.sin(TAU * 1.5 * t + 3) * r };
  },
  duerme: (lado, t, r) => ({ cabPitch: 0.025 * Math.sin(TAU * 0.2 * t) * r }),
  atento: (lado, t, r) => ({ cabRoll: 0.03 * Math.sin(TAU * 0.4 * t) * r }),
  feliz: (lado, t, r) => ({ flota: 0.05 * Math.abs(Math.sin(TAU * 0.9 * t)) * r, cabRoll: 0.07 * Math.sin(TAU * 0.9 * t) * r }),
  preocupado: (lado, t, r) => ({ cabYaw: 0.07 * Math.sin(TAU * 0.5 * t) * r, torsoRoll: 0.02 * Math.sin(TAU * 0.35 * t) * r }),
  niega: (lado, t, r) => ({ cabYaw: 0.38 * Math.exp(-t * 0.6) * Math.sin(TAU * 1.8 * t) * r }),
  ansioso: (lado, t, r) => ({ cabYaw: 0.05 * Math.sin(TAU * 7 * t) * r, cuerpoRoll: 0.02 * Math.sin(TAU * 9 * t) * r, I_codo: g(7) * Math.sin(TAU * 6 * t) * r, D_codo: g(7) * Math.sin(TAU * 6 * t + 2) * r }),
  pensativo: (lado, t, r) => ({ cabRoll: 0.05 * Math.sin(TAU * 0.2 * t) * r, D_indice: 0.3 * Math.sin(TAU * 0.8 * t) * r }),
  confundido: (lado, t, r) => ({ cabRoll: -0.22 * (1 - Math.cos(TAU * 0.55 * t)) * r, cabYaw: 0.1 * Math.sin(TAU * 0.4 * t) * r }),
  sorprendido: (lado, t, r) => ({ flota: 0.16 * bache(t / 0.6) * r }),
  enamorado: (lado, t, r) => ({ cuerpoRoll: 0.08 * Math.sin(TAU * 0.45 * t) * r, cabRoll: 0.05 * Math.sin(TAU * 0.45 * t + 1) * r, flota: 0.04 * Math.sin(TAU * 0.9 * t) * r }),
  medita: (lado, t, r) => ({ flota: 0.05 * Math.sin(TAU * 0.22 * t) * r }),
  bosteza: (lado, t, r) => ({ cabPitch: -0.12 * bache(t / 3) * r, torsoPitch: -0.05 * bache(t / 3) * r }),
  idea: (lado, t, r) => ({ flota: 0.2 * bache(t / 0.7) * r, D_indice: 0, cabRoll: 0.04 * Math.sin(TAU * 1.2 * t) * r }),
  baila: (lado, t, r) => {
    const s = Math.sin(TAU * 1.1 * t);
    return { cuerpoRoll: 0.14 * s * r, cabRoll: -0.12 * s * r, cuerpoYaw: 0.15 * Math.sin(TAU * 0.55 * t) * r, flota: 0.09 * Math.abs(s) * r, paso: 0.3 * s * r, I_abre: g(30) * s * r, D_abre: -g(30) * s * r };
  },
  aburrido: (lado, t, r) => ({ cabRoll: 0.04 * Math.sin(TAU * 0.15 * t) * r }),
  estira: (lado, t, r) => ({ I_abre: g(14) * bache(t / 2.8) * r, D_abre: g(14) * bache(t / 2.8) * r, flota: 0.05 * bache(t / 2.8) * r }),
  mira: (lado, t, r) => { const s = Math.sin(TAU * 0.5 * t); return { cabYaw: 0.5 * s * r, torsoYaw: 0.1 * s * r, ojoX: 0.7 * s * r }; },
};

/* Vida en cualquier estado: respiración, flotación y micromovimientos de cabeza con frecuencias que no coinciden (nunca se repite del todo). */
export function vida(reloj, estado = 'reposo') {
  const dormido = estado === 'duerme';
  const resp = Math.sin(TAU * reloj / (dormido ? 5.2 : 3.8));
  return {
    resp: resp * (dormido ? 1.7 : 1),
    flota: (dormido ? 0.012 : 0.03) * Math.sin(TAU * reloj / 3.1),
    cabYaw: 0.05 * Math.sin(TAU * 0.23 * reloj) + 0.03 * Math.sin(TAU * 0.41 * reloj + 1.3),
    cabPitch: 0.025 * Math.sin(TAU * 0.31 * reloj + 0.6) + 0.02 * Math.sin(TAU * 0.53 * reloj),
    cabRoll: 0.02 * Math.sin(TAU * 0.19 * reloj + 2),
    cuerpoRoll: 0.012 * Math.sin(TAU * 0.27 * reloj),
  };
}

/* ───────────── Gestos espontáneos (solo en reposo) ───────────── */

const GESTOS = { miraLado: 2.2, ladea: 1.8, estira: 2.6, saludito: 1.9, brinco: 1.1 };

export function crearGestos(rand = Math.random) {
  let espera = 3 + rand() * 5, actual = null;
  const nombres = Object.keys(GESTOS);
  const info = () => (actual ? { nombre: actual.nombre, p: limitar(actual.t / actual.dur, 0, 1), signo: actual.signo } : null);
  return {
    /* permitido = true solo en reposo. Al salir de reposo el gesto se corta (los muelles lo suavizan). */
    paso(dt, permitido) {
      if (!permitido) { actual = null; espera = Math.max(espera, 2.5); return null; }
      if (actual) {
        actual.t += dt;
        if (actual.t >= actual.dur) { actual = null; espera = 3.5 + rand() * 5.5; }
      } else {
        espera -= dt;
        if (espera <= 0) {
          const nombre = nombres[Math.floor(rand() * nombres.length) % nombres.length];
          actual = { nombre, dur: GESTOS[nombre], t: 0, signo: rand() < 0.5 ? -1 : 1 };
        }
      }
      return info();
    },
    forzar(nombre, signo = 1) { if (GESTOS[nombre]) actual = { nombre, dur: GESTOS[nombre], t: 0, signo }; },
  };
}

/* Cuánto se suma a la pose por un gesto. Es proporcional a bache(p): entra y sale sin saltos. */
export function ofsetGesto(gesto) {
  if (!gesto) return {};
  const { nombre, p, signo } = gesto, b = bache(p);
  switch (nombre) {
    case 'miraLado': return { cabYaw: 0.45 * signo * b, ojoX: 0.6 * signo * b, torsoYaw: 0.08 * signo * b };
    case 'ladea': return { cabRoll: 0.22 * signo * b, cabPitch: -0.05 * b };
    case 'estira': return { I_abre: g(50) * b, D_abre: g(50) * b, torsoPitch: -0.1 * b, cabPitch: -0.15 * b, flota: 0.03 * b };
    case 'saludito': {
      const o = {};
      for (const k in BRAZO_SALUDA) o[`D_${k}`] = (BRAZO_SALUDA[k] - NEUTRA[`D_${k}`]) * b;
      o.D_codo += g(24) * Math.sin(TAU * 3 * p) * b;
      return o;
    }
    case 'brinco': return { agacha: p < 0.25 ? 0.22 * (p / 0.25) : 0, flota: 0.24 * bache((p - 0.25) / 0.75) * (p > 0.25 ? 1 : 0) };
    default: return {};
  }
}

/* ───────────── Parpadeo ───────────── */

/* Devuelve una función paso(dt, cerrado) → apertura de los ojos (0 cerrados … 1 abiertos).
   Parpadea cada 2,5–6 s (a veces doble); con cerrado = true los cierra del todo, con suavidad. */
export function crearParpadeo(rand = Math.random) {
  let espera = 1.5 + rand() * 3, bt = -1, doble = false, suave = 1;
  const cierre = 0.06, mantiene = 0.03, apertura = 0.11;
  return {
    paso(dt, cerrado = false) {
      suave += ((cerrado ? 0 : 1) - suave) * Math.min(1, dt * 12);
      if (bt < 0) {
        espera -= dt;
        if (espera <= 0 && !cerrado) { bt = 0; doble = rand() < 0.18; }
      } else {
        bt += dt;
        if (bt >= cierre + mantiene + apertura) {
          bt = -1;
          espera = doble ? 0.12 : 2.5 + rand() * 3.5;
        }
      }
      let b = 1;
      if (bt >= 0) b = bt < cierre ? 1 - bt / cierre : bt < cierre + mantiene ? 0 : (bt - cierre - mantiene) / apertura;
      return limitar(Math.min(suave, b), 0, 1);
    },
  };
}

/* ───────────── Visor: qué cara se dibuja y hacia dónde se lee ───────────── */

/* Caras calcadas del robot 2D, en su mismo visor de 100×45: ojos [x, y, ancho, alto], aros [cx, cy, radio, pupila] y trazos [camino, grosor]. */
export const CARAS = Object.freeze({
  atento: { ojos: [[25, 8, 16, 28], [59, 8, 16, 28]] },
  preocupado: { tono: 'ambar', ojos: [[27, 16, 12, 18], [61, 16, 12, 18]], trazos: [['M23 12 L41 4', 3], ['M77 12 L59 4', 3]] },
  ansioso: { tono: 'ambar', aros: [[32, 25, 11, 2.4], [68, 25, 11, 2.4]], trazos: [['M21 11 L28 6 L34 10 L42 3', 3], ['M79 11 L72 6 L66 10 L58 3', 3]] },
  pensativo: { ojos: [[33, 19, 13, 14], [67, 19, 13, 14]], trazos: [['M28 16 H48', 3], ['M62 11 Q72 4 82 9', 3]] },
  confundido: { aros: [[32, 25, 12, 3.4]], ojos: [[61, 23, 12, 9]], trazos: [['M22 7 H42', 3], ['M60 17 L77 6', 3]] },
  sorprendido: { aros: [[33, 22, 10, 3.2], [67, 22, 10, 3.2]] },
  enamorado: { tono: 'rosa', rellenos: ['M33 32.5 C18 22.2 20.3 10.7 28.4 10.7 C31.9 10.7 33 14 33 14 C33 14 34.1 10.7 37.6 10.7 C45.7 10.7 48 22.2 33 32.5Z', 'M67 32.5 C52 22.2 54.3 10.7 62.4 10.7 C65.9 10.7 67 14 67 14 C67 14 68.1 10.7 71.6 10.7 C79.7 10.7 82 22.2 67 32.5Z'] },
  medita: { trazos: [['M23 19 Q33 31 43 19', 5], ['M57 19 Q67 31 77 19', 5]] },
  bosteza: { trazos: [['M23 13 L40 22 L23 31', 5], ['M77 13 L60 22 L77 31', 5]] },
  idea: { ojos: [[27, 7, 14, 24], [59, 7, 14, 24]] },
  aburrido: { ojos: [[27, 23, 13, 10], [60, 23, 13, 10]], trazos: [['M24 22 H42', 3], ['M58 22 H76', 3]] },
});
export const TONOS = Object.freeze({ azul: ['#8fd0ff', '#3d8dff'], ambar: ['#ffd27a', '#ffa000'], rosa: ['#ff9ac1', '#ff3d86'] });

/* Hologramas junto a la cabeza (los mismos símbolos del 2D): caja [ancho, alto], trazos y rellenos. */
export const HOLOS = Object.freeze({
  nube: { caja: [40, 16], rellenos: ['M3 8 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0Z', 'M14 5 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0Z', 'M26 6 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0Z'] },
  ondas: { caja: [30, 40], trazos: ['M4 8 Q12 20 4 32', 'M12 4 Q24 20 12 36', 'M20 1 Q34 20 20 39'] },
  chispas: { caja: [34, 34], rellenos: ['M24 0 L25.6 6.4 L32 8 L25.6 9.6 L24 16 L22.4 9.6 L16 8 L22.4 6.4Z', 'M8 16 L9.6 22.4 L16 24 L9.6 25.6 L8 32 L6.4 25.6 L0 24 L6.4 22.4Z'] },
  sudor: { caja: [12, 18], rellenos: ['M6 0 C6 0 0 8 0 12 a6 6 0 0 0 12 0 C12 8 6 0 6 0z'] },
  exclam: { caja: [14, 36], rellenos: ['M2 0 H12 L10 24 H4Z', 'M3 31 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0Z'] },
  interr: { caja: [20, 30], trazos: ['M4 9 C4 0 17 0 17 8 C17 14 10 13 10 20'], rellenos: ['M7.6 26.5 a2.4 2.4 0 1 0 4.8 0 a2.4 2.4 0 1 0 -4.8 0Z'] },
  orbita: { caja: [44, 30], trazos: ['M3 15 a19 9 0 1 0 38 0 a19 9 0 1 0 -38 0Z'], rellenos: ['M3 11 l4 -2 4 2 v5 l-4 2 -4 -2z', 'M31 4 l4 -2 4 2 v5 l-4 2 -4 -2z'] },
  corazones: { caja: [34, 34], rellenos: ['M24 18 C16 12 16 4 21 4 C23 4 24 6 24 6 C24 6 25 4 27 4 C32 4 32 12 24 18Z', 'M9 32 C3 27 3 21 7 21 C8 21 9 23 9 23 C9 23 10 21 11 21 C15 21 15 27 9 32Z'] },
  zzz: { caja: [34, 34], trazos: ['M14 14 h10 l-10 11 h10', 'M24 2 h8 l-8 9 h8', 'M2 25 h7 l-7 8 h7'] },
  notas: { caja: [36, 30], trazos: ['M14 22 V6 q9 1 8 9', 'M32 18 V3 h-6'], rellenos: ['M6 22 a4 3 0 1 0 8 0 a4 3 0 1 0 -8 0Z', 'M24 18 a4 3 0 1 0 8 0 a4 3 0 1 0 -8 0Z'] },
  bombilla: { caja: [40, 52], trazos: ['M20 6 a14 14 0 0 1 8 25.5 v5.5 h-16 v-5.5 a14 14 0 0 1 8 -25.5z', 'M13 41 h14 M15 46 h10 M17 50 h6', 'M5 6 l-3 -2 M35 6 l3 -2 M3 20 h-3 M37 20 h3'] },
  aura: { caja: [44, 44], trazos: ['M2 22 a20 20 0 1 0 40 0 a20 20 0 1 0 -40 0Z', 'M9 22 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0Z'] },
});
const HOLO_DE_ESTADO = { escucha: 'ondas', piensa: 'nube', feliz: 'chispas', celebra: 'chispas', preocupado: 'sudor', ansioso: 'exclam', pensativo: 'orbita', confundido: 'interr', sorprendido: 'exclam', enamorado: 'corazones', medita: 'aura', duerme: 'zzz', idea: 'bombilla', baila: 'notas' };
export const holoDeEstado = (estado) => HOLO_DE_ESTADO[estado] || '';

export const MODOS_CARA = Object.freeze(['ojos', 'feliz', 'puntos', 'dormido', 'duda', 'texto', ...Object.keys(CARAS)]);
const CARA_DE_ESTADO = {
  reposo: 'ojos', saluda: 'feliz', escucha: 'ojos', piensa: 'puntos', habla: 'ojos', senala: 'ojos', celebra: 'feliz', duda: 'duda', duerme: 'dormido',
  atento: 'atento', feliz: 'feliz', preocupado: 'preocupado', niega: 'preocupado', ansioso: 'ansioso', pensativo: 'pensativo', confundido: 'confundido',
  sorprendido: 'sorprendido', enamorado: 'enamorado', medita: 'medita', bosteza: 'bosteza', idea: 'idea', baila: 'feliz', aburrido: 'aburrido', estira: 'medita', mira: 'ojos',
};

/* Un texto fijado con texto() manda sobre el estado. «^ ^» se dibuja como ojos felices en vez de dos acentos. */
export function caraParaEstado(estado, textoForzado) {
  const texto = String(textoForzado ?? '').trim();
  if (texto === '^ ^' || texto === '^_^') return { modo: 'feliz', texto: '' };
  if (texto) return { modo: 'texto', texto: texto.slice(0, 12) };
  return { modo: CARA_DE_ESTADO[estado] || 'ojos', texto: '' };
}

const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norma = (a) => Math.hypot(a[0], a[1], a[2]) || 1;

/* Decide si el texto del visor se lee del derecho desde la cámara. Se pasan, en coordenadas de mundo, los ejes del visor
   (derecha = hacia donde crece el texto, arriba = hacia la parte alta de las letras) y el vector del visor a la cámara.
   - La cara del texto es (derecha × arriba). Si apunta hacia la cámara, se lee bien.
   - Si apunta de espaldas (robot de espaldas o de canto), el texto se vería ESPEJADO: se oculta, nunca se enseña al revés.
   - Si algún padre del visor llevara una escala negativa (un espejo), derecha × arriba cambia de signo y también se oculta. */
export function orientacionTexto(ejes, haciaCamara, umbral = 0.08) {
  const n = cruz(ejes.derecha, ejes.arriba);
  const cos = punto(n, haciaCamara) / (norma(n) * norma(haciaCamara));
  return { visible: cos > umbral, cos };
}

/* ───────────── Mirada ───────────── */

/* Convierte la posición del puntero respecto al centro del robot (dx, dy en píxeles, y = hacia abajo) en x, y de −1 a 1. */
export function miradaDesde(dx, dy, ancho, alto) {
  return { x: limitar(dx / (Math.max(ancho, 1) * 1.5), -1, 1), y: limitar(dy / (Math.max(alto, 1) * 1.5), -1, 1) };
}
const PESO_MIRADA = { reposo: 1, saluda: 0.8, escucha: 1, piensa: 0.4, habla: 0.7, senala: 0.25, celebra: 0.3, duda: 0.4, duerme: 0,
  atento: 1, feliz: 0.8, preocupado: 0.5, niega: 0.2, ansioso: 0.6, pensativo: 0.3, confundido: 0.5, sorprendido: 0.5, enamorado: 0.6, medita: 0, bosteza: 0.2, idea: 0.5, baila: 0.2, aburrido: 0.3, estira: 0.2, mira: 0 };

/* Limita las articulaciones para que la cara siempre quede de frente a la cámara (el visor nunca queda de lado ni boca abajo). */
export function limitarJuntas(o) {
  const lim = { cabPitch: [-0.5, 0.5], cabYaw: [-0.9, 0.9], cabRoll: [-0.45, 0.45], torsoPitch: [-0.35, 0.35], torsoYaw: [-0.6, 0.6], torsoRoll: [-0.3, 0.3], cuerpoYaw: [-0.5, 0.5], agacha: [-0.1, 0.9], ojoX: [-1, 1], ojoY: [-1, 1], brillo: [0, 1], orejas: [0, 1.5] };
  for (const k in lim) if (k in o) o[k] = limitar(o[k], lim[k][0], lim[k][1]);
  // El giro total de la cara (cuerpo + torso + cabeza) no pasa de 1 rad (57°): más y el visor se vería de canto
  const giro = o.cuerpoYaw + o.torsoYaw + o.cabYaw;
  if (Math.abs(giro) > 1) { const f = 1 / Math.abs(giro); o.cuerpoYaw *= f; o.torsoYaw *= f; o.cabYaw *= f; }
  return o;
}

const sumar = (o, extra) => { if (extra) for (const k in extra) o[k] = (o[k] ?? 0) + extra[k]; };

/* Objetivo de cada articulación en este instante: pose del estado + su movimiento + vida + gesto + mirada. */
export function calcularObjetivo({ estado, lado, t, reloj, mirada, gesto, reducido, energia = null }) {
  const o = { ...NEUTRA, ...POSES[estado](lado) };
  if (reducido) return limitarJuntas(o);   // pose fija: nada de oscilaciones, vida ni mirada
  sumar(o, OSCILA[estado]?.(lado, t, Math.min(1, t / 0.35), energia));
  sumar(o, vida(reloj, estado));
  sumar(o, ofsetGesto(gesto));
  const peso = PESO_MIRADA[estado] ?? 0;
  if (mirada) {
    o.cabYaw += mirada.x * 0.5 * peso; o.cabPitch += mirada.y * 0.28 * peso;
    o.torsoYaw += mirada.x * 0.16 * peso; o.cuerpoYaw += mirada.x * 0.07 * peso;
    o.ojoX += mirada.x; o.ojoY += mirada.y;
  }
  return limitarJuntas(o);
}

/* ───────────── Cerebro: junta todo lo anterior ───────────── */

/* paso(dt) devuelve { valores, cara }: valores de cada articulación (ya suavizados) y lo que hay que dibujar en el visor.
   Con reducido = true no hay vida, gestos, parpadeo ni mirada: cada cambio coloca la pose directamente. */
export function crearCerebro({ rand = Math.random, reducido = false } = {}) {
  const maquina = crearMaquina('reposo');
  const gestos = crearGestos(rand), parpadeo = crearParpadeo(rand), muelles = crearMuelles(NEUTRA);
  let reloj = 0, textoForzado = '', textoReposo = '', mirada = null, ultimaCara = null, energiaExt = null;

  function objetivo(gesto) {
    return calcularObjetivo({ estado: maquina.estado, lado: maquina.lado, t: maquina.t, reloj, mirada, gesto, reducido, energia: energiaExt });
  }
  function cara(valores, abierto) {
    const estado = maquina.estado;
    const pulso = reducido ? 0 : estado === 'habla' ? (energiaExt ?? energiaHabla(maquina.t)) : estado === 'escucha' ? 0.5 + 0.5 * Math.sin(TAU * 1.1 * reloj) : 0;
    return { ...caraParaEstado(estado, textoForzado || (estado === 'reposo' ? textoReposo : '')), holo: holoDeEstado(estado), abierto, ox: valores.ojoX, oy: valores.ojoY, pulso, brillo: valores.brillo, t: reloj };
  }
  const api = {
    /* Volumen real de la voz (0..1) mientras habla; null vuelve a las sílabas simuladas */
    energia(v) { energiaExt = v == null ? null : limitar(Number(v) || 0, 0, 1); },
    get estadoActual() { return maquina.estado; },
    get lado() { return maquina.lado; },
    get textoForzado() { return textoForzado; },
    estado(entrada, opciones) {
      const ok = maquina.cambiar(entrada, opciones);
      if (ok && reducido) api.paso(0);
      return ok;
    },
    texto(t) { textoForzado = t == null ? '' : String(t); return caraParaEstado(maquina.estado, textoForzado); },
    /* Texto que se ve solo en reposo («IA»): en cualquier otro estado mandan los ojos y no tapa la expresión. */
    textoReposo(t) { textoReposo = t == null ? '' : String(t); },
    /* x, y de −1 a 1 (ver miradaDesde); sin argumentos o con null vuelve a mirar al frente */
    mirar(x, y) { mirada = x == null ? null : { x: limitar(x, -1, 1), y: limitar(y ?? 0, -1, 1) }; },
    paso(dt) {
      if (reducido) {
        maquina.paso(dt);
        const valores = muelles.fijar(objetivo(null));
        ultimaCara = cara(valores, 1);
        return { valores, cara: ultimaCara };
      }
      dt = limitar(dt, 0, 0.1);
      reloj += dt;
      maquina.paso(dt);
      const gesto = gestos.paso(dt, maquina.estado === 'reposo');
      const valores = muelles.paso(objetivo(gesto), dt);
      ultimaCara = cara(valores, parpadeo.paso(dt, maquina.estado === 'duerme'));
      return { valores, cara: ultimaCara };
    },
    /* Coloca la pose del estado actual sin transición (arranque y movimiento reducido) */
    colocar() { muelles.fijar(objetivo(null)); },
    _gestos: gestos,
  };
  api.colocar();
  return api;
}
