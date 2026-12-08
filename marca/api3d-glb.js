/* Api 3D · lector mínimo de GLB (sin three.js ni DOM: se puede probar con node).
   Solo entiende lo que trae el modelo de Api: una malla, una primitiva de triángulos con POSITION y TEXCOORD_0 (opcional NORMAL),
   índices de 16 o 32 bits y, como mucho, una textura PNG/JPEG embebida en un bufferView. Sin compresión ni extensiones. */

const TIPOS = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const COMPONENTES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/* Lee un accesor y devuelve una copia compacta (alineada) con su tipo natural */
function leerAccesor(json, bin, i) {
  const a = json.accessors[i], bv = json.bufferViews[a.bufferView];
  const [Tipo, bytes] = TIPOS[a.componentType] || [];
  if (!Tipo) throw new Error(`GLB: tipo de componente ${a.componentType} no admitido`);
  const n = COMPONENTES[a.type], base = (bv.byteOffset || 0) + (a.byteOffset || 0), paso = bv.byteStride || n * bytes;
  const salida = new Tipo(a.count * n);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const leer = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) salida[k * n + c] = dv[leer](base + k * paso + c * bytes, true);
  return salida;
}

/* bytes: ArrayBuffer o Uint8Array con el fichero .glb entero.
   Devuelve { posiciones: Float32Array, uvs: Float32Array|null, indices: Uint32Array, normales: Float32Array|null,
              imagen: { bytes: Uint8Array, tipo: 'image/png' }|null, material: { color: [r,g,b,a], metalico, rugoso } } */
export function leerGLB(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.byteLength < 20 || dv.getUint32(0, true) !== 0x46546c67) throw new Error('GLB: cabecera «glTF» no encontrada');
  if (dv.getUint32(4, true) !== 2) throw new Error('GLB: solo versión 2');
  let json = null, bin = null, p = 12;
  while (p + 8 <= u8.byteLength) {
    const largo = dv.getUint32(p, true), tipo = dv.getUint32(p + 4, true), ini = p + 8;
    if (ini + largo > u8.byteLength) throw new Error('GLB: bloque truncado');
    if (tipo === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(u8.subarray(ini, ini + largo)));
    else if (tipo === 0x004e4942 && !bin) bin = u8.subarray(ini, ini + largo);
    p = ini + largo + ((4 - (largo % 4)) % 4);
  }
  if (!json || !bin) throw new Error('GLB: falta el bloque JSON o el BIN');
  const prim = json.meshes?.[0]?.primitives?.[0];
  if (!prim || (prim.mode ?? 4) !== 4) throw new Error('GLB: se espera una primitiva de triángulos');
  const posiciones = leerAccesor(json, bin, prim.attributes.POSITION);
  const uvs = prim.attributes.TEXCOORD_0 != null ? leerAccesor(json, bin, prim.attributes.TEXCOORD_0) : null;
  const normales = prim.attributes.NORMAL != null ? leerAccesor(json, bin, prim.attributes.NORMAL) : null;
  let indices;
  if (prim.indices != null) { const r = leerAccesor(json, bin, prim.indices); indices = r instanceof Uint32Array ? r : Uint32Array.from(r); }
  else { indices = new Uint32Array(posiciones.length / 3); for (let i = 0; i < indices.length; i++) indices[i] = i; }
  let imagen = null;
  const mat = json.materials?.[prim.material ?? 0], pbr = mat?.pbrMetallicRoughness || {};
  const idTex = pbr.baseColorTexture?.index, img = idTex != null ? json.images?.[json.textures?.[idTex]?.source] : null;
  if (img?.bufferView != null) {
    const bv = json.bufferViews[img.bufferView], ini = bv.byteOffset || 0;
    imagen = { bytes: bin.slice(ini, ini + bv.byteLength), tipo: img.mimeType || 'image/png' };
  }
  return { posiciones, uvs, normales, indices, imagen, material: { color: pbr.baseColorFactor || [1, 1, 1, 1], metalico: pbr.metallicFactor ?? 1, rugoso: pbr.roughnessFactor ?? 1 } };
}
