// Lectura de la captura de la app de BYD: palabras tal como las devuelve el lector de texto, con sus fallos reales.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const i = html.indexOf('function parseBydShot('), fn = html.slice(i, html.indexOf('\n}\n', i) + 2);
const ctx = vm.createContext({}); vm.runInContext(fn, ctx);
const P = `Recientemente 205 216|50 377 216|km 440 216|Consumo 160 334|de 254 333|energia 332 337|medio 438 333|1 107 433|6.4 184 433|kW-h/100km 345 442|Consumo 149 559|de 228 558|potencia 301 561|8.2 405 556
|en 465 751|los 526 747|tltimos 633 747|7 724 748|dias 785 747|35 149 963|28 148 1071|20.6 192 1158|14 149 1287|7 149 1395|0 149 1503|16-12 176 1547|17-12 291 1547|1812 406 1547|1912 522 1547|2012 637 1547|21-12 752 1547|Hoy 868 1550
|acumulado 545 1750|Consumo 149 1887|medio 383 1886|Kilometraje 605 1890|total 706 1886|acumulado 158 1918|2,511, 605 1942|16.9uwn/100m 199 1973|22/12/26 251 2119`;
const palabras = k => P.split('|').map(l => { const [t, x, y] = l.trim().split(' '); return { t, x: x * k, y: y * k }; });

for(const k of [1, 0.6, 1.43]) test('la captura se lee a cualquier tamaño (' + k + ')', () => {
  const o = ctx.parseBydShot(palabras(k), 1008 * k);
  assert.deepEqual([o.recent, o.aec, o.km, o.date], [16.4, 16.9, 2511, '2026-12-22']);
  assert.deepEqual([...o.daily], [20.6, null, null, null, null, null, null]);   // las cifras de la tarjeta de arriba no son días
});
