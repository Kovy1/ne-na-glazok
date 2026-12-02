/* Папки меню не пропадают:
   1) у технолога на устройстве пропали свои папки (смена пользователя на устройстве, браузер очистил хранилище) — общие папки не затираются пустыми, а возвращаются на устройство;
   2) после смены пользователя на устройстве сверка с общими папками начинается заново;
   3) у сотрудника первый запрос общих папок не прошёл (сбой сети) — запрос повторяется, меню раскладывается по папкам. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), vm = require('vm');
const { startGas } = require('./sync/gasserver');
const SRC = process.argv[2] || 'kbzhu.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errs = [];
(async () => {
  const gs = await startGas();
  vm.runInContext('setup()', gs.gas.ctx);
  const E = 'ed-1234', A = 'adm-5678';
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef', by: 'Технолог' }, b)).text);
  const rec = (name, output) => ({ name, output, rows: [], ref: {}, ttk: {}, sell: { main: 100 } });
  assert.ok(post({ op: 'publish', code: A, items: [
    { kind: 'rec', sid: 'r-111', name: 'Суп с луком', baseRev: 0, json: rec('Суп с луком', 250) },
    { kind: 'rec', sid: 'r-222', name: 'Борщ', baseRev: 0, json: rec('Борщ', 300) },
    { kind: 'rec', sid: 'r-333', name: 'Плов', baseRev: 0, json: rec('Плов', 200) },
  ] }).ok);
  assert.ok(post({ op: 'layPut', code: A, cats: [{ n: 'Первые блюда', r: ['r-111', 'r-222'] }, { n: 'Вторые блюда', r: ['r-333'] }] }).ok);
  const srvCats = () => gs.gas.parseOut(gs.gas.get({ a: 'lay', code: A, by: 'x' })).data.cats.map(c => c.n + ':' + c.r.length).join(', ');

  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const url = 'file://' + path.resolve(SRC);
  const mk = async (name, failLay) => {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 1000 } }); const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(name + ': ' + e.message));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    let fails = failLay || 0;
    page.layHits = 0;
    await page.route(u => u.href.startsWith(gs.url) && /[?&]a=lay(&|$)/.test(u.href), r => { page.layHits++; if (fails > 0) { fails--; return r.abort(); } return r.continue(); });
    await page.goto(url);
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'menu'); });
    await page.reload(); await page.waitForSelector('#view > *');
    return page;
  };
  const connect = async (page, name, code) => {
    await page.evaluate(() => { localStorage.setItem('kbzhu:tab', 'sync'); }); await page.reload(); await page.waitForSelector('#view > *');
    await page.fill('#sy-url', gs.url); await page.fill('#sy-name', name); await page.fill('#sy-code', code);
    await page.click('[data-act="syConnect"]');
    await page.waitForFunction(() => { const e = document.querySelector('#sym-conn'); return e && !e.hidden && /Подключено/.test(e.textContent); }, null, { timeout: 30000 });
  };
  const cats = p => p.evaluate(() => { const S = kbzhuLay.S; return kbzhuLay.cats().map(c => c.name + ':' + Object.values(S.recipes).filter(r => r.cat === c.id).length).join(', '); });
  const want = 'Первые блюда:2, Вторые блюда:1';

  // 1. технолог: папки пришли из общей базы
  const T = await mk('admin');
  await connect(T, 'Технолог', A);
  await T.waitForFunction(() => kbzhuLay.cats().length === 2 && Object.values(kbzhuLay.S.recipes).filter(r => r.cat).length === 3, null, { timeout: 20000 });
  assert.strictEqual(await cats(T), want);
  // папки на устройстве пропали (браузер очистил хранилище и т. п.); сверка не должна отправить пустую раскладку
  await T.evaluate(() => { const S = kbzhuLay.S; S.cfg.menu = { cats: [] }; Object.values(S.recipes).forEach(r => { delete r.cat; }); return kbzhuLay.refresh(); });
  await sleep(2500);
  console.log('после потери папок: устройство —', await cats(T), '| общая база —', srvCats());
  assert.strictEqual(srvCats(), 'Первые блюда:2, Вторые блюда:1', 'общие папки не затёрты');
  assert.strictEqual(await cats(T), want, 'папки вернулись на устройство');
  console.log('1 OK: пустые папки технолога не затирают общие');

  // 2. смена пользователя на устройстве: подпись сверки сбрасывается вместе с данными
  const r2 = await T.evaluate(() => kbzhuAc.clear().then(() => [kbzhuLay.S.sy.cfg.layLs === undefined, kbzhuLay.S.sy.cfg.laySh === undefined, kbzhuLay.cats().length]));
  assert.deepStrictEqual(r2, [true, true, 0], JSON.stringify(r2));
  await T.evaluate(() => kbzhuLay.refresh()); await sleep(1500);
  assert.strictEqual(srvCats(), 'Первые блюда:2, Вторые блюда:1', 'после смены пользователя общие папки целы');
  assert.strictEqual(await T.evaluate(() => kbzhuLay.cats().map(c => c.name).join(', ')), 'Первые блюда, Вторые блюда');
  console.log('2 OK: смена пользователя не затирает общие папки');

  // 3. сотрудник: первый запрос папок падает, повтор раскладывает меню
  const P = await mk('editor', 1);
  await connect(P, 'Повар', E);
  await P.waitForFunction(() => kbzhuLay.S.sy.cfg.laySh === 1 && kbzhuLay.cats().length === 2, null, { timeout: 25000 }).catch(() => {});
  console.log('сотрудник: запросов папок', P.layHits, '| папки —', await cats(P));
  assert.ok(P.layHits >= 2, 'запрос повторён');
  assert.strictEqual(await cats(P), want);
  await P.evaluate(() => { document.querySelector('#tabs [data-tab="menu"]').click(); }); await sleep(500);
  const v = await P.evaluate(() => [!!document.querySelector('#mFolders'), document.querySelectorAll('.mfold').length]);
  assert.deepStrictEqual(v, [false, 2], 'у сотрудника общие папки: блок «Папки меню» скрыт, меню разложено');
  console.log('3 OK: сбой первого запроса папок у сотрудника');

  assert.deepStrictEqual(errs, []);
  console.log('PWLAYGUARD OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
