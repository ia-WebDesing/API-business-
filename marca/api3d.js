/* Api 3D · el robot «Api» en 3D a partir de su modelo real (marca/api-modelo.glb), con esqueleto, estados y vida.
   El modelo se lee con api3d-glb.js (sin GLTFLoader ni descargas de terceros), se reparte en piezas (api3d-piezas.js) y se cuelga
   del esqueleto. El visor es propio (cristal curvo con el texto «IA» generado en canvas); el cromo se hace con un mapa de entorno
   generado en código.

   Uso:
     import { montar } from './api3d.js';
     const api = montar(elemento, { tamano: 280 });   // null si no hay WebGL: quien lo use cae al robot 2D (robot.js)
     api.estado('habla');  api.estado('senala', { lado: 'izquierda' });  api.texto('IA');  api.mirar(x, y);  api.destruir();
     // opciones: modelo (URL del .glb; por defecto api-modelo.glb junto a este fichero), tamano, seguir, reducido, estado, texto

   Ejes del modelo: +y arriba, +z hacia la cámara (el robot mira a +z), +x a la derecha de la pantalla.
   Qué se mueve y cuándo lo decide api3d-logica.js (sin three.js); este fichero construye el esqueleto, lo coloca y lo dibuja. */
import * as T from '../sala/js/three.module.js';
import { crearCerebro, miradaDesde, ESTADOS, CARAS, TONOS, HOLOS } from './api3d-logica.js';
import { leerGLB } from './api3d-glb.js';
import { PIVOTES, INCLINACION_BRAZO, repartirPiezas, normalesSoldadas, refinarCortes } from './api3d-piezas.js';
import { hornearCircuito, mapaCosturas } from './api3d-circuito.js';

export { ESTADOS, leerGLB };

const COLOR_TEXTO = '#8fd0ff', COLOR_BRILLO = '#3d8dff';

/* ───────────── Geometría ───────────── */

/* Rejilla plana ancho × alto centrada en (cx, cy) y doblada para seguir la superficie, desfase por delante de ella.
   Los UV van de 0 a 1 con u creciendo hacia +x y v hacia +y: una textura de canvas se ve del derecho y sin espejar.
   Las caras miran a +z. */
export function rejillaSobre(superficie, ancho, alto, cx, cy, desfase, segX = 32, segY = 10) {
  const geo = new T.PlaneGeometry(ancho, alto, segX, segY);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + cx, y = p.getY(i) + cy;
    p.setXYZ(i, x, y, superficie(x, y) + desfase);
  }
  geo.computeVertexNormals();
  return geo;
}

/* Anillo con perfil (el marco del visor) pegado a una superficie. `perfil` son pares [distancia hacia fuera del contorno, altura sobre la
   superficie]; el contorno es un rectángulo redondeado ancho × alto con radio `esquina`. Las caras miran a +z. */
export function anilloSobre(superficie, ancho, alto, esquina, perfil, cx = 0, cy = 0) {
  const hx = ancho / 2 - esquina, hy = alto / 2 - esquina, pts = [];
  const centros = [[hx, hy, 0], [-hx, hy, Math.PI / 2], [-hx, -hy, Math.PI], [hx, -hy, Math.PI * 1.5]];
  const arco = 8;
  for (let c = 0; c < 4; c++) {
    const [ox, oy, a0] = centros[c], [sx, sy, s0] = centros[(c + 1) % 4];
    for (let i = 0; i <= arco; i++) { const a = a0 + (i / arco) * (Math.PI / 2); pts.push([ox + esquina * Math.cos(a), oy + esquina * Math.sin(a), Math.cos(a), Math.sin(a)]); }
    const pasos = Math.max(2, Math.round((c % 2 === 0 ? 2 * hy : 2 * hx) / 0.03));   // los tramos rectos se subdividen para seguir la curva del casco
    const fin = a0 + Math.PI / 2, nx = Math.cos(fin), ny = Math.sin(fin);
    const x0 = ox + esquina * nx, y0 = oy + esquina * ny, x1 = sx + esquina * Math.cos(s0), y1 = sy + esquina * Math.sin(s0);
    for (let i = 1; i < pasos; i++) pts.push([x0 + (x1 - x0) * (i / pasos), y0 + (y1 - y0) * (i / pasos), nx, ny]);
  }
  const N = pts.length, K = perfil.length, pos = [], idx = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < K; j++) {
      const [x, y, nx, ny] = pts[i], [d, h] = perfil[j], px = x + nx * d + cx, py = y + ny * d + cy;
      pos.push(px, py, superficie(px, py) + h);
    }
  }
  for (let i = 0; i < N; i++) {
    const i2 = (i + 1) % N;
    for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = a + 1, c = i2 * K + j, d = c + 1; idx.push(a, b, c, b, d, c); }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ───────────── Lienzos (visor, pecho, sombra) ───────────── */

