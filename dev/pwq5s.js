/* v102.1: решения Этапов 4–5 в общей базе. Настоящий Code.gs (v32) на имитации Apps Script — ТЕСТОВАЯ база; два устройства = два контекста браузера.
   A — технолог (общий код), B — редактор Иванов (именной доступ), C — устройство с прежними решениями v101–v102 (перенос), D — старый скрипт (v31).
   Проверяется: подтверждение на A видно на B и строка уходит из карантина у обоих; откат отчёта «Поступления» и загрузки цен виден на B, отмена отката тоже;
   журнал на двух устройствах совпадает; решение без сети — «ожидает отправки», в расчёт не входит, после связи сохраняется один раз;
   два решения по одной строке без связи — конфликт у обоих, не теряется, разрешение — отдельная запись; перенос прежних решений — только после
   предпросмотра и подтверждения, авторы сохраняются; старый скрипт — решения только на устройстве, «не синхронизировано»; по умолчанию — текущий период. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), vm = require('vm'), fs = require('fs'), cp = require('child_process');
const { startGas } = require('./sync/gasserver');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
const SHOTS = process.env.Q5S_SHOTS || '';
(async () => {
  const gs = await startGas({}); vm.runInContext('setup()', gs.gas.ctx);
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef' }, b)).text);
  const ivan = (() => { const r = post({ op: 'usradd', code: 'adm-5678', by: 'Технолог', name: 'Иванов И.И.', role: 'editor', own: false, regs: ['main'] }); return { name: 'Иванов И.И.', code: r.code }; })();
  const tech = { name: 'Технолог', code: 'adm-5678' };
  const rowsOf = k => gs.gas.rows('Решения по ценам').filter(r => k === undefined || r[8] === k);
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const SRC = 'file://' + path.resolve(process.argv[2] || 'out/КБЖУ_калькулятор_автономный.html');
  const errs = [];
  async function device(nm) {
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 1100 } }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(nm + ': ' + e.message));
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await p.goto(SRC); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'fc'); });
    await p.reload(); await p.waitForFunction(() => window.kbzhuFc && kbzhuFc.S.fc.ld && window.kbzhuQ5, null, { timeout: 20000 }); return p;
  }
  async function login(p, u, url) {
    await p.click('#tabSync'); await p.waitForSelector('[data-act="syConnect"]');
    await p.fill('#sy-url', url || gs.url); await p.fill('#sy-name', u.name); await p.fill('#sy-code', u.code);
    await p.click('[data-act="syConnect"]');
    await p.waitForFunction(() => kbzhuFc.S.sy.cfg.role, null, { timeout: 30000 }); await sleep(300);
    await p.click('#tabFc'); await p.waitForFunction(() => kbzhuFc.S.fc.ld && kbzhuFc.S.fc.scopeLoaded === kbzhuFc.scopeKey(), null, { timeout: 30000 }); await sleep(200);
  }
  const OBJ = 'ТЕСТ Столовая № 1';
  const OCT = { region: 'main', from: '2026-10-01', to: '2026-10-31', at: Date.UTC(2026, 10, 1, 9), file: 'ТЕСТ Закупки 10.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: ['ООО Соусы', 'ИП Овощи', 'ДОН-ПРОДУКТ', 'Молзавод'], it: [
    { ing: 'i_sauce', nm: 'Соус Сырный', pr: 9.37, ln: [['2026-10-05', 0, 9.37, 2]] }, { ing: 'i_pep', nm: 'Перец болгарский зеленый', pr: 85, ln: [['2026-10-06', 1, 85, 3]] },
    { ing: 'i_zuc', nm: 'Кабачок', pr: 130, ln: [['2026-10-07', 1, 130, 4]] }, { ing: 'i_fil', nm: 'Филе грудки', pr: 480, ln: [['2026-10-08', 2, 480, 100]] },
    { ing: 'i_milk', nm: 'Молоко 3,2%', pr: 80, ln: [['2026-10-09', 3, 80, 10]] }, { ing: 'i_van', nm: 'Ванилин', pr: 25000, ln: [['2026-10-12', 0, 25000, 0.01]] }] };
  const NOV = { region: 'main', from: '2026-11-01', to: '2026-11-30', at: Date.UTC(2026, 11, 1, 9), file: 'ТЕСТ Закупки 11.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: ['ООО Соусы', 'ИП Овощи', 'ДОН-ПРОДУКТ', 'Молзавод'], it: [
    { ing: 'i_sauce', nm: 'Соус Сырный', pr: 373.94, pv: 9.37, ln: [['2026-11-27', 0, 373.94, 5]] },
    { ing: 'i_pep', nm: 'Перец болгарский зеленый', pr: 288.75, pv: 85, ln: [['2026-11-11', 1, 300, 6], ['2026-11-13', 1, 300, 6], ['2026-11-23', 1, 270, 4], ['2026-11-25', 1, 270, 4]] },
    { ing: 'i_zuc', nm: 'Кабачок', pr: 190.53, pv: 130, ln: [['2026-11-03', 1, 130, 6.2], ['2026-11-18', 1, 150, 5], ['2026-11-25', 1, 330, 6.2]] },
    { ing: 'i_fil', nm: 'Филе грудки', pr: 520, pv: 480, ln: [['2026-11-10', 2, 520, 129.72], ['2026-11-19', 2, 520, 104.83]] },
    { ing: 'i_milk', nm: 'Молоко 2,5%', pr: 76, pv: 80, ln: [['2026-11-04', 3, 76, 10]] }] };
  const inject = p => p.evaluate(([OCT, NOV, OBJ]) => {
    const S = kbzhuFc.S, I = (n, pr) => ({ name: n, p: 1, f: 1, c: 1, kind: 'table', source: '', price: pr, priceSrc: '1С 01.11.2026 – 30.11.2026: ' + n });
    S.ings.i_sauce = I('Соус Сырный', 373.94); S.ings.i_pep = I('Перец болгарский зеленый', 288.75); S.ings.i_zuc = I('Кабачок', 190.53); S.ings.i_fil = I('Филе грудки', 520); S.ings.i_milk = I('Молоко 3,2%', 76);
    S.ings.i_egg = { name: 'Яйцо куриное', p: 1, f: 1, c: 1, kind: 'table', source: '' }; S.ings.i_van = I('Ванилин', 25000);
    const sl = kbzhuFc.slug(OBJ); S.cfg['ph_main_20261001_20261031_' + sl] = JSON.parse(JSON.stringify(OCT)); S.cfg['ph_main_20261101_20261130_' + sl] = JSON.parse(JSON.stringify(NOV));
    S.fc.batches.bR = { id: 'bR', type: 'receipts', reg: 'main', obj: sl, objName: OBJ, from: '2026-11-01', to: '2026-11-30', file: 'ТЕСТ Поступления 11.2026.xls', at: Date.UTC(2026, 11, 2, 8), n: 3 };
    S.fc.ops.receipts = Object.assign(S.fc.ops.receipts || {}, { r1: { id: 'r1', d: '2026-11-05', sup: 'ООО Бакалея', nm: 'Сахар', u: '', q: 10, s: 900, obj: sl, b: 'bR' },
      r3: { id: 'r3', d: '2026-11-07', sup: 'Птицефабрика', nm: 'Яйцо куриное', u: 'шт', q: 360, s: 3600, obj: sl, b: 'bR' }, r4: { id: 'r4', d: '2026-11-08', sup: 'ООО Бакалея', nm: 'Соль', u: 'кг', q: 5, s: 0, obj: sl, b: 'bR' } });
    S.recipes.r_t = { name: 'ТЕСТ салат', output: 100, rows: [{ rid: 'a1', ing: 'i_sauce', net: 100, share: 100 }, { rid: 'a2', ing: 'i_zuc', net: 100, share: 100 }], ref: { label: '', p: null, f: null, c: null, kcal: null, tol: 10 } };
    const s = S.fc.sel; s.objs = [OBJ]; s.obj = sl; s.objName = OBJ; s.from = '2026-11-01'; s.to = '2026-11-30'; return sl;
  }, [OCT, NOV, OBJ]);
  const sync = p => p.evaluate(() => kbzhuQ5.sync().then(() => { const D = kbzhuQ5.store(); return { srv: D.srv, out: D.out.length, ev: D.ev.length, err: D.err || '' }; }));
  const rid = (p, nm, d) => p.evaluate(([nm, d]) => { const x = kbzhuQ5.rows().find(x => x.v.nm === nm && x.v.d === d); return x ? x.v.id : ''; }, [nm, d]);
  const st = (p, id) => p.evaluate(id => { const x = kbzhuQ5.find(id); return x ? { s: x.s.s, by: x.s.e ? x.s.e.by : '', dev: x.s.e ? x.s.e.dev || '' : '', pend: !!x.s.pend, cf: x.s.s === 'cf' ? x.s.e.cf.map(a => a.by + '|' + a.v.s + '|' + a.id) : null } : null; }, id);
  const eff = (p, ing) => p.evaluate(ing => { const o = kbzhuQ5.info(ing); return o ? o.eff : 'raw'; }, ing);
  const T = (p, s) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/[   ]/g, ' ').replace(/\s+/g, ' ').trim() : ''; }, s);
  const view = async (p, v) => { await p.evaluate(v => kbzhuQ5.view(v), v); await p.waitForSelector(v === 'jr' ? '#q5Jr' : '#q5View'); if (v === 'q5' && await p.$('#q5View [data-act="q5Rows"]')) await p.click('#q5View [data-act="q5Rows"]'); await sleep(150); };      /* v107: построчная таблица — по «Показать все строки» */
  const shot = async (p, f, sel) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true });
    await p.setViewportSize({ width: 2000, height: 1100 });
    await p.evaluate(sel => { const e = document.querySelector(sel); if (e) { e.style.width = '1950px'; e.querySelectorAll('.scroll').forEach(s => s.style.overflow = 'visible'); }
      document.querySelectorAll('body *').forEach(x => { const ps = getComputedStyle(x).position; if (ps === 'sticky') x.style.position = 'static'; else if (ps === 'fixed') x.style.display = 'none'; }); }, sel || '#q5View');
    const e = await p.$(sel || '#q5View'); if (e) await e.screenshot({ path: path.join(SHOTS, f) }); await p.setViewportSize({ width: 1500, height: 1100 }); };
  const decideUi = async (p, id, k, why) => {
    await p.click(`tr[data-q5="${id}"] [data-act="q5Ed"][data-k="${k}"]`); await p.waitForSelector('#q5Ed textarea');
    await p.fill('#q5Ed textarea', why); await p.dispatchEvent('#q5Ed textarea', 'input'); await p.click(`#q5Ed [data-act="q5Go"]`); await sleep(100);
  };
  const waitOut0 = async p => { for (let i = 0; i < 60; i++) { const s = await sync(p); if (!s.out) return s; await sleep(300); } return sync(p); };

  // ---------- подключение двух устройств к тестовой базе ----------
  const A = await device('A'), B = await device('B');
  await login(A, tech); await login(B, ivan);
  await inject(A); await inject(B);
  let sa = await sync(A), sb = await sync(B);
  ok(sa.srv === 'ok' && sb.srv === 'ok' && await A.evaluate(() => kbzhuQ5.sh()) && await B.evaluate(() => kbzhuQ5.sh()), 'оба устройства работают с общей базой (скрипт v32): ' + JSON.stringify([sa, sb]));
  ok(await A.evaluate(() => kbzhuQ5.dev()) !== await B.evaluate(() => kbzhuQ5.dev()), 'у устройств разные метки: ' + await A.evaluate(() => kbzhuQ5.dev()) + ' / ' + await B.evaluate(() => kbzhuQ5.dev()));

  // ---------- по умолчанию — текущий период, история — отдельным фильтром ----------
  await view(A, 'q5'); await view(B, 'q5');
  const perSel = await A.$eval('[data-act="q5F"][data-k="per"]', s => ({ v: s.value, opts: [...s.options].map(o => o.textContent) }));
  ok(perSel.v === '@cur' && /текущий: /.test(perSel.opts[0]) && perSel.opts.includes('вся история'), 'на общей базе по умолчанию — текущий период, «вся история» — отдельным пунктом: ' + JSON.stringify(perSel));
  const nCur = await A.evaluate(() => document.querySelectorAll('#q5View tr.q5row').length);
  await A.selectOption('[data-act="q5F"][data-k="per"]', ''); await sleep(100);
  const nAll = await A.evaluate(() => document.querySelectorAll('#q5View tr.q5row').length);
  ok(nAll > nCur && nCur > 0, 'текущий период: ' + nCur + ' строк в карантине, вся история: ' + nAll);
  await A.selectOption('[data-act="q5F"][data-k="per"]', '@cur'); await sleep(100);

  // ---------- 1. подтверждение на A видно на B, строка уходит из карантина у всех ----------
  const sauce = await rid(A, 'Соус Сырный', '2026-11-27');
  ok(sauce && sauce === await rid(B, 'Соус Сырный', '2026-11-27'), 'одна и та же строка на двух устройствах: ' + sauce);
  ok((await st(A, sauce)).s === 'q' && (await st(B, sauce)).s === 'q' && await eff(B, 'i_sauce') === 9.37, 'до решения: строка в карантине у обоих, в расчёте прежняя цена 9,37');
  await decideUi(A, sauce, 'ok', 'цена подтверждена поставщиком (ТЕСТ)');
  const pendA = await A.evaluate(() => kbzhuQ5.store().out.length);
  await waitOut0(A); await view(A, 'q5');
  let s1 = await st(A, sauce);
  ok(s1.s === 'ok' && s1.by === 'Технолог' && /·/.test(s1.dev), 'A: подтверждено, сохранено в общей базе (в очереди было ' + pendA + '): ' + JSON.stringify(s1));
  ok(rowsOf('st:' + sauce).length === 1, 'в общей базе одна запись по строке');
  await sync(B); await view(B, 'q5');
  let s2 = await st(B, sauce);
  ok(s2.s === 'ok' && s2.by === 'Технолог' && s2.dev === s1.dev, 'B видит подтверждение A: автор, устройство ' + JSON.stringify(s2));
  ok(await eff(B, 'i_sauce') === 'raw' && await eff(A, 'i_sauce') === 'raw', 'у обоих в расчёте подтверждённая цена (373,94), не прежняя');
  const inQ = async p => p.evaluate(id => !!document.querySelector('#q5View tr.q5row[data-q5="' + id + '"]'), sauce);
  ok(!(await inQ(A)) && !(await inQ(B)), 'строка исчезла из карантина у обоих');
  await shot(A, '1-A-подтверждение.png'); await shot(B, '1-B-видит-подтверждение.png');

  // ---------- 2. откат отчёта «Поступления» и загрузки цен; отмена отката ----------
  await view(A, 'jr');
  ok(await A.locator('[data-act="q5PvRb"][data-k="fc:bR"]').count() === 1, 'в журнале у отчёта «Поступления» есть «Откатить загрузку…»');
  await A.click('[data-act="q5PvRb"][data-k="fc:bR"]'); await A.waitForSelector('#q5Pv');
  const pvT = await T(A, '#q5Pv');
  ok(/Откатить отчёт «Поступления» «ТЕСТ Поступления 11\.2026\.xls»/.test(pvT) && /Строк меняет статус: 3/.test(pvT), 'предпросмотр отката отчёта: ' + pvT.slice(0, 160));
  await A.fill('#q5Pv textarea', 'отчёт загружен по ошибке (ТЕСТ)'); await A.dispatchEvent('#q5Pv textarea', 'input'); await A.click('[data-act="q5PvGo"]'); await sleep(100);
  await waitOut0(A); await sync(B);
  const r3 = await B.evaluate(() => kbzhuQ5.st(kbzhuFc.S.fc.ops.receipts.r3).s);
  ok(r3 === 'cancel' && await A.evaluate(() => kbzhuQ5.st(kbzhuFc.S.fc.ops.receipts.r3).s) === 'cancel', 'B видит откат отчёта «Поступления»: строки «загрузка отменена»');
  const novBid = await A.evaluate(OBJ => 'ph_main_20261101_20261130_' + kbzhuFc.slug(OBJ), OBJ);
  await view(A, 'jr'); await A.click(`[data-act="q5PvRb"][data-k="${novBid}"]`); await A.waitForSelector('#q5Pv');
  await A.fill('#q5Pv textarea', 'проверка отката (ТЕСТ)'); await A.dispatchEvent('#q5Pv textarea', 'input');
  if (await A.locator('[data-act="q5PvOk"]').count()) { await A.check('[data-act="q5PvOk"]'); await sleep(100); }
  await A.click('[data-act="q5PvGo"]'); await sleep(100); await waitOut0(A); await sync(B);
  ok(await eff(B, 'i_pep') === 85 && await eff(A, 'i_pep') === 85, 'откат загрузки цен 11.2026 виден на B: перец в расчёте по прежней версии 85');
  await view(A, 'jr'); await A.click(`[data-act="q5PvRbU"][data-k="${novBid}"]`); await A.waitForSelector('#q5Pv');
  await A.fill('#q5Pv textarea', 'откат снят (ТЕСТ)'); await A.dispatchEvent('#q5Pv textarea', 'input'); await A.click('[data-act="q5PvGo"]'); await sleep(100); await waitOut0(A); await sync(B);
  ok(await B.evaluate(id => !kbzhuQ5.db().rb[id] && kbzhuQ5.rows().filter(x => x.v.bid === id).every(x => x.s.s !== 'cancel'), novBid) && await B.evaluate(() => kbzhuQ5.st(kbzhuFc.S.fc.ops.receipts.r3).s) === 'cancel', 'отмена отката загрузки цен видна на B (строки снова не «загрузка отменена»; откат отчёта остаётся)');
  ok(rowsOf('rb:' + novBid).length === 2 && rowsOf('rb:fc:bR').length === 1, 'откат и его отмена — отдельные записи (лист только дополняется)');

  // ---------- 3. журнал совпадает ----------
  await view(A, 'jr'); await view(B, 'jr');
  const csvA = await A.evaluate(() => kbzhuQ5.csv()), csvB = await B.evaluate(() => kbzhuQ5.csv());
  ok(csvA === csvB && /подтверждение/.test(csvA) && /откат загрузки/.test(csvA) && /отмена отката/.test(csvA), 'журнал A и B совпадает (CSV, ' + csvA.split('\n').length + ' строк)');
  await shot(A, '3-A-журнал.png', '#q5Jr'); await shot(B, '3-B-журнал.png', '#q5Jr');
  if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'журнал-A.csv'), csvA);

  // ---------- 4. без сети: ожидает отправки, в расчёт не входит; после связи — одна запись ----------
  const zuc = await rid(B, 'Кабачок', '2026-11-25');
  gs.setMode('down');
  await view(B, 'q5'); await decideUi(B, zuc, 'rej', 'ошибка в накладной (ТЕСТ)');
  let off = await sync(B);
  let sz = await st(B, zuc);
  await view(B, 'q5');
  const syT = await T(B, '#q5Sy');
  ok(off.out === 1 && sz.s === 'q' && sz.pend && /Не отправлено: 1/.test(syT) && /нет связи/.test(syT), 'без сети: решение в очереди, строка остаётся в карантине, «не отправлено» с причиной (102.2): ' + syT.slice(0, 140));
  ok(/ожидает отправки/.test(await T(B, `tr[data-q5="${zuc}"]`)), 'в строке видно «ожидает отправки»');
  await shot(B, '4-B-без-сети.png');
  await sync(A);
  ok((await st(A, zuc)).s === 'q', 'на A решения нет (оно не сохранено в общей базе)');
  gs.setMode('ok');
  await waitOut0(B); await sync(B); await sync(B); await sync(A);
  ok((await st(B, zuc)).s === 'rej' && (await st(A, zuc)).s === 'rej', 'после связи: отклонение сохранено и видно на A');
  ok(rowsOf('st:' + zuc).length === 1 && await B.evaluate(() => { const ids = kbzhuQ5.store().ev.map(e => e.id); return new Set(ids).size === ids.length; }), 'запись одна, не продублирована (повторные синхронизации)');

  // ---------- 5. конфликт: два решения по одной строке без связи ----------
  const pep = await rid(A, 'Перец болгарский зеленый', '2026-11-11');
  gs.setMode('down');
  await view(A, 'q5'); await view(B, 'q5');
  await decideUi(A, pep, 'ok', 'цена по договору (ТЕСТ)'); await decideUi(B, pep, 'rej', 'не наша поставка (ТЕСТ)');
  await sync(A); await sync(B);
  gs.setMode('ok');
  await waitOut0(A); await waitOut0(B); await sync(A);
  const cA = await st(A, pep), cB = await st(B, pep);
  ok(cA.s === 'cf' && cB.s === 'cf' && cA.cf.length === 2 && cA.cf.some(x => /^Технолог\|ok/.test(x)) && cA.cf.some(x => /^Иванов И\.И\.\|rej/.test(x)), 'конфликт виден у обоих, оба решения с авторами: ' + JSON.stringify(cA.cf.map(x => x.split('|').slice(0, 2).join(':'))));
  ok(rowsOf('st:' + pep).length === 2, 'ни одно решение не потеряно: 2 записи в общей базе');
  await view(A, 'q5'); await A.selectOption('[data-act="q5F"][data-k="st"]', 'cf'); await sleep(100);
  const cfT = await T(A, '#q5View');
  ok(/Конфликт решений: 1/.test(cfT) && /Технолог/.test(cfT) && /Иванов И\.И\./.test(cfT) && /Конфликт: 1/.test(await T(A, '#q5Sy')), 'на экране: блок конфликта, оба автора, счётчик в строке состояния');
  ok(await A.evaluate(id => kbzhuQ5.find(id) && ['q', 'cf'].includes(kbzhuQ5.find(id).s.s), pep), 'строка с конфликтом не в расчёте');
  await shot(A, '5-A-конфликт.png'); await view(B, 'q5'); await B.selectOption('[data-act="q5F"][data-k="st"]', 'cf'); await sleep(100); await shot(B, '5-B-конфликт.png');
  const keepId = cA.cf.find(x => /^Технолог/.test(x)).split('|')[2];
  await B.click(`#q5Cf [data-act="q5CfPick"][data-g="${keepId}"]`); await sleep(100);
  await waitOut0(B); await sync(A); await view(A, 'jr');
  ok((await st(A, pep)).s === 'ok' && (await st(B, pep)).s === 'ok', 'конфликт разрешён на B (оставлено решение технолога), у обоих «подтверждена»');
  ok(rowsOf('st:' + pep).length === 3 && rowsOf('st:' + pep)[2][9] === 'res', 'разрешение — отдельная запись «res»');
  ok(/разрешение конфликта/.test(await A.evaluate(() => kbzhuQ5.csv())), 'разрешение конфликта в журнале');

  // ---------- 6. перенос прежних решений устройства (v101–v102) ----------
  const C = await device('C'); await inject(C);
  const octBid = await C.evaluate(OBJ => 'ph_main_20261001_20261031_' + kbzhuFc.slug(OBJ), OBJ);
  const zuc2 = await rid(C, 'Перец болгарский зеленый', '2026-11-13'), zucC = await rid(C, 'Кабачок', '2026-11-25');
  await C.evaluate(([zuc2, octBid, zucC]) => {
    kbzhuQ5.decide(kbzhuQ5.find(zuc2), 'ok', 'проверено на месте (v102, ТЕСТ)');
    kbzhuQ5.decide(kbzhuQ5.find(zucC), 'ok', 'цена верная (v102, ТЕСТ)');
    kbzhuQ5.apply('rb', octBid, false, 'старая загрузка (ТЕСТ)');
    kbzhuNm.set([{ nm: 'Молоко 2,5%', u: '' }], 'off', '', 'другая жирность (ТЕСТ)', 'off');
    ['kbzhu:q5', 'kbzhu:nmlk'].forEach(k => localStorage.setItem(k, localStorage.getItem(k).split('пользователь этого устройства').join('Сидорова С.С.')));
  }, [zuc2, octBid, zucC]);
  const legacy = await C.evaluate(() => [localStorage.getItem('kbzhu:q5'), localStorage.getItem('kbzhu:nmlk')]);
  ok((await st(C, zuc2)).s === 'ok' && /Сидорова/.test(legacy[0]) && /Сидорова/.test(legacy[1]), 'C без общей базы: прежние решения v101–v102 на устройстве');
  const n0 = rowsOf().length;
  await login(C, tech); await sync(C); await sleep(300); await sync(C);
  ok(rowsOf().length === n0, 'после входа ничего не перенесено само (записей в общей базе: ' + n0 + ')');
  ok((await st(C, zuc2)).s === 'q', 'пока не перенесено, прежнее решение в общей базе не действует (строка в карантине)');
  await view(C, 'q5');
  ok(await C.locator('#q5MigB').count() === 1, 'предложение перенести: ' + (await T(C, '#q5MigB')).slice(0, 150));
  await C.click('[data-act="q5MigOpen"]'); await C.waitForSelector('#q5Mig');
  const migT = await T(C, '#q5Mig');
  ok(/Автор переноса: Технолог/.test(migT) && /Сидорова С\.С\./.test(migT) && /строка «Перец болгарский зеленый»/.test(migT) && /другое решение — будет конфликт/.test(migT) && /откат загрузки/.test(migT) && /позиция 1С «Молоко 2,5%»/.test(migT), 'предпросмотр: решения, прежние авторы, автор переноса: ' + migT.slice(0, 220));
  ok(rowsOf().length === n0, 'предпросмотр ничего не записал');
  await shot(C, '6-C-перенос-предпросмотр.png', '#q5Mig');
  await C.click('[data-act="q5MigGo"]'); await sleep(100); await waitOut0(C); await sync(C); await sync(A);
  const sz2 = await st(A, zuc2);
  ok(sz2.s === 'ok' && sz2.by === 'Сидорова С.С.', 'A видит перенесённое подтверждение с прежним автором: ' + JSON.stringify(sz2));
  ok(await A.evaluate(b => !!kbzhuQ5.db().rb[b], octBid) && await C.evaluate(b => !!kbzhuQ5.db().rb[b], octBid), 'перенесённый откат загрузки 10.2026 на месте (A и C)');
  ok(await A.evaluate(() => Object.values(kbzhuNm.db().l).some(e => e.nm === 'Молоко 2,5%' && e.s === 'off')), 'перенесённое решение по связи с 1С видно на A');
  ok((await st(C, zuc2)).s === 'ok' && await C.locator('#q5MigB').count() === 0, 'после переноса: на C решение действует, предложение больше не показывается');
  const csvA2 = await A.evaluate(() => kbzhuQ5.csv());
  ok(/перенесено с устройства: Технолог/.test(csvA2) && /перенос с устройства/.test(csvA2), 'в журнале: записи «перенесено с устройства» и запись о переносе');
  ok(JSON.stringify(legacy) === JSON.stringify(await C.evaluate(() => [localStorage.getItem('kbzhu:q5'), localStorage.getItem('kbzhu:nmlk')])), 'прежние решения на устройстве не удалены');
  const n1 = rowsOf().length; await C.evaluate(() => kbzhuQ5.migGo()); await waitOut0(C);
  ok(rowsOf().length === n1, 'повторный перенос ничего не дублирует');
  const cfC = await st(A, zucC);
  ok(cfC.s === 'cf' && cfC.cf.length === 2, 'перенос не перезаписал решение общей базы: по «Кабачку» 25.11 конфликт (отклонено Ивановым / подтверждено Сидоровой) — ' + JSON.stringify(cfC.cf && cfC.cf.map(x => x.split('|').slice(0, 2).join(':'))));

  // ---------- 7. старый скрипт (v31, из выпуска v102 — коммит 4230c51): решения только на устройстве ----------
  const oldSrc = cp.execSync('git -C .. show 4230c51:sync/Code.gs', { encoding: 'utf8' });
  const tmp = path.join(__dirname, 'sync', 'Code.test.gs'); fs.writeFileSync(tmp, oldSrc);
  const gs2 = await startGas({ file: 'Code.test.gs' }); vm.runInContext('setup()', gs2.gas.ctx);
  const Dd = await device('D'); await login(Dd, tech, gs2.url); await inject(Dd);
  const sd = await sync(Dd);
  ok(sd.srv === 'old' && !(await Dd.evaluate(() => kbzhuQ5.sh())), 'старый скрипт: общая база для решений недоступна (' + JSON.stringify(sd) + ')');
  await view(Dd, 'q5');
  ok(/Не синхронизировано: скрипт общей базы старой версии \(нужна версия 32\)/.test(await T(Dd, '#q5Sy')), 'на экране: «не синхронизировано», нужна версия 32');
  const zd = await rid(Dd, 'Кабачок', '2026-11-25'); await decideUi(Dd, zd, 'ok', 'локально (ТЕСТ)');
  ok((await st(Dd, zd)).s === 'ok' && /"st"/.test(await Dd.evaluate(() => localStorage.getItem('kbzhu:q5'))), 'решение сохраняется на устройстве (как в v102)');
  gs2.close(); fs.unlinkSync(tmp);

  ok(!errs.length, 'ошибок страницы нет' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log('записей на листе «Решения по ценам» тестовой базы: ' + rowsOf().length);
  await browser.close(); gs.close();
  console.log(fail ? 'PWQ5S FAIL ' + fail : 'PWQ5S OK');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('PWQ5S FAIL', e && e.stack || e); process.exit(1); });
