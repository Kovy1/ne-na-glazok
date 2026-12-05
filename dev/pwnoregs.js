/* P4: общему коду не назначены регионы — прямое сообщение вместо «рассчитанных ТТК нет»; предупреждение технологу; после назначения карты приходят */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert');
const { startGas } = require('./sync/gasserver');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errs = [];
(async () => {
  const gs = await startGas();
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const url = 'file://' + path.resolve('kbzhu.html'), A = 'adm-5678';
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef', by: 'Технолог' }, b)).text);
  require('vm').runInContext('setup()', gs.gas.ctx);
  const ing = { name: 'Лук', p: 1, f: 1, c: 1, kind: 'table', source: '', price: 130, priceUnit: 'kg', packG: 1000 };
  const rec = n => ({ name: n, output: 250, rows: [{ ing: 'i-a', in: 'Лук', net: 50, gross: 50, share: 100 }], ref: {}, ttk: { num: '1' }, sell: { main: 180 } });
  assert.ok(post({ op: 'publish', code: A, items: [{ kind: 'ing', sid: 'i-a', name: 'Лук', baseRev: 0, json: ing }, { kind: 'rec', sid: 'r-1', name: 'Суп', baseRev: 0, json: rec('Суп') }, { kind: 'rec', sid: 'r-2', name: 'Борщ', baseRev: 0, json: rec('Борщ') }] }).ok);
  for (const r of ['editor', 'finance', 'viewer', 'audit']) assert.ok(post({ op: 'rssc', code: A, role: r, regs: [] }).ok, r);
  const mk = async (code, name, tab) => {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 1000 } }); const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(name + ': ' + e.message));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.goto(url);
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); });
    await page.reload(); await page.waitForSelector('#syConn');
    await page.fill('#sy-url', gs.url); if (await page.$('#sy-name')) await page.fill('#sy-name', name); await page.fill('#sy-code', code); await page.click('[data-act="syConnect"]');
    await page.waitForFunction(() => { const e = document.querySelector('#sym-conn'); return e && !e.hidden && !/Проверяю|Читаю/.test(e.textContent); }, null, { timeout: 30000 });
    await sleep(2500);
    await page.evaluate(t => { kbzhuC1.S.tab = t; kbzhuC1.render(); }, tab); await sleep(400);
    return page;
  };
  const txt = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, sel);
  // 1. технолог: предупреждение на обзоре
  const T = await mk(A, 'Технолог', 'home');
  await T.waitForSelector('#usNoReg', { timeout: 15000 }).catch(async e => { console.log('DBG', await T.evaluate(() => JSON.stringify({sh: kbzhuC1.S.sy.us.shared, busy: kbzhuC1.S.sy.us.busy, err: kbzhuC1.S.sy.us.err, tried: kbzhuC1.S.sy.us.hmTried, tab: kbzhuC1.S.tab}))); throw e; });
  const w = await txt(T, '#usNoReg'); console.log('технолог:', w); assert.ok(/У общих кодов 4 не назначены регионы: по ним база пустая/.test(w));
  // 2. коды без регионов: сообщение вместо «рассчитанных ТТК нет»
  // v103: аудит видит все регионы — сообщения «регионы не назначены» у него нет
  { const P = await mk('aud-7788', 'Аудит', 'menu'); const t = await txt(P, '#view'); assert.ok(!/не назначил вам регионы/.test(t) && await P.evaluate(() => Object.keys(kbzhuC1.S.recipes).length) === 2, 'аудит: ' + t.slice(0, 120)); await P.context().close(); }
  for (const [code, nm, tab] of [['ed-1234', 'Кузя', 'menu'], ['view-3456', 'Шеф', 'home']]) {
    const P = await mk(code, nm, tab);
    const t = await txt(P, '#view'); console.log(code, '→', t.slice(0, 110));
    assert.ok(/Технолог ещё не назначил вам регионы/.test(t) && /разделе «Пользователи»/.test(t), code + ': ' + t);
    assert.ok(!/Рассчитанных ТТК пока нет/.test(t));
    await P.context().close();
  }
  // 3. назначение main всем общим кодам → карты приходят, правка у шефа и аудита закрыта
  for (const r of ['editor', 'finance', 'viewer', 'audit']) assert.ok(post({ op: 'rssc', code: A, role: r, regs: ['main'] }).ok, r);
  for (const [code, nm, ro] of [['ed-1234', 'Кузя', false], ['fin-9012', 'Финансы', false], ['view-3456', 'Шеф', true], ['aud-7788', 'Аудит', true]]) {
    const P = await mk(code, nm, 'menu');
    const n = await P.evaluate(() => Object.keys(kbzhuC1.S.recipes).length), t = await txt(P, '#view');
    const roFlag = await P.evaluate(() => kbzhuC1.ro());
    console.log(code, 'карт:', n, ro ? 'только чтение: ' + roFlag : '');
    assert.strictEqual(n, 2, code); assert.ok(!/не назначил вам регионы/.test(t));
    assert.strictEqual(roFlag, ro, code + ': правка ' + (ro ? 'закрыта' : 'открыта'));
    await P.context().close();
  }
  await T.evaluate(() => { kbzhuC1.S.sy.us.shared = null; kbzhuC1.S.sy.us.hmTried = 0; kbzhuC1.render(); }); await sleep(2500);
  await T.evaluate(() => kbzhuC1.render()); await sleep(300);
  assert.strictEqual(await txt(T, '#usNoReg'), '', 'после назначения предупреждения нет');
  assert.deepStrictEqual(errs, [], errs.join('\n'));
  console.log('NOREGS OK'); await browser.close(); gs.close(); process.exit(0);
})().catch(e => { console.log('FAIL', e && e.message); console.log(errs.join('\n')); process.exit(1); });