function lienzoDOM(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* Dibuja una pasada con resplandor: dos veces seguidas para que el brillo azul sea más intenso */
function brillar(ctx, dibujar) {
  ctx.save();
  ctx.fillStyle = COLOR_TEXTO; ctx.strokeStyle = COLOR_TEXTO;
  ctx.shadowColor = COLOR_BRILLO; ctx.shadowBlur = ctx.canvas ? ctx.canvas.height * 0.1 : 22;
  dibujar(); dibujar();
  ctx.restore();
}

/* Pinta lo que se ve en el visor. c = { modo, texto, abierto, ox, oy, pulso, brillo, t } (ver api3d-logica.js).
   El lienzo se dibuja siempre «del derecho»: la orientación en pantalla la da la geometría (ver rejillaSobre). */
export function pintarVisor(ctx, W, H, c) {
  ctx.clearRect(0, 0, W, H);
  const fondo = ctx.createRadialGradient(W * 0.42, H * 0.55, H * 0.05, W / 2, H / 2, W * 0.55);   // azul marino muy oscuro, algo más vivo hacia el centro
  fondo.addColorStop(0, '#0d2a96'); fondo.addColorStop(0.45, '#081b66'); fondo.addColorStop(1, '#030a2e');
  rr(ctx, 2, 2, W - 4, H - 4, H * 0.36); ctx.fillStyle = fondo; ctx.fill();
  ctx.save();
  rr(ctx, 2, 2, W - 4, H - 4, H * 0.36); ctx.clip();
  const luz = ctx.createLinearGradient(0, 0, 0, H * 0.5);
  luz.addColorStop(0, 'rgba(130,175,255,.1)'); luz.addColorStop(1, 'rgba(130,175,255,0)');
  ctx.fillStyle = luz; ctx.fillRect(0, 0, W, H * 0.5);
  // Sombra interior del borde: el visor se ve hundido en el casco
  ctx.shadowColor = 'rgba(0,0,6,.95)'; ctx.shadowBlur = 26; ctx.strokeStyle = '#02050f'; ctx.lineWidth = 14;
  rr(ctx, 2 - 4, 2 - 4, W - 4 + 8, H - 4 + 8, H * 0.36); ctx.stroke();
  ctx.restore();

  ctx.globalAlpha = 0.3 + 0.7 * c.brillo;
  const cx = W / 2, cy = H / 2, sep = 118, esc = 1 + 0.1 * c.pulso;
  const ojo = (x, y, ancho, alto) => {   // un ojo: rectángulo redondeado que se aplasta al parpadear
    const w = ancho * esc, h = Math.max(7, alto * esc * c.abierto);
    rr(ctx, x + c.ox * 34 - w / 2, y + c.oy * 16 - h / 2, w, h, w * 0.45); ctx.fill();
  };
  switch (c.modo) {
    case 'ojos':
      brillar(ctx, () => { ojo(cx - sep, cy, 62, 112); ojo(cx + sep, cy, 62, 112); });
      break;
    case 'feliz':
      brillar(ctx, () => {
        ctx.lineWidth = 15; ctx.lineCap = 'round';
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + s * sep + c.ox * 20, cy + 30 + c.oy * 10, 40, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
      });
      break;
    case 'puntos':
      brillar(ctx, () => {
        for (let i = 0; i < 3; i++) {
          const r = 12 + 9 * Math.max(0, Math.sin(Math.PI * 2 * (c.t * 1.1 - i * 0.2)));
          ctx.beginPath(); ctx.arc(cx + (i - 1) * 74 + c.ox * 14, cy + c.oy * 8, r, 0, Math.PI * 2); ctx.fill();
        }
      });
      break;
    case 'dormido':
      brillar(ctx, () => {
        ctx.lineWidth = 13; ctx.lineCap = 'round';
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + s * sep, cy - 14, 38, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); }
        const fase = (c.t * 0.45) % 1;
        ctx.globalAlpha *= Math.sin(Math.PI * fase);
        ctx.font = `700 ${34 + fase * 16}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('z', W * 0.84, H * (0.4 - fase * 0.18));
      });
      break;
    case 'duda':
      brillar(ctx, () => { ojo(cx - sep, cy + 12, 50, 80); ojo(cx + sep, cy - 8, 72, 124); });   // uno pequeño y bajo, otro grande y alto
      break;
    case 'texto': {
      // El texto cabe siempre en el visor: se reduce el cuerpo hasta que mide como mucho el 84 % del ancho
      let tam = H * 0.8;   // letras altas y finas, como las del visor original
      const fuente = (n) => `400 ${n}px "Inter", system-ui, "Segoe UI", Arial, sans-serif`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(H * 0.06)}px`;
      ctx.font = fuente(tam);
      const medido = ctx.measureText(c.texto).width;
      if (medido > W * 0.84) { tam *= (W * 0.84) / medido; ctx.font = fuente(tam); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      brillar(ctx, () => { ctx.lineWidth = Math.max(2, tam * 0.028); ctx.lineJoin = 'round'; ctx.fillText(c.texto, cx + c.ox * 12, cy + tam * 0.04 + c.oy * 6); ctx.strokeText(c.texto, cx + c.ox * 12, cy + tam * 0.04 + c.oy * 6); });
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      break;
    }
    default: if (CARAS[c.modo]) pintarCaraCalcada(ctx, W, H, c, CARAS[c.modo]); break;
  }
}

/* Caras del robot 2D: se dibujan en su caja de 100×45, escalada al visor; parpadeo y mirada igual que los ojos. */
function pintarCaraCalcada(ctx, W, H, c, cara) {
  const [color, halo] = TONOS[cara.tono || 'azul'], k = Math.min(W / 100, H / 45) * 0.92;
  const latido = c.modo === 'enamorado' ? 1 + 0.07 * Math.sin(c.t * 8) : 1;
  const temblor = c.modo === 'ansioso' ? 0.6 * Math.sin(c.t * 50) : 0;
  ctx.save();
  ctx.translate(W / 2 + c.ox * 26, H / 2 + c.oy * 12); ctx.scale(k * latido, k * latido); ctx.translate(-50 + temblor, -22);
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.shadowColor = halo; ctx.shadowBlur = H * 0.1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let pasada = 0; pasada < 2; pasada++) {
    for (const [x, y, w, h] of cara.ojos || []) { const alto = Math.max(2, h * c.abierto); rr(ctx, x, y + (h - alto) / 2, w, alto, Math.min(w, alto) / 2.3); ctx.fill(); }
    for (const [x, y, radio, pupila] of cara.aros || []) {
      ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, radio, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, pupila, 0, Math.PI * 2); ctx.fill();
    }
    for (const [d, grosor] of cara.trazos || []) { ctx.lineWidth = grosor; ctx.stroke(new Path2D(d)); }
    for (const d of cara.rellenos || []) ctx.fill(new Path2D(d));
  }
  ctx.restore();
}

/* Holograma junto a la cabeza: un lienzo pequeño con el símbolo del estado. */
function pintarHolo(ctx, nombre) {
  const W = ctx.canvas.width, H = ctx.canvas.height, h = HOLOS[nombre];
  ctx.clearRect(0, 0, W, H);
  if (!h) return;
  const [ancho, alto] = h.caja, k = Math.min(W / (ancho + 8), H / (alto + 8));
  const [color, halo] = TONOS[nombre === 'sudor' || nombre === 'exclam' ? 'ambar' : nombre === 'corazones' ? 'rosa' : 'azul'];
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-ancho / 2, -alto / 2);
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.shadowColor = halo; ctx.shadowBlur = 14; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let pasada = 0; pasada < 2; pasada++) {
    for (const d of h.trazos || []) ctx.stroke(new Path2D(d));
    for (const d of h.rellenos || []) ctx.fill(new Path2D(d));
  }
  ctx.restore();
}

/* ───────────── Modelo real: textura aclarada, superficie del casco y piezas ───────────── */

const ESCALA = 2.0;            // el modelo mide 1,0 de alto; el robot en escena, 2,0 (como el de antes)
const AZUL_LED = 0x0c40ff, EMISIVO = 1.25, COLOR_NUCLEO = 0xe6f0ff;
const COLOR_CORONA = 0x4d86ff, COLOR_LUZ_REACTOR = 0x3c6dff, LUZ_REACTOR = 0.35;   // reactor: segmentos, luz puntual y su intensidad base   // azul eléctrico profundo; intensidad del emisivo del circuito horneado
const ABRE_REPOSO = 0.16;      // «abre» de los brazos en reposo en api3d-logica.js: el modelo ya los trae así de abiertos
const LARGO_PIERNA = PIVOTES.caderaY - PIVOTES.tobilloY;   // de la cadera al tobillo (unidades del modelo)

/* Visor: forma de la referencia (ancho, esquinas redondeadas) sobre la zona donde el modelo trae su pantalla */
export const VISOR = Object.freeze({ ancho: 0.392, alto: 0.188, esquina: 0.078, x: 0.002, y: 0.189, marco: 0.011 });

/* Aclara la textura del modelo (viene muy oscura y manchada de negro): sube los negros hacia un gris medio y conserva los brillos.
   También borra la pantalla que trae pintada (azul oscuro con «IN» deformado): la sustituye el visor propio. */
export function aclararTextura(lienzo, imagen, canal = null, tam = imagen.width) {
  const ctx = lienzo.getContext('2d');
  // `tam`: lado del lienzo; si es mayor que la imagen, se escala (la base es suave) para grabar el surco del circuito con bordes nítidos
  lienzo.width = tam; lienzo.height = Math.round(tam * imagen.height / imagen.width);
  if (ctx.imageSmoothingQuality) ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  const datos = ctx.getImageData(0, 0, lienzo.width, lienzo.height), d = datos.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2], lum = 0.3 * r + 0.59 * g + 0.11 * b;
    const azul = b > r * 1.35 && b > 40;   // pantalla y destellos azules: pasan a cromo neutro
    const base = azul ? Math.max(lum, 150) : lum;
    const v = 72 + 0.72 * base;            // 0 → 72, 255 → 255
    // Canal grabado del circuito (si lo hay): el metal de dentro se oscurece, como un surco con la luz al fondo
    const oscuro = canal ? 1 - 0.82 * (canal[i >> 2] / 255) : 1;
    d[i] = Math.min(255, v * 0.985 * oscuro); d[i + 1] = Math.min(255, v * 0.995 * oscuro); d[i + 2] = Math.min(255, v * 1.03 * oscuro);
  }
  ctx.putImageData(datos, 0, 0);
  return lienzo;
}

