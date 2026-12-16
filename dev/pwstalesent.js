/* 111.7: отметка «На проверке» у позиции, которой больше нет в очереди технолога, снимается после «Обновить» */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path');
const { startGas } = require('./sync/gasserver');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SRC = process.argv[2] || 'kbzhu.html';
let fails = 0, n = 0; const errs = [];
const ok = (c, m) => { n++; if (c) console.log('ok   ' + m); else { fails++; console.log('FAIL ' + m); } };
const T_ = (name, p, f, c, extra) => Object.assign({ name, p, f, c, kind: 'table', source: '' }, extra || {});
const ref = { label: '', p: null, f: null, c: null, kcal: null, tol: 10, basis: '100' };
const seed = { ings: { a1: T_('Мука пшеничная в/с', 10.3, 1.1, 68, { price: 50 }), a2: T_('Соль', 0, 0, 0, { price: 20 }) },
  recipes: { r1: { name: 'Тесто', output: 100, rows: [{ rid: 'a', ing: 'a1', net: 100, share: 100, tname: 'Мука' }], ref } }, cfg: {} };
(async () => {
  const gs = await startGas();
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const P = await (await browser.newContext({ viewport: { width: 1200, height: 1100 } })).newPage();
  P.on('pageerror', e => errs.push(e.message));
  await P.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const txt = s => P.evaluate(q => { const e = document.querySelector(q); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, s);
  const until = async (fn, t, what) => { const t0 = Date.now(); while (Date.now() - t0 < (t || 30000)) { if (await fn()) return true; await sleep(300); } throw new Error('не дождались: ' + what); };
  await P.goto('file://' + path.resolve(SRC));
  await P.evaluate(d => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); localStorage.setItem('kbzhu:sync', JSON.stringify({ cfg: { pubDocs: false } })); localStorage.setItem('kbzhu:v1', JSON.stringify(d)); }, seed);
  await P.reload(); await P.waitForSelector('#syConn');
  await P.fill('#sy-url', gs.url); await P.fill('#sy-name', 'Технолог'); await P.fill('#sy-code', 'adm-5678'); await P.click('[data-act="syConnect"]');
  await P.waitForFunction(() => { const e = document.querySelector('#sym-conn'); return e && !e.hidden && !/Проверяю|Читаю/.test(e.textContent); }, null, { timeout: 30000 }); await sleep(1500);
  await P.click('#sy-pub'); await until(async () => /Опубликовано: /.test(await txt('#sym-send')), 40000, 'публикация'); await sleep(1500);
  // новое сырьё и новая ТТК — отправляем на проверку (не «Опубликовать сразу»), как в жалобе
  await P.evaluate(() => { const d = JSON.parse(localStorage.getItem('kbzhu:v1')); d.ings.n1 = { name: 'Сало соленое', p: 1.4, f: 90, c: 0, kind: 'table', source: '' };
    d.recipes.r2 = { name: 'Блинчики с грибами 168г', output: 168, rows: [{ rid: 'a', ing: 'a1', net: 45.8, share: 100, tname: 'Мука' }], ref: { label: '', tol: 10, basis: '100' } }; localStorage.setItem('kbzhu:v1', JSON.stringify(d)); });
  await P.reload(); await P.waitForSelector('#cab'); await sleep(2500);
  await P.click('[data-act="cabSeg"][data-s="tasks"]'); await P.waitForSelector('#sy-send');
  ok(/Отправить на проверку: 2/.test(await txt('#sy-send')), 'в «Мои изменения» 2 новые позиции');
  await P.click('#sy-send'); await until(async () => /Отправлено/.test(await txt('#sym-send')), 30000, 'отправка'); await sleep(1500);
  const st = async () => P.evaluate(() => [...document.querySelectorAll('#syMine .syrow')].map(r => r.querySelector('b').textContent + ':' + r.querySelector('.syst .tstat').textContent).join(' | '));
  ok(/Сало соленое:На проверке/.test(await st()) && /Блинчики с грибами 168г:На проверке/.test(await st()), 'после отправки обе «На проверке»: ' + await st());
  // очередь на месте — «Обновить» отметки не снимает
  await P.click('[data-act="cabSeg"][data-s="review"]'); await P.click('#syPend [data-act="syRefresh"]'); await sleep(3500);
  ok(/На проверке · 1/.test(await txt('#syPend h2')), 'технолог видит предложение в очереди');
  await P.click('[data-act="cabSeg"][data-s="tasks"]'); await sleep(300);
  ok(/Сало соленое:На проверке/.test(await st()) && /Блинчики с грибами 168г:На проверке/.test(await st()), 'пока предложение в очереди — отметки остаются');
  // предложение исчезло из общей базы (как у пользователя: «На проверке · 0»), отметки на устройстве остались
  const sh = gs.gas.sheets['Предложения']; sh._sh.rows.splice(1); Object.keys(gs.gas.cache).forEach(k => delete gs.gas.cache[k]);
  await P.evaluate(() => { window.__t = []; new MutationObserver(() => window.__t.push(document.querySelector('#toast').textContent)).observe(document.querySelector('#toast'), { childList: true, characterData: true, subtree: true }); });
  await P.click('[data-act="cabSeg"][data-s="review"]'); await P.click('#syPend [data-act="syRefresh"]'); await sleep(4000);
  ok(/На проверке · 0/.test(await txt('#syPend h2')), 'очередь пустая — «На проверке · 0»');
  const fl = await P.evaluate(() => window.__t.join(' | '));
  await P.click('[data-act="cabSeg"][data-s="tasks"]'); await sleep(300);
  ok(/Сало соленое:Новое/.test(await st()) && /Блинчики с грибами 168г:Новое/.test(await st()), 'устаревшие отметки сняты, позиции снова «Новое»: ' + await st());
  ok(/Сняты отметки «На проверке» у позиций, которых больше нет в очереди технолога: 2\. Их можно опубликовать\./.test(fl), 'сообщение: ' + fl);
  ok(/Опубликовать сразу: 2/.test(await txt('#sy-pub')), 'кнопка «Опубликовать сразу: 2» доступна');
  await P.click('#sy-pub'); await until(async () => /Опубликовано/.test(await txt('#sym-send')), 30000, 'публикация после снятия'); await sleep(1500);
  const pub = gs.gas.rows('Общая база').map(r => String(r[2] || r[3]));
  ok(gs.gas.rows('Общая база').some(r => r.join('|').includes('Сало соленое')) && gs.gas.rows('Общая база').some(r => r.join('|').includes('Блинчики с грибами 168г')), 'обе позиции опубликованы в общей базе');
  ok(!(await P.$('#syMine .syrow')), '«Мои изменения» пусты');
  ok(!errs.length, 'ошибок на странице нет ' + errs.join('; '));
  console.log(fails ? 'PWSTALESENT FAIL ' + fails + ' из ' + n : 'PWSTALESENT OK ' + n + '/' + n);
  await browser.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e); process.exit(1); });
