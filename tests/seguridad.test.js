// Comprobaciones de seguridad: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('la política de contenido solo permite esta web y Google', () => {
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  const hosts = [...new Set(csp.match(/https?:\/\/[^ ;]+/g))].sort();
  assert.deepEqual(hosts, ['https://accounts.google.com', 'https://oauth2.googleapis.com', 'https://www.googleapis.com']);
  assert.ok(!csp.includes('*') && !csp.includes("'unsafe-eval'") && csp.includes("base-uri 'none'"));
});
test('solo se carga código de otro sitio desde Google', () => {
  const src = [...html.matchAll(/(?:sc\.src = '|<script[^>]+src=")(https?:[^'"]+)/g)].map(m => m[1]);
  assert.deepEqual(src, ['https://accounts.google.com/gsi/client']);
});
test('el código de terceros guardado no ha cambiado', () => {
  const sums = fs.readFileSync(path.join(root, 'vendor/SHA256SUMS'), 'utf8').trim().split('\n').map(l => l.split(/ +/));
  assert.equal(sums.length, fs.readdirSync(path.join(root, 'vendor/tesseract-5.1.1')).length);
  for(const [sum, f] of sums) assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'vendor', f))).digest('hex'), sum, f);
});
test('solo se enseñan PDF e imágenes que no pueden llevar código', () => {
  const viewable = new Function(/function viewableType[\s\S]*?\n}/.exec(html)[0] + '; return viewableType;')();
  for(const m of ['application/pdf', 'image/jpeg', 'image/png', 'image/heic']) assert.equal(viewable(m), m);
  for(const m of ['text/html', 'image/svg+xml', 'application/xhtml+xml', 'text/xml', '', null, 'image/png;text/html']) assert.equal(viewable(m), '');
});
test('todos los campos de los formularios tienen etiqueta', () => {
  const sin = [...html.matchAll(/<(?:input|select|textarea)\b[^>]*\bid="(\w+)"[^>]*>/g)].filter(m => !/type="hidden"|aria-label/.test(m[0]) && !html.includes('for="' + m[1] + '"') && !new RegExp('<label[^>]*>(?:(?!</label>)[\\s\\S])*id="' + m[1] + '"').test(html)).map(m => m[1]);
  assert.deepEqual(sin, []);
});

test('las pestañas tienen nombre aunque en el móvil se oculte su texto', () => {
  const tabs = html.match(/<button[^>]*class="tab-item"[^>]*>/g);
  assert.equal(tabs.length, 5);
  tabs.forEach(t => assert.match(t, /aria-label="[^"]+"/));
});