/* Rejilla de alturas z de la cara delantera del casco: se proyecta cada triángulo sobre la rejilla (vista desde +z) y en cada celda se
   queda con el punto más adelantado. Devuelve una función z(x, y) suave que SIEMPRE queda por delante de la malla en la zona del visor
   (el cristal no se hunde en las rugosidades del modelo). Recibe los vértices y los índices de la pieza «cabeza». */
export function superficieDelCasco(posiciones, indices, { x0 = -0.27, x1 = 0.27, y0 = 0.03, y1 = 0.35, paso = 0.0125, lift = 0.0015 } = {}) {
  const nx = Math.round((x1 - x0) / paso) + 1, ny = Math.round((y1 - y0) / paso) + 1;
  const z = new Float32Array(nx * ny).fill(-Infinity);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3, b = indices[t + 1] * 3, c = indices[t + 2] * 3;
    const ax = posiciones[a], ay = posiciones[a + 1], az = posiciones[a + 2], bx = posiciones[b], by = posiciones[b + 1], bz = posiciones[b + 2], cx = posiciones[c], cy = posiciones[c + 1], cz = posiciones[c + 2];
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(den) < 1e-12) continue;
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / paso)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / paso));
    const j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - y0) / paso)), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by, cy) - y0) / paso));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + i * paso, py = y0 + j * paso;
      const u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, w = 1 - u - v;
      if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue;
      const zz = u * az + v * bz + w * cz;
      if (zz > z[j * nx + i]) z[j * nx + i] = zz;
    }
  }
  let ultimo = 0.2;   // celdas sin triángulo (no debería haber): se rellenan con el vecino anterior
  for (let k = 0; k < z.length; k++) { if (z[k] === -Infinity) z[k] = ultimo; else ultimo = z[k]; }
  const suavizar = (v, r) => {   // media móvil en x e y, con borde repetido
    const o = new Float32Array(v.length);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let s = 0, c = 0;
      for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const ii = Math.min(nx - 1, Math.max(0, i + a)), jj = Math.min(ny - 1, Math.max(0, j + b)); s += v[jj * nx + ii]; c++; }
      o[j * nx + i] = s / c;
    }
    return o;
  };
  // Máximo local (3×3) para que el cristal quede por encima de las rugosidades, y luego se alisa; el desfase final lo deja a una pizca
  const maximo = new Float32Array(z.length);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let m = -Infinity;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) m = Math.max(m, z[Math.min(ny - 1, Math.max(0, j + b)) * nx + Math.min(nx - 1, Math.max(0, i + a))]);
    maximo[j * nx + i] = m;
  }
  const liso = suavizar(suavizar(maximo, 1), 1);
  const f = (x, y) => {
    const u = Math.min(nx - 1.001, Math.max(0, (x - x0) / paso)), v = Math.min(ny - 1.001, Math.max(0, (y - y0) / paso));
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * nx + i;
    return (liso[k] * (1 - a) + liso[k + 1] * a) * (1 - b) + (liso[k + nx] * (1 - a) + liso[k + nx + 1] * a) * b + lift;
  };
  return f;
}

/* ───────────── Esqueleto ───────────── */

/* Construye el robot completo a partir del modelo leído (ver api3d-glb.js). Devuelve el árbol de articulaciones y los recursos a liberar.
   modelo = { datos: leerGLB(...), imagen?: ImageBitmap | canvas }.  crearLienzo(w, h) se puede sustituir (las pruebas con node no tienen DOM). */
