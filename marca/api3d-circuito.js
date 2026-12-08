/* Api 3D · circuito LED horneado en las texturas del modelo (sin three.js ni DOM: se puede probar con node).
   El dibujo (pistas, nodos, aro y núcleo del pecho; trazos de los antebrazos) se define en coordenadas del modelo (x, y vistos de frente).
   Para pintarlo en el atlas de TRELLIS, que está muy fragmentado, no se dibuja en el UV: se recorre cada triángulo del modelo, y para cada
   texel se calcula su punto 3D y se evalúa el dibujo ahí. Así las pistas siguen la superficie exacta y son continuas aunque crucen costuras. */

const MITAD = 0.0034;      // media anchura de la pista LED
const CANAL = 0.0062;      // media anchura del canal grabado alrededor (más ancho que la luz)
const RADIO_NODO = 0.0085, RADIO_NUCLEO = 0.0215;
const PUERTA = 0.009;     // con costuras reales: distancia al trazado dentro de la cual se enciende la costura del modelo

const espejo = (pts) => pts.map(([x, y]) => [-x, y]);
const simetrica = (mitad) => [...mitad, ...espejo(mitad).reverse().slice(1)];   // mitad izquierda hasta x = 0 → línea completa
const elipse = (cx, cy, rx, ry, n = 64) => { const p = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return p; };

/* El LED va DENTRO de las costuras que ya trae el modelo (medidas sobre el render del cuerpo sin luces), no dibujado encima:
   costura ondulada bajo los pectorales, costura vertical del esternón, borde inferior de la placa del cuello y contorno de la placa
   ovalada del vientre. Sin núcleo ni ramas inventadas. */
const COSTURA_PECHO = simetrica([[-0.168, -0.197], [-0.1455, -0.1908], [-0.1194, -0.1815], [-0.0886, -0.1738], [-0.0578, -0.1662], [-0.0363, -0.1631], [0, -0.1622]]);
const BORDE_CUELLO = simetrica([[-0.0732, -0.0738], [-0.0578, -0.0831], [-0.0363, -0.0883], [0, -0.0898]]);
const ESTERNON = [[0, -0.0898], [0, -0.1622]];
const OVALO = elipse(0, -0.236, 0.067, 0.056);
const LINEAS_PECHO = [COSTURA_PECHO, BORDE_CUELLO, ESTERNON, OVALO];
const NODOS_PECHO = [];   // sin bolas: la costura llega hasta el costado como en el modelo

/* Antebrazo: la costura curva que lo rodea bajo el codo (lado izquierdo medido; el derecho, en espejo) */
const COSTURA_ANTEBRAZO = [[-0.256, -0.2024], [-0.2398, -0.2076], [-0.2192, -0.2121], [-0.1986, -0.2144], [-0.1781, -0.215]];

export const ZONAS = Object.freeze({
  torso: { lineas: LINEAS_PECHO, nodos: NODOS_PECHO, nucleo: null },
  antebrazoI: { lineas: [COSTURA_ANTEBRAZO], nodos: [], nucleo: null, puerta: 0.016 },   // el antebrazo es curvo: más margen para alcanzar toda la costura
  antebrazoD: { lineas: [espejo(COSTURA_ANTEBRAZO)], nodos: [], nucleo: null, puerta: 0.016 },
});

