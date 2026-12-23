/* Этап 5 (5.1, 5.2, 5.5): карантин аномалий цен.
   Модель как в ноябре: соус 9,37 → 373,94; перец зелёный 85 → 300/270; кабачок 130 → 330 (150 и 130 — обычные); филе 480 → 520 (+8,3 %) — не карантин;
   молоко: в октябре «Молоко 3,2%», в ноябре «Молоко 2,5%» на то же сырьё — другая позиция, своя причина. Строки отчёта «Поступления»: нет единицы,
   цена за 1 г выше порога, единица не переводится в кг, нулевая сумма. Проверяется: причины и пороги, статус «карантин» по умолчанию, цена в себестоимости
   без карантина (иначе прежняя версия), подтверждение только с причиной, отклонение и исправление без удаления строки, массовое подтверждение одной причины
   с предпросмотром, счётчики и покрытие, ссылки из «Строк прихода» и карточки сырья, «Связать с сырьём». */
const { chromium } = require(process.env.PW_MODULE || 'playwright'); const path = require('path');
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await br.newContext({ viewport: { width: 1360, height: 1000 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
  const T = s => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/[   ]/g, ' ').replace(/\s+/g, ' ').trim() : ''; }, s);
  await p.goto('file://' + path.resolve(process.argv[2] || 'kbzhu.html'));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'fc'); }); await p.reload();
  await p.waitForFunction(() => window.kbzhuFc && kbzhuFc.S.fc.ld && window.kbzhuQ5, null, { timeout: 20000 });
  const OBJ = 'Столовая при Областной больнице № 1';
  const OCT = { region: 'main', from: '2026-10-01', to: '2026-10-31', at: Date.UTC(2026, 10, 1, 9), file: 'Закупки 10.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: ['ООО Соусы', 'ИП Овощи', 'ДОН-ПРОДУКТ', 'Молзавод'], it: [
    { ing: 'i_sauce', nm: 'Соус Сырный', pr: 9.37, ln: [['2026-10-05', 0, 9.37, 2]] }, { ing: 'i_pep', nm: 'Перец болгарский зеленый', pr: 85, ln: [['2026-10-06', 1, 85, 3]] },
    { ing: 'i_zuc', nm: 'Кабачок', pr: 130, ln: [['2026-10-07', 1, 130, 4]] }, { ing: 'i_fil', nm: 'Филе грудки', pr: 480, ln: [['2026-10-08', 2, 480, 100]] },
    { ing: 'i_milk', nm: 'Молоко 3,2%', pr: 80, ln: [['2026-10-09', 3, 80, 10]] }] };
  const NOV = { region: 'main', from: '2026-11-01', to: '2026-11-30', at: Date.UTC(2026, 11, 1, 9), file: 'Закупки 11.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: ['ООО Соусы', 'ИП Овощи', 'ДОН-ПРОДУКТ', 'Молзавод'], it: [
    { ing: 'i_sauce', nm: 'Соус Сырный', pr: 373.94, pv: 9.37, ln: [['2026-11-27', 0, 373.94, 5]] },
    { ing: 'i_pep', nm: 'Перец болгарский зеленый', pr: 288.75, pv: 85, ln: [['2026-11-11', 1, 300, 6], ['2026-11-13', 1, 300, 6], ['2026-11-23', 1, 270, 4], ['2026-11-25', 1, 270, 4]] },
    { ing: 'i_zuc', nm: 'Кабачок', pr: 190.53, pv: 130, ln: [['2026-11-03', 1, 130, 6.2], ['2026-11-18', 1, 150, 5], ['2026-11-25', 1, 330, 6.2]] },
    { ing: 'i_fil', nm: 'Филе грудки', pr: 520, pv: 480, ln: [['2026-11-10', 2, 520, 129.72], ['2026-11-19', 2, 520, 104.83]] },
    { ing: 'i_milk', nm: 'Молоко 2,5%', pr: 76, pv: 80, ln: [['2026-11-04', 3, 76, 10]] }] };
  const sl = await p.evaluate(([OCT, NOV, OBJ]) => {
    const S = kbzhuFc.S, I = (n, pr) => ({ name: n, p: 1, f: 1, c: 1, kind: 'table', source: '', price: pr, priceSrc: '1С 01.11.2026 – 30.11.2026: ' + n });
    S.ings.i_sauce = I('Соус Сырный', 373.94); S.ings.i_pep = I('Перец болгарский зеленый', 288.75); S.ings.i_zuc = I('Кабачок', 190.53); S.ings.i_fil = I('Филе грудки', 520); S.ings.i_milk = I('Молоко 3,2%', 76);
    S.ings.i_egg = { name: 'Яйцо куриное', p: 1, f: 1, c: 1, kind: 'table', source: '' }; S.ings.i_sug = { name: 'Сахар-песок', p: 0, f: 0, c: 100, kind: 'table', source: '' }; S.ings.i_van = { name: 'Ванилин', p: 0, f: 0, c: 0, kind: 'table', source: '' };
    const sl = kbzhuFc.slug(OBJ); S.cfg['ph_main_20261001_20261031_' + sl] = JSON.parse(JSON.stringify(OCT)); S.cfg['ph_main_20261101_20261130_' + sl] = JSON.parse(JSON.stringify(NOV));
    S.fc.batches.bR = { id: 'bR', type: 'receipts', obj: sl, objName: OBJ, from: '2026-11-01', to: '2026-11-30', file: 'Поступления 11.2026.xls', at: Date.UTC(2026, 11, 2, 8), n: 4 };
    S.fc.ops.receipts = { r1: { id: 'r1', d: '2026-11-05', sup: 'ООО Бакалея', nm: 'Сахар', u: '', q: 10, s: 900, obj: sl, b: 'bR' }, r2: { id: 'r2', d: '2026-11-06', sup: 'ООО Бакалея', nm: 'Ванилин', u: 'г', q: 10, s: 500, obj: sl, b: 'bR' },
      r3: { id: 'r3', d: '2026-11-07', sup: 'Птицефабрика', nm: 'Яйцо куриное', u: 'шт', q: 360, s: 3600, obj: sl, b: 'bR' }, r4: { id: 'r4', d: '2026-11-08', sup: 'ООО Бакалея', nm: 'Соль', u: 'кг', q: 5, s: 0, obj: sl, b: 'bR' },
      r5: { id: 'r5', d: '2026-11-14', sup: 'Птицефабрика', nm: 'Яйцо куриное', u: 'кг', q: 20, s: 3000, obj: sl, b: 'bR' }, r6: { id: 'r6', d: '2026-11-21', sup: 'Птицефабрика', nm: 'Яйцо куриное', u: 'кг', q: 20, s: 3000, obj: sl, b: 'bR' } };
    S.recipes.r_t = { name: 'Проверка: салат', output: 100, rows: [{ rid: 'a1', ing: 'i_sauce', net: 100, share: 100 }, { rid: 'a2', ing: 'i_zuc', net: 100, share: 100 }, { rid: 'a3', ing: 'i_fil', net: 100, share: 100 }], ref: { label: '', p: null, f: null, c: null, kcal: null, tol: 10 } };
    const s = S.fc.sel; s.objs = [OBJ]; s.obj = sl; s.objName = OBJ; s.from = '2026-11-01'; s.to = '2026-11-30'; return sl;
  }, [OCT, NOV, OBJ]);
  const H = () => p.evaluate(sl => JSON.stringify([kbzhuFc.S.cfg['ph_main_20261101_20261130_' + sl], kbzhuFc.S.fc.ops.receipts]), sl);
  const H0 = await H();
  const rows = () => p.evaluate(() => kbzhuQ5.rows().map(x => ({ id: x.v.id, nm: x.v.nm, pk: x.pk, d: x.v.d, s: x.s.s, r: x.qr.map(q => q.k).join(','), t: x.qr.map(q => q.t).join('; ') })));
  const ppk = id => p.evaluate(id => kbzhuC1.ppk(id), id);
  const cost = () => p.evaluate(() => { const c = kbzhuC1.S.recipes.r_t; return kbzhuQ5 && window.kbzhuC1 ? (function () { let s = 0; ['i_sauce', 'i_zuc', 'i_fil'].forEach(id => { s += kbzhuC1.ppk(id) * 0.1; }); return Math.round(s * 100) / 100; })() : 0; });
  let R = await rows();
  const by = (nm, d) => R.find(x => x.nm === nm && (!d || x.d === d)) || {};
  // 5.1 причины и статус
  ok(by('Соус Сырный').s === 'q' && /jump/.test(by('Соус Сырный').r) && /×39,9 к прошлой закупке объекта 05\.10\.2026 \(9,37 ₽\/кг\); похоже на неверную единицу/.test(by('Соус Сырный').t), 'соус 9,37 → 373,94: карантин, «×39,9 к цене до загрузки», похоже на неверную единицу');
  ok(by('Перец болгарский зеленый', '2026-11-11').s === 'q' && /×3,5/.test(by('Перец болгарский зеленый', '2026-11-11').t) && by('Перец болгарский зеленый', '2026-11-23').s === 'q', 'перец 85 → 300 (×3,5) и 270 (×3,2): карантин');
  ok(by('Кабачок', '2026-11-25').s === 'q' && /×2,2 к прошлой закупке объекта 18\.11\.2026/.test(by('Кабачок', '2026-11-25').t) && !R.some(x => x.nm === 'Кабачок' && x.d !== '2026-11-25'), 'кабачок 130 → 330 (×2,2 к 150): карантин; 130 и 150 — нет');
  ok(!R.some(x => x.nm === 'Филе грудки'), 'филе 480 → 520 (+8,3 %): не карантин');
  ok(by('Молоко 2,5%').s === 'q' && by('Молоко 2,5%').r === 'pos' && /другая позиция 1С, чем в прежней загрузке \(«Молоко 3,2%»/.test(by('Молоко 2,5%').t) && /жирность: 2,5 % ≠ 3,2 %/.test(by('Молоко 2,5%').t), 'молоко 3,2 % → 2,5 %: «другая позиция», не скачок цены');
  ok(by('Сахар').r === 'nounit' && by('Ванилин').r === 'gram' && /50,00 ₽ за 1 г выше порога 20,00 ₽/.test(by('Ванилин').t) && R.find(x => x.nm === 'Яйцо куриное' && x.id === 'r3').r === 'umis' && /в других строках «кг», здесь «шт»/.test(R.find(x => x.id === 'r3').t) && !R.some(x => x.id === 'r5' || x.id === 'r6') && by('Соль').r === 'zero', 'отчёт: нет единицы; цена за 1 г выше порога; несовпадение единицы (шт при кг в других строках); нулевая сумма');
  // 5.5 себестоимость без карантина
  ok(await ppk('i_sauce') === 9.37, 'себестоимость: соус — прежняя активная версия 9,37 (373,94 в карантине)');
  ok(await ppk('i_pep') === 85, 'перец: все строки версии в карантине — прежняя 85');
  const zuc = await ppk('i_zuc'); ok(Math.abs(zuc - 138.94) < 0.01, 'кабачок: по строкам вне карантина (130 × 6,2 и 150 × 5) — ' + zuc);
  ok(await ppk('i_fil') === 520, 'филе: обычный рост — 520 в расчёте');
  const C0 = await cost();
  const calc = () => p.evaluate(sl => { const r = kbzhuFc.calc(sl, '2026-11-01', '2026-11-30'); const f = id => r.ings[id] && r.ings[id].rec ? Math.round(r.ings[id].rec.sum * 100) / 100 : 0; return { sauce: f('i_sauce'), zuc: f('i_zuc'), fil: f('i_fil'), pep: f('i_pep') }; }, sl);
  let F = await calc(); ok(F.sauce === 0 && F.pep === 0 && F.zuc === 1556 && F.fil === 121966, 'фудкост: соус и перец не в расчёте, кабачок без 330 (1 556 ₽), филе полностью');
  // экран
  await p.evaluate(() => { const S = kbzhuC1.S; S.tab = 'base'; S.bsub = 'price'; S.pview = 'q5'; kbzhuC1.render(); });
  await p.waitForSelector('#q5View'); await p.click('#q5View [data-act="q5Rows"]');      /* v107: построчная таблица — по «Показать все строки» */
  let t = await T('#q5View .q5t');
  ok(/В карантине\s*15 436 ₽\s*11 строк · 8 поз\. · не в расчёте/.test(t) && /Подтверждено\s*0 ₽/.test(t) && /Отклонено/.test(t), 'счётчики: в карантине 11 строк, 8 позиций, 15 436 ₽; подтверждено, отклонено, исправлено');
  t = await T('#q5View .q5cfg');
  ok(/по умолчанию 20/.test(t) && /по умолчанию 2,5/.test(t), 'пороги видны со значениями по умолчанию');
  t = await T('#q5View #q5Cov');
  ok(/Загрузки цен: в расчёте/.test(t) && /В карантине/.test(t), 'покрытие: в расчёте / в карантине / отклонено');
  const rowSel = (nm, d) => p.evaluate(([nm, d]) => { const x = kbzhuQ5.rows().find(r => r.v.nm === nm && (!d || r.v.d === d)); return x ? x.v.id : ''; }, [nm, d]);
  const sId = await rowSel('Соус Сырный');
  t = await T('tr[data-q5="' + sId + '"]');
  ok(/Столовая при Областной больнице № 1/.test(t) && /ноя 2026/.test(t) && /Закупки 11\.2026\.xls/.test(t) && /ООО Соусы/.test(t) && /27\.11\.2026/.test(t) && /5,000 кг/.test(t) && /373,94 ₽\/кг/.test(t) && /9,37 ₽\/кг/.test(t) && /×39,9\d/.test(t) && /1 869,70/.test(t) && /карантин/.test(t) && /в базе 373,94 ₽\/кг → в расчёте 9,37 ₽\/кг/.test(t), 'строка таблицы: объект, период, файл, поставщик, дата, количество, цена, прежняя, отклонение, сумма, статус, влияние на себестоимость');
  // подтверждение: без причины нельзя
  await p.click('tr[data-q5="' + sId + '"] [data-act="q5Ed"][data-k="ok"]'); await p.waitForSelector('#q5Ed');
  await p.click('#q5Ed [data-act="q5Go"]'); await p.waitForTimeout(60);
  ok(/Укажите причину/.test(await T('#toast')) && await ppk('i_sauce') === 9.37, 'подтверждение без причины не проходит, себестоимость прежняя');
  await p.fill('#q5Ed textarea', 'Проверено по накладной: соус «Хайнц» 5 кг, цена верная'); await p.click('#q5Ed [data-act="q5Go"]'); await p.waitForTimeout(60);
  const e1 = await p.evaluate(id => kbzhuQ5.db().st[id], sId);
  ok(e1 && e1.s === 'ok' && e1.by && e1.at > 0 && /накладной/.test(e1.why), 'подтверждено: автор, время, причина');
  ok(await ppk('i_sauce') === 373.94 && (await cost()) !== C0, 'после подтверждения цена 373,94 входит в себестоимость');
  F = await calc(); ok(F.sauce === 1869.7, 'фудкост: соус в расчёте 1 869,70 ₽');
  // отклонение и исправление не удаляют строку
  const zId = await rowSel('Кабачок', '2026-11-25');
  await p.click('tr[data-q5="' + zId + '"] [data-act="q5Ed"][data-k="fix"]'); await p.waitForSelector('#q5Ed');
  await p.fill('#q5Ed [data-k="p"]', '160'); await p.fill('#q5Ed textarea', 'в накладной 160, в 1С опечатка'); await p.click('#q5Ed [data-act="q5Go"]'); await p.waitForTimeout(60);
  const zf = await ppk('i_zuc'); ok(Math.abs(zf - 146.44) < 0.01, 'исправлено 330 → 160: кабачок в расчёте ' + zf + ' (по исправленной строке)');
  const pId = await rowSel('Перец болгарский зеленый', '2026-11-11');
  await p.click('tr[data-q5="' + pId + '"] [data-act="q5Ed"][data-k="rej"]'); await p.waitForSelector('#q5Ed'); await p.click('#q5Ed [data-act="q5Go"]'); await p.waitForTimeout(60);
  ok((await p.evaluate(id => kbzhuQ5.db().st[id].s, pId)) === 'rej', 'перец 300 (11.11) отклонён');
  ok((await H()) === H0, 'исходные строки загрузки и отчёта не изменились (ничего не удалено)');
  const rl = await p.evaluate(() => { kbzhuFc.S.tab = 'fc'; kbzhuFc.S.fc.view = 'rows'; kbzhuC1.render(); return kbzhuFcPh.rows().list.filter(v => /Перец|Кабачок/.test(v.nm)).map(v => v.d + ':' + v.q5); });
  ok(rl.indexOf('2026-11-11:rej') > -1 && rl.indexOf('2026-11-25:fix') > -1 && rl.length === 7, '«Строки прихода»: отклонённая и исправленная строки на месте, со статусами');
  t = await T('#fcRows .fcq5'); ok(/Цена в карантине:/.test(t) && /Карантин цен/.test(t), '«Строки прихода»: «цена в карантине» и ссылка на экран');
  await p.click('#fcRows tr.fcrrow[data-rid="' + (await rowSel('Перец болгарский зеленый', '2026-11-13')) + '"] [data-act="q5Open"]'); await p.waitForSelector('#q5View');
  ok((await p.$$('#q5View tr.q5row')).length === 1, 'переход из строки прихода открывает карантин на этой строке');
  // массовое подтверждение: одна причина, предпросмотр, причина решения
  await p.click('[data-act="q5FClr"]'); await p.waitForSelector('#q5View');
  await p.click('#q5View [data-act="q5Mass"][data-k="jump"]'); t = await T('#q5MassPv');
  ok(/Предпросмотр: подтвердить 3 строки \(1 поз\.\) на 3 960,00 ₽ с причиной «резкий скачок к прежней цене»/.test(t) && !/Соус/.test(t), 'массовое: предпросмотр — 3 строки перца на 3 960 ₽; соус (две причины) не входит');
  await p.click('#q5MassPv [data-act="q5MassGo"]'); await p.waitForTimeout(60);
  ok(/Укажите причину/.test(await T('#toast')) && await ppk('i_pep') === 85, 'массовое подтверждение без причины не проходит');
  await p.fill('#q5MassPv textarea', 'перец подорожал по договору'); await p.click('#q5MassPv [data-act="q5MassGo"]'); await p.waitForTimeout(60);
  ok(Math.abs(await ppk('i_pep') - 282.86) < 0.01, 'после массового подтверждения перец в расчёте по 3 строкам (300 × 6, 270 × 4, 270 × 4 → 282,86)');
  // пороги: скачок 4 — перец 3,5 не карантин; по умолчанию — снова
  await p.evaluate(() => { document.querySelector('.q5cfg').open = true; });
  await p.fill('[data-act="q5Cfg"][data-k="jump"]', '4'); await p.dispatchEvent('[data-act="q5Cfg"][data-k="jump"]', 'change'); await p.waitForTimeout(60);
  R = await rows(); ok(!R.some(x => x.nm === 'Кабачок' && x.s === 'q') && R.some(x => x.nm === 'Соус Сырный'), 'порог скачка 4: кабачок ×2,54 не карантин; соус ×39,9 — по-прежнему');
  await p.click('[data-act="q5CfgDef"]'); await p.waitForTimeout(60);
  ok((await p.evaluate(() => kbzhuQ5.cfg().jump)) === 1.4 && (await p.evaluate(() => kbzhuQ5.db().log.filter(e => e.type === 'cfg').length)) >= 2, '«По умолчанию»: 1,4; изменения порогов в журнале');
  // «Связать с сырьём» (правила этапа 4)
  const eggId = 'r3';
  await p.evaluate(() => { const A = kbzhuC1.S; A.pview = 'q5'; kbzhuC1.render(); });
  await p.click('[data-act="q5F"][data-k="st"]').catch(() => { }); await p.selectOption('[data-act="q5F"][data-k="st"]', '');
  await p.click('tr[data-q5="r1"] [data-act="q5Ed"][data-k="link"]'); await p.fill('.fcred .ipi', 'Сахар'); await p.waitForSelector('.fcred .ipo[data-v="i_sug"]'); await p.click('.fcred .ipo[data-v="i_sug"]'); await p.waitForTimeout(60);
  ok(await p.evaluate(() => { const e = kbzhuNm.db().l['сахар']; return e && e.s === 'link' && e.ing === 'i_sug' && kbzhuQ5.rows().find(r => r.v.id === 'r1').link === 'i_sug'; }), '«Связать с сырьём»: решение этапа 4 — «Сахар» → «Сахар-песок»; строка карантина связана');
  // карточка сырья
  await p.evaluate(() => { const S = kbzhuC1.S; S.pview = 'tbl'; kbzhuC1.render(); });
  t = await p.evaluate(() => { const d = document.querySelector('.prow[data-iid="i_zuc"] details.psrc'); d.open = true; return d.textContent.replace(/\s+/g, ' '); });
  ok(/карантин/.test(t) && /Цена исправлена: в базе 190,53 ₽\/кг, в расчёте 146,44 ₽\/кг/.test(t) && /Карантин цен/.test(t), 'карточка сырья: отметка карантина, цена в базе и в расчёте, ссылка на экран');
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWQ51 FAIL ' + fail : 'PWQ51 OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
