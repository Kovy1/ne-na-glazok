/* 103.5: ресурсная спецификация 1С загружается для выбранного региона и объекта. Состав отличается — отдельная карта, остальные не меняются; совпадает — дубль не создаётся.
   Карта объекта видна при выбранной точке; фудкост берёт карту региона и объекта; общая база (скрипт прежний) и меню гостя; 360 px. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), vm = require('vm');
const { startGas } = require('./sync/gasserver');
const SRC = process.argv[2] || 'kbzhu.html', SHOT = process.env.SHOT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errs = [];
(async () => {
  const gs = await startGas();
  vm.runInContext('setup()', gs.gas.ctx);
  const A = 'adm-5678', E = 'ed-1234';
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef', by: 'Технолог' }, b)).text);
  const pt = {};
  for (const n of ['Вешняковская', 'Щербаковская']) { const r = post({ op: 'dirput', code: A, kind: 'pt', j: { name: n, region: 'msk', active: true } }); assert.ok(r.ok, JSON.stringify(r)); pt[n] = r.item.id; }
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const mk = async (name, code, w) => {
    const p = await (await browser.newContext({ viewport: { width: w || 1300, height: 1000 } })).newPage();
    p.on('pageerror', e => errs.push(name + ': ' + e.message));
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await p.goto('file://' + path.resolve(SRC));
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); });
    await p.reload(); await p.waitForSelector('#syConn');
    await p.fill('#sy-url', gs.url); await p.fill('#sy-name', name); await p.fill('#sy-code', code); await p.click('[data-act="syConnect"]');
    await p.waitForFunction(() => { const e = document.querySelector('#sym-conn'); return e && !e.hidden && /Подключено/.test(e.textContent); }, null, { timeout: 30000 });
    await p.waitForFunction(() => kbzhuSpec.S.dr.ld, null, { timeout: 20000 });
    return p;
  };
  const T = await mk('Технолог', A);
  const load = async (cab) => {      // та же спецификация, у борща другое количество капусты
    if (cab === undefined) { await T.setInputFiles('#specFile', 'fixtures/spec/spec_test.xlsx'); await T.waitForSelector('#specCard'); await T.evaluate(() => { window.P0 = JSON.stringify(kbzhuSpec.S.spec.P); }); }
    else await T.evaluate(c => { const P = JSON.parse(window.P0); P.dishes[0].rows.find(x => /Капуста/.test(x.name)).g = c; kbzhuSpec.start(P, 'spec2.xlsx'); }, cab);
    await T.waitForSelector('#specCard');
  };
  const st = () => T.evaluate(() => kbzhuSpec.S.spec.ds.map(x => x.st + (x.sel ? '+' : '-')).join(' '));
  const go = async () => { while (await T.$('#specCard [data-act="specTake"]')) await T.click('#specCard [data-act="specTake"]'); if (await T.$('[data-act="specNewAll"]')) await T.click('[data-act="specNewAll"]'); await T.click('[data-act="specApply"]'); await sleep(300); };
  const cards = p => p.evaluate(() => Object.values(kbzhuSpec.S.recipes).filter(r => /Борщ/.test(r.name)).map(r => [r.name.replace('Борщ тест 250/10 (ТТК №381)', 'Б'), r.reg || '', r.pt ? 1 : 0, r.rows.find(x => /Капуста/.test(x.tname)).gross, (r.sell || {}).msk || 0].join('|')).sort());
  const see = p => p.evaluate(() => kbzhuSpec.vis().map(id => kbzhuSpec.S.recipes[id].name).filter(n => /Борщ/.test(n)).map(n => n.replace('Борщ тест 250/10 (ТТК №381)', 'Б')).join(', '));

  await load();
  assert.ok(await T.isDisabled('[data-act="specApply"]'), 'без региона загрузить нельзя'); assert.strictEqual(await T.locator('#specCard .spd').count(), 0);
  if (SHOT) await T.locator('#specCard').screenshot({ path: SHOT + '/spec-1.png' });
  await T.selectOption('[data-act="specReg"]', ''); assert.strictEqual(await st(), 'new+ new+ new- new+'); await go();
  assert.deepStrictEqual(await cards(T), ['Б||0|25|0']);
  console.log('1 OK: регион обязателен; загрузка для всех регионов');

  await T.evaluate(() => { const r = Object.values(kbzhuSpec.S.recipes).find(r => /Борщ/.test(r.name)); r.sell = { main: 140, msk: 190 }; r.ttk.tech = 'Варить до готовности'; });
  await load(25); await T.selectOption('[data-act="specReg"]', 'msk');
  assert.strictEqual(await st(), 'same- same- new- same-', 'состав тот же — дубли не нужны'); assert.ok(await T.isDisabled('[data-act="specApply"]'));
  await T.click('[data-act="specCancel"]');
  await load(40); await T.selectOption('[data-act="specReg"]', 'msk'); assert.strictEqual(await st(), 'own+ same- new- same-');
  await go();
  assert.deepStrictEqual(await cards(T), ['Б · Москва|msk|0|40|190', 'Б||0|25|190'], 'общая карта прежняя, цена продажи перешла');
  assert.ok(await T.evaluate(() => Object.values(kbzhuSpec.S.recipes).find(r => /Борщ.*Москва/.test(r.name)).ttk.tech === 'Варить до готовности'));
  assert.strictEqual(await see(T), 'Б · Москва');
  console.log('2 OK: отдельная карта региона, совпавшие не дублируются');

  await load(55); await T.selectOption('[data-act="specReg"]', 'msk'); assert.strictEqual(await st(), 'upd+ same- new- same-', 'повторная загрузка для региона обновляет его карту');
  await T.selectOption('[data-act="specPt"]', pt['Вешняковская']); assert.strictEqual(await st(), 'own+ same- new- same-');
  if (SHOT) { await T.evaluate(() => document.querySelectorAll('#specCard details[data-sh]').forEach(d => d.open = true)); await T.locator('#specCard').screenshot({ path: SHOT + '/spec-2.png' }); }
  await go();
  const all3 = ['Б · Москва|msk|0|40|190', 'Б · объект Вешняковская|msk|1|55|190', 'Б||0|25|190'];
  assert.deepStrictEqual(await cards(T), all3);
  assert.strictEqual(await see(T), 'Б · объект Вешняковская');
  await T.selectOption('#pointSel', pt['Щербаковская']); assert.strictEqual(await see(T), 'Б · Москва');
  await T.selectOption('#pointSel', ''); assert.strictEqual(await see(T), 'Б · Москва');
  await T.selectOption('#regionSel', 'main'); assert.strictEqual(await see(T), 'Б');
  await T.selectOption('#regionSel', 'msk');
  console.log('3 OK: карта объекта видна только на своём объекте');

  const fc = (g, o) => T.evaluate(([g, o]) => { const S = kbzhuSpec.S, k = S.fc.sel, rg = S.region, o1 = { nm: 'Борщ тест 250/10 ТТК №381', code: '' }; S.region = g; S.fc.sel = Object.assign({}, k, { obj: kbzhuFc.slug(o) }); const n = m => m.id ? S.recipes[m.id].name.replace('Борщ тест 250/10 (ТТК №381)', 'Б') : JSON.stringify(m); const r = [n(kbzhuFc.match('r', 'Борщ тест 250/10 (ТТК №381)', '')), n(kbzhuFc.gMatch(o1))]; S.fc.sel = k; S.region = rg; return r; }, [g, o]);
  assert.deepStrictEqual(await fc('msk', 'Вешняковская'), ['Б · объект Вешняковская', 'Б · объект Вешняковская']);
  assert.deepStrictEqual(await fc('msk', 'Щербаковская'), ['Б · Москва', 'Б · Москва']);
  assert.deepStrictEqual(await fc('main', 'ВОКБ'), ['Б', 'Б']);
  const map = await T.evaluate(() => { const S = kbzhuSpec.S, id = Object.keys(S.recipes).find(i => /Борщ/.test(S.recipes[i].name) && !S.recipes[i].reg), k = 'r:n:суп дня'; S.fc.map[k] = id; const r = S.recipes[kbzhuFc.match('r', 'Суп дня', '').id].name; delete S.fc.map[k]; return r; });
  assert.ok(/Москва/.test(map), 'подтверждённая связь с общей картой ведёт к карте региона: ' + map);
  // расчёт и снимок версии плана: одна и та же карта, отпечаток совпадает (по названию и по подтверждённой связи с общей картой)
  const sn = await T.evaluate(() => {
    const S = kbzhuSpec.S, F = kbzhuFc, obj = F.slug('Вешняковская'), keep = S.fc.ops, com = Object.keys(S.recipes).find(i => /Борщ/.test(S.recipes[i].name) && !S.recipes[i].reg);
    S.fc.ops = Object.assign({}, keep, { sales: { a1: { id: 'a1', obj, d: '2026-11-10', nm: 'Борщ тест 250/10 (ТТК №381)', q: 10, u: 'шт', s: 1900 }, a2: { id: 'a2', obj, d: '2026-11-10', nm: 'Суп дня', q: 5, u: 'шт', s: 900 } } });
    S.fc.map['r:n:суп дня'] = com;
    const res = F.calc(obj, '2026-11-01', '2026-11-30'), cfg = res.cfg, sm = F.snapMake(res, cfg).snap, rc = F.snapRecalc(sm), o = { d: Object.keys(res.dishes).map(i => S.recipes[i].name + ':' + res.dishes[i].sold), un: Object.keys(res.unmatched).length, same: F.fp(res).fp === rc.fp };
    delete S.fc.map['r:n:суп дня']; S.fc.ops = keep; return o;
  });
  assert.deepStrictEqual(sn, { d: ['Борщ тест 250/10 (ТТК №381) · объект Вешняковская:15'], un: 0, same: true });
  console.log('4 OK: фудкост берёт карту региона и объекта');

  // общая база: технолог публикует, редактор получает; объект сохраняется
  await T.evaluate(() => kbzhuSpec.pub());
  for (let i = 0; i < 60 && gs.gas.rows('Общая база').filter(r => /Борщ/.test(String(r[2]))).length < 3; i++) await sleep(250);
  const Ed = await mk('Редактор', E, 360);
  await Ed.waitForFunction(() => Object.values(kbzhuSpec.S.recipes).filter(r => /Борщ/.test(r.name)).length === 3, null, { timeout: 25000 });
  assert.deepStrictEqual(await cards(Ed), all3);
  // 103.7: отметка «ТТК нет» видна на другом компьютере; чужая правка карты её не снимает; имя файла остаётся только у загрузившего; привязанная ТТК снимает отметку у всех
  const nt = p => p.evaluate(() => Object.values(kbzhuSpec.S.recipes).filter(r => /Борщ/.test(r.name)).map(r => (r.spec ? 'нет' : 'есть') + (r.spec && r.spec.f ? '+файл' : '')).sort().join());
  assert.strictEqual(await nt(Ed), 'нет,нет,нет'); assert.strictEqual(await nt(T), 'нет+файл,нет+файл,нет+файл');
  assert.ok(!/spec2?\w*\.xlsx/.test(JSON.stringify(gs.gas.rows('Общая база'))), 'имя файла в общую базу не ушло');
  const row = () => gs.gas.parseOut(gs.gas.get({ a: 'pull', code: A, by: 'x' })).data.items.find(x => x.kind === 'rec' && /Борщ/.test(x.name) && !x.json.reg);
  const put = f => { const x = row(), j = JSON.parse(JSON.stringify(x.json)); f(j); const r = post({ op: 'publish', code: A, items: [{ kind: 'rec', sid: x.sid, name: x.name, baseRev: x.rev, json: j }] }); assert.ok(r.ok, JSON.stringify(r)); };
  const com = p => p.evaluate(() => { const r = Object.values(kbzhuSpec.S.recipes).find(r => /Борщ/.test(r.name) && !r.reg); return r.output + '|' + (r.spec ? r.spec.f || 'нет' : 'есть'); });
  const upd = async (p, w) => { for (let i = 0; i < 20 && !(await com(p)).startsWith(w); i++) { await p.evaluate(() => kbzhuSpec.pull()); await sleep(700); } return (await com(p)) + (await p.evaluate(() => kbzhuSpec.S.sy.plan ? ' план:' + JSON.stringify(kbzhuSpec.S.sy.plan).slice(0, 300) : '')); };
  const o0 = Number((await com(T)).split('|')[0]);
  put(j => { j.output = o0 + 1; }); assert.strictEqual(await upd(T, o0 + 1 + '|'), o0 + 1 + '|spec_test.xlsx', 'у загрузившего отметка и имя файла на месте');
  put(j => { j.output = o0 + 2; delete j.nt; }); assert.strictEqual(await upd(T, o0 + 2 + '|'), o0 + 2 + '|есть', 'ТТК привязали на другом компьютере'); assert.strictEqual(await upd(Ed, o0 + 2 + '|'), o0 + 2 + '|есть');
  await Ed.setInputFiles('#specFile', 'fixtures/spec/spec_test.xlsx'); await Ed.waitForSelector('#specWho'); await Ed.selectOption('[data-act="specReg"]', 'msk'); await Ed.waitForSelector('[data-act="specPt"]');
  const over = await Ed.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, 'горизонтальный скролл ' + over);
  if (SHOT) await Ed.screenshot({ path: SHOT + '/spec-360.png' });
  console.log('5 OK: общая база, редактор на телефоне');

  const gm = gs.gas.parseOut(gs.gas.get({ a: 'menu' })), G = await T.evaluate(d => ['main', 'msk'].map(g => (kbzhuGm.list(d, g).match(/Борщ[^<]*/g) || []).filter((x, i, a) => a.indexOf(x) === i).map(x => x.trim()).join(', ')), gm.data || gm);
  assert.deepStrictEqual(G.map(x => x.replace(/Борщ тест 250\/10 \(ТТК №381\)/g, 'Б')), ['Б', 'Б · Москва'], 'гость видит одну карту: ' + G);
  console.log('6 OK: меню гостя без повторов');

  // объект карты меняется в самой карте
  await T.evaluate(() => { const S = kbzhuSpec.S; S.region = 'msk'; kbzhuSpec.open(Object.keys(S.recipes).find(i => /Борщ.*Москва/.test(S.recipes[i].name))); });
  await T.selectOption('[data-act="rPt"]', pt['Щербаковская']); await sleep(200);
  assert.deepStrictEqual((await cards(T)).map(x => x.split('|').slice(0, 3).join('|')), ['Б · объект Вешняковская|msk|1', 'Б · объект Щербаковская|msk|1', 'Б||0']);
  await T.selectOption('[data-act="rPt"]', ''); await sleep(200);
  assert.deepStrictEqual(await cards(T), all3);
  console.log('7 OK: «Для объекта» в карте');
  assert.deepStrictEqual(errs, []);
  console.log('PWSPECREG OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