export function construirRobot(crearLienzo = lienzoDOM, modelo) {
  if (!modelo?.datos) throw new Error('construirRobot necesita el modelo del robot (marca/api-modelo.glb leído con leerGLB)');
  // Se afinan los triángulos que cruzan los cortes entre piezas para que los bordes (cintura, codos, hombros) salgan limpios
  const datos = { ...modelo.datos, ...refinarCortes(modelo.datos.posiciones, modelo.datos.uvs, modelo.datos.indices) };
  const recursos = [];
  const reg = (r) => { recursos.push(r); return r; };
  const abs = new Map();   // posición absoluta (en el modelo) de cada grupo
  const grupo = (padre, p, nombre) => {
    const g = new T.Group(); g.name = nombre || '';
    const pa = abs.get(padre) || [0, 0, 0];
    g.position.set(p[0] - pa[0], p[1] - pa[1], p[2] - pa[2]); abs.set(g, p); padre.add(g); return g;
  };

  const normales = normalesSoldadas(datos.posiciones, datos.indices);
  const piezas = repartirPiezas(datos.posiciones, datos.indices);

  // Circuito LED horneado en el propio modelo: mapa emisivo (la luz), canal oscuro y menos metálico alrededor, y un ligero hundimiento
  // 4K para el LED en ordenador; montar() baja a 2048 en móvil (memoria y tiempo de horneado). Sin indicar: 1536, como antes
  const TAM_LUZ = modelo.tamLuz || 1536, ANISO = modelo.anisotropia || 4;
  // el surco del circuito, a la misma resolución que el LED (bordes nítidos en grande); sin tamLuz, a la de la textura, como antes
  // tope 2048: a 4096 el repintado de la textura base en JS tarda demasiado (se notaba como página colgada)
  const TAM_CANAL = modelo.tamLuz ? Math.max(Math.min(modelo.tamLuz, 2048), modelo.imagen?.width || 0) : (modelo.imagen?.width || 1024);
  // Costuras reales de la textura: el LED se enciende dentro de ellas (forma y grosor del modelo). Si no se puede leer la imagen, trazado dibujado
  /* Modo de luces: 'completo' (por defecto: el reactor del pecho y el circuito LED horneado en las costuras del modelo, que nace de él),
     'reactor' (solo el reactor: no hornea nada, carga más rápido) o 'costuras' (solo el circuito). */
  const MODO_LUCES = modelo.luces || 'completo';
  const REACTOR = MODO_LUCES !== 'costuras', CIRCUITO = MODO_LUCES !== 'reactor';
  let costuras = null;
  if (CIRCUITO && modelo.imagen?.width) {
    try {
      const c = crearLienzo(1, 1); c.width = modelo.imagen.width; c.height = modelo.imagen.height;
      const x = c.getContext('2d'); x.drawImage(modelo.imagen, 0, 0);
      const px = x.getImageData(0, 0, c.width, c.height)?.data;
      if (px && px.length === c.width * c.height * 4) costuras = mapaCosturas(px, c.width, c.height);
    } catch { costuras = null; }
  }
  const horneado = !CIRCUITO ? null : hornearCircuito(datos, piezas, TAM_LUZ, TAM_CANAL, costuras);
  const rgba = (tam, f) => { const a = new Uint8Array(tam * tam * 4); for (let i = 0; i < tam * tam; i++) { const [r, g, b] = f(i); a[i * 4] = r; a[i * 4 + 1] = g; a[i * 4 + 2] = b; a[i * 4 + 3] = 255; } return a; };
  const mapaDatos = (a, tam, srgb) => { const t = reg(new T.DataTexture(a, tam, tam, T.RGBAFormat)); t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = ANISO; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  const mapaLuz = horneado && mapaDatos(rgba(TAM_LUZ, (i) => [horneado.luz[i], horneado.luz[i], horneado.luz[i]]), TAM_LUZ, false);
  const mapaMR = horneado && mapaDatos(rgba(TAM_CANAL, (i) => { const c = horneado.canal[i] / 255; return [255, 255 * (1 - 0.55 * c), 255 * (1 - 0.8 * c)]; }), TAM_CANAL, false);   // G = rugosidad, B = metalicidad
  const mapaRelieve = horneado && mapaDatos(rgba(TAM_CANAL, (i) => { const v = 255 * (1 - horneado.canal[i] / 255); return [v, v, v]; }), TAM_CANAL, false);

  // Material cromado: la textura del modelo, aclarada, como color base; el brillo lo da el mapa de entorno
  let mapa = null;
  if (modelo.imagen) {
    const c = horneado ? aclararTextura(crearLienzo(1, 1), modelo.imagen, horneado.canal, TAM_CANAL) : aclararTextura(crearLienzo(1, 1), modelo.imagen);
    mapa = reg(new T.CanvasTexture(c)); mapa.colorSpace = T.SRGBColorSpace; mapa.flipY = false; mapa.anisotropy = ANISO;
  }
  const cromo = reg(new T.MeshStandardMaterial(horneado
    ? { color: 0xffffff, map: mapa, metalness: 0.9, roughness: 0.3, side: T.DoubleSide, envMapIntensity: 1.15, roughnessMap: mapaMR, metalnessMap: mapaMR, bumpMap: mapaRelieve, bumpScale: 1.4, emissive: AZUL_LED, emissiveMap: mapaLuz, emissiveIntensity: EMISIVO }
    : { color: 0xffffff, map: mapa, metalness: 0.9, roughness: 0.3, side: T.DoubleSide, envMapIntensity: 1.15 }));
  const acero = reg(new T.MeshStandardMaterial({ color: 0xa4acb8, metalness: 0.9, roughness: 0.34, envMapIntensity: 1.1 }));
  const goma = reg(new T.MeshStandardMaterial({ color: 0x20252f, metalness: 0.5, roughness: 0.5 }));

  // Geometría compartida: un solo juego de vértices, con normales soldadas; cada pieza solo trae sus triángulos
  const geoPieza = (nombre) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(datos.posiciones, 3));
    g.setAttribute('normal', new T.BufferAttribute(normales, 3));
    if (datos.uvs) g.setAttribute('uv', new T.BufferAttribute(datos.uvs, 2));
    g.setIndex(new T.BufferAttribute(piezas[nombre], 1));
    // Volumen propio de la pieza (no el de todo el modelo, que comparte vértices): para el recorte de cámara y para medir
    const caja = new T.Box3(), v = new T.Vector3();
    for (const i of piezas[nombre]) caja.expandByPoint(v.fromArray(datos.posiciones, i * 3));
    g.boundingBox = caja; g.boundingSphere = caja.getBoundingSphere(new T.Sphere());
    return reg(g);
  };
  /* Pieza del modelo colgada de un grupo: la malla vive en coordenadas absolutas del modelo, así que se compensa el pivote */
  const pieza = (g, nombre) => { const m = new T.Mesh(geoPieza(nombre), cromo); const p = abs.get(g); m.position.set(-p[0], -p[1], -p[2]); m.name = nombre; g.add(m); return m; };
  const casquete = (g, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new T.Mesh(reg(geo), mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m; };
  /* Junta de articulación: dos medias bandas de grafito de caras planas (se leen segmentadas) con una ranura entre ellas y, dentro, la tira
     LED del mismo azul (algo hundida respecto a la banda). Late con el circuito (ver aplicarValores). `rot` orienta el eje (por defecto, vertical). */
  const grafito = reg(new T.MeshStandardMaterial({ color: 0x30343d, metalness: 0.85, roughness: 0.32, envMapIntensity: 1.1 }));   // grafito pulido y redondo: se integra con el cromo
  const matAro = reg(new T.MeshBasicMaterial({ color: AZUL_LED, toneMapped: false }));   // LED: color liso y nítido, sin halo ni transparencia
  const junta = (g, r, y = 0, { x = 0, z = 0, alto = 0.026, ranura = 0.006, rot = null, led = true } = {}) => {
    const b = new T.Group(); b.position.set(x, y, z); b.name = 'junta'; if (rot) b.rotation.set(rot[0], rot[1], rot[2]);
    if (!led) { b.add(new T.Mesh(reg(new T.CylinderGeometry(r, r, alto, 48)), grafito)); g.add(b); return b; }   // banda lisa de grafito, sin tira LED
    const h = (alto - ranura) / 2;
    for (const sg of [1, -1]) { const m = new T.Mesh(reg(new T.CylinderGeometry(r, r, h, 48)), grafito); m.position.y = sg * (ranura / 2 + h / 2); b.add(m); }
    b.add(new T.Mesh(reg(new T.CylinderGeometry(r - 0.0012, r - 0.0012, ranura + 0.0004, 40)), matAro));
    g.add(b); return b;
  };

  const raiz = new T.Group();
  raiz.scale.setScalar(ESCALA);
  raiz.position.y = 0.5 * ESCALA;   // la suela (y = −0,5 en el modelo) queda en el suelo
  const cuerpo = grupo(raiz, PIVOTES.cuerpo, 'cuerpo');
  pieza(cuerpo, 'pelvis');

  // Piernas: cadera y tobillo (las rodillas del modelo son demasiado cortas para articularlas sin romper la malla)
  const piernas = {};
  for (const [lado, s] of [['I', -1], ['D', 1]]) {
    const cadera = grupo(cuerpo, [s * PIVOTES.caderaX, PIVOTES.caderaY, 0], `cadera${lado}`);
    pieza(cadera, `pierna${lado}`);
    casquete(cadera, new T.SphereGeometry(0.052, 20, 14), acero, 0, -0.004, 0);
    junta(cadera, 0.064, -0.004, { alto: 0.014 });
    junta(cadera, 0.056, -0.055, { alto: 0.011 });   // rodilla: sin articulación propia, solo el aro sobre la malla
    const pie = grupo(cadera, [s * PIVOTES.tobilloX, PIVOTES.tobilloY, 0], `pie${lado}`);
    pieza(pie, `pie${lado}`);
    casquete(pie, new T.CylinderGeometry(0.046, 0.048, 0.02, 24), goma, 0, 0.004, 0.004);
    piernas[lado] = { cadera, rodilla: cadera, pie };
  }

  // Torso: la malla va en un subgrupo que «respira» (escala) sin arrastrar cuello ni brazos
  const torso = grupo(cuerpo, PIVOTES.torso, 'torso');
  const torsoMalla = grupo(torso, PIVOTES.torso, 'torsoMalla');
  pieza(torsoMalla, 'torso');
  const luces = { piel: cromo, aros: matAro, reactor: null, nivel: 1 };   // el circuito del pecho y los antebrazos va horneado en `cromo`; los aros, en `matAro`
  if (REACTOR) luces.reactor = reactorPecho(torsoMalla, piezas.torso);

  /* Reactor del pecho: carcasa de grafito encastrada, aro LED exterior, corona de segmentos que gira despacio, núcleo blanco azulado,
     halo de luz y una luz puntual azul que ilumina el cromo de alrededor. Se apoya en la superficie real del torso (punto más adelantado
     y normal media en el centro del pecho), así queda pegado y orientado al cuerpo. Devuelve lo que anima aplicarValores. */
  function reactorPecho(g, indices) {
    if (!indices?.length) return null;
    const CX = 0, CY = -0.127, R = 0.03;
    const P = datos.posiciones, N = normales, n = new T.Vector3();
    let zMax = -Infinity, cuenta = 0;
    const vistos = new Set();
    for (const i of indices) {
      if (vistos.has(i)) continue; vistos.add(i);
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      if (Math.abs(x - CX) > R * 0.6 || Math.abs(y - CY) > R * 0.6 || N[i * 3 + 2] <= 0) continue;
      zMax = Math.max(zMax, z); n.x += N[i * 3]; n.y += N[i * 3 + 1]; n.z += N[i * 3 + 2]; cuenta++;
    }
    if (!cuenta) return null;
    n.normalize();
    const pa = abs.get(g), r = new T.Group(); r.name = 'reactor';
    r.position.set(CX - pa[0], CY - pa[1], zMax - pa[2]);
    r.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), n);
    r.position.addScaledVector(n, -0.0025);   // encastrado: de perfil apenas asoma el borde
    const disco = (geo, mat, z, rotX = 0) => { const m = new T.Mesh(reg(geo), mat); m.position.z = z; m.rotation.x = rotX; r.add(m); return m; };
    disco(new T.CylinderGeometry(R, R * 1.04, 0.016, 64), grafito, -0.004, Math.PI / 2);          // carcasa: medio hundida en el pecho
    disco(new T.TorusGeometry(R * 0.86, R * 0.085, 12, 72), matAro, 0.0042);                      // aro LED exterior
    disco(new T.CircleGeometry(R * 0.78, 64), grafito, 0.0041);                                     // fondo oscuro de la corona
    const corona = new T.Group(); corona.position.z = 0.0052; r.add(corona);
    const matCorona = reg(new T.MeshBasicMaterial({ color: COLOR_CORONA, toneMapped: false }));    // segmentos más claros que el aro: se leen encendidos
    const geoSeg = reg(new T.BoxGeometry(R * 0.2, R * 0.3, 0.002));
    for (let k = 0; k < 10; k++) {                                                                  // corona de 10 segmentos
      const a = (k / 10) * Math.PI * 2, s = new T.Mesh(geoSeg, matCorona);
      s.position.set(Math.sin(a) * R * 0.56, Math.cos(a) * R * 0.56, 0); s.rotation.z = -a; corona.add(s);
    }
    const matNucleo = reg(new T.MeshBasicMaterial({ color: COLOR_NUCLEO, toneMapped: false }));
    disco(new T.CircleGeometry(R * 0.3, 48), matNucleo, 0.0058);                                    // núcleo
    disco(new T.TorusGeometry(R * 0.32, R * 0.04, 8, 48), acero, 0.0058);                           // cerco cromado del núcleo
    // Halo: degradado radial sumado encima (resplandor del núcleo hacia el aro y un poco fuera de la carcasa)
    const lienzoHalo = crearLienzo(256, 256);
    { const c = lienzoHalo.getContext('2d'); const gr = c.createRadialGradient(128, 128, 0, 128, 128, 128);
      gr.addColorStop(0, 'rgba(235,244,255,1)'); gr.addColorStop(0.12, 'rgba(170,205,255,0.95)'); gr.addColorStop(0.3, 'rgba(60,120,255,0.5)');
      gr.addColorStop(0.5, 'rgba(25,80,255,0.22)'); gr.addColorStop(0.75, 'rgba(15,60,255,0.07)'); gr.addColorStop(1, 'rgba(10,50,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 256, 256); }
    const texHalo = reg(new T.CanvasTexture(lienzoHalo)); texHalo.colorSpace = T.SRGBColorSpace;
    const matHalo = reg(new T.MeshBasicMaterial({ map: texHalo, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
    const halo = disco(new T.PlaneGeometry(R * 4.4, R * 4.4), matHalo, 0.0075); halo.renderOrder = 2; halo.name = 'haloReactor';
    // Luz puntual azul delante del pecho: el cromo de alrededor recoge el reflejo y el reactor se nota encendido de verdad
    const luz = new T.PointLight(COLOR_LUZ_REACTOR, LUZ_REACTOR, 0.9, 2); luz.position.z = 0.05; r.add(luz);
    g.add(r);
    return { nucleo: matNucleo, corona, matCorona, halo, matHalo, luz };
  }

  casquete(torso, new T.CylinderGeometry(0.1, 0.104, 0.03, 28), goma, 0, -0.006, 0, 1, 1, 0.8);   // cintura: tapa el corte entre torso y pelvis

  // Cuello y cabeza. La cabeza gira alrededor de su base; el cuello aporta una parte del giro para que el arco sea natural
  const cuello = grupo(torso, PIVOTES.cuello, 'cuello');
  casquete(cuello, new T.SphereGeometry(0.066, 20, 14), goma, 0, 0.005, 0, 1, 0.8, 0.9);
  junta(cuello, 0.071, 0.004, { alto: 0.014 });
  const cabeza = grupo(cuello, PIVOTES.cabeza, 'cabeza');
  const mCabeza = pieza(cabeza, 'cabeza');
  const pa0 = abs.get(cabeza);

  // Orejas: aro azul luminoso grueso alrededor de cada disco (eje en x), pegado al borde exterior del disco
  for (const s of [-1, 1]) {
    // un cerco de grafito (la ranura) y, dentro, el aro LED más fino: se lee como una tira encajada en el borde del disco
    const cerco = new T.Mesh(reg(new T.TorusGeometry(0.074, 0.0095, 10, 56)), grafito), aro = new T.Mesh(reg(new T.TorusGeometry(0.074, 0.0062, 10, 56)), matAro); aro.name = 'aroOreja';
    for (const m of [cerco, aro]) { m.rotation.y = Math.PI / 2; m.position.set(s * 0.292 - pa0[0], 0.212 - pa0[1], -pa0[2]); cabeza.add(m); }
  }

  // Visor propio: cristal curvo que sigue la cara del casco, con marco fino de cromo
  const surf = superficieDelCasco(datos.posiciones, piezas.cabeza);
  const marcoPerfil = [[-0.004, 0.001], [0.0, 0.005], [0.004, 0.0075], [0.008, 0.005], [0.011, 0.0]];
  const geoMarco = anilloSobre(surf, VISOR.ancho + 0.004, VISOR.alto + 0.004, VISOR.esquina, marcoPerfil, VISOR.x, VISOR.y);
  const marco = new T.Mesh(reg(geoMarco), acero); marco.name = 'marcoVisor';
  const pa = abs.get(cabeza); marco.position.set(-pa[0], -pa[1], -pa[2]); cabeza.add(marco);
  const proporcion = VISOR.alto / VISOR.ancho;
  const lienzoVisor = crearLienzo(512, Math.round(512 * proporcion));
  const texVisor = reg(new T.CanvasTexture(lienzoVisor));
  texVisor.colorSpace = T.SRGBColorSpace; texVisor.generateMipmaps = false; texVisor.minFilter = T.LinearFilter;
  const matVisor = reg(new T.MeshPhysicalMaterial({ color: 0x000000, map: texVisor, emissive: 0xffffff, emissiveMap: texVisor, emissiveIntensity: 1, roughness: 0.08, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.06, alphaTest: 0.5, alphaToCoverage: true, toneMapped: false, envMapIntensity: 0.3 }));
  const geoVisor = rejillaSobre(surf, VISOR.ancho, VISOR.alto, VISOR.x, VISOR.y, 0.0005, 48, 14);
  geoVisor.translate(-VISOR.x, -VISOR.y, 0);   // centrada en su origen: así su matriz de mundo dice dónde mira de verdad
  const visor = new T.Mesh(reg(geoVisor), matVisor); visor.name = 'visor';
  visor.position.set(VISOR.x - pa[0], VISOR.y - pa[1], -pa[2]); cabeza.add(visor);

  // Brazos: hombro (con su casquete), brazo, codo y antebrazo con la mano. Los dos lados se construyen con el signo
  const brazos = {};
  for (const [lado, s] of [['I', -1], ['D', 1]]) {
    const hombro = grupo(torso, [s * PIVOTES.hombroX, PIVOTES.hombroY, 0], `hombro${lado}`);
    hombro.rotation.order = 'ZXY';   // primero sube hacia delante y luego se abre (así el brazo conserva su avance al abrirse)
    /* El modelo trae el brazo inclinado hacia fuera: el grupo `eje` lo endereza (a su pivote) para que los giros de la lógica (torsión, adelante,
       abre) actúen sobre un brazo vertical; el «abre» de reposo vuelve a inclinarlo (ver aplicarValores) */
    const eje = grupo(hombro, [s * PIVOTES.hombroX, PIVOTES.hombroY, 0], `eje${lado}`);
    eje.rotation.z = -s * INCLINACION_BRAZO;
    pieza(eje, `brazo${lado}`);
    casquete(eje, new T.SphereGeometry(0.062, 24, 18), acero, 0, 0, 0);
    // collar bajo la esfera del hombro: centrado sobre el eje inclinado del brazo (así queda en columna con el aro del codo, sin montarse)
    const sI = Math.sin(INCLINACION_BRAZO), cI = Math.cos(INCLINACION_BRAZO);
    junta(eje, 0.047, -0.047 * cI, { x: s * 0.047 * sI, alto: 0.016, led: false });   // negro: el azul se queda solo en el codo, que sigue la línea de las tiras del antebrazo
    const codo = grupo(eje, [s * PIVOTES.codoX, PIVOTES.codoY, 0], `codo${lado}`);
    pieza(codo, `antebrazo${lado}`);
    casquete(codo, new T.CylinderGeometry(0.026, 0.028, 0.014, 32), goma, 0, 0.004, 0, 1, 1, 0.85);   // goma del codo: no asoma por encima del aro
    junta(codo, 0.044, 0.004, { alto: 0.014 });   // anillo del codo: tapa el corte entre brazo y antebrazo
    const mano = grupo(codo, [s * PIVOTES.manoX, PIVOTES.manoY, 0], `mano${lado}`);
    junta(mano, 0.037, 0.004, { alto: 0.012 });   // muñeca: sin articulación propia, solo el aro sobre la malla
    brazos[lado] = { hombro, eje, codo, mano };
  }

  // Sombra de contacto suave bajo los pies (círculo con degradado, no mapa de sombras: va fluido en gráficos integrados)
  const lienzoSombra = crearLienzo(128, 128);
  { const c = lienzoSombra.getContext('2d'); const gr = c.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.55, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); }
  const texSombra = reg(new T.CanvasTexture(lienzoSombra));
  const matSombra = reg(new T.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, toneMapped: false }));
  const sombra = new T.Mesh(reg(new T.PlaneGeometry(1.3, 1.3)), matSombra);
  sombra.rotation.x = -Math.PI / 2; sombra.position.set(0, 0.003, 0.03); sombra.renderOrder = -1;

  const escena = new T.Scene();
  escena.add(sombra, raiz);
  return { escena, raiz, cuerpo, torso, torsoMalla, cuello, cabeza, brazos, piernas, visor, matVisor, texVisor, lienzoVisor, sombra, matSombra, recursos, surf, luces };
}

