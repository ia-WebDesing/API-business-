/* Api 3D · reparto de la malla única del modelo en piezas articuladas (sin three.js ni DOM: se puede probar con node).
   Coordenadas del modelo: 1,0 de alto (y de −0,5 a 0,5), el robot mira a +z, «I» = izquierda de la pantalla (−x), «D» = +x.
   Cada triángulo se asigna a UNA pieza según dónde cae su centro; las piezas comparten los vértices del modelo (solo cambian los índices). */

/* Puntos de giro en coordenadas absolutas del modelo (medidos sobre la malla con una rejilla de 0,05) */
export const PIVOTES = Object.freeze({
  cuerpo: [0, -0.335, 0],          // centro de la pelvis
  torso: [0, -0.31, 0],            // cintura
  cuello: [0, -0.05, 0],           // base del cuello
  cabeza: [0, -0.025, 0],          // cuello arriba: la cabeza gira aquí
  hombroX: 0.185, hombroY: -0.085,
  codoX: 0.225, codoY: -0.16,
  manoX: 0.25, manoY: -0.28,
  caderaX: 0.1, caderaY: -0.35,
  tobilloX: 0.1, tobilloY: -0.44,
});
/* Hacia fuera, el brazo se inclina así en el modelo (del hombro al codo): se endereza al levantarlo (ver aplicarValores) */
export const INCLINACION_BRAZO = Math.atan2(PIVOTES.codoX - PIVOTES.hombroX, PIVOTES.hombroY - PIVOTES.codoY);

export const PIEZAS = Object.freeze(['cabeza', 'torso', 'pelvis', 'brazoI', 'antebrazoI', 'brazoD', 'antebrazoD', 'piernaI', 'pieI', 'piernaD', 'pieD']);

const CORTE_CODO = PIVOTES.codoY;
const CORTE_TOBILLO = -0.442;
const CORTE_CINTURA = -0.31, CORTE_CADERA = -0.36;

/* Altura del corte de la cabeza: el cuello (junto al eje) baja más que el borde del casco, que queda por encima de los hombros */
export const corteCabeza = (ax) => (ax < 0.12 ? -0.03 : -0.012);
/* Dónde acaba el torso y empieza el brazo (en x) a cada altura: los hombros arrancan cerca del eje y el brazo se separa al bajar */
export const bordeTorso = (y) => (y > -0.2 ? Math.min(0.168, 0.115 + Math.max(0, -y - 0.07) * 0.3) : 0.168);

/* Pieza a la que pertenece el punto (x, y, z) */
export function piezaDe(x, y) {
  const ax = Math.abs(x), lado = x < 0 ? 'I' : 'D';
  if (y >= corteCabeza(ax)) return 'cabeza';
  if (y > -0.4 && ax > bordeTorso(y)) return y >= CORTE_CODO ? `brazo${lado}` : `antebrazo${lado}`;
  if (y >= CORTE_CINTURA) return 'torso';
  if (y >= CORTE_CADERA) return 'pelvis';
  return y < CORTE_TOBILLO ? `pie${lado}` : `pierna${lado}`;
}

/* Reparte los triángulos. Devuelve { pieza: Uint32Array de índices } con todas las piezas (algunas pueden quedar vacías). */
export function repartirPiezas(posiciones, indices) {
  const listas = Object.fromEntries(PIEZAS.map((p) => [p, []]));
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3, b = indices[t + 1] * 3, c = indices[t + 2] * 3;
    const x = (posiciones[a] + posiciones[b] + posiciones[c]) / 3, y = (posiciones[a + 1] + posiciones[b + 1] + posiciones[c + 1]) / 3;
    listas[piezaDe(x, y)].push(indices[t], indices[t + 1], indices[t + 2]);
  }
  return Object.fromEntries(PIEZAS.map((p) => [p, Uint32Array.from(listas[p])]));
}

/* Normales suaves soldando por posición: el modelo repite vértices en las costuras de la textura y con las normales de cada
   copia por separado se verían aristas falsas. Devuelve Float32Array(3·n). */
export function normalesSoldadas(posiciones, indices) {
  const n = posiciones.length / 3, rep = new Int32Array(n), mapa = new Map();
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(posiciones[i * 3] * 1e5)},${Math.round(posiciones[i * 3 + 1] * 1e5)},${Math.round(posiciones[i * 3 + 2] * 1e5)}`;
    const o = mapa.get(k);
    if (o === undefined) { mapa.set(k, i); rep[i] = i; } else rep[i] = o;
  }
  const acum = new Float64Array(n * 3);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    const ux = posiciones[b * 3] - posiciones[a * 3], uy = posiciones[b * 3 + 1] - posiciones[a * 3 + 1], uz = posiciones[b * 3 + 2] - posiciones[a * 3 + 2];
    const vx = posiciones[c * 3] - posiciones[a * 3], vy = posiciones[c * 3 + 1] - posiciones[a * 3 + 1], vz = posiciones[c * 3 + 2] - posiciones[a * 3 + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;   // el módulo es el doble del área: pondera por área
    for (const v of [a, b, c]) { const r = rep[v] * 3; acum[r] += nx; acum[r + 1] += ny; acum[r + 2] += nz; }
  }
  const salida = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = rep[i] * 3, l = Math.hypot(acum[r], acum[r + 1], acum[r + 2]) || 1;
    salida[i * 3] = acum[r] / l; salida[i * 3 + 1] = acum[r + 1] / l; salida[i * 3 + 2] = acum[r + 2] / l;
  }
  return salida;
}

/* Parte por la mitad los triángulos que cruzan un corte (sus tres vértices caen en piezas distintas), varias veces seguidas: así el borde
   entre dos piezas queda casi recto en vez de dentado (los triángulos se asignan por su centro). Los vértices nuevos llevan posición y UV
   interpolados. Devuelve { posiciones, uvs, indices } nuevos; el original no se toca. */
export function refinarCortes(posiciones, uvs, indices, profundidad = 3) {
  const pos = Array.from(posiciones), uv = uvs ? Array.from(uvs) : null, idx = [];
  const clase = (v) => piezaDe(pos[v * 3], pos[v * 3 + 1]);
  const medio = (a, b) => {
    const n = pos.length / 3;
    for (let k = 0; k < 3; k++) pos.push((pos[a * 3 + k] + pos[b * 3 + k]) / 2);
    if (uv) for (let k = 0; k < 2; k++) uv.push((uv[a * 2 + k] + uv[b * 2 + k]) / 2);
    return n;
  };
  const trocear = (a, b, c, nivel) => {
    if (nivel === 0 || (clase(a) === clase(b) && clase(b) === clase(c))) { idx.push(a, b, c); return; }
    const ab = medio(a, b), bc = medio(b, c), ca = medio(c, a);
    trocear(a, ab, ca, nivel - 1); trocear(ab, b, bc, nivel - 1); trocear(ca, bc, c, nivel - 1); trocear(ab, bc, ca, nivel - 1);
  };
  for (let t = 0; t < indices.length; t += 3) trocear(indices[t], indices[t + 1], indices[t + 2], profundidad);
  return { posiciones: Float32Array.from(pos), uvs: uv ? Float32Array.from(uv) : null, indices: Uint32Array.from(idx) };
}
