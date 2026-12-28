// Pruebas de los cálculos con las funciones reales de index.html (sin navegador ni dependencias): node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// Saca una declaración de primer nivel: hasta la primera línea en que el código compila por sí solo.
function decl(name){
  const m = new RegExp('^(?:function ' + name + '\\(|(?:const|let) ' + name + ' ?=)', 'm').exec(html);
  assert.ok(m, 'no existe ' + name + ' en index.html');
  const lines = html.slice(m.index, m.index + 20000).split('\n');
  for(let i = 1; i <= lines.length; i++){
    const src = lines.slice(0, i).join('\n');
    try{ new vm.Script(src); return src.replace(/^(const|let) /, 'var '); }catch(e){ /* sigue con la línea siguiente */ }
  }
  throw new Error('no se pudo leer ' + name);
}
const NAMES = ['VEHICLE_BATTERY_KWH','HOME_RATE','CHARGE_EFF','CHARGE_TYPES','CO2_FUEL','FUEL_WORD','refFuel','chargeFuel','fuelWordOf','fuelSrc','fuelHas','fuelStamp','effOf','avgEff','kwhIsEst','kwhPerPercentWall','kwhOf','currentHomeRate','homeRateOf','homeEstCost',
  'chargeCostOf','chargeCostIsAuto','getCurrentKm','consumptionIsReliable','getChargeWindow','socSegments','getSocConsumption','carConsumption','consumptionSource','computeAvgConsumption',
  'savingsConsumption','currentFuelPrice','fuelPriceInfo','fuelPriceForDate','chargeFuelIsEst','chargeFrozenValues','chargeWorkSaving','chargeSavingParts','computeSavings','readingList','readingInterval',
  'CAR_PURCHASE_MIN','looksLikePurchase','otherCosts','dayNum','costShare','inRange','odoPoints','kmDriven','consumptionByTrip','monthLabel','placeKind','monthSeries','readingsConsumption','periodMetrics',
  'firstRecordIso','dataStartIso','isoFromDay','futureRenewals','forecast','SEASONS','SEASON_MIN_KM','seasonConsumption','isFastCharge','BAT_MIN_N','BAT_MIN_DAYS','batteryTrend','batteryNow','rangeInfo','rangeKm','CONS_SOURCES','fmtNum','csvCell','csvText','chargesCsv','monthsCsv'];
const CODE = NAMES.map(decl).join('\n');

const HOY = '2026-12-22';
function app(state){
  const ctx = vm.createContext({
    state: { charges: [], carReadings: [], ...state, config: { avgConsumption: 17, electricRate: 0.15, refConsumption: 6.5, fuelPrice: 1.35, ...(state.config || {}) } }, fuelAuto: null,
    chargeTs: c => new Date(c.date + 'T' + (c.time || '00:00')).getTime(), maintList: () => state.taller || [],
    isoToday: () => HOY, isoLocal: () => HOY, shortDate: d => d
  });
  vm.runInContext(CODE, ctx);
  return ctx;
}
const cerca = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, a + ' no es ' + b);
const carga = (id, date, km, s0, s1, kwh, cost, location, extra) => ({ id, date, time: '20:00', km, socStart: s0, socEnd: s1, kwh, cost, location, cons: 18, refL: 6.5, rate: 0.15, homeRate: 0.114, fuelPrice: 1.4, fuelEst: false, ...extra });
const CARGAS = [carga(1, '2026-10-05', 500, 40, 90, 41, 4.67, 'Casa'), carga(2, '2026-11-05', 900, 20, 80, 50, 0, 'Trabajo'), carga(3, '2026-12-05', 1300, 15, 85, 58, 25, 'Ionity')];
const lectura = (date, km, aec) => ({ id: +new Date(date), ts: +new Date(date + 'T10:00'), date, time: '10:00', km, aec });
const suma = l => l.reduce((s, x) => s + x.km, 0);