/* Aplica los valores del cerebro al esqueleto. Aquí están los signos de cada eje (ver la cabecera de api3d-logica.js). */
const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function aplicarValores(r, v, t = 0, modo = '') {
  const agacha = v.agacha;
  r.cuerpo.position.y = PIVOTES.cuerpo[1] + v.flota / ESCALA - LARGO_PIERNA * (1 - Math.cos(agacha));   // cadera más baja al agacharse; el pie sigue en el suelo
  r.cuerpo.rotation.set(v.cuerpoPitch, v.cuerpoYaw, -v.cuerpoRoll);
  r.torso.rotation.set(v.torsoPitch, v.torsoYaw, -v.torsoRoll);
  r.torsoMalla.scale.set(1 - 0.006 * v.resp, 1 + 0.014 * v.resp, 1 - 0.006 * v.resp);
  r.cuello.rotation.set(v.cabPitch * 0.35, v.cabYaw * 0.3, -v.cabRoll * 0.3);
  r.cabeza.rotation.set(v.cabPitch * 0.65, v.cabYaw * 0.7, -v.cabRoll * 0.7);
  for (const [lado, s] of [['I', -1], ['D', 1]]) {
    const b = r.brazos[lado], abre = v[`${lado}_abre`];
    /* El brazo del modelo cuelga abierto INCLINACION_BRAZO (≈28°), y en reposo la lógica pide ABRE_REPOSO: la diferencia (`extra`) se suma
       solo cerca del reposo y se desvanece al levantar el brazo, para que 90° sea horizontal y 180° vertical como en el resto de la lógica;
       hacia dentro (abre < 0) también. */
    const extra = INCLINACION_BRAZO - ABRE_REPOSO, c = suave(-0.2, ABRE_REPOSO, abre) * (1 - suave(ABRE_REPOSO, 0.9, abre));
    b.hombro.rotation.set(-v[`${lado}_adelante`], s * v[`${lado}_giro`], s * (abre + extra * c));
    b.codo.rotation.x = -v[`${lado}_codo`];
    // Piernas: el paso balancea una cadera hacia delante y la otra hacia atrás; el pie compensa para quedar plano
    const sp = -s * v.paso, cad = agacha + sp, p = r.piernas[lado];
    p.cadera.rotation.x = -cad; p.pie.rotation.x = cad;
  }
  // Luces del pecho: pulso lento en reposo, más vivo y rápido con la energía (hablar, celebrar), atenuadas al pensar o dormir
  const L = r.luces, e = Math.min(Math.max(v.orejas, 0), 1.2), meta = modo === 'puntos' ? 0.55 : modo === 'dormido' ? 0.4 : 1;
  L.nivel += (meta - L.nivel) * 0.1;
  const pulso = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (0.2 + 2.2 * e * e) * t), amp = 0.05 + 0.05 * e;   // variación pequeña: respira, no parpadea
  const base = v.brillo * L.nivel * (0.8 + 0.17 * e);
  const k = Math.min(1, base * (1 - amp * (1 - pulso)));
  L.piel.emissiveIntensity = EMISIVO * k;       // circuito horneado (pecho, antebrazos)
  L.aros.color.setHex(AZUL_LED).multiplyScalar(0.55 + 0.45 * k);   // juntas y orejas: el azul sube y baja con el mismo pulso
  const R = L.reactor;
  if (R) {   // reactor: late con el resto, más rápido y fuerte con la energía; la corona gira despacio (más deprisa al hablar o celebrar)
    const latido = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (0.5 + 1.8 * e) * t), viva = k * (0.82 + 0.18 * latido);
    R.nucleo.color.setHex(COLOR_NUCLEO).multiplyScalar(0.7 + 0.3 * viva);
    R.matCorona.color.setHex(COLOR_CORONA).multiplyScalar(0.65 + 0.35 * viva);
    R.matHalo.opacity = Math.min(1, 0.45 + 0.55 * viva);
    R.halo.scale.setScalar(0.92 + 0.12 * viva);
    R.luz.intensity = LUZ_REACTOR * (0.4 + 0.9 * viva);
    R.corona.rotation.z = -t * (0.35 + 1.4 * e);
  }
  const alto = Math.min(Math.max(v.flota, 0), 0.5);
  r.sombra.scale.setScalar(1 - alto * 0.8);
  r.matSombra.opacity = 1 - alto * 1.2;
}

