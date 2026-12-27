/* Frases retiradas de las páginas de venta y bloques obligatorios de las portadas. Sin navegador.
   Uso: node scripts/prueba-textos.js */
'use strict';
const fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '..');
const lee = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const paginas = fs.readdirSync(RAIZ).filter(f => f.endsWith('.html'));
/* Preguntas frecuentes, guías y textos legales pueden llevar aclaraciones */
const INFORMATIVAS = ['preguntas-frecuentes.html', 'api-oficial-whatsapp-o-whatsapp-business.html', 'asistente-ia-o-recepcionista.html',
  'como-automatizar-citas-por-whatsapp.html', 'cuanto-cuesta-chatbot-whatsapp-pyme.html', 'cuanto-cuesta-un-chatbot-de-whatsapp.html',
  'preparar-negocio-asistente-ia-whatsapp.html', 'que-informacion-necesita-un-asistente-ia.html', 'que-puede-y-no-puede-hacer-un-asistente-ia.html',
  'rgpd-asistentes-ia.html', 'aviso-legal.html', 'cookies.html', 'privacidad.html'];
const RETIRADAS = /no patrocina|ni avala|no son resultados de Api|no clientes de APIbusiness|Tus resultados pueden ser distintos|Conversación ficticia|puede limitar cuentas|Lo que no hace, a propósito|No se garantiza que el hueco|no se da por hecha|No escribas en ella|cifras orientativas inventadas|Meta puede aplicar restricciones|No se garantizan ventas|no se garantiza un puesto|según el alcance acordado|según configuración|Rangos orientativos|No es una previsión ni una promesa|al éxito de otros clientes/i;
/* Nunca, en ninguna página */
const PROHIBIDAS = /extremo a extremo|servidores cifrados|disco cifrado|toda la información (está )?cifrada|100 % segur|imposible de hackear|nunca te bloquear|copias de seguridad (cifradas )?(diarias|automáticas)/i;
/* Fuera las preguntas desplegables y los datos para buscadores: son preguntas frecuentes */
const visible = s => s.replace(/<details\b[\s\S]*?<\/details>/g, ' ').replace(/<script type="application\/ld\+json"[\s\S]*?<\/script>/g, ' ');

const mal = [];
for (const f of paginas) {
  const s = lee(f);
  const p = s.match(PROHIBIDAS); if (p) mal.push(`${f}: «${p[0]}»`);
  if (INFORMATIVAS.includes(f)) continue;
  const r = visible(s).match(RETIRADAS); if (r) mal.push(`${f}: «${r[0]}»`);
}
for (const f of ['index.html', 'colombia.html']) {
  const s = lee(f);
  for (const id of ['seguridad', 'confianza-meta', 'sin-24-horas', 'hace-por-ti']) if (s.split(`id="${id}"`).length !== 2) mal.push(`${f}: falta el bloque #${id}`);
  for (const t of ['Los datos de tus clientes, protegidos', 'Copias de seguridad cifradas', 'Conexión cifrada', 'protocolo Signal', 'Claves de tus conexiones guardadas cifradas',
    'Cada negocio ve solo sus datos', 'No vendemos tus datos', 'Tu número de toda la vida, sin jugártela', 'Tu móvil y Api, a la vez', 'No dependes de las 24 horas', 'Lo que hace por ti']) if (!s.includes(t)) mal.push(`${f}: falta «${t}»`);
}
console.log(mal.length ? 'FALLO\n  ' + mal.join('\n  ') : `BIEN  ${paginas.length} páginas sin frases retiradas y las dos portadas con sus bloques`);
process.exit(mal.length ? 1 : 0);
