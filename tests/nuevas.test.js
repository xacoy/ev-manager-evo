// Autonomía, avisos al calendario y neumáticos, con las funciones reales de index.html.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const a = html.indexOf('/* ---------------- autonomía'), b = html.indexOf('/* ---------------- stats');
const line = re => { const m = re.exec(html); assert.ok(m, String(re)); return m[0]; };
const noDom = new Proxy(function(){}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'forEach' ? () => {} : noDom, apply: () => noDom, set: () => true });
function app(state, extra){
  const ctx = vm.createContext({ state: { tyres: [], tyreLog: [], docs: [], config: {}, carReadings: [], ...state }, document: noDom, window: noDom, VEHICLE_BATTERY_KWH: 74.8, CONS_SOURCES: {}, TextEncoder,
    fmtNum: String, fmtDate: String, nf: (n, d) => Number(n).toFixed(d), carConsumption: () => ({ value: 17, source: 'aec' }), avgEff: () => 1, isoLocal: d => d.toISOString().slice(0, 10), isoToday: () => '2026-12-22', ...extra });
  vm.runInContext([line(/^const dayNum = .*$/m), line(/^const isoFromDay = .*$/m), line(/^function readingList.*$/m), html.slice(html.indexOf('function readingInterval('), html.indexOf('let rdFromId')), html.slice(a, b)].join('\n').replace(/^const /gm, 'var '), ctx);
  return ctx;
}
const lec = (ts, km, aec) => ({ id: ts, ts, date: '2026-12-0' + ts, km, aec });

test('autonomía: batería entre consumo, con las últimas lecturas si hay km suficientes', () => {
  assert.equal(Math.round(app({}).rangeKm(17, 100)), 440);
  assert.equal(app({ carReadings: [lec(1, 1000, 17), lec(2, 1050, 17)] }).rangeInfo().cons, 17);   // 50 km: pocos
  const r = app({ carReadings: [lec(1, 1000, 17), lec(2, 2000, 16)] }).rangeInfo();
  assert.ok(Math.abs(r.cons - 15) < 1e-9);   // (16·2000 − 17·1000) / 1000
});
test('calendario: líneas de 75 bytes, textos escapados, aviso previo solo si es futuro', () => {
  const c = app({}), t = c.buildIcs([{ id: 'doc-1', name: 'Caduca: Seguro; a todo riesgo, ñandú ' + 'á'.repeat(60), date: '2027-06-10', info: '' }, { id: 'doc-2', name: 'ITV', date: '2026-12-30', info: '' }], 30, new Date('2026-12-22T09:00:00Z'));
  t.split('\r\n').forEach(l => assert.ok(Buffer.byteLength(l) <= 75, l));
  assert.equal(t.match(/BEGIN:VEVENT/g).length, 3);
  assert.match(t, /DTSTART:20270511T100000/); assert.match(t, /Seguro\\; a todo riesgo\\, /);
  assert.equal(t.replace(/\r\n/g, '').includes('\n'), false);
});
test('neumáticos: al cambiar de juego los km del guardado ya no se mueven', () => {
  const c = app({ tyres: [{ id: 1, kmBefore: 0, mountedKm: 0, mountedDate: '2026-01-01' }, { id: 2, kmBefore: 500, mountedKm: null }] }), [x, y] = c.state.tyres;
  assert.equal(c.tyreKm(x, 9000), 9000);
  c.unmountTyres(9000, null); y.mountedKm = 9000; y.mountedDate = '2026-11-01';
  assert.equal(c.tyreKm(x, 20000), 9000); assert.equal(c.tyreKm(y, 9100), 600); assert.equal(c.activeTyre().id, 2);
});
test('neumáticos: edad por DOT, presión en bar y desgaste', () => {
  const c = app({ tyreLog: [{ id: 1, set: 1, setKm: 0, d: [8, 8, 8, 8] }, { id: 2, set: 1, setKm: 10000, d: [7, 7, 6.4, 7] }] });
  assert.ok(Math.abs(c.tyreAge('5125', '2026-12-22') - 1) < .03); assert.equal(c.tyreAge('5499', '2026-12-22'), null); assert.equal(c.tyreAge('', '2026-12-22'), null);
  assert.equal(c.toBar(250), 2.5); assert.equal(c.toBar(2.5), 2.5); assert.ok(Math.abs(c.toBar(36) - 2.48) < .01);
  const t = c.treadInfo({ id: 1 }); assert.equal(t.min, 6.4); assert.equal(t.left, 30000);
  assert.match(c.pressureWarn({ pf: 2.5, pr: 2.5 }, [2.5, 2.5, 2.2, 2.5]), /trasera izquierda/); assert.equal(c.pressureWarn({}, [2.5, 2.5, 2.5, 2.5]), '');
});
