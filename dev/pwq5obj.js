/* 111.12: сырьё купили несколько объектов — цена варианта, цена в расчёте после решения и цена в базе считаются одинаково:
   по каждому объекту своё правило загрузки, затем средняя с учётом объёма (как phMerge). Синтетический случай: последняя закупка
   дешёвая у двух объектов из трёх и отложена на проверку. */
const { chromium } = require(process.env.PW_MODULE || 'playwright'); const path = require('path');
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await br.newContext({ viewport: { width: 1360, height: 1000 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
  const near = (a, b) => Math.abs(a - b) < 0.006, card = '#q5View .q5pos[data-ing="i_ok"]';
  const T = s => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, s);
  await p.goto('file://' + path.resolve(process.argv[2] || 'kbzhu.html'));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'fc'); localStorage.setItem('kbzhu:whatsnew', '999'); }); await p.reload();
  await p.waitForFunction(() => window.kbzhuFc && kbzhuFc.S.fc.ld && window.kbzhuQ5, null, { timeout: 20000 });
  // последняя закупка: А — 480 (100 кг), Б — 270 (120 кг), В — 270 (110 кг)
  const LN = { 'Объект А': [['2026-09-04', 0, 450, 40], ['2026-09-21', 0, 480, 60]], 'Объект Б': [['2026-09-28', 0, 450, 60], ['2026-10-14', 0, 270, 60]], 'Объект В': [['2026-10-01', 0, 460, 50], ['2026-10-14', 0, 270, 60]] };
  const raw = (480 * 100 + 270 * 120 + 270 * 110) / 330, now = (480 * 100 + 450 * 60 + 460 * 50) / 210;
  await p.evaluate(([LN, raw]) => {
    const S = kbzhuFc.S;
    S.ings.i_ok = { name: 'ТЕСТ Окорок', p: 1, f: 1, c: 1, kind: 'table', source: '', price: Math.round(raw * 100) / 100, priceSrc: '1С 01.08.2026 – 31.10.2026: Окорок' };
    S.recipes.r_a = { name: 'ТЕСТ Блюдо', output: 100, rows: [{ rid: 'a1', ing: 'i_ok', net: 60, share: 100 }], ref: { label: '', p: null, f: null, c: null, kcal: null }, ttk: {} };
    Object.keys(LN).forEach(o => { const ln = LN[o]; S.cfg['ph_main_20260801_20261031_' + kbzhuFc.slug(o)] = { region: 'main', from: '2026-08-01', to: '2026-10-31', at: Date.UTC(2026, 10, 1, 9), file: o + '.xls', wh: o, obj: o, rule: 'last', sup: ['ООО Мясо'], it: [{ ing: 'i_ok', nm: 'Окорок', pr: ln[ln.length - 1][2], pv: 460, ln: ln }] }; });
    const s = S.fc.sel, o = 'Объект А'; s.objs = Object.keys(LN); s.obj = kbzhuFc.slug(o); s.objName = o; s.from = '2026-08-01'; s.to = '2026-10-31';
    const C = kbzhuC1.S; C.tab = 'base'; C.bsub = 'price'; C.pview = 'q5'; kbzhuC1.render();
  }, [LN, raw]);
  await p.waitForSelector(card);
  const ppk = () => p.evaluate(() => kbzhuC1.ppk('i_ok')), num = s => +String(s).replace(/[^\d,]/g, '').replace(',', '.');
  ok(near(await ppk(), Math.round(now * 100) / 100), 'до решения: в расчёте средняя по объектам без отложенных закупок — ' + await ppk());
  const w = await T(card + ' .q5warn');
  ok(/отложена на проверку/.test(w) && /если принять все закупки/.test(w) && /на \d+% ниже/.test(w) && !/раза\)/.test(w), 'разница словами: ' + w);
  const O = await p.evaluate(c => [...document.querySelectorAll(c + ' .q5opt')].map(l => ({ k: l.querySelector('input').value, t: l.textContent.replace(/\s+/g, ' ').trim() })), card);
  const first = O[0], price = num(first.t.split('₽')[0]);
  ok(O.length === 3 && near(price, Math.round(raw * 100) / 100), 'цена варианта = средняя по объектам, не 270,00 — ' + price);
  ok(/Объект А — 480,00/.test(first.t) && /Объект Б — 270,00/.test(first.t) && /Объект В — 270,00/.test(first.t), 'основание называет цену каждого объекта');
  await p.click(card + ' [data-act="q5PosOpen"]'); await p.waitForTimeout(80);
  const G = await p.evaluate(c => [...document.querySelectorAll(c + ' .q5posrows tbody tr')].map(t => (t.dataset.q5r ? '' : '#') + t.textContent.replace(/\s+/g, ' ').trim()), card);
  ok(G.filter(x => x[0] === '#').length === 3 && G.filter(x => x[0] !== '#').length === 6, 'поставки: 3 объекта, 6 закупок');
  ok(G.some(x => /14\.10\.2026.*ООО Мясо.*60.* кг.*270,00 ₽\/кг.*16 200,00 ₽.*раза ниже/.test(x.replace(/\u00a0/g, ' '))), 'у закупки видны поставщик, количество, цена, сумма и причина проверки — ' + G.find(x => /14\.10/.test(x)));
  // ошибочные закупки убираются одним решением и не возвращаются после повторной загрузки того же отчёта
  await p.evaluate(() => { window.__q5 = localStorage.getItem('kbzhu:q5'); });
  ok(/Убрать отложенные закупки/.test(O[1].t) && (O[1].t.match(/14\.10, ООО Мясо/g) || []).length === 2, 'вариант «Убрать отложенные закупки» называет обе закупки');
  await p.check(card + ' input[value="drop"]'); await p.waitForTimeout(60); await p.fill(card + ' textarea', 'другой товар'); await p.click(card + ' [data-act="q5PosGo"]'); await p.waitForTimeout(120);
  const rej = () => p.evaluate(() => kbzhuQ5.rows().filter(x => x.s.s === 'rej').map(x => x.v.d + ' ' + x.v.pk));
  ok(!(await p.$(card)) && (await rej()).length === 2 && near(await ppk(), Math.round(now * 100) / 100), 'обе закупки отклонены, цена в расчёте без них — ' + await ppk());
  await p.evaluate(() => { const c = kbzhuFc.S.cfg; Object.keys(c).filter(k => /^ph_/.test(k)).forEach(k => { const b = JSON.parse(JSON.stringify(c[k])); b.at += 864e5; b.file = 'повтор.xls'; c[k] = b; }); kbzhuC1.render(); }); await p.waitForTimeout(100);
  ok(!(await p.$(card)) && (await rej()).length === 2 && near(await ppk(), Math.round(now * 100) / 100), 'повторная загрузка того же отчёта закупки не вернула — ' + await ppk());
  await p.evaluate(() => { if (window.__q5) localStorage.setItem('kbzhu:q5', window.__q5); else localStorage.removeItem('kbzhu:q5'); kbzhuC1.render(); }); await p.waitForSelector(card);
  await p.check(card + ' input[value="' + first.k + '"]'); await p.waitForTimeout(80);
  ok(near(num((/станет ([\d\s ]+,\d\d)/.exec(await T(card + ' .q5conseq')) || [])[1]), price), 'предпросмотр обещает ту же цену');
  await p.fill(card + ' textarea', 'проверка'); await p.click(card + ' [data-act="q5PosGo"]'); await p.waitForTimeout(120);
  ok(near(await ppk(), price), 'после решения в расчёте цена варианта — ' + await ppk());
  ok(near(await p.evaluate(() => kbzhuFc.S.ings.i_ok.price), price), 'и она же в базе: одна цена');
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWQ5OBJ FAIL ' + fail : 'PWQ5OBJ OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
