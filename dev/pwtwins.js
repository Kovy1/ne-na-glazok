/* 111.11: «Двойники сырья» — записи с одним названием объединяются разом: выбор оставляемой, цены по регионам, карты, история цен, публикация */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert');
const { startGas } = require('./sync/gasserver');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SRC = process.argv[2] || 'kbzhu.html', A = 'adm-5678', errs = [];
const ref = { label: '', p: null, f: null, c: null, kcal: null, tol: 10, basis: '100' };
const ing = (name, x) => Object.assign({ name, p: 2, f: 1, c: 4, kind: 'table', source: '' }, x);
const rec = (name, ids) => ({ name, output: 100, reg: 'main', ref, rows: ids.map((id, i) => ({ rid: 'r' + i, ing: id, in: '', net: 50, share: 100, tname: 'x' })) });
const m = (price, nm) => ({ msk: { price, priceSrc: '1С 01.08.2026 – 31.10.2026 · объектов: 3: ' + nm } });
const items = [
  ['ing', 'i-brok1', ing('Капуста брокколи с/м', { price: 177 })], ['ing', 'i-brok2', ing('Капуста брокколи с/м', { price: 177, px: m(195, 'Капуста брокколи с/м'), aliases: ['брокколи зам'] })],
  ['ing', 'i-smet1', ing('Сметана 15%', { price: 185, px: m(178, 'Сметана - фас п/п 20% -') })], ['ing', 'i-smet2', ing('Сметана 15%', { price: 185, px: m(395, 'Сметана - фас п/п 15% -') })],
  ['ing', 'i-panko1', ing('Сухари панировочные', { price: 141, px: m(198, 'Сухари панировочные Панко вес - -') })], ['ing', 'i-panko2', ing('Сухари панировочные', { price: 141, px: m(86, 'Сухари панировочные вес - (А)') })],
  ['ing', 'i-water1', ing('Вода питьевая', { p: 0, f: 0, c: 0, price: 0 })], ['ing', 'i-water2', ing('Вода питьевая', { p: 0, f: 0, c: 0, price: 14 })],
  ['ing', 'i-uks1', ing('Уксус 9 % -', { price: 78 })], ['ing', 'i-uks2', ing('Уксус 9 %', { price: 78 })],
  ['ing', 'i-diff1', ing('Соус', { p: 1 })], ['ing', 'i-diff2', ing('Соус', { p: 9 })],
  ['ing', 'i-solo', ing('Мука')],
  ['rec', 'r-one', rec('Суп', ['i-brok1', 'i-smet1', 'i-water1'])], ['rec', 'r-two', rec('Запеканка', ['i-brok2', 'i-panko1', 'i-solo'])], ['rec', 'r-three', rec('Рагу', ['i-brok1', 'i-brok2', 'i-uks1', 'i-diff1'])]];
