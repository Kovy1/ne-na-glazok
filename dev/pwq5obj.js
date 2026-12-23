/* 111.13: сырьё купили несколько объектов — цена одна: последняя закупка среди всех объектов (решение Вадима 23.12.2026).
   Синтетический случай: последняя закупка дешёвая у двух объектов из трёх и отложена на проверку; в базе ещё средняя прежней версии.
   Затем: отклонённая закупка остаётся в сумме закупок фудкоста; решения не теряются при смене ид сырья; старые закупки не требуют решения. */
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
  const raw = (480 * 100 + 270 * 120 + 270 * 110) / 330, now = 460;      // raw — средняя прежней версии (в базе), now — закупка В от 01.10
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
  ok(near(await ppk(), Math.round(now * 100) / 100), 'до решения: в расчёте последняя закупка без вопросов — ' + await ppk());
  const w = await T(card + ' .q5warn');
  ok(/отложена на проверку/.test(w) && /если принять все закупки/.test(w) && /на \d+% ниже/.test(w) && !/раза\)/.test(w), 'разница словами: ' + w);
  const O = await p.evaluate(c => [...document.querySelectorAll(c + ' .q5opt')].map(l => ({ k: l.querySelector('input').value, t: l.textContent.replace(/\s+/g, ' ').trim() })), card);
  const first = O[0], price = num(first.t.split('₽')[0]);
  ok(O.length === 3 && near(price, 270), 'цена варианта = последняя закупка — ' + price);
  ok(/последняя закупка 14\.10\.2026/.test(first.t) && /Объект А — 480,00/.test(first.t) && /Объект Б — 270,00/.test(first.t) && /Объект В — 270,00/.test(first.t), 'основание называет цену каждого объекта');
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
  ok(near(await p.evaluate(() => kbzhuFc.S.ings.i_ok.price), Math.round(raw * 100) / 100), 'в базе пока средняя прежней версии: сама не переписывается');
  // цены в базе приводятся к последней закупке по кнопке
  await p.evaluate(() => { const C = kbzhuC1.S; C.pview = 'cur'; kbzhuC1.render(); }); await p.waitForSelector('[data-act="pxStale"]');
  ok(/средняя цена по объектам, а себестоимость уже считается по последней закупке/.test(await T('.incbar')), 'предложение записать последнюю закупку в базу: ' + (await T('.incbar')).slice(0, 200));
  await p.click('[data-act="pxStale"]'); await p.waitForSelector('[data-act="pxStaleGo"]'); await p.click('[data-act="pxStaleGo"]'); await p.waitForTimeout(120);
  ok(near(await p.evaluate(() => kbzhuFc.S.ings.i_ok.price), 270) && near(await ppk(), 270), 'после кнопки в базе и в расчёте одна цена 270,00');
  // отклонённая закупка: в цену не входит, в сумме закупок фудкоста остаётся
  const slB = await p.evaluate(() => kbzhuFc.slug('Объект Б')), rub = () => p.evaluate(s => { const R = kbzhuFcPh.ops(s, '2026-08-01', '2026-10-31'), a = l => l.reduce((x, o) => x + o.s, 0); return { price: a(R.ops), all: a(R.ops) + a(R.spend) }; }, slB);
  await p.evaluate(() => { localStorage.removeItem('kbzhu:q5'); kbzhuC1.render(); });
  await p.evaluate(() => { kbzhuQ5.rows().filter(x => x.v.d === '2026-10-14').forEach(x => kbzhuQ5.decide(x, 'rej', 'окорок с костью')); });
  let M = await rub();
  ok(near(M.price, 450 * 60) && near(M.all, 450 * 60 + 270 * 60) && near(await ppk(), 460), 'отклонено: в цене 27 000 ₽, в сумме закупок 43 200 ₽, цена 460,00 — ' + JSON.stringify(M));
  const res = await p.evaluate(s => { const S = kbzhuFc.S; S.fc.sel.obj = s; S.fc.sel.objName = 'Объект Б'; S.tab = 'fc'; S.fc.view = 'res'; kbzhuC1.render(); return S.fc.lastRes && S.fc.lastRes.rec.rub; }, slB);
  ok(near(res, 43200) && /Закупки, не вошедшие в цену/.test(await T('#view')), '«Результат» фудкоста: закупки 43 200 ₽, вне цены — отдельной строкой — ' + res);
  // сырьё завели заново: ид сменился, решения действуют; отмена решения работает
  await p.evaluate(() => { const S = kbzhuFc.S; S.ings.i_new = S.ings.i_ok; delete S.ings.i_ok; Object.keys(S.cfg).filter(k => /^ph_/.test(k)).forEach(k => { const b = JSON.parse(JSON.stringify(S.cfg[k])); b.it.forEach(x => { x.ing = 'i_new'; }); b.at += 1000; S.cfg[k] = b; }); S.tab = 'base'; S.pview = 'q5'; kbzhuC1.render(); });
  ok((await rej()).length === 2 && near(await p.evaluate(() => kbzhuC1.ppk('i_new')), 460), 'новый ид сырья: оба решения действуют, цена 460,00 — ' + (await rej()).join(', '));
  await p.evaluate(() => { const x = kbzhuQ5.rows().filter(x => x.s.s === 'rej')[0]; kbzhuQ5.decide(x, '', 'проверка отмены'); });
  ok((await rej()).length === 1, 'решение, найденное под прежним ид, отменяется');
  // закупка не последняя — решения не требует; если более позднюю отклонить, вопрос появляется
  await p.evaluate(() => { localStorage.removeItem('kbzhu:q5'); const S = kbzhuFc.S, k = Object.keys(S.cfg).filter(k => /^ph_/.test(k) && S.cfg[k].obj === 'Объект А')[0], b = JSON.parse(JSON.stringify(S.cfg[k])); b.it[0].ln.push(['2026-10-20', 0, 470, 10]); b.at += 1000; S.cfg[k] = b; S.ings.i_new.price = 470; kbzhuC1.render(); });
  const q = () => p.evaluate(() => kbzhuQ5.rows().filter(x => x.s.s === 'q').length), n1 = await q(), p1 = await p.evaluate(() => kbzhuC1.ppk('i_new'));
  await p.evaluate(() => { const o = kbzhuFcPh.all(kbzhuFc.slug('Объект А')).rows.filter(v => v.d === '2026-10-20')[0]; kbzhuQ5.decide({ v: o, ph: 1, obj: o.obj, objName: 'Объект А', qr: [], pk: o.pk, s: { s: 'act' } }, 'rej', 'проверка'); });
  ok(n1 === 0 && near(p1, 470) && (await q()) === 2, 'есть закупка 20.10 без вопросов — 14.10 решения не требует, цена 470,00; её отклонили — вопросы появились: ' + n1 + ' → ' + (await q()));
  // цена до загрузки не записана: пока рост на проверке, в расчёт идёт закупка прежней загрузки, а не «нет цены»
  const f = await p.evaluate(() => { localStorage.removeItem('kbzhu:q5'); const S = kbzhuFc.S; S.ings.i_f = { name: 'ТЕСТ Сахар', p: 0, f: 0, c: 100, kind: 'table', source: '', price: 190 };
    [['2026-09-01', '2026-09-30', 85], ['2026-10-01', '2026-10-26', 190]].forEach(([a, b, x]) => { S.cfg['ph_main_' + a.replace(/-/g, '') + '_' + b.replace(/-/g, '') + '_' + kbzhuFc.slug('Объект Г')] = { region: 'main', from: a, to: b, at: Date.parse(b), file: 'г.xls', wh: '', obj: 'Объект Г', rule: 'last', sup: ['П'], it: [{ ing: 'i_f', nm: 'Сахар', pr: x, ln: [[a, 0, x, 50]] }] }; });
    kbzhuC1.render(); const o = kbzhuQ5.info('i_f'); return { p: kbzhuC1.ppk('i_f'), how: o && o.how }; });
  ok(near(f.p || 0, 85) && /закупка 01\.09\.2026 из прежней загрузки/.test(f.how), 'рост 85 → 190 на проверке: в расчёте прежняя закупка 85,00 — ' + f.how);
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWQ5OBJ FAIL ' + fail : 'PWQ5OBJ OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
