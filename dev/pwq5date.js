/* v108 (этап 3 «Карантина цен», правила). Перец болгарский зеленый, строки закупок — как в загрузках ВОКБ (сентябрь–ноябрь 2026):
   октябрь — 5 закупок по 140 и 2 по 85 при цене в базе 140; ноябрь — 85, 300, 300, 270, 270, 270 при цене в базе 85.
   Правило загрузки в тесте — «средняя» (как в pwq5lab и pwq5pos): у настоящих загрузок правило «последняя закупка».
   Проверяется: медиана только по более ранним закупкам и только без скачка; «цена до роста» не зависит от причин;
   порог падения drop (1,4 по умолчанию, из конфига, старый конфиг без поля, drop=1 — выключен); карточка позиции — те же 4 варианта. */
const { chromium } = require(process.env.PW_MODULE || 'playwright'); const path = require('path');
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await br.newContext({ viewport: { width: 1360, height: 1000 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
  const T = s => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, s);
  await p.goto('file://' + path.resolve(process.argv[2] || 'kbzhu.html'));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'fc'); localStorage.setItem('kbzhu:whatsnew', '999'); }); await p.reload();
  await p.waitForFunction(() => window.kbzhuFc && kbzhuFc.S.fc.ld && window.kbzhuQ5, null, { timeout: 20000 });
  const OBJ = 'столовая при Областной больнице № 1', SUP = ['ИП Овощи', 'ДОН-ПРОДУКТ', 'Агроторг'], NM = 'Перец болгарский зеленый свеж цел н/очищ н/мыт -';
  const L = (from, to, at, file, pr, pv, ln) => ({ region: 'main', from, to, at, file, wh: OBJ, obj: OBJ, rule: 'avg', sup: SUP, it: [Object.assign({ ing: 'i_pep', nm: NM, pr, ln, pu: ['kg'] }, pv ? { pv } : {})] });
  const SEP = L('2026-09-01', '2026-09-30', Date.UTC(2026, 9, 1, 9), 'вокб109.xls', 140.32, 0, [['2026-09-04', 1, 140, 4], ['2026-09-08', 1, 140, 4], ['2026-09-09', 0, 147, 2.2], ['2026-09-14', 1, 140, 6], ['2026-09-21', 1, 140, 5], ['2026-09-28', 1, 140, 8], ['2026-09-30', 1, 140, 6]]);
  const OCT = L('2026-10-01', '2026-10-31', Date.UTC(2026, 10, 1, 9), 'вокб110.xls', 128.6, 140, [['2026-10-02', 0, 140, 6], ['2026-10-07', 0, 140, 6], ['2026-10-12', 0, 140, 6], ['2026-10-14', 0, 140, 6], ['2026-10-19', 0, 140, 6], ['2026-10-27', 1, 85, 5.2], ['2026-10-29', 1, 85, 5.1]]);
  const NOV = L('2026-11-01', '2026-11-30', Date.UTC(2026, 11, 1, 9), 'вокб111.xls', 250.02, 85, [['2026-11-03', 0, 85, 5.7], ['2026-11-11', 0, 300, 6.3], ['2026-11-13', 0, 300, 6.8], ['2026-11-23', 0, 270, 2.4], ['2026-11-25', 0, 270, 4.8], ['2026-11-27', 0, 270, 7.1]]);
  await p.evaluate(([SEP, OCT, NOV, OBJ]) => {
    const S = kbzhuFc.S, sl = kbzhuFc.slug(OBJ);
    S.ings.i_pep = { name: 'Перец болгарский зеленый', p: 1, f: 1, c: 1, kind: 'table', source: '', price: 250.02, priceSrc: '1С 01.11.2026 – 30.11.2026: Перец болгарский зеленый' };
    S.recipes.r_a = { name: 'Салат с перцем', output: 100, rows: [{ rid: 'a1', ing: 'i_pep', net: 60, share: 100 }], ref: { label: '', p: null, f: null, c: null, kcal: null }, ttk: {} };
    [SEP, OCT, NOV].forEach(b => { S.cfg['ph_main_' + b.from.replace(/-/g, '') + '_' + b.to.replace(/-/g, '') + '_' + sl] = JSON.parse(JSON.stringify(b)); });
    const s = S.fc.sel; s.objs = [OBJ]; s.obj = sl; s.objName = OBJ; s.from = '2026-11-01'; s.to = '2026-11-30';
  }, [SEP, OCT, NOV, OBJ]);
  const rows = () => p.evaluate(() => kbzhuQ5.rows().filter(x => x.ph).map(x => ({ d: x.v.d, pk: x.pk, s: x.s.s, r: x.qr.map(q => q.k).join(','), t: x.qr.map(q => q.t).join('; '), stale: !!x.v.stale })));
  let R = await rows();
  const nov = R.filter(x => x.d >= '2026-11-01'), oct = R.filter(x => x.d >= '2026-10-01' && x.d < '2026-11-01');
  // 1. ноябрь: 03.11 — причин нет; 300 и 270 — только jump
  ok(nov.some(x => x.d === '2026-11-03' && x.r === 'jump' && /в 1,6 раза ниже к последней закупке объекта без вопросов 19\.10\.2026 \(140,00 ₽\/кг\)/.test(x.t)), 'ноябрь: 03.11 по 85 сравнивается с 19.10 (140,00): закупки 27 и 29.10 по 85 ещё на проверке — ' + (nov.find(x => x.d === '2026-11-03') || {}).t);
  ok(nov.filter(x => x.pk === 300).length === 2 && nov.filter(x => x.pk === 300).every(x => x.r === 'jump' && /×2,1 к последней закупке объекта без вопросов 19\.10\.2026 \(140,00 ₽\/кг\)/.test(x.t)), 'ноябрь: 300 — только jump ×2,1 к 19.10');
  ok(nov.filter(x => x.pk === 270).length === 3 && nov.filter(x => x.pk === 270).every(x => x.r === 'jump' && /×1,9 к последней закупке объекта/.test(x.t)), 'ноябрь: 270 — только jump ×1,9');
  // 2. в карантине все 6 строк
  ok(nov.filter(x => x.s === 'q').length === 6, 'ноябрь: в карантине все 6 строк — ' + nov.map(x => x.d.slice(8) + ':' + x.s).join(' '));
  // 3. октябрь: две закупки по 85 — jump, «в 1,6 раза ниже к цене в базе до загрузки (140,00 ₽/кг)»
  ok(oct.length === 2 && oct.every(x => x.pk === 85 && x.s === 'q' && x.r === 'jump' && /цена 85,00 ₽\/кг — в 1,6 раза ниже к (прошлой|последней) закупке объекта (без вопросов )?19\.10\.2026 \(140,00 ₽\/кг\)/.test(x.t)), 'октябрь: 2 закупки по 85 в карантине, jump, сравнение с закупкой 19.10 — ' + oct.map(x => x.t).join(' | '));
  // 4. stale — только 03.11, независимо от причины
  const st = await p.evaluate(() => { const o = []; const F = kbzhuQ5.info('i_pep'); (F ? F.rows : []).forEach(v => o.push(v.d + ':' + (v.stale ? 1 : 0) + ':' + v.qr.length)); return o; });
  ok(JSON.stringify(st.filter(x => /:1:/.test(x))) === JSON.stringify(['2026-11-03:1:1']), '«цена до роста» — только у 03.11 — ' + st.join(' '));
  ok(await p.evaluate(() => { const o = kbzhuQ5.info('i_pep'); return o && o.eff === 85 && /^прежняя активная версия/.test(o.how); }), 'в расчёте сейчас 85,00 — цена до загрузки');
  // 5. карточка позиции — те же 4 варианта
  await p.evaluate(() => { const S = kbzhuC1.S; S.tab = 'base'; S.bsub = 'price'; S.pview = 'q5'; kbzhuC1.render(); }); await p.waitForSelector('#q5View');
  const card = '#q5View .q5pos[data-ing="i_pep"]';
  const opts = await p.evaluate(c => [...document.querySelectorAll(c + ' .q5opt')].map(l => ((/^([\d\s ]+,\d\d) ₽\/кг/.exec(l.textContent.trim()) || [])[1] || '').replace(/\s| /g, '')), card);
  ok(JSON.stringify(opts) === JSON.stringify(['284,34', '281,87', '250,02', '85,00']), 'карточка: 284,34 · 281,87 · 250,02 · 85,00 — ' + opts.join(' · '));
  ok(/Требуют решения: 1 позиция/.test(await T('#q5PosSum')) && /6 закупок/.test(await T('#q5PosSum')), 'сводка: 1 позиция · 6 закупок (октябрьская загрузка не последняя — её строки в построчной таблице)');
  // 6. порог drop: на экране, из конфига; старый конфиг без поля — 1,4
  ok(await p.evaluate(() => kbzhuQ5.cfg().drop) === 1.4 && !!(await p.$('#q5View input[data-act="q5Cfg"][data-k="drop"]')), 'порог падения: по умолчанию 1,4, поле «Падение к прежней цене, раз» на экране');
  await p.evaluate(() => { document.querySelector('#q5View .q5cfg').open = true; });
  await p.fill('#q5View input[data-k="drop"]', '2'); await p.dispatchEvent('#q5View input[data-k="drop"]', 'change'); await p.waitForTimeout(80);
  R = await rows();
  ok(await p.evaluate(() => kbzhuQ5.cfg().drop) === 2 && !R.some(x => x.d.startsWith('2026-10')), 'drop=2 читается из конфига: октябрьские 85 (0,607 > 0,5) не в карантине');
  ok(await p.evaluate(() => kbzhuQ5.events().some(e => e.type === 'cfg' && /падение к прежней цене, раз: 1\.4/.test(e.from) && /: 2$/.test(e.to))), 'изменение порога падения записано в журнал');
  await p.evaluate(() => { const c = kbzhuQ5.db().cfg; delete c.drop; });
  ok(await p.evaluate(() => kbzhuQ5.cfg().drop) === 1.4, 'старый конфиг без поля drop — 1,4');
  // 7. drop=1 — порог выключен
  await p.evaluate(() => { document.querySelector('#q5View .q5cfg').open = true; });
  await p.fill('#q5View input[data-k="drop"]', '1'); await p.dispatchEvent('#q5View input[data-k="drop"]', 'change'); await p.waitForTimeout(80);
  R = await rows();
  ok(await p.evaluate(() => kbzhuQ5.cfg().drop) === 1 && !R.some(x => x.d.startsWith('2026-10')) && R.filter(x => x.d >= '2026-11-01' && x.s === 'q').length === 5, 'drop=1 (выключен): падение не проверяется, октябрь и 03.11 не в карантине; ноябрьский рост — 5 строк');
  // 111.13: подтверждение октябрьских закупок по 85 снимает вопрос с 03.11, рост до 300 и 270 остаётся
  await p.evaluate(() => { delete kbzhuQ5.db().cfg.drop; kbzhuQ5.rows().filter(x => x.v.d >= '2026-10-27' && x.v.d < '2026-11-01').forEach(x => kbzhuQ5.decide(x, 'ok', 'сезон')); });
  R = await rows();
  ok(!R.some(x => x.d === '2026-11-03') && R.filter(x => x.d > '2026-11-03' && x.s === 'q' && /к прошлой закупке объекта 03\.11\.2026|без вопросов 03\.11\.2026/.test(x.t)).length === 5, 'октябрь подтверждён: 03.11 вопросов не вызывает, рост сравнивается с 03.11 — ' + R.filter(x => x.d >= '2026-11-01').map(x => x.d.slice(8) + ':' + x.s).join(' '));
  // «Поступления» — пояснение в шапке
  ok(/«Поступления» проверяют только явные ошибки строки/.test(await T('#q5View .q5repnote')), 'в шапке раздела — пояснение про «Поступления»');
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWQ5DATE FAIL ' + fail : 'PWQ5DATE OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