/* ───────────── Entorno de estudio, luces y cámara ───────────── */

/* Mapa de entorno procedural (cúpula con degradado y cuatro paneles de luz) para que los metales reflejen algo.
   Sin él, el metal se ve negro. Se genera una vez y se libera todo salvo el resultado. */
function crearEntorno(renderer) {
  const pmrem = new T.PMREMGenerator(renderer);
  const sc = new T.Scene();
  const geos = [], mats = [];
  const cupula = new T.SphereGeometry(30, 32, 16);
  const pos = cupula.attributes.position, col = [];
  const arriba = new T.Color(0xc2c9d6), medio = new T.Color(0x6a7384), abajo = new T.Color(0x2c313a);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 30, c = medio.clone().lerp(y > 0 ? arriba : abajo, Math.abs(y));
    col.push(c.r, c.g, c.b);
  }
  cupula.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const matCupula = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide });
  sc.add(new T.Mesh(cupula, matCupula)); geos.push(cupula); mats.push(matCupula);
  const panel = (w, h, x, y, z, color, fuerza) => {
    const geo = new T.PlaneGeometry(w, h), mat = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(fuerza), side: T.DoubleSide, toneMapped: false });
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.lookAt(0, 1.2, 0); sc.add(m); geos.push(geo); mats.push(mat);
  };
  panel(10, 6, 7, 7, 9, 0xffffff, 3.6);        // luz principal, arriba a la derecha y delante
  panel(6, 8, -9, 3, 6, 0xbcd2ff, 2.2);      // relleno frío a la izquierda
  panel(14, 3, 0, 13, 2, 0xffffff, 2.4);     // tira de luz cenital
  panel(8, 6, 0, 5, -11, 0x7fb2ff, 2.4);     // contraluz azul
  panel(9, 6, -7, 5, -9, 0xffffff, 3);       // luces de atrás, para que la espalda también tenga brillos
  panel(9, 5, 8, 3, -7, 0xdbe6ff, 2.2);
  panel(12, 3, 0, 2.5, 12, 0xeef3ff, 1.6);   // franja baja de relleno delante
  const rt = pmrem.fromScene(sc, 0.03);
  pmrem.dispose();
  geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose());
  return rt;
}