test('los km de los meses suman el cuentakilómetros', () => {
  const a = app({ charges: CARGAS, carReadings: [lectura('2026-12-20', 1500, 15)], config: { currentKm: 1500 } });
  const m = a.monthSeries(null, null);
  assert.equal(m.map(x => x.key + ':' + x.km).join(' '), '2026-10:500 2026-11:400 2026-12:600');
  assert.equal(suma(m), a.getCurrentKm());
  assert.equal(a.kmDriven('2026-12-01', '2026-12-31'), 600);
});
test('los km escritos a mano cuentan el día en que se escribieron', () => {
  const a = app({ charges: CARGAS.slice(0, 2), config: { currentKm: 1200, currentKmDate: '2026-12-10' } });
  assert.equal(a.monthSeries(null, null).map(x => x.km).join(), '500,400,300');
});
test('un registro con menos km que otro anterior no resta ni cuenta dos veces', () => {
  const a = app({ charges: [...CARGAS, carga(4, '2026-12-10', 1100, null, null, 10, 1, 'Casa'), carga(5, '2026-12-15', 1400, null, null, 10, 1, 'Casa')] });
  assert.equal(suma(a.monthSeries(null, null)), 1400);
  assert.equal(a.kmDriven('2026-12-01', '2026-12-31'), 500);
});
test('manda el consumo del coche; sin lecturas, el del % de batería, y después el configurado', () => {
  const s = { charges: CARGAS, carReadings: [lectura('2026-12-20', 1500, 15)] };
  let c = app(s).carConsumption();
  assert.equal(c.source, 'aec'); assert.equal(c.value, 15); cerca(c.wall, 15 / 0.9);
  const a = app({ charges: CARGAS }); c = a.carConsumption();
  assert.equal(c.source, 'soc'); cerca(c.value, (70 + 65) / 100 * a.VEHICLE_BATTERY_KWH / 800 * 100);
  c = app({}).carConsumption();
  assert.equal(c.source, 'config'); assert.equal(c.value, 17); assert.equal(c.wall, 17);
});
test('consumo de un periodo: entre lecturas si hay km suficientes; si no, por % de batería', () => {
  const l = [lectura('2026-11-30', 1000, 16), lectura('2026-12-20', 1500, 15)];
  let m = app({ charges: CARGAS, carReadings: l }).periodMetrics('2026-12-01', '2026-12-31');
  assert.equal(m.consSrc, 'aec'); cerca(m.cons, (15 * 1500 - 16 * 1000) / 500);
  m = app({ charges: CARGAS, carReadings: [lectura('2026-11-30', 1400, 16), lectura('2026-12-20', 1500, 15.9)] }).periodMetrics('2026-12-01', '2026-12-31');
  assert.equal(m.consSrc, 'soc');
});
test('las cargas sin tipo conservan el 10 % de pérdidas', () => {
  const a = app({}), c = { socStart: 20, socEnd: 80, kwh: null };
  cerca(a.kwhOf(c), 0.6 * a.VEHICLE_BATTERY_KWH / 0.9);
  cerca(a.kwhOf({ ...c, ctype: 'lenta', eff: 0.9 }), a.kwhOf(c));
  cerca(a.kwhOf({ ...c, ctype: 'rapida', eff: 0.95 }), 0.6 * a.VEHICLE_BATTERY_KWH / 0.95);
  assert.equal(a.effOf({ eff: 'x' }), 0.9); assert.equal(a.effOf({ eff: 9 }), 0.9);
});
test('la misma energía en la batería da los mismos km en carga lenta y rápida', () => {
  const a = app({ carReadings: [lectura('2026-12-20', 1500, 15)] });
  const km = eff => a.chargeSavingParts({ kwh: 45 / eff, cost: 10, date: HOY, fuelPrice: 1.4, ...a.chargeFrozenValues(eff) }).km;
  cerca(km(0.9), 300); cerca(km(0.95), 300);
});
const doc = (category, date, price, extra) => ({ category, name: category, date, price, noCount: false, expires: '', ...extra });
test('coste total: el seguro se reparte por días y el pagado cuenta entero en su mes', () => {
  const docs = [doc('Seguro', '2026-12-01', 365, { expires: '2027-12-01' }), doc('Facturas', '2026-11-10', 50), doc('Taller', '2026-11-10', 999), doc('Multas', '2026-11-11', 80, { noCount: true }), doc('Facturas', '2026-09-10', 38000)];
  const a = app({ charges: CARGAS, docs, config: { currentKm: 1500, currentKmDate: '2026-12-20' } });
  const m = a.periodMetrics(null, null);
  cerca(m.oCost, 415); cerca(m.oUsed, 50 + 22);   // del 1 al 22 de diciembre, a 1 € al día
  cerca(m.total, 29.67 + 415); cerca(m.costKm, (29.67 + 72) / 1500);
  assert.equal(a.monthSeries(null, null).map(x => x.other).join(), '0,50,365');
  // los trozos de cada periodo suman el total
  cerca(['2026-10-31', '2026-11-30', '2026-12-31'].reduce((s, d) => s + a.periodMetrics(d.slice(0, 8) + '01', d).oUsed, 0), m.oUsed);
});
test('el seguro no cambia el ahorro frente a la gasolina', () => {
  const b = app({ charges: CARGAS, docs: [doc('Seguro', '2026-12-01', 365)] });
  cerca(b.computeSavings().saved, app({ charges: CARGAS }).computeSavings().saved);
});
test('el pasado no cambia: ajustes, lecturas o cargas nuevas no reescriben el ahorro registrado', () => {
  const antes = app({ charges: CARGAS }).computeSavings();
  // cifras fijas: 149 kWh a 18 kWh/100 km frente a 6,5 l/100 km a 1,40 €/l
  cerca(antes.gas, 149 / 18 * 6.5 * 1.4); cerca(antes.elec, 29.67); cerca(antes.work, 50 * 0.114);
  const nueva = carga(9, '2026-12-21', 1700, 10, 80, 60, 30, 'Ionity', { cons: 17, ctype: 'rapida', eff: 0.95 });
  const b = app({ charges: [...CARGAS, nueva], carReadings: [lectura('2026-12-20', 1500, 13)], config: { avgConsumption: 25, refConsumption: 9, electricRate: 0.9, homeRate: 0.5, fuelPrice: 3 } });
  const solo = b.chargeSavingParts(nueva), total = b.computeSavings();
  cerca(total.gas - solo.gas, antes.gas); cerca(total.elec - solo.cost, antes.elec); cerca(total.work, antes.work);
});

