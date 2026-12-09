/* 103.8: версии и обновление. Два профиля с разными прошлыми сборками приходят к одной без Ctrl+F5; «Вы видите версию X, на сервере Y»; ввод не теряется;
   застрявшая страница — «Обновить принудительно» (кеш страницы удаляется, данные нет, без сети не удаляется ничего); проверка не чаще раза в 15 минут;
   без сети — из кеша с «данные на <дата, время>». Всё на локальном сервере и имитации общей базы. SHOT=<папка> — скриншоты. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), vm = require('vm');
const { startGas } = require('./sync/gasserver');
const SRC = process.argv[2] || 'kbzhu.html', sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [], SHOT = process.env.SHOT;
const root = path.join(__dirname, '..'), SW = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
let html = fs.readFileSync(path.resolve(SRC), 'utf8'); if (!/^\s*<!doctype/i.test(html)) html = '<!doctype html><html><head><meta charset="utf-8"></head><body>' + html;
const B = { '103.3': 202612061000, '103.5': 202612071000, '103.8': 202612081500, '103.9': 202612091500, '103.10': 202612101500 };
const page = v => html.replace(/APP_SHOW='[\d.]+'/, "APP_SHOW='" + v + "'").replace(/(<script)/, '<script>window.KBZHU_RELEASE=1;window.KBZHU_BUILD=' + B[v] + ';</script>$1');
let pg = '103.3', sw = '103.3', down = false, swReq = 0;
const srv = http.createServer((q, s) => {
  const u = q.url.split('?')[0]; if (down) return q.socket.destroy(); const out = (t, b) => { s.writeHead(200, { 'content-type': t, 'cache-control': 'max-age=600' }); s.end(b); };
  if (u === '/app/sw.js') { swReq++; return out('text/javascript', SW.replace(/var BUILD='[^']*'/, "var BUILD='" + B[sw] + "-0123456789'")); }
  if (u === '/app/' || u === '/app/index.html') return out('text/html; charset=utf-8', page(pg));
  if (/\.(png|webmanifest)$/.test(u)) return out(/png$/.test(u) ? 'image/png' : 'application/json', fs.readFileSync(path.join(root, path.basename(u)))); s.writeHead(404); s.end();
});
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const U = 'http://127.0.0.1:' + srv.address().port + '/app/';
  const gs = await startGas(); vm.runInContext('setup()', gs.gas.ctx);
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const till = async (f, m, t = 20000) => { for (let i = 0; i < t / 100; i++) { try { if (await f()) return; } catch (e) {} await sleep(100); } assert.fail(m); };
  const mk = async v => { pg = sw = v; const c = await browser.newContext({ viewport: { width: 1280, height: 900 } }), p = await c.newPage(); p.loads = 0; p.on('load', () => p.loads++); p.on('pageerror', e => errs.push(e.message)); await p.goto(U); await ready(p); await p.evaluate(() => localStorage.setItem('kbzhu:whatsnew', '999')); await p.waitForFunction(() => navigator.serviceWorker.controller); return p; };
  const ready = p => p.waitForFunction(() => window.kbzhuSpec && document.querySelector('#view > *'), null, { timeout: 20000 }), foot = p => p.evaluate(() => document.querySelector('#relFoot').textContent), bar = p => p.evaluate(() => (document.querySelector('#upBar') || {}).innerText || ''), upd = p => p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => 1));
  const has = v => new RegExp('версия ' + v.replace('.', '\\.') + ' · сборка ' + B[v] + '$');
  const A = await mk('103.3'), C = await mk('103.5'); await till(async () => has('103.3').test(await foot(A)) && has('103.5').test(await foot(C)), 'разные версии: ' + await foot(A) + ' / ' + await foot(C));
  // выпуск: у A вкладка открыта и человек печатает, C открывает страницу заново
  await A.evaluate(() => { document.querySelector('#tabs [data-tab="menu"]').click(); const i = document.createElement('textarea'); i.id = 'tt'; i.style.cssText = 'position:fixed;bottom:0;left:0;z-index:9999'; document.body.appendChild(i); i.focus(); }); await A.keyboard.type('не потерять');
  pg = sw = '103.8'; await upd(A); await till(async () => /Вы видите версию 103\.3, сборка 202612061000, на сервере 103\.8, сборка 202612081500/.test(await bar(A)), 'баннер с версиями'); await sleep(2500);
  assert.deepStrictEqual([A.loads, await A.inputValue('#tt')], [1, 'не потерять']); if (SHOT) await A.screenshot({ path: SHOT + '/upd-banner.png' });
  console.log('1 OK: версия и сборка в подвале, баннер X/Y, ввод на месте');
  await C.reload().catch(() => {}); await ready(C); await A.fill('#tt', ''); await A.evaluate(() => document.activeElement.blur()); await till(async () => has('103.8').test(await foot(A)) && has('103.8').test(await foot(C)), 'одна версия'); await sleep(3500); await ready(A); await ready(C);
  if (SHOT) { await A.screenshot({ path: SHOT + '/upd-pc1.png' }); await C.screenshot({ path: SHOT + '/upd-pc2.png' }); }
  console.log('2 OK: профиль 1 —', (await foot(A)).slice(16), '| профиль 2 —', (await foot(C)).slice(16));
  // проверка обновлений не чаще раза в 15 минут
  const n0 = swReq; for (let i = 0; i < 5; i++) await C.evaluate(() => { window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(800); assert.strictEqual(swReq, n0, 'первая проверка уже была');
  await C.evaluate(() => { const d = Date.now; Date.now = () => d() + 16 * 60000; window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(800); assert.strictEqual(swReq, n0 + 1, 'через 16 минут — одна');
  console.log('3 OK: focus и возврат на вкладку — не чаще раза в 15 минут');
  // воркер новый, страница застряла на прежней
  await C.evaluate(() => { sessionStorage.removeItem('kbzhu:pwaAt'); localStorage.setItem('zz', 'данные'); }); sw = "103.9"; await C.reload().catch(() => {}); await ready(C); await upd(C).catch(() => {});
  await till(async () => /Версия не обновилась/.test(await bar(C)) && await C.$('[data-act="pwaForce"]'), 'кнопка принудительного обновления'); const l1 = C.loads; await sleep(3000); assert.strictEqual(C.loads, l1, 'цикла нет'); assert.ok(/при открытии страницы и раз в 15 минут; сайт может отдавать новую сборку с задержкой до 10 минут/.test(await bar(C))); if (SHOT) await C.screenshot({ path: SHOT + '/upd-force.png' });
  down = true; await C.click('[data-act="pwaForce"]'); await sleep(900); assert.ok(await C.evaluate(() => caches.keys().then(k => k.some(x => /^nng-\d/.test(x)))), 'без сети кеш не удаляется'); assert.strictEqual(C.loads, l1); down = false;
  pg = '103.9'; await C.click('[data-act="pwaForce"]'); await till(async () => has('103.9').test(await foot(C)), 'обновилась принудительно'); assert.strictEqual(await C.evaluate(() => localStorage.getItem('zz')), 'данные'); await sleep(1500); assert.ok(!/Версия не обновилась/.test(await bar(C)));
  console.log('4 OK: «Обновить принудительно»: без сети кеш цел, с сетью версия сменилась, данные на месте');
  // без сети: страница из кеша, дата данных
  await C.evaluate(() => document.querySelector('#tabs [data-tab="sync"]').click()); await C.waitForSelector('#syConn'); await C.fill('#sy-url', gs.url); await C.fill('#sy-name', 'Технолог'); await C.fill('#sy-code', 'adm-5678'); await C.click('[data-act="syConnect"]'); await C.waitForFunction(() => kbzhuSpec.S.sy.loaded, null, { timeout: 30000 });
  await till(() => C.evaluate(() => caches.keys().then(k => Promise.all(k.filter(x => /^nng-\d/.test(x)).map(x => caches.open(x).then(c => c.match('./'))))).then(a => a.some(Boolean))), 'страница снова в кеше'); assert.ok(!/данные на/.test(await bar(C)));
  down = true; await C.context().setOffline(true); await C.reload(); await ready(C); await till(async () => /Нет связи: данные на \d\d\.\d\d\.\d{4}, \d\d:\d\d/.test(await bar(C)), 'плашка с датой: ' + await bar(C)); await till(async () => has('103.9').test(await foot(C)), 'версия без сети'); if (SHOT) await C.screenshot({ path: SHOT + '/upd-offline.png' });
  console.log('5 OK: без сети из кеша,', (await bar(C)).match(/данные на [^\n]*/)[0]); await C.context().setOffline(false); down = false;
  assert.deepStrictEqual(errs, []); console.log('PWUPD OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