/* ───────────── WebGL ───────────── */

/* true si el navegador puede crear un contexto WebGL 2 (el que necesita three.js). No deja el contexto abierto. */
export function webglDisponible() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
}

/* ───────────── Montaje ───────────── */

/* Monta el robot dentro de `elemento` y devuelve su API, o null si no hay WebGL.
   opciones: tamano (ancho en px; el alto es 1,25 veces), seguir (false para no seguir al puntero), reducido (fuerza el modo sin movimiento). */
export function montar(elemento, opciones = {}) {
  if (!elemento || !webglDisponible()) return null;
  const reducido = opciones.reducido ?? (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (opciones.tamano) { elemento.style.width = `${opciones.tamano}px`; elemento.style.height = `${Math.round(opciones.tamano * 1.25)}px`; }

  let renderer;
  try {
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch { return null; }
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const lienzo = renderer.domElement;
  lienzo.style.cssText = 'display:block;width:100%;height:100%;outline:none';
  lienzo.setAttribute('role', 'img'); lienzo.setAttribute('aria-label', 'Api, el asistente');
  elemento.appendChild(lienzo);

  /* El robot se construye cuando llega el modelo (ver cargar). Hasta entonces no hay nada que pintar y las órdenes (estado, texto,
     girar…) se guardan en el cerebro y en `giro`, así que se pueden dar nada más montar. */
  let robot = null, entorno = null, ctxVisor = null, giro = 0;
  const luces = [];
  const camara = new T.PerspectiveCamera(26, 1, 1, 60);
  const cerebro = crearCerebro({ reducido });
  cerebro.textoReposo('IA');               // en reposo el visor dice «IA»; en los demás estados, los ojos de la emoción
  if (opciones.texto) cerebro.texto(opciones.texto);
  let holo = null, holoVisto = '';

  let ancho = 0, alto = 0, enPantalla = true, paginaOculta = document.hidden, contextoPerdido = false, destruido = false;
  let raf = 0, ultimo = 0, claveCara = '', tMirada = -Infinity;

  /* Encuadra el robot entero (con los brazos arriba y los saltos) para cualquier proporción del elemento */
  function encuadrar() {
    const tan = Math.tan((camara.fov * Math.PI) / 360), altoVista = 2.3, anchoVista = 2.2;
    const d = Math.max(altoVista / 2 / tan, anchoVista / 2 / (tan * camara.aspect));
    camara.position.set(0, 1.12, d); camara.lookAt(0, 0.98, 0);
    camara.updateProjectionMatrix();
  }
  function redimensionar() {
    const w = elemento.clientWidth || 240, h = elemento.clientHeight || Math.round(w * 1.25);
    if (w === ancho && h === alto) return;
    ancho = w; alto = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));   // tope 2: en pantallas 3x el coste no compensa
    renderer.setSize(w, h, false);
    camara.aspect = w / h; encuadrar();
  }

  /* Cuando cambia la cara (parpadeo, ojos que miran, texto) se vuelve a dibujar el visor. La clave agrupa los valores
     en escalones para no repintar el canvas por cambios invisibles. */
  function pintarCara(c) {
    const q = (x, k) => Math.round(x * k);
    const clave = `${c.modo}|${c.texto}|${q(c.abierto, 20)}|${q(c.ox, 25)}|${q(c.oy, 25)}|${q(c.pulso, 12)}|${q(c.brillo, 12)}|${['puntos', 'dormido', 'ansioso', 'enamorado'].includes(c.modo) ? q(c.t, 14) : 0}`;
    if (clave === claveCara) return;
    claveCara = clave;
    pintarVisor(ctxVisor, robot.lienzoVisor.width, robot.lienzoVisor.height, c);
    robot.texVisor.needsUpdate = true;
  }

  /* El cristal del visor solo tiene cara por delante: de espaldas o de canto la GPU lo descarta, así que el texto nunca se ve espejado
     (la prueba «orientacionTexto» de api3d-logica.js sigue vigente para quien dibuje el visor con planos de doble cara). */

  function pintar(valores, cara) {
    if (!robot) return;
    aplicarValores(robot, valores, cara.t, cara.modo);
    pintarCara(cara);
    if (holo) {
      holo.sprite.visible = !!cara.holo;
      if (cara.holo && cara.holo !== holoVisto) { holoVisto = cara.holo; pintarHolo(holo.ctx, cara.holo); holo.textura.needsUpdate = true; }
      holo.sprite.position.y = 1.78 + (reducido ? 0 : 0.05 * Math.sin(cara.t * 2.4));
    }
    renderer.render(robot.escena, camara);
  }
  function pintarEstado() { const { valores, cara } = cerebro.paso(0); pintar(valores, cara); }

  function bucle(ahora) {
    raf = 0;
    if (!debeCorrer()) return;
    const dt = Math.min((ahora - ultimo) / 1000, 0.05); ultimo = ahora;
    if (ahora / 1000 - tMirada > 2.8) cerebro.mirar(null);   // el puntero lleva quieto un rato: vuelve a mirar al frente
    const { valores, cara } = cerebro.paso(dt);
    pintar(valores, cara);
    raf = requestAnimationFrame(bucle);
  }
  const debeCorrer = () => !destruido && enPantalla && !paginaOculta && !reducido && !contextoPerdido;
  function arrancaOPara() {
    if (debeCorrer() && !raf) { ultimo = performance.now(); raf = requestAnimationFrame(bucle); }
    else if (!debeCorrer() && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  /* Con movimiento reducido no hay bucle: cada cambio pide un único fotograma */
  let pidePintado = 0;
  function pintarUnaVez() {
    if (destruido || !reducido || pidePintado) return;
    pidePintado = requestAnimationFrame(() => { pidePintado = 0; if (!destruido) { redimensionar(); pintarEstado(); } });
  }

  // Pausa cuando no se ve: fuera de pantalla (IntersectionObserver) o pestaña oculta (visibilitychange)
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { enPantalla = es[es.length - 1].isIntersecting; arrancaOPara(); }) : null;
  io?.observe(elemento);
  const alCambiarVisibilidad = () => { paginaOculta = document.hidden; arrancaOPara(); };
  document.addEventListener('visibilitychange', alCambiarVisibilidad);
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { redimensionar(); if (reducido) pintarUnaVez(); }) : null;
  ro?.observe(elemento);
  const alPerder = (ev) => { ev.preventDefault(); contextoPerdido = true; arrancaOPara(); };
  const alRecuperar = () => { contextoPerdido = false; claveCara = ''; arrancaOPara(); pintarUnaVez(); };
  lienzo.addEventListener('webglcontextlost', alPerder);
  lienzo.addEventListener('webglcontextrestored', alRecuperar);

  /* Mirada: x, y en píxeles de la ventana (como clientX, clientY) */
  function mirar(x, y) {
    if (x == null) { cerebro.mirar(null); return; }
    if (reducido) return;
    const r = elemento.getBoundingClientRect();
    const m = miradaDesde(x - (r.left + r.width / 2), y - (r.top + r.height * 0.3), r.width, r.height);
    cerebro.mirar(m.x, m.y);
    tMirada = performance.now() / 1000;
  }
  const alPuntero = (ev) => { if (enPantalla) mirar(ev.clientX, ev.clientY); };
  if (opciones.seguir !== false && !reducido) window.addEventListener('pointermove', alPuntero, { passive: true });
  if (opciones.seguir !== false && !reducido) window.addEventListener('pointerdown', alPuntero, { passive: true });

  redimensionar();
  if (opciones.estado) cerebro.estado(opciones.estado);
  arrancaOPara();

  /* Lee el modelo, construye el robot con sus luces y lo deja pintado. Si falla (sin red, fichero ausente) deja constancia en la consola y
     el elemento queda vacío: quien lo use puede comprobar `api.listo` y caer al robot 2D. */
  const urlModelo = opciones.modelo || new URL('./api-modelo.glb', import.meta.url).href;
  const listo = (async () => {
    const datos = leerGLB(await (await fetch(urlModelo)).arrayBuffer());
    const imagen = datos.imagen ? await createImageBitmap(new Blob([datos.imagen.bytes], { type: datos.imagen.tipo }), { imageOrientation: 'none' }) : null;
    if (destruido) { imagen?.close?.(); return false; }
    const tactil = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const tamLuz = opciones.tamLuz || Math.min(tactil ? 2048 : 4096, renderer.capabilities.maxTextureSize || 4096);
    robot = construirRobot(lienzoDOM, { datos, imagen, tamLuz, luces: opciones.luces, anisotropia: Math.min(16, renderer.capabilities.getMaxAnisotropy()) });
    imagen?.close?.();
    ctxVisor = robot.lienzoVisor.getContext('2d');
    const lienzoHolo = lienzoDOM(256, 256), textura = new T.CanvasTexture(lienzoHolo);
    textura.colorSpace = T.SRGBColorSpace;
    const material = new T.SpriteMaterial({ map: textura, transparent: true, depthWrite: false, toneMapped: false });
    holo = { sprite: new T.Sprite(material), ctx: lienzoHolo.getContext('2d'), textura };
    holo.sprite.position.set(0.8, 1.78, 0.35); holo.sprite.scale.set(0.52, 0.52, 1); holo.sprite.visible = false;
    robot.escena.add(holo.sprite);
    robot.recursos.push(textura, material);
    entorno = crearEntorno(renderer);
    robot.escena.environment = entorno.texture; robot.escena.environmentIntensity = 1;
    const luz = (l, x, y, z) => { l.position.set(x, y, z); robot.escena.add(l); luces.push(l); return l; };
    luz(new T.DirectionalLight(0xffffff, 1.3), 2.5, 4, 5);        // principal
    luz(new T.DirectionalLight(0xa5c2ff, 0.7), -4, 1.5, 3);       // relleno frío
    luz(new T.DirectionalLight(0x5aa0ff, 1.4), -2, 3, -4);        // contraluz azul: recorta la silueta sobre fondo oscuro
    luz(new T.DirectionalLight(0x5aa0ff, 1), 2.5, 2, -4);
    robot.escena.add(new T.HemisphereLight(0xffffff, 0x334466, 0.3));
    robot.raiz.rotation.y = giro;
    redimensionar(); pintarEstado(); arrancaOPara();
    return true;
  })().catch((e) => { console.error('Api 3D: no se pudo cargar el modelo', e); return false; });

  return {
    /* Cambia de estado (ver ESTADOS). 'senala' admite { lado: 'izquierda' | 'derecha' } o la forma 'senala:izquierda'. Devuelve false si no existe. */
    estado(nombre, op) { const ok = cerebro.estado(nombre, op); if (ok) pintarUnaVez(); return ok; },
    get estadoActual() { return cerebro.estadoActual; },
    /* Volumen real de la voz (0..1) para acompasar cabeza, brazos y ojos mientras habla; null = sílabas simuladas */
    energia(v) { cerebro.energia(v); },
    /* Texto corto en el visor («IA», «^ ^», «···», «✓»). Sin argumento o con null vuelve a los ojos del estado. */
    texto(t) { cerebro.texto(t); pintarUnaVez(); },
    mirar,
    /* Gira el robot entero sobre su eje (radianes; 0 = de frente, π = de espaldas). Sirve para verlo desde cualquier ángulo. */
    girar(rad) { giro = rad; if (robot) robot.raiz.rotation.y = rad; pintarUnaVez(); },
    /* Promesa que se cumple con true cuando el modelo está cargado y pintado, o con false si no se pudo cargar */
    listo,
    destruir() {
      if (destruido) return;
      destruido = true;
      if (raf) cancelAnimationFrame(raf);
      if (pidePintado) cancelAnimationFrame(pidePintado);
      io?.disconnect(); ro?.disconnect();
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      window.removeEventListener('pointermove', alPuntero); window.removeEventListener('pointerdown', alPuntero);
      lienzo.removeEventListener('webglcontextlost', alPerder); lienzo.removeEventListener('webglcontextrestored', alRecuperar);
      robot?.recursos.forEach((r) => r.dispose());
      luces.forEach((l) => l.dispose?.());
      entorno?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      lienzo.remove();
    },
  };
}

export const Api3D = { montar, webglDisponible, ESTADOS };
export default Api3D;
