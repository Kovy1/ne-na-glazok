/* v107 (этап 2 «Карантина цен»): решение по позиции. Перец болгарский зеленый, ноябрь 2026 — шесть закупок, в базе 250,02 ₽/кг,
   в расчёте 85,00 ₽/кг. Проверяется: список позиций по умолчанию и сводка, три числа в карточке, варианты с ценами c1Pick
   (284,34 · 281,87 · 250,02 · 85,00), предпросмотр (цена и число карт), решение по позиции — записи по строкам и одна запись
   журнала типа nm, карточка уходит из списка, построчная таблица показывает те же статусы, отмена по строке находит решение.
   Общая база (тестовый сервер): одно решение по позиции — записи «st:<строка>» на листе «Решения по ценам» по каждой строке и одна
   запись журнала (тип nm) в первой из них; формат строк листа прежний; второе устройство видит те же статусы и цену 284,34. */
const { chromium } = require(process.env.PW_MODULE || 'playwright'); const path = require('path'), vm = require('vm');
const { startGas } = require('./sync/gasserver'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await br.newContext({ viewport: { width: 1360, height: 1000 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
  const T = s => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, s);
  await p.goto('file://' + path.resolve(process.argv[2] || 'kbzhu.html'));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'fc'); }); await p.reload();
  await p.waitForFunction(() => window.kbzhuFc && kbzhuFc.S.fc.ld && window.kbzhuQ5, null, { timeout: 20000 });
  const OBJ = 'Столовая при Областной больнице № 1', SUP = ['ИП Овощи'];
  const OCT = { region: 'main', from: '2026-10-01', to: '2026-10-31', at: Date.UTC(2026, 10, 1, 9), file: 'Закупки 10.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: SUP,
    it: [{ ing: 'i_pep', nm: 'Перец болгарский зеленый', pr: 85, ln: [['2026-10-06', 0, 85, 3]] }] };
  const NOV = { region: 'main', from: '2026-11-01', to: '2026-11-30', at: Date.UTC(2026, 11, 1, 9), file: 'Закупки 11.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: SUP,
    it: [{ ing: 'i_pep', nm: 'Перец болгарский зеленый', pr: 250.02, pv: 85, ln: [['2026-11-03', 0, 85, 5.7], ['2026-11-11', 0, 300, 6.3], ['2026-11-13', 0, 300, 6.8], ['2026-11-23', 0, 270, 2.4], ['2026-11-25', 0, 270, 4.8], ['2026-11-27', 0, 270, 7.1]] }] };
  await p.evaluate(([OCT, NOV, OBJ]) => {
    const S = kbzhuFc.S, sl = kbzhuFc.slug(OBJ);
    S.ings.i_pep = { name: 'Перец болгарский зеленый', p: 1, f: 1, c: 1, kind: 'table', source: '', price: 250.02, priceSrc: '1С 01.11.2026 – 30.11.2026: Перец болгарский зеленый' };
    S.ings.i_oil = { name: 'Масло подсолнечное', p: 0, f: 100, c: 0, kind: 'table', source: '', price: 150 };
    const R = (n, rows, arch) => Object.assign({ name: n, output: 100, rows: rows, ref: { label: '', p: null, f: null, c: null, kcal: null }, ttk: {} }, arch ? { arch: true } : {});
    S.recipes.r_a = R('Салат с перцем', [{ rid: 'a1', ing: 'i_pep', net: 60, share: 100 }, { rid: 'a2', ing: 'i_oil', net: 10, share: 100 }]);
    S.recipes.r_b = R('Рагу овощное', [{ rid: 'b1', ing: 'i_pep', net: 40, share: 100 }]);
    S.recipes.r_c = R('Перец фаршированный (архив)', [{ rid: 'c1', ing: 'i_pep', net: 100, share: 100 }], true);
    S.recipes.r_d = R('Без перца', [{ rid: 'd1', ing: 'i_oil', net: 10, share: 100 }]);
    S.cfg['ph_main_20261001_20261031_' + sl] = JSON.parse(JSON.stringify(OCT));
    S.cfg['ph_main_20261101_20261130_' + sl] = JSON.parse(JSON.stringify(NOV));
    const s = S.fc.sel; s.objs = [OBJ]; s.obj = sl; s.objName = OBJ; s.from = '2026-11-01'; s.to = '2026-11-30';
  }, [OCT, NOV, OBJ]);
  await p.evaluate(() => { const S = kbzhuC1.S; S.tab = 'base'; S.bsub = 'price'; S.pview = 'q5'; kbzhuC1.render(); });
  await p.waitForSelector('#q5View');
  const ppk = id => p.evaluate(id => kbzhuC1.ppk(id), id);
  const card = '#q5View .q5pos[data-ing="i_pep"]';
  // 1. список позиций по умолчанию, сводка
  ok(!(await p.$('#q5View table.q5tab')) && !!(await p.$(card)), 'по умолчанию — список позиций, построчной таблицы нет, карточка перца есть');
  const sum = await T('#q5PosSum');
  ok(/Требуют решения: 1 позиция/.test(sum) && /5 закупок/.test(sum) && /7 791,00 ₽/.test(sum), 'сводка: 1 позиция · 5 закупок · 7 791,00 ₽ (v108: 03.11 без причин) — ' + sum.slice(0, 80));
  // 2. три числа
  const nums = await p.evaluate(c => [...document.querySelectorAll(c + ' .q5nums .ptile')].map(t => t.textContent.replace(/\s+/g, ' ').trim()), card);
  ok(nums.length === 3 && /В расчёте сейчас.*85,00 ₽\/кг/.test(nums[0]) && /Если принять все закупки.*250,02 ₽\/кг/.test(nums[1]) && /Последние закупки.*270,00–300,00 ₽\/кг/.test(nums[2]), 'три числа: 85,00 / 250,02 / 270–300 — ' + nums.join(' | ').slice(0, 160));
  ok(/Часть закупок отложена на проверку: сейчас в расчёте 85,00 ₽\/кг, если принять все закупки — 250,02 ₽\/кг \(в 2,9 раза выше\)/.test(await T(card + ' .q5warn')), 'в карточке — расхождение с числами позиции (v108: 85,00 — по строке 03.11, не прежняя версия)');
  ok(/Какую цену «Перец болгарский зеленый» взять в расчёт за /.test(await T(card + ' .q5ask')), 'вопрос: «Какую цену «Перец болгарский зеленый» взять в расчёт за …?»');
  // 3. варианты и их цены по порядку
  const opts = await p.evaluate(c => [...document.querySelectorAll(c + ' .q5opt')].map(l => ({ k: l.querySelector('input').value, t: l.textContent.replace(/\s+/g, ' ').trim() })), card);
  const prices = opts.map(o => (/^([\d\s ]+,\d\d) ₽\/кг/.exec(o.t) || [])[1]).map(x => x && x.replace(/\s| /g, ''));
  ok(JSON.stringify(prices) === JSON.stringify(['284,34', '281,87', '250,02', '85,00', '85,00']), 'варианты по порядку: 284,34 · 281,87 · 250,02 · 85,00 (убрать) · 85,00 (позже) — ' + prices.join(' · '));
  ok(/5 закупок в расчёте, 27,4 кг, закупка 03\.11 не входит/.test(opts[0].t) && opts[3].k === 'drop' && opts[4].k === 'keep' && !opts.some(o => /рекоменд/i.test(o.t)), 'подписи: «5 закупок в расчёте, 27,4 кг, закупка 03.11 не входит» (v109: основание по правилу); «оставить» последним; рекомендуемых нет');
  // 4. предпросмотр
  await p.check(card + ' input[value="rest"]'); await p.waitForTimeout(80);
  const pv = await T(card + ' .q5conseq'); const nCards = +((/Затрагиваются карты блюд: (\d+)/.exec(pv) || [])[1] || 0);
  ok(/цена в расчёте станет 284,34 ₽\/кг вместо 85,00/.test(pv) && nCards === 2, 'предпросмотр: станет 284,34 вместо 85,00, карт блюд 2 (архивная и без перца не считаются) — ' + pv);
  ok((await ppk('i_pep')) === 85, 'предпросмотр ничего не записал: в расчёте по-прежнему 85,00');
  // раскрытие строк
  await p.click(card + ' [data-act="q5PosOpen"]'); await p.waitForTimeout(60);
  const rr = await p.evaluate(c => [...document.querySelectorAll(c + ' .q5posrows tr[data-q5r]')].map(tr => [...tr.children].map(td => td.textContent.replace(/\s+/g, ' ').trim())), card);
  ok(rr.length === 6 && rr[0][0] === '03.11.2026' && rr[0][1] === 'ИП Овощи' && rr[0][5] === 'цена до роста' && rr[0][7] === 'не входит' && rr.slice(1).every(r => /к (прошлой закупке объекта|последней закупке объекта без вопросов) 03\.11\.2026/.test(r[5]) && r[7] === 'входит'), 'раскрытие: 6 закупок с поставщиком; 03.11 — «цена до роста», не входит; у остальных — причина проверки, входят');
  // 5. решение: без причины не проходит, с причиной — 5 подтверждены, 03.11 отклонена, одна запись nm
  const logN0 = await p.evaluate(() => kbzhuQ5.db ? kbzhuQ5.db().log.length : -1);
  await p.click(card + ' [data-act="q5PosGo"]'); await p.waitForTimeout(60);
  ok(/Укажите причину/.test(await T('#toast')) && (await ppk('i_pep')) === 85, 'без причины решение не записывается');
  await p.fill(card + ' textarea', 'цена выросла с ноября, 03.11 — октябрьская'); await p.click(card + ' [data-act="q5PosGo"]'); await p.waitForTimeout(100);
  ok(Math.abs((await ppk('i_pep')) - 284.34) < 0.005, 'после решения цена в расчёте 284,34 ₽/кг — ' + (await ppk('i_pep')));
  const st = await p.evaluate(() => kbzhuQ5.rows().filter(x => x.v.nm === 'Перец болгарский зеленый').map(x => x.v.d + ':' + x.s.s).sort());
  ok(JSON.stringify(st) === JSON.stringify(['2026-11-03:rej', '2026-11-11:ok', '2026-11-13:ok', '2026-11-23:ok', '2026-11-25:ok', '2026-11-27:ok']), 'строки: 5 подтверждены, 03.11 отклонена — ' + st.join(' '));
  const lg = await p.evaluate(() => { const d = kbzhuQ5.db(); return d.log.filter(e => e.type === 'nm').map(e => ({ n: e.n, rows: e.rows.length, p: e.p, p0: e.p0, why: e.why })); });
  const logN1 = await p.evaluate(() => kbzhuQ5.db().log.length);
  ok(lg.length === 1 && lg[0].n === 6 && lg[0].rows === 6 && lg[0].p === 284.34 && lg[0].p0 === 85 && logN1 - logN0 === 1, 'журнал: одна запись типа nm — 6 строк, 284,34, прежняя 85,00 — ' + JSON.stringify(lg));
  const why = await p.evaluate(() => Object.values(kbzhuQ5.db().st).map(e => e.why));
  ok(why.length === 6 && why.every(w => w === 'цена выросла с ноября, 03.11 — октябрьская'), 'в записях по строкам — та же причина, что ввёл человек');
  // 6. карточка ушла из списка
  ok(!(await p.$(card)) && /Требуют решения: 0 позиций/.test(await T('#q5PosSum')), 'после решения карточка перца ушла из списка ожидающих');
  // 7. построчная таблица показывает те же статусы
  await p.click('#q5View [data-act="q5Rows"]'); await p.waitForSelector('#q5View select[data-k="st"]');
  await p.selectOption('#q5View select[data-k="st"]', ''); await p.waitForSelector('#q5View table.q5tab');
  const D = await p.evaluate(() => [...document.querySelectorAll('#q5View tr.q5row')].map(tr => [...tr.children].map(td => td.textContent.replace(/\s+/g, ' ').trim())));
  const byDate = D.map(r => (/(\d\d\.\d\d\.\d{4})/.exec(r[1]) || [])[1] + ':' + (/подтверждена|отклонена|карантин/.exec(r[10]) || [])[0]).sort();
  ok(JSON.stringify(byDate) === JSON.stringify(['03.11.2026:отклонена', '11.11.2026:подтверждена', '13.11.2026:подтверждена', '23.11.2026:подтверждена', '25.11.2026:подтверждена', '27.11.2026:подтверждена']), 'построчная таблица: те же статусы — ' + byDate.join(' '));
  // отмена по строке находит решение по позиции
  const r03 = await p.evaluate(() => kbzhuQ5.rows().find(x => x.v.d === '2026-11-03').v.id);
  await p.click('#q5View tr.q5row[data-q5="' + r03 + '"] [data-act="q5Undo"]'); await p.waitForTimeout(80);
  ok(/Отменить решение «решение по номенклатуре» по строке «Перец болгарский зеленый» 03\.11\.2026/.test(await T('#q5View')), '«Отменить решение…» у строки 03.11 открывает отмену решения по позиции');
  // ---------- общая база: то же решение через лист «Решения по ценам» ----------
  const gs = await startGas({}); vm.runInContext('setup()', gs.gas.ctx);
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef' }, b)).text);
  const ivan = (() => { const r = post({ op: 'usradd', code: 'adm-5678', by: 'Технолог', name: 'Иванов И.И.', role: 'editor', own: false, regs: ['main'] }); return { name: 'Иванов И.И.', code: r.code }; })();
  const sheet = () => gs.gas.rows('Решения по ценам');      /* rows() уже без заголовка */
  async function device(nm, u) {
    const ctx = await br.newContext({ viewport: { width: 1500, height: 1100 } }); const q = await ctx.newPage();
    q.on('pageerror', e => errs.push(nm + ': ' + e.message)); await q.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await q.goto('file://' + path.resolve(process.argv[2] || 'kbzhu.html')); await q.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'fc'); localStorage.setItem('kbzhu:whatsnew', '999'); });
    await q.reload(); await q.waitForFunction(() => window.kbzhuFc && kbzhuFc.S.fc.ld && window.kbzhuQ5, null, { timeout: 20000 });
    await q.click('#tabSync'); await q.waitForSelector('[data-act="syConnect"]');
    await q.fill('#sy-url', gs.url); await q.fill('#sy-name', u.name); await q.fill('#sy-code', u.code); await q.click('[data-act="syConnect"]');
    await q.waitForFunction(() => kbzhuFc.S.sy.cfg.role, null, { timeout: 30000 }); await sleep(300);
    await q.click('#tabFc'); await q.waitForFunction(() => kbzhuFc.S.fc.ld && kbzhuFc.S.fc.scopeLoaded === kbzhuFc.scopeKey(), null, { timeout: 30000 }); await sleep(200);
    await q.evaluate(([OCT, NOV, OBJ]) => {
      const S = kbzhuFc.S, sl = kbzhuFc.slug(OBJ);
      S.ings.i_pep = { name: 'Перец болгарский зеленый', p: 1, f: 1, c: 1, kind: 'table', source: '', price: 250.02, priceSrc: '1С 01.11.2026 – 30.11.2026: Перец болгарский зеленый' };
      S.recipes.r_a = { name: 'Салат с перцем', output: 100, rows: [{ rid: 'a1', ing: 'i_pep', net: 60, share: 100 }], ref: { label: '', p: null, f: null, c: null, kcal: null }, ttk: {} };
      S.cfg['ph_main_20261001_20261031_' + sl] = JSON.parse(JSON.stringify(OCT)); S.cfg['ph_main_20261101_20261130_' + sl] = JSON.parse(JSON.stringify(NOV));
      const s = S.fc.sel; s.objs = [OBJ]; s.obj = sl; s.objName = OBJ; s.from = '2026-11-01'; s.to = '2026-11-30';
    }, [OCT, NOV, OBJ]);
    await q.evaluate(() => kbzhuQ5.view('q5')); await q.waitForSelector('#q5View'); return q;
  }
  const sync = q => q.evaluate(() => kbzhuQ5.sync().then(() => { const D = kbzhuQ5.store(); return { srv: D.srv, out: D.out.filter(e => !e.ack).length, err: D.err || '' }; }));
  const A = await device('A', { name: 'Технолог', code: 'adm-5678' }), B = await device('B', ivan);
  const sa = await sync(A), sb = await sync(B);
  ok(sa.srv === 'ok' && sb.srv === 'ok' && await A.evaluate(() => kbzhuQ5.sh()), 'общая база: оба устройства подключены — ' + JSON.stringify([sa, sb]));
  const n0 = sheet().length;
  await A.check(card + ' input[value="rest"]'); await sleep(80);
  await A.fill(card + ' textarea', 'общая база: 03.11 — октябрьская цена'); await A.click(card + ' [data-act="q5PosGo"]'); await sleep(150);
  const sa2 = await sync(A);
  const recs = sheet().slice(n0);
  const data = recs.map(r => JSON.parse(r[11])), metas = data.filter(d => d.m);
  ok(sa2.out === 0 && recs.length === 6 && recs.every(r => r[9] === 'st' && /^st:/.test(r[8])) && new Set(recs.map(r => r[8])).size === 6, 'лист «Решения по ценам»: 6 записей «st:<строка>» по одной на строку, очередь пуста — ' + recs.map(r => r[9] + ' ' + String(r[8]).slice(0, 20)).join(', '));
  ok(recs.every(r => r.length === 12) && new Set(data.map(d => d.g)).size === 1 && data.filter(d => d.v && d.v.s === 'ok').length === 5 && data.filter(d => d.v && d.v.s === 'rej').length === 1, 'формат строк листа прежний (12 столбцов), одна группа; 5 «подтверждена», 1 «отклонена»');
  ok(metas.length === 1 && metas[0].m.type === 'nm' && metas[0].m.rows.length === 6 && metas[0].m.p === 284.34 && metas[0].m.p0 === 85, 'журнал: одна запись типа nm в первой записи группы — 6 строк, 284,34, прежняя 85,00');
  ok(Math.abs((await A.evaluate(() => kbzhuC1.ppk('i_pep'))) - 284.34) < 0.005, 'устройство A: в расчёте 284,34');
  await sync(B); await sleep(150); await B.evaluate(() => kbzhuQ5.view('q5')); await sleep(150);
  const stB = await B.evaluate(() => kbzhuQ5.rows().filter(x => x.v.nm === 'Перец болгарский зеленый').map(x => x.v.d + ':' + x.s.s).sort());
  ok(JSON.stringify(stB) === JSON.stringify(['2026-11-03:rej', '2026-11-11:ok', '2026-11-13:ok', '2026-11-23:ok', '2026-11-25:ok', '2026-11-27:ok']) && Math.abs((await B.evaluate(() => kbzhuC1.ppk('i_pep'))) - 284.34) < 0.005, 'устройство B: те же статусы и 284,34 — ' + stB.join(' '));
  ok(!(await B.$(card)) && (await B.evaluate(() => kbzhuQ5.db().log.filter(e => e.type === 'nm').length)) === 1, 'устройство B: карточки нет, в журнале одна запись решения по позиции');
  gs.close();
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWQ5POS FAIL ' + fail : 'PWQ5POS OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