/* ---- pestaña Datos ---- */
const poliza = (id, date, expires, price, category) => ({ id, date, expires, price, category: category || 'Seguro', name: 'Póliza' });
const mas = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

test('los kWh en casa, trabajo y fuera suman los del mes', () => {
  const m = app({ charges: CARGAS }).monthSeries(null, null);
  m.forEach(x => cerca(x.home + x.work + x.out, x.kwh));
  assert.deepEqual([...m].map(x => [x.home, x.work, x.out]), [[41, 0, 0], [0, 50, 0], [0, 0, 58]]);
  assert.equal(app({}).isoFromDay(app({}).dayNum('2026-12-22')), '2026-12-22');
  cerca(m[2].price, 25 / 58); cerca(m[1].price, 0);
});

test('el consumo de los meses y el de las estaciones dan el mismo peso a cada km', () => {
  const a = app({ charges: CARGAS }), it = a.consumptionByTrip().items, wh = it.reduce((s, t) => s + t.value * t.km, 0);
  cerca(a.monthSeries(null, null).reduce((s, x) => s + (x.cons || 0) * it.filter(t => t.date.startsWith(x.key)).reduce((n, t) => n + t.km, 0), 0), wh);
  const e = a.seasonConsumption();
  cerca(e.reduce((s, x) => s + x.kwh, 0) * 100, wh);
  assert.deepEqual([...e].map(x => x.km), [400, 0, 0, 400]);   // diciembre es invierno; noviembre, otoño
  assert.equal(e[1].value, null);
});

test('la previsión suma energía, renovaciones y taller sin contar nada dos veces', () => {
  const a = app({ charges: CARGAS, docs: [poliza(1, '2025-12-28', '2026-12-28', 380), poliza(2, '2024-12-28', '2025-12-28', 300)] });
  const f = a.forecast('2026-12-31');
  assert.equal(f.left, 9);
  cerca(f.energy, (4.67 + 0 + 25) / 79 * 9);
  assert.deepEqual([...f.renew].map(x => [x.date, x.cost]), [['2026-12-28', 380]]);   // solo la póliza vigente
  cerca(f.total, f.energy + 380);
  assert.equal(f.maint, null);   // sin un año de historial no se inventa el taller
  assert.equal(a.forecast('2027-12-31').renew.length, 2);
  assert.equal(app({ charges: [carga(1, '2026-12-10', 100, 20, 80, 50, 5, 'Casa')] }).forecast('2026-12-31'), null);
});

test('una póliza caducada sin renovar no se prevé', () => {
  assert.equal(app({ docs: [poliza(1, '2025-06-01', '2026-06-01', 380)] }).futureRenewals('2027-12-31').length, 0);
});

test('la batería no se valora hasta tener bastantes cargas y tiempo', () => {
  const mk = (n, cada, f) => Array.from({ length: n }, (_, i) => carga(i, mas('2025-10-01', i * cada), 1000 + i, 20, 80, f(i), 5, 'Casa'));
  assert.equal(app({ charges: mk(10, 40, () => 50) }).batteryTrend().ready, false);
  assert.equal(app({ charges: mk(40, 5, () => 50) }).batteryTrend().ready, false);
  const igual = app({ charges: mk(40, 10, i => 50 + (i % 2)) }).batteryTrend();
  assert.ok(igual.ready && Math.abs(igual.pct) <= igual.margin);
  const baja = app({ charges: mk(40, 10, i => (i < 20 ? 50 : 47.5) + (i % 2) * .4) }).batteryTrend();
  assert.ok(baja.pct < -4 && baja.pct > -6 && Math.abs(baja.pct) > baja.margin);
});

