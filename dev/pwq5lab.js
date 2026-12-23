/* v106 (этап 1, понятность «Карантина цен»): перец болгарский зеленый, ноябрь 2026 — шесть закупок, цена в базе 250,02 ₽/кг,
   в расчёте 85,00 ₽/кг (прежняя версия октября). Проверяется: предупреждение над таблицей («1 поз.», «в 2,94 раза»), метка
   «прежняя версия» у всех шести строк, колонки «С чем сравнивали» и «Цена сравнения», причина 03.11 с «остальных закупок»
   и метка «цена до роста» только у 03.11, 13 колонок в таблице, состав карантина и сумма не меняются, после массового
   подтверждения «резкий скачок» цена в расчёте 284,34 ₽/кг. */
const { chromium } = require(process.env.PW_MODULE || 'playwright'); const path = require('path');
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await br.newContext({ viewport: { width: 1360, height: 1000 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
  const T = s => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, s);
  await p.goto('file://' + path.resolve(process.argv[2] || 'kbzhu.html'));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'fc'); }); await p.reload();
  await p.waitForFunction(() => window.kbzhuFc && kbzhuFc.S.fc.ld && window.kbzhuQ5, null, { timeout: 20000 });
  const OBJ = 'Столовая при Областной больнице № 1';
  const SUP = ['ООО Соусы', 'ИП Овощи', 'ДОН-ПРОДУКТ', 'Молзавод'];
  const OCT = { region: 'main', from: '2026-10-01', to: '2026-10-31', at: Date.UTC(2026, 10, 1, 9), file: 'Закупки 10.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: SUP,
    it: [{ ing: 'i_pep', nm: 'Перец болгарский зеленый', pr: 85, ln: [['2026-10-06', 1, 85, 3]] }] };
  const NOV = { region: 'main', from: '2026-11-01', to: '2026-11-30', at: Date.UTC(2026, 11, 1, 9), file: 'Закупки 11.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: SUP,
    it: [{ ing: 'i_pep', nm: 'Перец болгарский зеленый', pr: 250.02, pv: 85, ln: [['2026-11-03', 1, 85, 5.7], ['2026-11-11', 1, 300, 6.3], ['2026-11-13', 1, 300, 6.8], ['2026-11-23', 1, 270, 2.4], ['2026-11-25', 1, 270, 4.8], ['2026-11-27', 1, 270, 7.1]] }] };
  await p.evaluate(([OCT, NOV, OBJ]) => {
    const S = kbzhuFc.S, sl = kbzhuFc.slug(OBJ);
    S.ings.i_pep = { name: 'Перец болгарский зеленый', p: 1, f: 1, c: 1, kind: 'table', source: '', price: 250.02, priceSrc: '1С 01.11.2026 – 30.11.2026: Перец болгарский зеленый' };
    S.cfg['ph_main_20261001_20261031_' + sl] = JSON.parse(JSON.stringify(OCT));
    S.cfg['ph_main_20261101_20261130_' + sl] = JSON.parse(JSON.stringify(NOV));
    const s = S.fc.sel; s.objs = [OBJ]; s.obj = sl; s.objName = OBJ; s.from = '2026-11-01'; s.to = '2026-11-30';
  }, [OCT, NOV, OBJ]);
  await p.evaluate(() => { const S = kbzhuC1.S; S.tab = 'base'; S.bsub = 'price'; S.pview = 'q5'; kbzhuC1.render(); });
  await p.waitForSelector('#q5View'); await p.click('#q5View [data-act="q5Rows"]');      /* v107: построчная таблица — по «Показать все строки» */
  const ppk = id => p.evaluate(id => kbzhuC1.ppk(id), id);
  const rowsDom = () => p.evaluate(() => [...document.querySelectorAll('#q5View tr.q5row')].map(tr => [...tr.children].map(td => td.textContent.replace(/\s+/g, ' ').trim())));
  const rows = () => p.evaluate(() => kbzhuQ5.rows().filter(x => x.v.nm === 'Перец болгарский зеленый').map(x => ({ id: x.v.id, d: x.v.d, s: x.s.s, pk: x.pk, qr: x.qr.map(q => q.k), ref: x.ref, refHow: x.refHow, t: x.qr.map(q => q.t).join('; ') })));
  /* v108: правила этапа 3 — у 03.11 причин нет (более ранних ноябрьских закупок нет, к прежней цене 85 скачка нет), она в расчёте,
     и цена позиции (85,00) берётся из неё, а не из прежней версии. Поэтому блок 106 «В расчёте не последняя цена» здесь не появляется;
     он проверяется во второй части — когда технолог отклонил 03.11 и в расчёт идёт прежняя версия. */
  // 1. предупреждения над таблицей нет: цена в расчёте — по строке этой же загрузки
  ok(!(await p.$('#q5View .q5warn')), 'предупреждения «В расчёте не последняя цена» нет: 85,00 — по строке 03.11 этой загрузки');
  // 2. метка у цены: строки в карантине — «не в расчёте»
  let D = await rowsDom();
  ok(D.length === 5 && D.every(r => /не в расчёте/.test(r[4])), '5 строк в карантине, у каждой метка «не в расчёте» у цены');
  // 3–4. «С чем сравнивали» и «Цена сравнения»: у всех пяти — закупка 03.11
  const cmp = D.map(r => [r[5], r[6]]);
  ok(cmp.filter(c => /^(прошлой закупке объекта|последней закупке объекта без вопросов) 03\.11\.2026$/.test(c[0]) && c[1] === '85,00 ₽/кг').length === 5, 'все пять: «С чем сравнивали» — закупке 03.11, «Цена сравнения» — 85,00 ₽/кг');
  // 5–6. у 03.11 причин нет; «цена до роста» — только у 03.11 (не зависит от причин)
  let R = await rows();
  ok(!R.find(x => x.d === '2026-11-03'), '03.11 — без причин: среди строк карантина её нет');
  const st = await p.evaluate(() => kbzhuQ5.info('i_pep').rows.map(v => v.d + ':' + (v.stale ? 1 : 0)));
  ok(JSON.stringify(st.filter(x => /:1$/.test(x))) === JSON.stringify(['2026-11-03:1']), '«цена до роста» — только у 03.11 — ' + st.join(' '));
  // 7. 13 колонок; состав и сумма карантина по правилам 108
  const cols = await p.evaluate(() => document.querySelectorAll('#q5View table.q5tab thead th').length);
  ok(cols === 13 && D.every(r => r.length === 13), 'таблица: 13 колонок в шапке и в каждой строке');
  ok(R.filter(x => x.s === 'q').length === 5, 'в карантине 5 из 6 строк (было 6 до правил 108)');
  ok((await ppk('i_pep')) === 85, 'цена в расчёте до решения — 85,00 ₽/кг');
  ok(await p.evaluate(() => kbzhuQ5.rows().filter(x => x.v.nm === 'Перец болгарский зеленый' && x.s.s === 'q').reduce((a, x) => a + (x.v.s || 0), 0)) === 7791, 'сумма карантина 7 791,00 ₽ (было 8 275,50 до правил 108)');
  // вторая часть: 03.11 отклонена — в расчёт идёт прежняя версия, блок 106 и метки «прежняя версия»
  await p.evaluate(() => { const v = kbzhuQ5.info('i_pep').rows.find(v => v.d === '2026-11-03'); kbzhuQ5.decide({ v: v, ph: 1, obj: kbzhuFc.slug('Столовая при Областной больнице № 1'), objName: 'Столовая при Областной больнице № 1', file: '', period: '', qr: [], s: kbzhuQ5.st(v), pk: v.pk, ing: v.ing }, 'rej', 'цена октября'); kbzhuC1.render(); });
  await p.waitForTimeout(60);
  const warn = await T('#q5View .q5warn');
  ok(/В расчёте не последняя цена: 1 поз\./.test(warn) && /«Перец болгарский зеленый» — сейчас в расчёте 85,00 ₽\/кг, если принять все закупки — 250,02 ₽\/кг \(в 2,9 раза выше\)/.test(warn), '03.11 отклонена: предупреждение над таблицей — 1 поз., 85,00 и 250,02, в 2,94 раза');
  D = await rowsDom();
  ok(D.length === 5 && D.every(r => /прежняя версия/.test(r[4])), '03.11 отклонена: у пяти строк в карантине — «прежняя версия»');
  await p.click('#q5View .q5warn [data-act="q5Pos"]'); await p.waitForTimeout(60);
  ok((await p.$$('#q5View tr.q5row')).length === 5, '«Показать строки» — фильтр по позиции, 5 строк в карантине');
  // 8. массовое подтверждение «резкий скачок» → 284,34 ₽/кг
  await p.click('#q5View [data-act="q5Mass"][data-k="jump"]'); await p.waitForSelector('#q5MassPv');
  await p.fill('#q5MassPv textarea', 'перец подорожал по договору'); await p.click('#q5MassPv [data-act="q5MassGo"]'); await p.waitForTimeout(80);
  ok(Math.abs((await ppk('i_pep')) - 284.34) < 0.01, 'после массового подтверждения «резкий скачок» цена в расчёте 284,34 ₽/кг — ' + (await ppk('i_pep')));
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWQ5LAB FAIL ' + fail : 'PWQ5LAB OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