(async () => {
  const gs = await startGas(), b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const srv = p => gs.gas.parseOut(gs.gas.get(Object.assign({ code: A }, p))).data;
  const post = x => { const r = JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef', code: A, by: 'Т' }, x)).text); assert.ok(r.ok, r.msg); return r; };
  /* двойники заводятся, как в жизни: удалить, завести заново, вернуть удалённое прежним скриптом — здесь записи кладутся прямо на лист */
  post({ op: 'publish', items: items.map(([kind, sid, json]) => ({ kind, sid, name: kind + sid, json: Object.assign({}, json, { name: kind + sid }) })) });
  gs.gas.sheets['Общая база']._sh.rows.slice(1).forEach(r => { const it = items.find(x => x[1] === r[0]); r[2] = it[2].name; r[6] = JSON.stringify(it[2]); });
  post({ op: 'phput', id: 'ph_main_20261001_20261031', rec: { region: 'main', from: '2026-10-01', to: '2026-10-31', at: 1000, file: 'о.xlsx', wh: '', rule: 'avg', sup: [], it: [{ ing: 'x1', sid: 'i-brok1', nm: 'Брокколи', pr: 177, ln: [['2026-10-05', 0, 177, 10]] }] } });
  const live = k => srv({ a: 'pull', since: 0 }).items.filter(x => x.kind === k && !x.json._del), one = id => live('ing').find(x => x.sid === id);
  assert.strictEqual(live('ing').length, 13);
  const P = await (await b.newContext({ viewport: { width: 1200, height: 1100 } })).newPage();
  P.on('pageerror', e => errs.push(e.message)); await P.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await P.goto('file://' + path.resolve(SRC));
  await P.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); localStorage.setItem('kbzhu:sync', JSON.stringify({ cfg: { pubDocs: false } })); localStorage.setItem('kbzhu:v1', JSON.stringify({ ings: {}, recipes: {}, cfg: {} })); });
  await P.reload(); await P.waitForSelector('#syConn');
  await P.fill('#sy-url', gs.url); await P.fill('#sy-name', 'Технолог'); await P.fill('#sy-code', A); await P.click('[data-act="syConnect"]');
  const until = async (f, w) => { for (let i = 0; i < 200; i++) { if (await f()) return; await sleep(200); } throw new Error('не дождались: ' + w); };
  const nIng = () => P.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('kbzhu:v1')).ings).length);
  await until(async () => { const t = P.locator('[data-act="syApply"]'); if (await t.count() && await t.first().isEnabled()) await t.first().click().catch(() => {}); return (await nIng()) >= 13; }, 'база получена'); await sleep(1500);
  await P.evaluate(() => { localStorage.setItem('kbzhu:tab', 'base'); localStorage.setItem('kbzhu:bsub', 'kbzhu'); }); await P.reload(); await P.waitForSelector('#twBox'); await sleep(1500);
  const txt = s => P.evaluate(q => (document.querySelector(q) || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim(), s);
  assert.strictEqual(await txt('#twBox > summary'), 'Двойники сырья · 6');
  await P.click('#twBox > summary'); await P.waitForSelector('#twBox [data-act="twGo"]');
  const st = () => P.evaluate(() => { const o = {}; document.querySelectorAll('#twBox .syrow').forEach(r => { o[r.querySelector('b').textContent] = [r.querySelector('input[type=checkbox]').checked, (r.querySelector('input[type=radio]:checked').parentNode.textContent.match(/Москва: ([\d ,]+|цены нет)/) || [])[1]]; }); return o; });
  let s = await st(); console.log(JSON.stringify(s));
  assert.strictEqual(s['Капуста брокколи с/м'][0], true);
  assert.ok(/^395/.test(s['Сметана 15%'][1]), 'остаётся сметана с ценой 15%'); assert.ok(/^86/.test(s['Сухари панировочные'][1]), 'остаются сухари не Панко');
  assert.strictEqual(s['Соус'][0], false, 'разные КБЖУ сами не отмечаются'); assert.strictEqual((s['Уксус 9 % -'] || s['Уксус 9 %'])[0], false, 'другая пунктуация сама не отмечается');
  assert.strictEqual(await txt('#twBox [data-act="twGo"]'), 'Объединить отмеченные: 4');
  // выбор другой записи меняется и возвращается; отметка «Уксус» добавляет пару
  await P.locator('#twBox .syrow', { hasText: 'Уксус' }).locator('input[type=checkbox]').click(); await sleep(200);
  assert.strictEqual(await txt('#twBox [data-act="twGo"]'), 'Объединить отмеченные: 5');
  await P.click('#twBox [data-act="twGo"]'); assert.strictEqual(await txt('#twBox [data-act="twGo"]'), 'Нажмите ещё раз: объединить 5'); assert.strictEqual(live('ing').length, 13, 'первое нажатие ничего не меняет');
  await P.click('#twBox [data-act="twGo"]');
  await until(async () => /Объединено: 5/.test(await txt('#twBox')), 'объединение'); await sleep(1500);
  console.log(await txt('#twBox .cmsg, #twBox [role=status]'));
  const L = live('ing'); assert.deepStrictEqual(L.map(x => x.json.name.replace(/ -$/, '')).sort(), ['Вода питьевая', 'Капуста брокколи с/м', 'Мука', 'Сметана 15%', 'Соус', 'Соус', 'Сухари панировочные', 'Уксус 9 %']);
  const br = L.find(x => /брокколи/.test(x.json.name)).json; assert.deepStrictEqual([br.price, br.px.msk.price], [177, 195], 'недостающая цена взята у двойника'); assert.ok(br.aliases.includes('брокколи зам'));
  assert.strictEqual(one('i-smet2').json.px.msk.price, 395); assert.strictEqual(one('i-panko2').json.px.msk.price, 86); assert.strictEqual(one('i-water2').json.price, 14);
  const ids = new Set(L.map(x => x.sid)); live('rec').forEach(r => r.json.rows.forEach(x => assert.ok(ids.has(x.ing), r.json.name + ' ведёт на живое сырьё')));
  assert.strictEqual(live('rec').length, 3); assert.strictEqual(live('rec').find(r => r.sid === 'r-three').json.rows.length, 4, 'строки карты не пропали');
  const ph = srv({ a: 'phget', id: 'ph_main_20261001_20261031' }); assert.ok(ids.has(ph.rec.it[0].sid), 'история цен перешла на оставшуюся запись');
  assert.strictEqual(await txt('#twBox > summary'), 'Двойники сырья · 1'); assert.deepStrictEqual(errs, []);
  await b.close(); gs.close(); console.log('OK pwtwins');
})().catch(e => { console.error('FAIL', e.message, errs); process.exit(1); });
