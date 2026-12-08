/* 103.8: состояния ТТК («нет», «на проверке», «загружена»): метка, фильтр и «Обзор» с одним числом, файл .docx без второй карты, массовая привязка из облака,
   «ТТК без блюда» без автосоздания, колонка в Excel, печать карты, 360–844 px. База — имитация сервера. SHOT=<папка> — скриншоты. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), vm = require('vm');
const { startGas } = require('./sync/gasserver');
const SRC = process.argv[2] || 'kbzhu.html', errs = [], sleep = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
(async () => {
  const gs = await startGas(); vm.runInContext('setup()', gs.gas.ctx); let q = 0;
  const post = (code, b) => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-nottk-' + (++q) + '-abcdef', code, by: code[0] === 'a' ? 'Технолог' : 'Редактор' }, b)).text);
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const mk = async (code, name) => {
    const T = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); T.on('pageerror', e => errs.push(e.message)); await T.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await T.goto('file://' + path.resolve(SRC)); await T.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); }); await T.reload(); await T.waitForSelector('#syConn');
    await T.fill('#sy-url', gs.url); await T.fill('#sy-name', name); await T.fill('#sy-code', code); await T.click('[data-act="syConnect"]'); await T.waitForFunction(() => kbzhuSpec.S.sy.loaded && kbzhuSpec.S.sy.files && kbzhuSpec.S.sy.files.ready, null, { timeout: 30000 }); return T;
  };
  const tab = async (T, t) => { await T.evaluate(x => document.querySelector('#tabs [data-tab="' + x + '"]').click(), t); await sleep(350); };
  const counts = async T => {
    await tab(T, 'home'); const h = await T.$$eval('#hmDq [data-act="hmFilter"][data-f="nottk"]', b => b.length ? Number(/^\d+/.exec(b[0].textContent)[0]) : 0);
    await tab(T, 'menu'); const c = await T.$$eval('#mChips [data-f="nottk"]', b => b.length ? Number(/\d+$/.exec(b[0].textContent)[0]) : 0);
    return { home: h, chip: c, lab: await T.$$eval('#mList .mrow[data-rid] .mn small', e => e.map(x => (/ТТК (нет|на проверке|загружена)/.exec(x.textContent) || [])[1]).sort()) };
  };
  const T = await mk('adm-5678', 'Технолог');
  await T.setInputFiles('#specFile', 'fixtures/spec/spec_test.xlsx'); await T.waitForSelector('#specCard'); if (await T.$('[data-act="specReg"]')) await T.selectOption('[data-act="specReg"]', '');
  while (await T.$('#specCard [data-act="specTake"]')) await T.click('#specCard [data-act="specTake"]'); if (await T.$('[data-act="specNewAll"]')) await T.click('[data-act="specNewAll"]'); await T.click('[data-act="specApply"]'); await sleep(400);
  const N = await T.evaluate(() => Object.keys(kbzhuSpec.S.recipes).length); assert.strictEqual(N, 3);
  let c = await counts(T); assert.deepStrictEqual(c, { home: 3, chip: 3, lab: ['нет', 'нет', 'нет'] });
  if (SHOT) await T.screenshot({ path: SHOT + '/ttk-menu.png' });
  console.log('1 OK: после спецификации у всех «ТТК нет»: меню', c.chip, '= «Обзор»', c.home, '= блюд', N);
  // заполненные поля документом не считаются
  const id = await T.evaluate(() => Object.keys(kbzhuSpec.S.recipes).find(i => /381/.test(kbzhuSpec.S.recipes[i].name + kbzhuSpec.S.recipes[i].ttk.num))); assert.ok(id);
  assert.strictEqual(await T.evaluate(i => { kbzhuSpec.S.recipes[i].ttk.t42 = 'Технология'; return kbzhuSpec.st(i); }, id), 'no');
  for (const [w, h] of [[360, 780], [390, 844], [430, 932], [844, 390]]) {
    await T.setViewportSize({ width: w, height: h }); await sleep(250);
    const m = await T.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('#mList .ttkno,#mList .mn b,#mStick *')].filter(e => e.getClientRects().length && !/^(INPUT|SELECT|OPTION)$/.test(e.tagName) && !e.classList.contains('lbl') && (e.getBoundingClientRect().right > innerWidth + 1 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'hidden'))).length, n: [...document.querySelectorAll('#mList .ttkno')].filter(e => e.getClientRects().length).length }));
    assert.deepStrictEqual(m, { over: 0, cut: 0, n: 3 }, w + 'x' + h); if (SHOT && w === 390) { await T.evaluate(() => document.querySelector('#mList').scrollIntoView()); await T.screenshot({ path: SHOT + '/ttk-390.png' }); }
  }
  await T.setViewportSize({ width: 1280, height: 900 });
  console.log('2 OK: заполненные поля не меняют состояние; 360, 390, 430 и 844x390 без прокрутки вбок');
  await T.click('#mList .mrow[data-rid="' + id + '"] [data-act="mOpen"], #mList .mrow[data-rid="' + id + '"] .mmore>summary'); await sleep(200);
  if (!await T.$('.specstrip')) await T.click('#mList .mrow[data-rid="' + id + '"] .mpop [data-act="mOpen"]'); await T.waitForSelector('.specstrip');
  assert.ok(/ТТК нет/.test(await T.innerText('#view'))); if (SHOT) { await T.evaluate(() => scrollBy(0, document.querySelector('.cmeta').getBoundingClientRect().top - 220)); await sleep(300); await T.screenshot({ path: SHOT + '/ttk-card.png' }); }
  // один .docx: обновляется та же карта; повторно — тоже
  for (let k = 0; k < 2; k++) {
    await T.setInputFiles('#ttkFile', 'fixtures/spec/ttk381.docx'); await T.waitForSelector('#ttkCard'); assert.ok((await T.innerText('#ttkCard')).includes('Обновить расчёт')); await T.click('#ttkCard [data-act="ttkCreate"]'); await sleep(400);
    c = await counts(T); assert.deepStrictEqual(c, { home: 2, chip: 2, lab: ['загружена', 'нет', 'нет'] }); assert.strictEqual(await T.evaluate(() => Object.keys(kbzhuSpec.S.recipes).length), 3);
  }
  console.log('3 OK: один .docx — «ТТК загружена», счётчик 3 → 2, повторная загрузка без дубля');
  // Excel: колонка «ТТК»
  const X = await T.evaluate(() => { const t = kbzhuSpec.xls(), i = t.head.indexOf('ТТК'); return t.rows.map(r => r[i]).sort(); }); assert.deepStrictEqual(X, ['загружена', 'нет', 'нет']);
  assert.ok(/ТТК загружена/.test(await T.evaluate(i => kbzhuSpec.prn(i), id)));
  console.log('4 OK: колонка «ТТК» в Excel и отметка в печати карты');
  // публикация; другой .docx приходит через облако; файл без блюда сам не создаётся
  await T.evaluate(() => kbzhuSpec.pub()); await T.waitForFunction(() => Object.values(kbzhuSpec.S.sy.map.rec).filter(m => m.rev > 0).length === 3, null, { timeout: 30000 });
  c = await counts(T); assert.deepStrictEqual([c.home, c.chip], [2, 2], 'после публикации то же');
  const left = await T.evaluate(() => Object.keys(kbzhuSpec.S.recipes).filter(i => kbzhuSpec.st(i) === 'no').map(i => ({ i, n: kbzhuSpec.S.recipes[i].name, num: kbzhuSpec.S.recipes[i].ttk.num, o: kbzhuSpec.S.recipes[i].output })));
  const { docx } = require('./fixtures/spec/mkdocx'), d0 = left[0], base = d0.n.replace(/\s*\(ТТК.*$/, '').replace(/\s+\d[\d\/]*\s*г.*$/, '');
  const file = (num, dish, out) => docx(num, dish + '» 1/' + out + 'гр', [['Говядина', 80], ['Лук', 10]], ['Выход', String(out)]).toString('base64');
  const fn = 'ТТК №' + d0.num + ' ' + base + '.docx';
  let r = post('ed-1234', { op: 'upload', name: fn, b64: file(d0.num, base, d0.o), dir: '', reg: '' }); assert.ok(r.ok, JSON.stringify(r));
  await T.evaluate(() => kbzhuSpec.files()); await T.waitForFunction(() => kbzhuSpec.S.sy.files.files.some(f => f.kind === 'pend'), null, { timeout: 15000 });
  c = await counts(T); assert.deepStrictEqual(c, { home: 1, chip: 1, lab: ['загружена', 'на проверке', 'нет'] }); if (SHOT) await T.screenshot({ path: SHOT + '/ttk-3st.png' });
  console.log('5 OK: три состояния; файл редактора — «ТТК на проверке»');
  const pend = await T.evaluate(() => kbzhuSpec.S.sy.files.files.find(f => f.kind === 'pend').id); r = post('adm-5678', { op: 'fileok', id: pend, dir: '', reg: '' });
  if (!r.ok) { r = post('adm-5678', { op: 'upload', name: fn, b64: file(d0.num, base, d0.o), dir: '', reg: '' }); assert.ok(r.ok, JSON.stringify(r)); }
  r = post('adm-5678', { op: 'upload', name: 'ТТК №9001 Плов особый.docx', b64: file('9001', 'Плов особый', 250), dir: '', reg: '' }); assert.ok(r.ok);
  await T.evaluate(() => kbzhuSpec.bulk()); await T.waitForFunction(() => kbzhuSpec.S.sy.bulk && kbzhuSpec.S.sy.bulk.st === 'ready', null, { timeout: 60000 });
  assert.deepStrictEqual(await T.evaluate(() => kbzhuSpec.S.sy.bulk.plan.cards.map(x => x.t.number + '|' + x.into).sort()), [d0.num + '|' + d0.i, '9001|'].sort());
  await T.evaluate(() => kbzhuSpec.bulkGo()); await T.waitForFunction(() => kbzhuSpec.S.sy.bulk && kbzhuSpec.S.sy.bulk.st === 'done', null, { timeout: 60000 });
  assert.deepStrictEqual(await T.evaluate(i => [Object.keys(kbzhuSpec.S.recipes).length, kbzhuSpec.st(i), kbzhuSpec.S.sy.bulk.tied, kbzhuSpec.S.sy.bulk.pub, kbzhuSpec.S.sy.bulk.rest], d0.i), [3, 'ok', 1, 1, 1]);
  await T.evaluate(() => kbzhuSpec.files()); await sleep(500); await T.evaluate(() => { const y = kbzhuSpec.S.sy; y.creg = ''; y.cin = true; y.cdir = 'all'; }); await tab(T, 'calc'); await T.click('[data-act="segTab"][data-tab="cloud"]'); await T.waitForSelector('#syFNoDish', { state: 'attached', timeout: 8000 });
  assert.ok(/ТТК без блюда · 1/.test(await T.textContent('#syFNoDish')) && /Плов особый/.test(await T.textContent('#syFNoDish')));
  console.log('6 OK: из облака ТТК привязана к блюду; «ТТК без блюда · 1», карта не создана');
  const V = await mk('view-3456', 'Шеф'); await tab(V, 'menu'); await sleep(300);
  const vl = await V.$$eval('#mList .mrow[data-rid] .mn small', e => e.map(x => (/ТТК (нет|на проверке|загружена)/.exec(x.textContent) || [])[1]).sort()), vc = await V.$$eval('#view .chip[data-f="nottk"]', b => b.map(x => x.textContent));
  console.log('7: шеф видит', vl.join(), vc.join()); assert.ok(vl.length === 0 || vl.filter(x => x === 'нет').length === Number((/\d+$/.exec(vc[0] || '0'))[0]));
  assert.deepStrictEqual(errs, []); console.log('PWNOTTK OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
