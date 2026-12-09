/* v105: общая часть тестов pwbind1–11 (ручная привязка ТТК и «Это разные блюда»).
   Общая база (тестовый сервер) с регионами «Волгоград» (main) и «Москва» (msk); технолог подключён; спецификация 1С загружается из строк,
   файлы ТТК кладутся в облако запросом upload. Коды доступа — тестовые заглушки. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), vm = require('vm');
const { startGas } = require('./sync/gasserver'), { docx } = require('./fixtures/spec/mkdocx');
const SRC = process.argv[2] || 'kbzhu.html', sleep = ms => new Promise(r => setTimeout(r, ms));
const REGS = [{ id: 'main', name: 'Волгоград' }, { id: 'msk', name: 'Москва' }];
/* блюда спецификации: [название, номер, выход, [[сырьё 1С, г], …]] */
const D = {
  bread: ['Хлеб пшеничный', '1017', 50, [['Мука пшеничная вес', 30], ['Дрожжи прессованные вес', 1], ['Соль поваренная вес', 0.5]]],
  vin: ['Винегрет с сельдью', '594', 150, [['Свекла свеж вес', 60], ['Сельдь с/с вес', 40], ['Масло подсолнечное вес', 10]]],
  pot: ['Картофель запечённый с сыром и сливками', '17', 200, [['Картофель свеж вес', 180], ['Сыр твердый вес', 20]]],
  pork: ['Свинина по-строгановски', '17', 100, [['Свинина вес', 110], ['Лук репчатый вес', 15]]],
  olad: ['Оладьи со сметаной', '33', 150, [['Мука пшеничная вес', 60], ['Кефир вес', 70]]]
};
function specRows(list) {
  const row = (a, n, u, q, kg) => { const r = []; r[0] = a; r[2] = n; r[15] = u; r[17] = q; r[21] = kg; return r; }, out = [];
  list.forEach(d => {
    out.push(row('Список сырья по Спецификации'), row('№ п/п', 'Выходные изделия', 'Ед. изм', 'Количество', 'Количество в кг.'), row('1', 'СМ ' + d[0] + ' ' + d[2] + 'г ТТК №' + d[1], 'шт', 1, d[2] / 1000),
      row('Сырье:'), row('№ п/п', 'Наименование товара', 'Ед. изм', 'Количество', 'Количество в кг.'));
    d[3].forEach((x, i) => out.push(row(String(i + 1), x[0], 'г', x[1], x[1] / 1000)));
  });
  return out;
}
async function setup(tag) {
  const gs = await startGas(); vm.runInContext('setup()', gs.gas.ctx); let q = 0;
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + tag + '-' + (++q) + '-abcdef', code: 'adm-5678', by: 'Технолог' }, b)).text);
  const errs = [], browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const page = async (code, name) => {
    const T = await (await browser.newContext({ viewport: { width: 1280, height: 950 } })).newPage(); T.on('pageerror', e => errs.push(e.message)); await T.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await T.goto('file://' + path.resolve(SRC));
    await T.evaluate(R => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify({ ings: {}, recipes: {}, cfg: { regions: { list: R } } })); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); }, REGS);
    await T.reload(); await T.waitForSelector('#syConn'); await T.fill('#sy-url', gs.url); await T.fill('#sy-name', name); await T.fill('#sy-code', code); await T.click('[data-act="syConnect"]');
    await T.waitForFunction(() => kbzhuSpec.S.sy.loaded && kbzhuSpec.S.sy.files && kbzhuSpec.S.sy.files.ready, null, { timeout: 30000 }); return T;
  };
  const T = await page('adm-5678', 'Технолог');
  const X = {
    gs, post, browser, errs, T, page, sleep, assert,
    /* загрузить спецификацию для региона: блюда — ключи D */
    async spec(keys, reg, P) {
      P = P || T;
      await P.evaluate(([r, f]) => kbzhuSpec.start(kbzhuSpec.parse([{ name: 'Лист_1', rows: r }]), f), [specRows(keys.map(k => D[k])), 'spec-' + reg + '.xlsx']);
      await P.waitForSelector('#specCard'); if (await P.$('[data-act="specReg"]')) { await P.selectOption('[data-act="specReg"]', reg); await sleep(200); }
      while (await P.$('#specCard [data-act="specTake"]')) await P.click('#specCard [data-act="specTake"]');
      if (await P.$('[data-act="specNewAll"]')) await P.click('[data-act="specNewAll"]');
      const st = await P.evaluate(() => kbzhuSpec.S.spec ? kbzhuSpec.S.spec.ds.map(x => x.st) : null);
      await P.click('[data-act="specApply"]'); await sleep(400); return st;
    },
    /* состояния строк спецификации до записи — без записи (для повторного импорта) */
    async specScope(keys, reg) {
      await T.evaluate(([r, f]) => kbzhuSpec.start(kbzhuSpec.parse([{ name: 'Лист_1', rows: r }]), f), [specRows(keys.map(k => D[k])), 'spec-' + reg + '-2.xlsx']);
      await T.waitForSelector('#specCard'); if (await T.$('[data-act="specReg"]')) { await T.selectOption('[data-act="specReg"]', reg); await sleep(200); }
      return T.evaluate(() => kbzhuSpec.S.spec.ds.map(x => ({ st: x.st, ex: x.ex || '' })));
    },
    up(num, dish, out, rows) {
      const r = post({ op: 'upload', name: 'ТТК №' + num + ' ' + dish + '.docx', b64: docx(num, dish + '» 1/' + out + 'гр', rows, ['Выход', String(out)]).toString('base64'), dir: '', reg: '' });
      assert.ok(r.ok, JSON.stringify(r)); return r;
    },
    async pubAll(P) { P = P || T; await P.evaluate(() => kbzhuSpec.pub()); await P.waitForFunction(() => !Object.keys(kbzhuSpec.S.recipes).some(k => { const m = kbzhuSpec.S.sy.map.rec[k]; return !m || !(m.rev > 0) || m.dirty; }), null, { timeout: 30000 }).catch(() => {}); await sleep(600); },
    async files() { await T.evaluate(() => kbzhuSpec.files()); await sleep(200); },
    find(re, reg) { return T.evaluate(([s, g]) => Object.keys(kbzhuSpec.S.recipes).find(i => { const r = kbzhuSpec.S.recipes[i]; return new RegExp(s).test(r.name) && (g === undefined || (r.reg || '') === g); }), [re, reg]); },
    rec(id) { return T.evaluate(i => JSON.parse(JSON.stringify(kbzhuSpec.S.recipes[i])), id); },
    st(id) { return T.evaluate(i => kbzhuSpec.st(i), id); },
    count() { return T.evaluate(() => Object.keys(kbzhuSpec.S.recipes).length); },
    fid(name) { return T.evaluate(n => { const f = kbzhuSpec.flist().find(x => x.name.indexOf(n) > -1); return f ? f.id : ''; }, name); },
    /* из карточки: «Выбрать ТТК из облака» → поиск → «Сравнить»; ok=false — только открыть сравнение */
    async open(id) { await T.evaluate(i => { const r = kbzhuSpec.S.recipes[i]; kbzhuSpec.reg(r.reg || 'main'); kbzhuSpec.open(i); }, id); await sleep(150); },
    async bindFromCard(id, q, ok) {
      await X.open(id); await T.waitForSelector('#tpCard [data-act="tpOpen"]'); await T.click('#tpCard [data-act="tpOpen"]'); await T.waitForSelector('#tpRows .trow');
      await T.fill('#tpQ', q); await sleep(300); await T.click('#tpRows [data-act="tpUse"]');
      await T.waitForSelector('#ttkCard', { timeout: 30000 });
      if (ok === false) return; await T.waitForSelector('#tpCmp'); await T.click('#tpGo'); await sleep(500);
    },
    async bulkPlan() {
      await T.evaluate(() => kbzhuSpec.files());
      for (let k = 0; k < 20 && !(await T.evaluate(() => !!kbzhuSpec.S.sy.bulk)); k++) { await T.waitForFunction(() => { const b = kbzhuSpec.S.sy.busy; return !b.send && !b.refresh && !b.pull && !kbzhuSpec.S.sy.bulkPre; }, null, { timeout: 30000 }); await T.evaluate(() => kbzhuSpec.bulk()); await sleep(500); }
      await T.waitForFunction(() => kbzhuSpec.S.sy.bulk && kbzhuSpec.S.sy.bulk.st === 'ready', null, { timeout: 60000 });
      const p = await T.evaluate(() => { const P = kbzhuSpec.S.sy.bulk.plan; return { into: P.cards.filter(c => c.into).length, free: P.cards.filter(c => !c.into).map(c => c.f.name).sort(), skips: P.skips.length }; });
      await T.evaluate(() => { kbzhuSpec.S.sy.bulk = null; }); return p;
    },
    /* названия в «ТТК без блюда» (как в списке «ТТК в облаке») */
    noDish() { return T.evaluate(() => kbzhuSpec.flist().filter(f => f.kind === 'main' && kbzhuSpec.fstate(f) === 'none').map(f => f.name).sort()); },
    log() { const g = gs.gas, o = g.get({ code: 'adm-5678', a: 'log', n: 80 }); const d = g.parseOut ? g.parseOut(o).data : JSON.parse(o.text || o).data; return d.items; },
    async waitLog(re) { for (let i = 0; i < 60; i++) { const l = X.log().filter(x => re.test(x.note)); if (l.length) return l; await sleep(250); } assert.fail('нет записи в журнале: ' + re + ' — ' + JSON.stringify(X.log().slice(0, 5).map(x => x.action + ':' + x.note))); },
    async done(name) { assert.deepStrictEqual(errs, []); console.log(name + ' OK'); await browser.close(); process.exit(0); }
  };
  return X;
}
function run(fn) { fn().catch(e => { console.error('FAIL', e); process.exit(1); }); }
module.exports = { setup, run, D, specRows };