function distSegmento(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
const suavizar = (borde, d, aa) => { const t = Math.max(0, Math.min(1, (borde + aa - d) / (2 * aa))); return t * t * (3 - 2 * t); };

/* Distancia (con signo hacia dentro) del punto al dibujo: devuelve { luz, canal } de 0 a 1.
   luz = cuánto brilla el LED en ese punto; canal = cuánto está dentro del canal oscuro grabado alrededor. */
export function campo(zona, x, y) {
  let dLinea = Infinity;
  for (const pl of zona.lineas) for (let i = 0; i < pl.length - 1; i++) dLinea = Math.min(dLinea, distSegmento(x, y, pl[i][0], pl[i][1], pl[i + 1][0], pl[i + 1][1]));
  let dNodo = Infinity;
  for (const [nx, ny] of zona.nodos) dNodo = Math.min(dNodo, Math.hypot(x - nx, y - ny) - (RADIO_NODO - MITAD));   // el radio se mide como una pista más gorda
  let dNuc = Infinity;
  if (zona.nucleo) dNuc = Math.hypot(x - zona.nucleo[0], y - zona.nucleo[1]) - (RADIO_NUCLEO - MITAD);
  const d = Math.min(dLinea, dNodo, dNuc), aa = 0.0009;
  return { luz: suavizar(MITAD, d, aa), canal: suavizar(CANAL, d, aa * 1.8), puerta: suavizar(zona.puerta || PUERTA, d, 0.002) };
}

/* Con la textura original: cuánto hay de costura (surco oscuro y fino) en cada texel, 0–255. Es la diferencia entre el gris local
   promediado (caja de radio `r`) y el gris del píxel: solo las líneas finas más oscuras que su entorno dan valor alto. */
export function mapaCosturas(rgba, ancho, alto, r = 3) {
  const n = ancho * alto, gris = new Float32Array(n), tmp = new Float32Array(n), media = new Float32Array(n), salida = new Uint8Array(n);
  for (let i = 0; i < n; i++) gris[i] = 0.3 * rgba[i * 4] + 0.59 * rgba[i * 4 + 1] + 0.11 * rgba[i * 4 + 2];
  const lado = 2 * r + 1;
  for (let y = 0; y < alto; y++) { let s = 0; for (let x = -r; x <= r; x++) s += gris[y * ancho + Math.min(ancho - 1, Math.max(0, x))]; for (let x = 0; x < ancho; x++) { tmp[y * ancho + x] = s / lado; s += gris[y * ancho + Math.min(ancho - 1, x + r + 1)] - gris[y * ancho + Math.max(0, x - r)]; } }
  for (let x = 0; x < ancho; x++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[Math.min(alto - 1, Math.max(0, y)) * ancho + x]; for (let y = 0; y < alto; y++) { media[y * ancho + x] = s / lado; s += tmp[Math.min(alto - 1, y + r + 1) * ancho + x] - tmp[Math.max(0, y - r) * ancho + x]; } }
  // la diferencia se suaviza 3×3 antes del umbral: la línea sale continua y sin los puntitos del ruido de la textura
  for (let i = 0; i < n; i++) tmp[i] = media[i] - gris[i];
  for (let y = 1; y < alto - 1; y++) for (let x = 1; x < ancho - 1; x++) {
    const k = y * ancho + x;
    const s = tmp[k] * 4 + (tmp[k - 1] + tmp[k + 1] + tmp[k - ancho] + tmp[k + ancho]) * 2 + tmp[k - ancho - 1] + tmp[k - ancho + 1] + tmp[k + ancho - 1] + tmp[k + ancho + 1];
    salida[k] = Math.max(0, Math.min(255, ((s / 16 - 6) / 10) * 255));
  }
  return { ancho, alto, valor: salida };
}
const muestra = (c, u, v) => {   // bilineal, u y v en 0–1 (fila 0 = v 0)
  const x = Math.min(c.ancho - 1.001, Math.max(0, u * c.ancho - 0.5)), y = Math.min(c.alto - 1.001, Math.max(0, v * c.alto - 0.5));
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, k = y0 * c.ancho + x0, a = c.valor;
  return (a[k] * (1 - fx) + a[k + 1] * fx) * (1 - fy) + (a[k + c.ancho] * (1 - fx) + a[k + c.ancho + 1] * fx) * fy;
};

/* Pinta las zonas en dos mapas por proyección 3D→texel.
   datos: { posiciones, uvs } (el modelo ya afinado); piezas: { nombre: índices }; tamLuz y tamCanal: lado en texels (cuadrados).
   Devuelve { luz: Uint8Array(tamLuz²), canal: Uint8Array(tamCanal²) } con 0–255 (fila 0 = v 0, como el glTF sin voltear). */
export function hornearCircuito(datos, piezas, tamLuz = 1536, tamCanal = 1024, costuras = null) {
  const luz = new Uint8Array(tamLuz * tamLuz), canal = new Uint8Array(tamCanal * tamCanal);
  const pos = datos.posiciones, uv = datos.uvs;
  if (!uv) return { luz, canal };
  const cubierto = { luz: new Uint8Array(tamLuz * tamLuz), canal: new Uint8Array(tamCanal * tamCanal) };
  /* Rellena las rendijas entre islas (texels que ningún triángulo cubre) con el valor más alto de sus vecinos ya cubiertos, `pasos` veces */
  const caja = { luz: [Infinity, -1, Infinity, -1], canal: [Infinity, -1, Infinity, -1] };   // [i0, i1, j0, j1] de lo pintado
  const rellenar = (salida, tapado, tam, c, pasos = 2) => {
    if (c[1] < 0) return;
    const i0 = Math.max(1, c[0] - pasos), i1 = Math.min(tam - 2, c[1] + pasos), j0 = Math.max(1, c[2] - pasos), j1 = Math.min(tam - 2, c[3] + pasos);
    for (let p = 0; p < pasos; p++) {
      const nuevos = [];
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * tam + i; if (tapado[k]) continue;
        let m = -1;
        if (tapado[k - 1] && salida[k - 1] > m) m = salida[k - 1];
        if (tapado[k + 1] && salida[k + 1] > m) m = salida[k + 1];
        if (tapado[k - tam] && salida[k - tam] > m) m = salida[k - tam];
        if (tapado[k + tam] && salida[k + tam] > m) m = salida[k + tam];
        if (m >= 0) nuevos.push(k, m);
      }
      for (let n = 0; n < nuevos.length; n += 2) { salida[nuevos[n]] = nuevos[n + 1]; tapado[nuevos[n]] = 1; }
    }
  };
  const pasada = (zona, indices, tam, salida, clave) => {
    const margen = Math.max(CANAL, zona.puerta || PUERTA) + 0.004;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const pl of [...zona.lineas, ...zona.nodos.map((n) => [n]), ...(zona.nucleo ? [[zona.nucleo]] : [])]) for (const [x, y] of pl) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    x0 -= margen; x1 += margen; y0 -= margen; y1 += margen;
    for (let t = 0; t < indices.length; t += 3) {
      const a = indices[t], b = indices[t + 1], c = indices[t + 2];
      const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2], bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2], cx = pos[c * 3], cy = pos[c * 3 + 1], cz = pos[c * 3 + 2];
      if (Math.max(ax, bx, cx) < x0 || Math.min(ax, bx, cx) > x1 || Math.max(ay, by, cy) < y0 || Math.min(ay, by, cy) > y1) continue;
      const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);   // hacia +z: solo la cara delantera lleva el dibujo
      if (nz <= 0) continue;
      const ua = uv[a * 2] * tam, va = uv[a * 2 + 1] * tam, ub = uv[b * 2] * tam, vb = uv[b * 2 + 1] * tam, uc = uv[c * 2] * tam, vc = uv[c * 2 + 1] * tam;
      const den = (vb - vc) * (ua - uc) + (uc - ub) * (va - vc);
      if (Math.abs(den) < 1e-9) continue;
      const i0 = Math.max(0, Math.floor(Math.min(ua, ub, uc) - 1)), i1 = Math.min(tam - 1, Math.ceil(Math.max(ua, ub, uc) + 1));
      const j0 = Math.max(0, Math.floor(Math.min(va, vb, vc) - 1)), j1 = Math.min(tam - 1, Math.ceil(Math.max(va, vb, vc) + 1));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = i + 0.5, py = j + 0.5;
        let w0 = ((vb - vc) * (px - uc) + (uc - ub) * (py - vc)) / den, w1 = ((vc - va) * (px - uc) + (ua - uc) * (py - vc)) / den, w2 = 1 - w0 - w1;
        if (w0 < -0.01 || w1 < -0.01 || w2 < -0.01) continue;   // solo el propio triángulo: con más sobra se pintaban rayas sobre islas vecinas
        cubierto[clave][j * tam + i] = 1;
        const cj = caja[clave]; if (i < cj[0]) cj[0] = i; if (i > cj[1]) cj[1] = i; if (j < cj[2]) cj[2] = j; if (j > cj[3]) cj[3] = j;
        w0 = Math.max(0, w0); w1 = Math.max(0, w1); w2 = Math.max(0, w2); const s = w0 + w1 + w2; w0 /= s; w1 /= s; w2 /= s;
        const f = campo(zona, w0 * ax + w1 * bx + w2 * cx, w0 * ay + w1 * by + w2 * cy);
        // con costuras: el LED (y su surco) es la costura real del modelo, a su forma y grosor, solo cerca del trazado elegido
        const v = Math.round(costuras ? f.puerta * muestra(costuras, px / tam, py / tam) : 255 * f[clave]);
        if (v > salida[j * tam + i]) salida[j * tam + i] = v;
      }
    }
  };
  for (const [nombre, zona] of Object.entries(ZONAS)) {
    if (!piezas[nombre]) continue;
    pasada(zona, piezas[nombre], tamLuz, luz, 'luz');
    pasada(zona, piezas[nombre], tamCanal, canal, 'canal');
  }
  rellenar(luz, cubierto.luz, tamLuz, caja.luz); rellenar(canal, cubierto.canal, tamCanal, caja.canal);
  return { luz, canal };
}