test('el CSV se abre bien en Excel y un lugar no puede ser una fórmula', () => {
  const a = app({ charges: [carga(1, '2026-12-05', 1300, 15, 85, 58.5, 25, '=HYPERLINK("http://x";"y")')] });
  const l = a.chargesCsv(null, null).split('\r\n');
  assert.equal(l[0].charCodeAt(0), 0xFEFF);
  assert.match(l[1], /;"'=HYPERLINK\(""http:\/\/x"";""y""\)";/);
  assert.match(l[1], /;58,5;no;25;0,4274;Gasolina;1,4;/);
  assert.equal(a.csvCell(-3.5), '-3,5');
  assert.equal(a.monthsCsv(null, null).trim().split('\r\n').length, 2);
});

test('los periodos cerrados y sus comparaciones', () => {
  const code = ['STATS_MONTHS', 'shiftMonths', 'isoLocal', 'statsRange'].map(decl).join('\n');
  const en = (p, hoy) => { class D extends Date { constructor(...x){ x.length ? super(...x) : super(hoy + 'T12:00:00'); } } const c = vm.createContext({ Date: D, statsPeriod: p, statsCustom: {} }); vm.runInContext(code, c); const r = c.statsRange(); return [r.from, r.to, r.pfrom, r.pto]; };
  assert.deepEqual(en('pm', '2027-01-31'), ['2026-12-01', '2026-12-31', '2026-11-01', '2026-11-30']);
  assert.deepEqual(en('py', '2027-03-05'), ['2026-01-01', '2026-12-31', '2025-01-01', '2025-12-31']);
  assert.deepEqual(en('y', '2027-03-05'), ['2027-01-01', '2027-03-05', '2026-01-01', '2026-03-05']);
});
test('cambiar el coche anterior no toca las cargas ya registradas', () => {
  const a = app({ charges: CARGAS }), antes = JSON.stringify([a.computeSavings().gas, a.periodMetrics(null, null).co2]);
  a.state.config.refFuel = 'diesel'; a.state.config.refConsumption = 5;
  assert.equal(JSON.stringify([a.computeSavings().gas, a.periodMetrics(null, null).co2]), antes);
  assert.equal(a.computeSavings().word, 'gasolina');
});
test('una carga nueva con coche diésel usa el precio y el CO₂ del gasóleo', () => {
  const a = app({ charges: [...CARGAS], config: { refFuel: 'diesel', refConsumption: 5 } });
  a.fuelAuto = { price: 1.4, history: [{ date: '2026-12-20', price: 1.4 }], diesel: { price: 1.6, history: [{ date: '2026-12-20', price: 1.55 }] } };
  const c = { ...carga(9, '2026-12-20', 1600, null, null, 18, 2, 'Casa'), ...a.chargeFrozenValues(0.9), cons: 18, fuelPrice: undefined };
  a.fuelStamp(c);
  assert.equal(c.refFuel, 'diesel'); assert.equal(c.fuelPrice, 1.55); assert.equal(c.fuelEst, false);
  const r = a.chargeSavingParts(c); cerca(r.gas, 5 * 1.55); cerca(r.co2, 5 * 2.68);
  const vieja = carga(8, '2026-12-20', 1600, null, null, 18, 2, 'Casa', { fuelPrice: undefined, fuelEst: undefined });
  a.fuelStamp(vieja); assert.equal(vieja.fuelPrice, 1.4);   // las de antes siguen con gasolina
  a.state.charges.push(c); assert.equal(a.computeSavings().word, 'combustible');
});
test('la batería de ahora baja con los km anotados después de la última carga', () => {
  const a = app({ charges: CARGAS, carReadings: [lectura('2026-12-01', 1100, 15), lectura('2026-12-20', 1400, 15)], config: { currentKm: 1400 } });
  const b = a.batteryNow(); assert.equal(b.km, 100); cerca(b.pct, 85 - 100 * b.cons / a.VEHICLE_BATTERY_KWH);
  assert.equal(app({ charges: CARGAS }).batteryNow().pct, 85);                                    // sin km nuevos: el de la carga
  assert.equal(app({ charges: CARGAS, config: { currentKm: 3000 } }).batteryNow().pct, null);     // no cuadra: falta una carga
  assert.equal(app({}).batteryNow(), null);
});
