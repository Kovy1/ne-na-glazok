/* 102.2: общая запись решений карантина (q5put) на ТЕСТОВОЙ базе (настоящий Code.gs на имитации Apps Script). A — технолог, B — редактор,
   разные браузеры (контексты) и устройства. Подтверждение «Кабачка» 330 ₽/кг: запись +1, итог по номеру запроса — accepted, очередь A пуста,
   B видит решение и сумму; повтор того же события — dup; отмена решения видна на B; журналы совпадают; без сети — «Не отправлено» с причиной
   и «Повторить», после — одна запись; итог потерялся — запись находится по ид, без дублей; «отправляется…» не висит; «Проверить связь». */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), vm = require('vm'), fs = require('fs');
const { startGas } = require('./sync/gasserver');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
const SHOTS = process.env.Q5P_SHOTS || '';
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

  const rows = k => gs.gas.rows('Решения по ценам').filter(r => k === undefined || r[8] === k);
  const T2 = (p, s) => T(p, s);
  const shot2 = async (p, f, sel) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.setViewportSize({ width: 2000, height: 1100 });
    await p.evaluate(sel => { const e = document.querySelector(sel); if (e) { e.style.width = '1950px'; e.querySelectorAll('.scroll').forEach(s => s.style.overflow = 'visible'); }
      document.querySelectorAll('body *').forEach(x => { const ps = getComputedStyle(x).position; if (ps === 'sticky') x.style.position = 'static'; }); }, sel);
    for (let i = 0; i < 3; i++) { try { const e = await p.$(sel); if (e) await e.screenshot({ path: path.join(SHOTS, f), timeout: 5000 }); break; } catch (e) { await sleep(500); } }
    await p.setViewportSize({ width: 1500, height: 1100 }); };
  const store = p => p.evaluate(() => { const D = kbzhuQ5.store(); return { out: D.out.length, wait: D.out.filter(e => !e.ack).length, perr: D.perr || null, plog: D.plog || [] }; });

  const A = await device('A'), B = await device('B');
  await login(A, tech); await login(B, ivan); await inject(A); await inject(B); await sync(A); await sync(B);
  await view(A, 'q5'); await view(B, 'q5');
  const zuc = await rid(A, 'Кабачок', '2026-11-25');
  ok(zuc && (await st(A, zuc)).s === 'q' && (await st(B, zuc)).s === 'q', 'тестовая строка «Кабачок» 25.11 330 ₽/кг в карантине у обоих');
  const n0 = rows().length;

  // ---------- 1. q5put одного события ----------
  await decideUi(A, zuc, 'ok', 'цена верная, накладная № 15 (ТЕСТ)');
  await waitOut0(A); await view(A, 'q5');
  const sa = await store(A);
  ok(rows().length === n0 + 1 && rows('st:' + zuc).length === 1, 'лист «Решения по ценам» +1');
  const last = sa.plog[sa.plog.length - 1] || {};
  const res = gs.gas.parseOut(gs.gas.get({ a: 'result', rid: last.rid })).data;
  ok(last.ok && res.done && res.res.acc.length === 1 && res.res.dup.length === 0, 'a=result по номеру запроса ' + last.rid + ' отдаёт accepted: ' + JSON.stringify(res.res && { acc: res.res.acc, dup: res.res.dup, ms: res.res.ms }));
  ok(sa.out === 0 && !sa.perr, 'очередь A очищена, ошибок нет');
  ok(last.ms < 13000, 'подтверждение пришло за ' + Math.round(last.ms / 100) / 10 + ' с (а не 40)');
  // B видит решение и сумму
  await sync(B); await view(B, 'q5');
  const sb = await st(B, zuc);
  ok(sb.s === 'ok' && sb.by === 'Технолог' && /·/.test(sb.dev), 'B после q5pull видит подтверждение: ' + JSON.stringify(sb));
  const tilesB = await T2(B, '#q5View .ptiles, #q5View');
  ok(/Подтверждено\s*2 046 ₽/.test(tilesB), 'B видит сумму подтверждённого: 2 046 ₽');
  await shot2(A, 'A - подтверждено.png', '#q5View'); await shot2(B, 'B - видит подтверждение.png', '#q5View');

  // ---------- 2. повтор того же события: dup ----------
  const evA = await A.evaluate(id => kbzhuQ5.store().ev.find(e => e.k === 'st:' + id), zuc);
  const again = JSON.parse(gs.gas.post(JSON.stringify({ op: 'q5put', code: 'adm-5678', by: 'Технолог', rid: 'qrid-again-01', ev: [{ id: evA.id, k: evA.k, t: evA.t, v: evA.v, prev: evA.prev, reg: evA.reg, dev: evA.dev, at: evA.at, m: evA.m }] })).text);
  ok(again.dup && again.dup[0] === evA.id && rows().length === n0 + 1, 'повтор того же события — dup, записей не прибавилось');

  // ---------- 3. A отменяет решение → B видит возврат в карантин ----------
  await view(A, 'jr');
  await A.click('[data-act="q5PvUndo"]'); await A.waitForSelector('#q5Pv');
  await A.fill('#q5Pv textarea', 'ошибочно подтверждено (ТЕСТ)'); await A.dispatchEvent('#q5Pv textarea', 'input'); await A.click('[data-act="q5PvGo"]');
  await waitOut0(A); await sync(B);
  ok((await st(A, zuc)).s === 'q' && (await st(B, zuc)).s === 'q', 'отмена решения: строка снова в карантине у A и у B');
  ok(rows('st:' + zuc).length === 2 && rows('st:' + zuc)[1][9] === 'undo', 'отмена — новая запись «undo» (лист только дополняется)');
  await view(A, 'jr'); await view(B, 'jr');
  const ja = await A.evaluate(() => kbzhuQ5.csv()), jb = await B.evaluate(() => kbzhuQ5.csv());
  const undoLine = ja.split('\n').find(l => /отмена решения/.test(l) && /Кабачок/.test(l)) || '';
  ok(ja === jb && /подтверждение/.test(ja) && undoLine, 'журнал A и B совпадает; отмена с автором, временем, устройством, было/стало: ' + undoLine.slice(0, 200));
  await shot2(A, 'Журнал A.png', '#q5Jr'); await shot2(B, 'Журнал B.png', '#q5Jr');
  if (SHOTS) { fs.writeFileSync(path.join(SHOTS, 'Журнал A.csv'), ja); fs.writeFileSync(path.join(SHOTS, 'Журнал B.csv'), jb); }

  // ---------- 4. обрыв сети: «Не отправлено» с причиной и «Повторить»; после — одна запись ----------
  gs.setMode('down');
  await view(A, 'q5'); await decideUi(A, zuc, 'ok', 'повторно проверено (ТЕСТ)');
  await A.evaluate(() => kbzhuQ5.sync()); await view(A, 'q5');
  const off = await store(A), offT = await T2(A, '#q5Sy');
  ok(off.wait === 1 && off.perr && /Не отправлено: 1/.test(offT) && /не ушёл|не ответил|нет ответа/.test(offT) && /запрос q/.test(offT), 'без сети: «Не отправлено» с причиной и номером запроса: ' + offT.slice(0, 220));
  ok(await A.evaluate(() => /Повторить/.test(document.querySelector('#q5Sy [data-act="q5Sync"]').textContent)), 'кнопка «Повторить»');
  ok(!/Отправляется/.test(offT), '«отправляется…» не висит');
  ok((await st(A, zuc)).s === 'q' && (await st(A, zuc)).pend, 'неотправленное решение в расчёт не входит');
  await shot2(A, 'A - не отправлено (очередь и ошибка).png', '#q5View');
  const n1 = rows().length;
  gs.setMode('ok');
  await A.click('#q5Sy [data-act="q5Sync"]');
  ok(await A.waitForFunction(() => kbzhuQ5.store().out.length === 0 && !kbzhuQ5.store().perr, null, { timeout: 30000 }).then(() => true, () => false), '«Повторить» после сети — отправлено');
  ok(rows().length === n1 + 1, 'ушло один раз: +1 запись');
  await sync(A); await sync(A); ok(rows().length === n1 + 1, 'повторные синхронизации дублей не создают');
  await sync(B); ok((await st(B, zuc)).s === 'ok', 'B видит повторное подтверждение');

  // ---------- 5. итог записи потерялся: запись находится по ид, без дублей ----------
  const pep = await rid(A, 'Перец болгарский зеленый', '2026-11-13');
  gs.setMode('noresult');
  await view(A, 'q5'); await decideUi(A, pep, 'rej', 'не наша поставка (ТЕСТ)');
  const t0 = Date.now(); await A.evaluate(() => kbzhuQ5.sync()); const dt = Date.now() - t0;
  const lost = await store(A);
  ok(rows('st:' + pep).length === 1 && lost.out === 0 && !lost.perr && (await st(A, pep)).s === 'rej', 'итог не пришёл, но запись нашлась по ид: очередь пуста, решение действует (' + Math.round(dt / 1000) + ' с)');
  ok(lost.plog.some(x => !x.ok && /не подтвердил|не ответил/.test(x.msg)), 'в «Последних отправках» видна причина: ' + (lost.plog.filter(x => !x.ok).pop() || {}).msg);
  gs.setMode('ok'); await sync(A); ok(rows('st:' + pep).length === 1, 'без дублей после восстановления');

  // ---------- 6. «Проверить связь» ----------
  await view(A, 'q5'); await A.click('#q5Sy [data-act="q5Diag"]');
  ok(await A.waitForFunction(() => /лист «Решения по ценам» есть/.test((document.querySelector('#q5Sy') || {}).textContent || ''), null, { timeout: 15000 }).then(() => true, () => false), '«Проверить связь»: ' + (await T2(A, '#q5Sy .q5diag')));
  await shot2(A, 'A - проверить связь.png', '#q5Sy');

  ok(!errs.length, 'ошибок страницы нет' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log('записей на листе «Решения по ценам» тестовой базы: ' + rows().length);
  await browser.close(); gs.close();
  console.log(fail ? 'PWQ5P FAIL ' + fail : 'PWQ5P OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('PWQ5P FAIL', e && e.stack || e); process.exit(1); });
