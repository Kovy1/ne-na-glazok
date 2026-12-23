/* v109: подписи вариантов в карточке позиции — по правилу загрузки (PH_RULES), основание цены — по тому же c1Pick.
   Перец болгарский зеленый, ноябрь 2026, одни и те же 6 закупок при двух правилах: «последняя закупка» (как у настоящих загрузок ВОКБ)
   и «средневзвешенная». Проверяется: название и основание, число вариантов (2 и 4), подпись меняется вместе с правилом загрузки
   и с текстом PH_RULES без правки кода, цена в расчёте после применения равна цене варианта. */
const { chromium } = require(process.env.PW_MODULE || 'playwright'); const path = require('path');
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = []; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
  const OBJ = 'столовая при Областной больнице № 1', NM = 'Перец болгарский зеленый свеж цел н/очищ н/мыт -';
  const LN = [['2026-11-03', 0, 85, 5.7], ['2026-11-11', 0, 300, 6.3], ['2026-11-13', 0, 300, 6.8], ['2026-11-23', 0, 270, 2.4], ['2026-11-25', 0, 270, 4.8], ['2026-11-27', 0, 270, 7.1]];
  const card = '#q5View .q5pos[data-ing="i_pep"]';
  async function open(rule, pr) {
    const p = await (await br.newContext({ viewport: { width: 1360, height: 1000 } })).newPage(); p.on('pageerror', e => errs.push(rule + ': ' + e.message));
    await p.goto('file://' + path.resolve(process.argv[2] || 'kbzhu.html'));
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'fc'); localStorage.setItem('kbzhu:whatsnew', '999'); }); await p.reload();
    await p.waitForFunction(() => window.kbzhuFc && kbzhuFc.S.fc.ld && window.kbzhuQ5, null, { timeout: 20000 });
    await p.evaluate(([OBJ, NM, LN, rule, pr]) => {
      const S = kbzhuFc.S, sl = kbzhuFc.slug(OBJ);
      S.ings.i_pep = { name: 'Перец болгарский зеленый', p: 1, f: 1, c: 1, kind: 'table', source: '', price: pr, priceSrc: '1С 01.11.2026 – 30.11.2026: Перец' };
      S.recipes.r_a = { name: 'Салат с перцем', output: 100, rows: [{ rid: 'a1', ing: 'i_pep', net: 60, share: 100 }], ref: { label: '', p: null, f: null, c: null, kcal: null }, ttk: {} };
      S.cfg['ph_main_20261001_20261031_' + sl] = { region: 'main', from: '2026-10-01', to: '2026-10-31', at: Date.UTC(2026, 10, 1, 9), file: 'вокб110.xls', wh: OBJ, obj: OBJ, rule: rule, sup: ['ИП Овощи'], it: [{ ing: 'i_pep', nm: NM, pr: 85, ln: [['2026-10-29', 0, 85, 5.1]] }] };
      S.cfg['ph_main_20261101_20261130_' + sl] = { region: 'main', from: '2026-11-01', to: '2026-11-30', at: Date.UTC(2026, 11, 1, 9), file: 'вокб111.xls', wh: OBJ, obj: OBJ, rule: rule, sup: ['ИП Овощи'], it: [{ ing: 'i_pep', nm: NM, pr: pr, pv: 85, ln: LN }] };
      const s = S.fc.sel; s.objs = [OBJ]; s.obj = sl; s.objName = OBJ; s.from = '2026-11-01'; s.to = '2026-11-30';
      const C = kbzhuC1.S; C.tab = 'base'; C.bsub = 'price'; C.pview = 'q5'; kbzhuC1.render();
    }, [OBJ, NM, LN, rule, pr]);
    await p.waitForSelector(card); return p;
  }
  const opts = p => p.evaluate(c => [...document.querySelectorAll(c + ' .q5opt')].map(l => ({ k: l.querySelector('input').value, t: l.textContent.replace(/\s+/g, ' ').trim(), p: ((/^([\d\s ]+,\d\d) ₽\/кг/.exec(l.textContent.trim()) || [])[1] || '').replace(/\s| /g, '') })), card);
  const apply = async (p, k) => { await p.check(card + ' input[value="' + k + '"]'); await p.waitForTimeout(60); await p.fill(card + ' textarea', 'проверка подписи'); await p.click(card + ' [data-act="q5PosGo"]'); await p.waitForTimeout(100); return p.evaluate(() => kbzhuC1.ppk('i_pep')); };

  // 1, 3. правило «последняя закупка»: название, цена 270,00, в основании дата 27.11.2026; вариантов два
  const A = await open('last', 270);
  let O = await opts(A);
  ok(O.length === 3 && O[0].p === '270,00' && /^270,00 ₽\/кг — Последняя закупка периода, старые исключить/.test(O[0].t) && O[1].k === 'drop' && O[1].p === '85,00' && O[2].k === 'keep' && O[2].p === '85,00', 'last: три варианта — «Последняя закупка периода» 270,00, «Убрать отложенные» и «Решить позже» 85,00 — ' + O.map(o => o.t.slice(0, 60)).join(' | '));
  ok(/взята закупка 27\.11\.2026 — 270,00 ₽\/кг; закупок в расчёте 5, закупка 03\.11 не входит/.test(O[0].t), 'last: основание — «взята закупка 27.11.2026 — 270,00 ₽/кг; закупок в расчёте 5, закупка 03.11 не входит»');
  ok(/то же даёт: Последняя закупка периода, старые по последней цене; Принять всё как есть — цену задаёт последняя закупка периода/.test(O[0].t), 'last: почему вариантов два — «цену задаёт последняя закупка периода»');
  ok(/Правило загрузки: Последняя закупка периода/.test(await A.evaluate(c => document.querySelector(c + ' .q5posh').textContent, card)), 'last: в шапке карточки — правило загрузки');
  ok(!O.some(o => /Средн/.test(o.t)), 'last: слова «Средняя» в подписях нет');
  // 4. подпись — из PH_RULES: правило загрузки «min» и подмена текста PH_RULES меняют подпись без правки кода
  const viaRules = await A.evaluate(() => !!(kbzhuQ5.rules && kbzhuQ5.rules.last));
  if (viaRules) {
    await A.evaluate(() => { kbzhuQ5.rules.last = 'ПРОВЕРКА: последняя'; kbzhuC1.render(); }); await A.waitForTimeout(60);
    O = await opts(A);
    ok(/^270,00 ₽\/кг — ПРОВЕРКА: последняя, старые исключить/.test(O[0].t), 'текст PH_RULES подменён — подпись сменилась без правки кода');
    await A.evaluate(() => { kbzhuQ5.rules.last = 'Последняя закупка периода'; kbzhuC1.render(); });
  } else ok(false, 'PH_RULES недоступен на странице (kbzhuQ5.rules)');
  await A.evaluate(() => { const S = kbzhuFc.S, k = Object.keys(S.cfg).find(k => /^ph_main_20261101/.test(k)); S.cfg[k] = Object.assign({}, S.cfg[k], { rule: 'min' }); kbzhuC1.render(); }); await A.waitForTimeout(60);
  O = await opts(A);
  ok(/Самая низкая за период/.test(O[0].t) && /самая низкая из 5 закупок в расчёте, закупка 03\.11 не входит/.test(O[0].t), 'правило загрузки «min» — «Самая низкая за период», основание «самая низкая из 5 закупок в расчёте» — ' + O[0].t.slice(0, 120));
  await A.evaluate(() => { const S = kbzhuFc.S, k = Object.keys(S.cfg).find(k => /^ph_main_20261101/.test(k)); S.cfg[k] = Object.assign({}, S.cfg[k], { rule: 'last' }); kbzhuC1.render(); }); await A.waitForTimeout(60);
  // 5. last: цена в расчёте после применения = цене варианта
  const pa = await apply(A, 'rest');
  ok(Math.abs(pa - 270) < 0.005, 'last: после применения в расчёте 270,00 = цена варианта — ' + pa);
  // 2, 3. правило «средневзвешенная»: название, 284,34, в основании 27,4 кг; вариантов четыре
  const B = await open('avg', 250.02);
  O = await opts(B);
  ok(JSON.stringify(O.map(o => o.p)) === JSON.stringify(['284,34', '281,87', '250,02', '85,00', '85,00']), 'avg: пять вариантов 284,34 · 281,87 · 250,02 · 85,00 · 85,00 — ' + O.map(o => o.p).join(' · '));
  ok(/^284,34 ₽\/кг — Средневзвешенная за период, старые исключить/.test(O[0].t) && /5 закупок в расчёте, 27,4 кг, закупка 03\.11 не входит/.test(O[0].t), 'avg: «Средневзвешенная за период», основание «5 закупок в расчёте, 27,4 кг, закупка 03.11 не входит»');
  ok(/Средневзвешенная за период, старые по последней цене/.test(O[1].t) && /6 закупок в расчёте, 33,1 кг, у закупки 03\.11 цена исправлена на 270,00/.test(O[1].t), 'avg: второй вариант — «…старые по последней цене», 33,1 кг');
  // 5. avg: цена в расчёте после применения = цене варианта
  const pb = await apply(B, 'rest');
  ok(Math.abs(pb - 284.34) < 0.005, 'avg: после применения в расчёте 284,34 = цена варианта — ' + pb);
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWQ5RULE FAIL ' + fail : 'PWQ5RULE OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
