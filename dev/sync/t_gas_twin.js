/* 34.1: удалённое сырьё не возвращается рядом с живым под тем же названием */
const assert = require('assert'), { createGas } = require('./gasmock');
const g = createGas(), A = 'adm-5678';
const get = p => g.parseOut(g.get(Object.assign({ code: A }, p))).data;
const post = b => JSON.parse(g.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef', op: 'publish', code: A, by: 'Технолог' }, b)).text);
const ing = (name, x) => Object.assign({ name, p: 1, f: 2, c: 3, kind: 'table', source: '' }, x), D = { _del: 1 };
const pub = (...items) => { const r = post({ items: items.map(([kind, sid, name, json]) => ({ kind, sid, name, json })) }); assert.strictEqual(r.ok, true, r.msg); return r; };
const live = k => get({ a: 'pull', since: 0 }).items.filter(x => x.kind === k && !x.json._del);

pub(['ing', 'i-old1', 'Капуста брокколи с/м', ing('Капуста брокколи с/м', { price: 100 })], ['ing', 'i-solo', 'Соль', ing('Соль')]);
pub(['ing', 'i-old1', 'Капуста брокколи с/м', D]);
pub(['ing', 'i-new1', 'Капуста брокколи с/м', ing('Капуста брокколи с/м', { price: 180 })]);

// старое устройство публикует удалённую позицию и карту с ней
const rev0 = get({ a: 'ping' }).rev;
let r = pub(['ing', 'i-old1', 'Капуста  брокколи с/м -', ing('Капуста  брокколи с/м -', { price: 100 })],
  ['rec', 'r-soup', 'Суп', { name: 'Суп', output: 200, rows: [{ ing: 'i-old1', in: 'Капуста брокколи с/м', net: 50, share: 100 }], ref: {}, ttk: {} }]);
assert.deepStrictEqual(r.remap, { 'i-old1': 'i-new1' });
assert.deepStrictEqual(live('ing').map(x => x.sid).sort(), ['i-new1', 'i-solo'], 'двойник не появился');
assert.strictEqual(live('ing').find(x => x.sid === 'i-new1').json.price, 180, 'цена живой записи прежняя');
assert.strictEqual(live('rec')[0].json.rows[0].ing, 'i-new1', 'карта ведёт на живую запись');
assert.strictEqual(r.rev, rev0 + 1, 'записана только карта');

// возврат из журнала тоже не создаёт двойника
const del = g.rows('Журнал').find(x => x[2] === 'удалено' && x[8] === 'i-old1');
r = post({ op: 'revert', rev: del[6] });
assert.strictEqual(r.ok, false); assert.strictEqual(r.err, 'twin'); assert.ok(/уже есть в общей базе/.test(r.msg));

// без живой записи с тем же названием удалённое возвращается, как раньше
pub(['ing', 'i-solo', 'Соль', D]);
pub(['ing', 'i-solo', 'Соль', ing('Соль', { price: 20 })]);
assert.strictEqual(live('ing').find(x => x.sid === 'i-solo').json.price, 20);
// переименованное удалённое — тоже
pub(['ing', 'i-old1', 'Брокколи свежая', ing('Брокколи свежая')]);
assert.strictEqual(live('ing').length, 3);
// новая позиция с занятым названием по-прежнему обновляет живую
r = pub(['ing', 'i-third', 'Соль', ing('Соль', { price: 25 })]);
assert.deepStrictEqual(r.remap, { 'i-third': 'i-solo' }); assert.strictEqual(live('ing').length, 3);
console.log('OK t_gas_twin');
