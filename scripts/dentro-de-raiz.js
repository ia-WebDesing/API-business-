/* Fichero local que corresponde a la ruta de una URL, o null si cae fuera de la raíz (%2e%2e%2f, %5c…). */
'use strict';
const path = require('path');
module.exports = (raiz, ruta) => {
  const f = path.resolve(path.join(raiz, decodeURIComponent(ruta))), r = path.relative(path.resolve(raiz), f);
  return r === '..' || r.startsWith('..' + path.sep) || path.isAbsolute(r) ? null : f;
};
