/* 103.6: «14» и «14.1», одна карта на разный вес и разные блюда с одним номером — разные карты: в облаке (скрипт 33.2), при массовом создании и при загрузке одного файла.
   Карты, заведённые до 103.6 без дробного номера, не дублируются. Выход: «Выход готовой продукции», «1/100», из названия; несколько рецептур в одной карте не складываются. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), vm = require('vm'), zlib = require('zlib'), fs = require('fs'), os = require('os');
const { startGas } = require('./sync/gasserver');
const SRC = process.argv[2] || 'kbzhu.html', errs = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
function zip1(name, data) {      // .docx из одного файла, без сжатия
  const n = Buffer.from(name), c = zlib.crc32(data), h = Buffer.alloc(30), d = Buffer.alloc(46), e = Buffer.alloc(22);
  h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(c, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
  d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(20, 4); d.writeUInt16LE(20, 6); d.writeUInt32LE(c, 16); d.writeUInt32LE(data.length, 20); d.writeUInt32LE(data.length, 24); d.writeUInt16LE(n.length, 28);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(1, 8); e.writeUInt16LE(1, 10); e.writeUInt32LE(46 + n.length, 12); e.writeUInt32LE(30 + n.length + data.length, 16);
  return Buffer.concat([h, n, data, d, n, e]);
}
const P = t => '<w:p><w:r><w:t>' + t + '</w:t></w:r></w:p>', R = a => '<w:tr>' + a.map(x => '<w:tc>' + P(x) + '</w:tc>').join('') + '</w:tr>', HD = ['№ п/п', 'Наименование сырья', 'Брутто, гр.', 'Нетто, гр.'];
const docx = (num, dish, rows, out) => zip1('word/document.xml', Buffer.from('<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + P('ТЕХНИКО-ТЕХНОЛОГИЧЕСКАЯ КАРТА № ' + num) + P('Наименование блюда: «' + dish) + '<w:tbl>' + R(HD) + rows.map((x, i) => R(x === 'HD' ? HD : typeof x === 'string' ? ['', x.split('=')[0], '', x.split('=')[1]] : [String(i + 1), x[0], String(x[1]), String(x[1])])).join('') + (out ? R(['', out[0], '', out[1]]) : '') + '</w:tbl></w:body></w:document>'));
(async () => {
  const gs = await startGas(); vm.runInContext('setup()', gs.gas.ctx);
  const A = 'adm-5678'; let q = 0;
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-ttksame-' + (++q) + '-abcdef', code: A, by: 'Технолог' }, b)).text);
  const rec = (sid, name, num, out, rows) => ({ kind: 'rec', sid, name, baseRev: 0, json: { name, output: out, rows: rows.map(x => ({ ing: 'i-a', in: 'Сырьё', tname: x[0], net: x[1], gross: x[1], share: 100 })), ref: {}, ttk: { num } } });
  const beef = [['Говядина', 80], ['Лук', 10]], cz = [['Айсберг', 60], ['Филе', 200]];
  assert.ok(post({ op: 'publish', items: [{ kind: 'ing', sid: 'i-a', name: 'Сырьё', baseRev: 0, json: { name: 'Сырьё', p: 1, f: 1, c: 1, kind: 'table', source: '' } },
    rec('r-14', 'Котлета мясная 1/85 г (ТТК №14)', '14', 85, beef), rec('r-771', 'Салат Цезарь 1/260 г (ТТК №771)', '771', 260, cz), rec('r-9', 'Гуляш 1/100 г (ТТК №9)', '9', 100, beef)] }).ok);
  const V = ['Выход готового блюда', ''], F = [
    ['ТТК №14 Котлета мясная 85гр', '14', 'Котлета мясная» 1/85гр', beef, ['Выход готовой продукции', '85']],
    ['ТТК №14.1 Котлета мясная 85гр', '14/1', 'Котлета мясная» 1/85гр', [['ПФ котлета', 110]], ['Выход готовой продукции', '1/85']],
    ['ТТК №771.2 Салат Цезарь', '771/2', 'Салат Цезарь» 1/260гр', cz, ['Выход', '260']],
    ['ТТК №9 Гуляш 125гр', '9', 'Гуляш» 1/125гр', beef, ['Выход', '125']],
    ['ТТК №657 Блинчики с сыром 170 гр', '657', 'Блинчики с сыром» 1/170гр', [['Сыр', 100]], ['Выход', '170']],
    ['ТТК №657 Блинчики с сыром 85гр', '657', 'Блинчики с сыром» 1/85гр', [['Сыр', 50]], ['Выход', '85']],
    ['ТТК №165 Салат Оливье 100 гр', '165', 'Салат Оливье» 1/100гр', [['Картофель', 100]], ['Выход', '100']],
    ['ТТК №165.2 Салат Оливье с форелью 100 гр', '165/2', 'Салат Оливье с форелью» 1/100гр', [['Форель', 100]], ['Выход', '100']],
    ['ТТК №53 Компот из плодов (вишня) 200 гр', '53', 'Компот из плодов (вишня)» 1/200гр', [['Вишня', 30]], ['Выход готового компота', '200']],
    ['ТТК №53 Компот из плодов (смородина) 200 гр', '53', 'Компот из плодов (смородина)» 1/200гр', [['Смородина', 30]], null],
    ['ТТК №724 Отбивная 50, 75 гр', '724', 'Отбивная» 1/50, 1/75гр', [['Филе', 50], 'Выход готовой продукции=50', 'HD', ['Филе', 75]], ['Выход готовой продукции', '75']],
  ];
  for (const f of F) { const r = post({ op: 'upload', name: f[0] + '.docx', b64: docx(f[1], f[2], f[3], f[4]).toString('base64'), dir: '', reg: '' }); assert.ok(r.ok, JSON.stringify(r)); assert.strictEqual(r.archived, 0, f[0] + ' ничего не вытеснил'); }
  const again = post({ op: 'upload', name: 'ТТК №657  Блинчики с сыром 85 г.docx', b64: docx('657', 'Блинчики с сыром» 1/85гр', [['Сыр', 50]], ['Выход', '85']).toString('base64'), dir: '', reg: '' });
  assert.strictEqual(again.archived, 1, 'новая редакция той же карты по-прежнему заменяет прежнюю');
  console.log('1 OK: облако различает карты, замена той же карты работает');

  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const T = await (await browser.newContext({ viewport: { width: 1280, height: 1000 } })).newPage();
  T.on('pageerror', e => errs.push(e.message)); await T.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await T.goto('file://' + path.resolve(SRC)); await T.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); }); await T.reload(); await T.waitForSelector('#syConn');
  await T.fill('#sy-url', gs.url); await T.fill('#sy-name', 'Технолог'); await T.fill('#sy-code', A); await T.click('[data-act="syConnect"]');
  await T.waitForFunction(() => Object.keys(kbzhuSpec.S.recipes).length === 3 && kbzhuSpec.S.sy.files && kbzhuSpec.S.sy.files.ready, null, { timeout: 30000 });
  const scan = async () => { await T.evaluate(() => kbzhuSpec.bulk()); await T.waitForFunction(() => kbzhuSpec.S.sy.bulk && kbzhuSpec.S.sy.bulk.st === 'ready', null, { timeout: 60000 }); return T.evaluate(() => { const p = kbzhuSpec.S.sy.bulk.plan; return { c: p.cards.map(x => x.t.dish + '|' + x.t.number + '|' + x.t.output + '|' + x.t.rows.length).sort(), s: p.skips.map(x => x.name.replace('.docx', '')).sort(), d: p.dups.length, p: p.probs.length }; }); };
  let p = await scan();
  assert.deepStrictEqual(p, { c: ['Блинчики с сыром 1/170 г|657|170|1', 'Блинчики с сыром 1/85 г|657|85|1', 'Компот из плодов (вишня) 1/200 г|53|200|1', 'Компот из плодов (смородина) 1/200 г|53|200|1', 'Котлета мясная 1/85 г|14.1|85|1', 'Отбивная 1/50, 1/75 г|724|50|1', 'Салат Оливье 1/100 г|165|100|1', 'Салат Оливье с форелью 1/100 г|165.2|100|1'],
    s: ['ТТК №14 Котлета мясная 85гр', 'ТТК №771.2 Салат Цезарь', 'ТТК №9 Гуляш 125гр'], d: 0, p: 0 });
  console.log('2 OK: массовая проверка: 8 новых карт, прежние без дублей');
  await T.evaluate(() => kbzhuSpec.bulkGo()); await T.waitForFunction(() => kbzhuSpec.S.sy.bulk && kbzhuSpec.S.sy.bulk.st === 'done', null, { timeout: 60000 });
  assert.strictEqual(await T.evaluate(() => Object.keys(kbzhuSpec.S.recipes).length), 11);
  p = await scan(); assert.deepStrictEqual([p.c.length, p.s.length, p.d], [0, 11, 0], JSON.stringify(p));
  console.log('3 OK: карты созданы, повторная проверка ничего не добавляет');

  const open = async (name, b) => { const f = path.join(os.tmpdir(), name + '.docx'); fs.writeFileSync(f, b); await T.setInputFiles('#ttkFile', f); await T.waitForSelector('#ttkCard'); await sleep(200); const t = await T.innerText('#ttkCard'), btn = await T.$$eval('#ttkCard .btn.primary', b => b.map(x => x.textContent)); return { t, btn }; };
  let o = await open('t1', docx('14/1', 'Котлета мясная» 1/85гр', [['ПФ котлета', 110]], ['Выход', '85']));
  assert.ok(o.btn.includes('Обновить расчёт') && /№14\.1/.test(o.t), o.btn.join()); await T.click('#ttkCard [data-act="ttkCancel"]');
  o = await open('t2', docx('165', 'Салат Оливье с курицей» 1/100гр', [['Курица', 100]], ['Выход', '100']));
  assert.ok(o.btn.includes('Создать отдельную карту') && /похожая карта/.test(o.t), o.btn.join());
  await T.click('#ttkCard [data-act="ttkCreateNew"]'); await sleep(300);
  assert.deepStrictEqual(await T.evaluate(() => Object.values(kbzhuSpec.S.recipes).filter(r => /Оливье/.test(r.name)).map(r => r.name + ':' + r.rows[0].tname).sort()), ['Салат Оливье 1/100 г (ТТК №165):Картофель', 'Салат Оливье с курицей 1/100 г (ТТК №165):Курица', 'Салат Оливье с форелью 1/100 г (ТТК №165.2):Форель']);
  console.log('4 OK: загрузка одного файла не заменяет похожую карту молча');
  assert.deepStrictEqual(errs, []);
  console.log('PWTTKSAME OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
