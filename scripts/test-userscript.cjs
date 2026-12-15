const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const html = fs.readFileSync('index.html', 'utf8');
const template = html.slice(html.indexOf('var tl=`// ==UserScript=='), html.indexOf(';function nl(e)'));
const detector = html.slice(html.indexOf('ll=2,ul=document.documentElement'), html.indexOf('var hl=[`115`'));
assert.match(html, /var il=tl,/);
assert.ok(html.includes('new Blob([il]') && html.includes('await rl(il)'));
assert.ok(html.includes('<meta name="ltx-app"'));
for (const origin of ['https://jasna-ltx-site-96j.pages.dev', 'https://example.org', 'http://localhost:8874']) {
  const location = new URL(origin);
  const source = vm.runInNewContext(template + ';tl', {location});
  assert.equal(source.match(/^\/\/ @match\s+(.+)$/m)[1], location.protocol + '//' + location.hostname + '/*');
  assert.ok(!source.includes('ltx.libray.workers.dev'));
  for (const early of [true, false]) {
    const events = new Map();
    let notify;
    const dataset = new Proxy({}, {
      set(obj, key, value) {
        assert.ok(events.has('ltx115:test') && events.has('ltx115:add'));
        obj[key] = value;
        notify?.();
        return true;
      }
    });
    const document = {
      documentElement: {dataset},
      querySelector: selector => selector === 'meta[name="ltx-app"]',
      addEventListener: (type, fn) => events.set(type, fn)
    };
    const ctx = vm.createContext({
      document, location, F: value => ({value}), J: fn => ({get value(){return fn();}}),
      MutationObserver: class {
        constructor(fn) { this.fn = fn; }
        observe(el, opts) { if (opts.attributeFilter.includes('data-ltx115')) notify = this.fn; }
      }
    });
    vm.runInNewContext(source, {document, location: new URL('https://unrelated.example')});
    assert.equal(events.size, 0);
    if (early) vm.runInContext(source, ctx);
    vm.runInContext('var ' + detector, ctx);
    if (!early) {
      assert.equal(ctx.pl.value, 'none');
      vm.runInContext(source, ctx);
    }
    assert.equal(ctx.pl.value, 'ok');
  }
  console.log('OK', origin);
}
