/* P1: история цен 1С ссылается на id сырья другого браузера — связь по sid, восстановление по подтверждению, вторая чистая копия */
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
  const srv = (a, extra) => gs.gas.parseOut(gs.gas.get(Object.assign({ a, code: A }, extra || {}))).data;
  require('vm').runInContext('setup()', gs.gas.ctx);
  const ing = (name, price) => ({ name, p: 1, f: 1, c: 90, kind: 'table', source: 'табл', price, priceUnit: 'kg', packG: 1000 });
  assert.ok(post({ op: 'publish', code: A, items: [
    { kind: 'ing', sid: 'i-sug', name: 'Сахар-песок', baseRev: 0, json: ing('Сахар-песок', 90.28) },
    { kind: 'ing', sid: 'i-flr', name: 'Мука пшеничная в/с', baseRev: 0, json: ing('Мука пшеничная в/с', 45) },
    { kind: 'ing', sid: 'i-b1', name: 'Масло сливочное', baseRev: 0, json: ing('Масло сливочное', 800) },
    { kind: 'ing', sid: 'i-b2', name: 'Масло сливочное 82,5%', baseRev: 0, json: Object.assign(ing('Масло сливочное 82,5%', 820), { source: 'другой поставщик', aliases: ['масло сливочное'] }) },
    { kind: 'rec', sid: 'r-1', name: 'Сырники', baseRev: 0, json: { name: 'Сырники', output: 150, rows: [{ ing: 'i-sug', in: 'Сахар', net: 20, gross: 20, share: 100 }, { ing: 'i-flr', in: 'Мука', net: 30, gross: 30, share: 100 }], ref: {}, ttk: { num: '12' }, sell: { main: 120 } } },
  ] }).ok);
  /* история, загруженная в другом браузере: id сырья того браузера (tbl-…), sid нет; одна строка уже с sid */
  const rec = (from, to, it) => ({ region: 'main', from, to, at: Date.parse(from), file: 'z.xlsx', wh: '', rule: 'avg', obj: '', sup: ['П'], it });
  assert.ok(post({ op: 'phput', code: A, id: 'ph_main_20260901_20260930', rec: rec('2026-09-01', '2026-09-30', [
    { ing: 'tbl-129', nm: 'Сахар-песок', pr: 150, ln: [['2026-09-05', 0, 150, 50]] }]) }).ok);
  assert.ok(post({ op: 'phput', code: A, id: 'ph_main_20261001_20261026', rec: rec('2026-10-01', '2026-10-26', [
    { ing: 'tbl-129', nm: 'Сахар-песок', pr: 190, ln: [['2026-10-05', 0, 190, 50]] },
    { ing: 'tbl-7', nm: 'Масло сливочное', pr: 900, ln: [['2026-10-05', 0, 900, 10]] },
    { ing: 'tbl-9', nm: 'Икра красная', pr: 6000, ln: [['2026-10-05', 0, 6000, 1]] },
    { ing: 'zz-1', sid: 'i-flr', nm: 'Мука пшен. в/с', pr: 60, ln: [['2026-10-05', 0, 60, 100]] }]) }).ok);

  const mk = async name => {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 1000 } }); const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(name + ': ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|CORS|net::ERR|Refused to execute/.test(m.text())) errs.push(name + ' console: ' + m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.goto(url);
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:sync', JSON.stringify({ cfg: { pubDocs: false } })); });
    await page.reload(); await page.waitForSelector('#syConn');
    await page.fill('#sy-url', gs.url); await page.fill('#sy-name', 'Технолог'); await page.fill('#sy-code', A); await page.click('[data-act="syConnect"]');
    await page.waitForFunction(() => { const e = document.querySelector('#sym-conn'); return e && !e.hidden && !/Проверяю|Читаю/.test(e.textContent); }, null, { timeout: 30000 });
    await page.waitForFunction(() => window.kbzhuC1 && Object.keys(kbzhuC1.S.ings).length >= 4, null, { timeout: 40000 }).catch(async e => { console.log('DBG', await page.evaluate(() => JSON.stringify({n: window.kbzhuC1 && Object.keys(kbzhuC1.S.ings).length, ph: window.kbzhuC1 && Object.keys(kbzhuC1.S.cfg).filter(k => /^ph_/.test(k)), conn: (document.querySelector('#sym-conn')||{}).textContent}))); throw e; });
    await page.waitForFunction(() => window.kbzhuC1 && Object.keys(kbzhuC1.S.ings).length >= 4 && Object.keys(kbzhuC1.S.cfg).filter(k => /^ph_/.test(k)).length >= 2, null, { timeout: 40000 });
    await sleep(800);
    return page;
  };
  const txt = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, sel);
  const go = (page, t, sub) => page.evaluate(([t, sub]) => { kbzhuC1.S.tab = t; if (sub) kbzhuC1.S.bsub = sub; kbzhuC1.render(); window.scrollTo(0, 0); }, [t, sub || '']).then(() => sleep(300));
  const idOf = (page, nm) => page.evaluate(nm => Object.keys(kbzhuC1.S.ings).find(k => kbzhuC1.S.ings[k].name === nm), nm);

  // ===== 1. первый браузер: строки без связи видны, по sid связалось само
  const P = await mk('P');
  let st = await P.evaluate(() => { const s = kbzhuPhl.orph(); return { pos: s.pos, rows: s.rows, nm: s.list.map(e => e.nm) }; });
  console.log('без связи:', JSON.stringify(st));
  assert.strictEqual(st.pos, 3); assert.strictEqual(st.rows, 4); assert.deepStrictEqual(st.nm.sort(), ['Икра красная', 'Масло сливочное', 'Сахар-песок']);
  const flr = await idOf(P, 'Мука пшеничная в/с'), sug = await idOf(P, 'Сахар-песок');
  assert.ok(await P.evaluate(id => Object.values(kbzhuC1.S.cfg).some(b => b && b.it && b.it.some(x => x.ing === id && x.pr === 60)), flr), 'строка с sid связалась с мукой сама');
  await go(P, 'base', 'price');
  assert.ok(/Есть загрузки 1С без связи с сырьём базы: 3 позиции, строк истории 4/.test(await txt(P, '#phlBar')), await txt(P, '#phlBar'));
  await P.evaluate(() => { const b = document.querySelector('[data-act="pview"][data-k="tbl"]'); b && b.click(); }); await sleep(300);
  assert.ok(/есть загрузки 1С, связь не найдена/.test(await txt(P, '.prow[data-iid="' + sug + '"]')), 'пометка в строке сахара');
  assert.ok(!/Привести/.test(await txt(P, '#view')), 'до связи «Привести к последней загрузке» нет');
  // качество данных
  await go(P, 'home');
  assert.ok(/История цен 1С ссылается на сырьё, которого нет в базе\s*3/.test(await txt(P, '#hmDq')), await txt(P, '#hmDq'));
  await P.click('#hmDq .dqg[data-k="phOrphan"] summary'); await P.click('#hmDq .dqg[data-k="phOrphan"] [data-act="phlOpen"]'); await P.waitForSelector('#phl');
  // ===== 2. восстановление: сахар подставлен, масло неоднозначно — выбор вручную, икра — без связи
  const rows = await P.$$eval('#phl .phlr', l => l.map(r => [r.querySelector('b').textContent, (r.querySelector('input') || {}).value || '', r.querySelector('select') ? 'select' : 'input']));
  console.log('панель:', JSON.stringify(rows));
  assert.deepStrictEqual(rows.find(r => r[0] === 'Сахар-песок').slice(1), ['Сахар-песок', 'input']);
  assert.deepStrictEqual(rows.find(r => r[0] === 'Масло сливочное').slice(1), ['', 'select'], 'неоднозначное не угадывается');
  assert.deepStrictEqual(rows.find(r => r[0] === 'Икра красная').slice(1), ['', 'input']);
  const b1 = await P.evaluate(() => Object.keys(kbzhuC1.S.ings).find(k => kbzhuC1.S.ings[k].name === 'Масло сливочное'));
  await P.selectOption('#phl select', b1);
  assert.ok(/Проверить связь: 2/.test(await txt(P, '#phl [data-act="phlNext"]')));
  await P.click('#phl [data-act="phlNext"]'); await sleep(200);
  const pv = await txt(P, '#phl'); console.log('предпросмотр:', pv.slice(0, 260));
  assert.ok(/Сахар-песок\s*→ Сахар-песок/.test(pv) && /Масло сливочное\s*→ Масло сливочное\d/.test(pv) && !/Икра/.test(pv));
  assert.strictEqual(await P.evaluate(id => kbzhuC1.ppk(id), sug), 90.28, 'до применения цены не меняются');
  await P.click('#phl [data-act="phlGo"]'); await sleep(1500);
  st = await P.evaluate(() => kbzhuPhl.orph().pos); assert.strictEqual(st, 1, 'осталась только икра');
  assert.strictEqual(await P.evaluate(id => kbzhuC1.ppk(id), sug), 90.28, 'связь не меняет цену сама');
  // ===== 3. «Привести к последней загрузке»: 90,28 → 190, себестоимость пересчитана
  await go(P, 'base', 'price');
  const chips = await txt(P, '#view'); const mch = /Изменились\s*·?\s*(\d+)/.exec(chips); console.log('фильтр:', mch && mch[0]);
  assert.ok(mch && +mch[1] > 0, '«Изменились» > 0');
  await P.click('[data-act="pxStale"]'); await sleep(200);
  const sv = await txt(P, '#pxStale'); console.log('привести:', sv.slice(0, 300));
  assert.ok(/Сахар-песок\s*90,28\s*190,00/.test(sv), sv);
  const rid = await P.evaluate(() => Object.keys(kbzhuC1.S.recipes)[0]);
  await P.click('[data-act="pxStaleGo"]'); await sleep(500);
  assert.strictEqual(await P.evaluate(id => kbzhuC1.ppk(id), sug), 190, 'сахар 190,00 после подтверждения');
  await go(P, 'menu'); await P.waitForSelector('.mrow[data-rid]');
  const row = await txt(P, '.mrow[data-rid="' + rid + '"]'); console.log('сырники:', row.slice(0, 160));
  assert.ok(/5,60/.test(row), 'себестоимость пересчитана: сахар 20 г × 190 + мука 30 г × 60 = 5,60 (было 3,16): ' + row);
  // ===== 4. на сервере у строк теперь есть sid
  await sleep(2500);
  const r10 = srv('phget', { id: 'ph_main_20261001_20261026' }).rec;
  console.log('сервер:', JSON.stringify(r10.it.map(x => [x.nm, x.sid || '-'])));
  assert.strictEqual(r10.it.find(x => x.nm === 'Сахар-песок').sid, 'i-sug'); assert.strictEqual(r10.it.find(x => x.nm === 'Масло сливочное').sid, 'i-b1');
  const r9 = srv('phget', { id: 'ph_main_20260901_20260930' }).rec; assert.strictEqual(r9.it[0].sid, 'i-sug', 'и в сентябрьской записи');
  // ===== 4б. новая загрузка 1С в этом браузере: строка сразу получает sid
  await go(P, 'base', 'price');
  const rows1c = [['Параметры:', '', 'Дата С: 01.11.2026'], ['', '', 'Дата по: 30.11.2026'], ['Номенклатура', '', '', 'Единица измерения'], ['Период', '', '', 'Склад', '', 'Партнер', 'Количество', 'Цена'], ['Сахар-песок', '', '', 'кг'], ['05.11.2026 7:00:00', '', '', 'Столовая 1', '', 'П', '40', '195']];
  await P.evaluate(r => { kbzhuC1.start(kbzhuC1.parse(r), 'z.xlsx'); }, rows1c); await P.waitForSelector('#c1Card');
  await P.evaluate(() => { kbzhuC1.S.c1.items.forEach(x => { const r = kbzhuC1.row(x); if (r.st === 'price') x.okPr = r.pr; if (r.st === 'check') x.sure = true; }); kbzhuC1.render(); });
  await P.click('[data-act="c1Review"]'); await sleep(300); await P.click('[data-act="c1Apply"]'); await sleep(800);
  const nov = await P.evaluate(() => { const k = Object.keys(kbzhuC1.S.cfg).find(k => /^ph_main_20261101_20261130/.test(k)); return k && kbzhuC1.S.cfg[k].it.map(x => x.sid); });
  console.log('ноябрь, sid:', JSON.stringify(nov)); assert.deepStrictEqual(nov, ['i-sug']);
  // ===== 5. вторая чистая копия: история подхватывается, без связи — только икра (её нет в базе)
  const Q = await mk('Q');
  await sleep(1500);
  st = await Q.evaluate(() => { const s = kbzhuPhl.orph(); return { pos: s.pos, nm: s.list.map(e => e.nm) }; });
  console.log('вторая копия, без связи:', JSON.stringify(st));
  assert.deepStrictEqual(st.nm, ['Икра красная']);
  const sugQ = await idOf(Q, 'Сахар-песок');
  assert.notStrictEqual(sugQ, 'tbl-129');
  assert.ok(await Q.evaluate(id => Object.values(kbzhuC1.S.cfg).some(b => b && b.it && b.it.some(x => x.ing === id && x.pr === 190)), sugQ), 'история сахара привязана к id второй копии');
  assert.deepStrictEqual(errs, [], errs.join('\n'));
  console.log('PHLINK OK');
  await browser.close(); gs.close(); process.exit(0);
})().catch(e => { console.log('FAIL', e && e.message); console.log(errs.join('\n')); process.exit(1); });
