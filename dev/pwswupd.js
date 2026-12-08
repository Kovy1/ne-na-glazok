/* Автообновление (ТЗ 08.12.2026): релизная страница на http регистрирует sw.js; новая сборка подхватывается без чистки кеша, баннер, перезагрузка сама; фокус и набранный текст её откладывают;
   без сети и при медленной сети — из кеша; чужие адреса не портят кеш страницы; переход со старого воркера (кеш без сети) — одна перезагрузка. Метка «ТТК нет» — в меню, фильтре и списке. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const SRC = process.argv[2] || 'kbzhu.html', sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
const root = path.join(__dirname, '..'), SW = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
assert.ok(/^var BUILD='[^']*',CACHE='nng-'\+BUILD,FONTS='nng-fonts';$/.test(SW.split('\n')[2]), 'строка 3 sw.js — в прежнем виде');
const OLD = "'use strict';var C='nng-old';self.addEventListener('install',function(e){e.waitUntil(caches.open(C).then(function(c){return c.addAll(['./','index.html']);}));});self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim());});self.addEventListener('message',function(e){if(e.data==='skip')self.skipWaiting();});self.addEventListener('fetch',function(e){if(new URL(e.request.url).origin!==location.origin)return;e.respondWith(caches.open(C).then(function(c){return c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true}).then(function(h){return h||fetch(e.request);});}));});";
let html = fs.readFileSync(path.resolve(SRC), 'utf8'), ver = 1, delay = 0, down = false, oldSw = false, pwa = true;
if (!/^\s*<!doctype/i.test(html)) html = '<!doctype html><html><head><meta charset="utf-8"></head><body>' + html;
const page = () => html.replace(/(<script)/, "<script>" + (pwa ? 'window.KBZHU_RELEASE=1;' : 'window.KBZHU_RELEASE=0;') + 'window.VER=' + ver + ';</script>$1');
const srv = http.createServer(async (q, s) => {
  const u = q.url.split('?')[0]; if (down) return q.socket.destroy();
  const out = (t, b) => { s.writeHead(200, { 'content-type': t, 'cache-control': 'max-age=600' }); s.end(b); };
  if (u === '/app/sw.js') return out('text/javascript', oldSw ? OLD : SW.replace(/var BUILD='[^']*'/, "var BUILD='v" + ver + "'"));
  if (u === '/app/' || u === '/app/index.html') { if (delay) await sleep(delay); return out('text/html; charset=utf-8', page()); }
  if (u === '/app/test/') return out('text/html', 'OTHER');
  if (/\.(png|webmanifest)$/.test(u)) return out(/png$/.test(u) ? 'image/png' : 'application/json', fs.readFileSync(path.join(root, path.basename(u))));
  s.writeHead(404); s.end();
});
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const U = 'http://127.0.0.1:' + srv.address().port + '/app/';
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const mk = async () => { const c = await browser.newContext({ viewport: { width: 1200, height: 900 } }), p = await c.newPage(); p.loads = 0; p.on('load', () => p.loads++); p.on('pageerror', e => errs.push(e.message)); return p; };
  const V = p => p.evaluate(() => window.VER).catch(() => 0), ctl = p => p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
  const till = async (f, m, t = 15000) => { for (let i = 0; i < t / 100; i++) { if (await f()) return; await sleep(100); } assert.fail(m); };
  const ready = p => p.waitForFunction(() => window.kbzhuSpec && document.querySelector('#view > *'), null, { timeout: 20000 });
  const clear = p => p.evaluate(() => sessionStorage.removeItem('kbzhu:pwaAt'));
  const P = await mk(); await P.goto(U); await ready(P); await ctl(P); await sleep(2500);
  assert.strictEqual(P.loads, 1, 'первый запуск воркера страницу не перезагружает');
  console.log('1 OK: воркер зарегистрирован, лишней перезагрузки нет');
  // новая сборка: перезагрузка страницы сразу даёт новую версию, затем баннер и одна перезагрузка сама
  ver = 2; await P.reload(); assert.strictEqual(await V(P), 2, 'новая страница из сети без чистки кеша');
  await P.waitForFunction(() => /Вышла новая версия приложения, обновится само/.test((document.querySelector('#upBar') || {}).innerText || '') && document.querySelector('#upBar [data-act="pwaGo"]'), null, { timeout: 15000 });
  await till(() => P.loads === 3, 'перезагрузилась сама'); await ready(P); await sleep(4000); assert.strictEqual(P.loads, 3, 'цикла нет');
  console.log('2 OK: новая версия, баннер, одна перезагрузка сама');
  // открытая страница, человек печатает: перезагрузка ждёт
  await clear(P); ver = 3; await P.evaluate(() => { const i = document.createElement('input'); i.id = 'tt'; i.type = 'text'; i.style.cssText = 'position:fixed;top:0;left:0;z-index:9999'; document.body.appendChild(i); i.focus(); });
  await P.keyboard.type('текст'); await P.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
  await P.waitForFunction(() => /обновится само/.test((document.querySelector('#upBar') || {}).innerText || ''), null, { timeout: 15000 }); await sleep(3000);
  assert.strictEqual(P.loads, 3, 'фокус в поле — ждёт'); await P.evaluate(() => document.activeElement.blur()); await sleep(2500);
  assert.strictEqual(P.loads, 3, 'набранный и не отправленный текст — ждёт');
  await P.evaluate(() => { document.querySelector('#tt').value = ''; }); const t0 = Date.now(); await till(() => P.loads === 4, 'после ввода перезагрузилась'); assert.ok(Date.now() - t0 >= 1000, 'не раньше 1,2 с');
  assert.strictEqual(await V(P), 3);
  console.log('3 OK: ввод откладывает перезагрузку');
  // сразу следующая сборка: вторая автоматическая перезагрузка за минуту не делается, работает кнопка
  await ready(P); ver = 4; await P.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
  await P.waitForSelector('#upBar [data-act="pwaGo"]', { timeout: 15000 }); await sleep(2500); assert.strictEqual(P.loads, 4); await P.click('#upBar [data-act="pwaGo"]'); await till(() => P.loads === 5, 'кнопка «Обновить»'); assert.strictEqual(await V(P), 4);
  console.log('4 OK: не чаще раза в минуту, кнопка работает');
  await ready(P); delay = 6000; let t = Date.now(); await P.reload(); t = Date.now() - t; assert.ok(await V(P) === 4 && t < 5800, 'медленная сеть — из кеша: ' + t); delay = 0; await sleep(3500);
  await P.goto(U + 'test/'); assert.ok(/OTHER/.test(await P.content()), 'другой адрес — свой ответ');
  down = true; await P.goto(U); assert.strictEqual(await V(P), 4, 'без сети открывается приложение, а не чужая страница'); down = false;
  console.log('5 OK: медленная сеть, без сети, чужой адрес');
  // как у пользователей сейчас: старый воркер и страница без регистрации
  oldSw = true; pwa = false; ver = 5; const O = await mk(); await O.goto(U); await ready(O); await O.evaluate(() => navigator.serviceWorker.register('sw.js')); await ctl(O);
  oldSw = false; pwa = true; ver = 6; await O.reload(); assert.strictEqual(await V(O), 5, 'первое открытие после выпуска — ещё старая копия');
  await till(() => O.evaluate(() => caches.keys().then(k => k.includes('nng-v6') && !k.includes('nng-old'))), 'новый воркер включился сам, старый кеш удалён'); await O.reload(); assert.strictEqual(await V(O), 6, 'после одной перезагрузки — новая');
  console.log('6 OK: со старого кеша — одна перезагрузка');
  // метка «ТТК нет»
  await O.setInputFiles('#specFile', 'fixtures/spec/spec_test.xlsx'); await O.waitForSelector('#specCard'); if (await O.$('[data-act="specReg"]')) await O.selectOption('[data-act="specReg"]', '');
  while (await O.$('#specCard [data-act="specTake"]')) await O.click('#specCard [data-act="specTake"]'); if (await O.$('[data-act="specNewAll"]')) await O.click('[data-act="specNewAll"]'); await O.click('[data-act="specApply"]'); await sleep(400);
  assert.strictEqual(await O.locator('#specNoTtk .trow .ttkno').count(), 3);
  await O.evaluate(() => document.querySelector('#tabs [data-tab="menu"]').click()); await sleep(400);
  assert.deepStrictEqual(await O.$$eval('#mList .mrow .mn small .ttkno', e => e.map(x => x.textContent + '|' + x.title)), Array(3).fill('ТТК нет|Карта загружена из ресурсной спецификации 1С: документа ТТК нет'));
  await O.click('[data-act="mFlt"][data-f="nottk"]'); await sleep(200); assert.strictEqual(await O.locator('#mList .mrow[data-rid]').count(), 3);
  console.log('7 OK: «ТТК нет» в меню, списке и фильтре');
  assert.deepStrictEqual(errs, []);
  console.log('PWSWUPD OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
