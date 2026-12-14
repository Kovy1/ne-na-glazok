/* Доставка в буфеты в общей базе (версия 34): права, регионы, версии строк, очистка данных, размер */
const assert = require('assert'), { createGas } = require('./gasmock');
const A = 'adm-5678', E = 'ed-1234', F = 'fin-9012', V = 'view-3456', U = 'aud-7788';
let n = 0; const rid = () => 'rid-' + (++n) + '-abcdef';
const g = createGas({ rs: { editor: ['main'], finance: ['msk'], viewer: ['main', 'msk'], audit: [] } });
const get = (code, p) => g.parseOut(g.get(Object.assign({ code, who: 'Тест' }, p))).data;
const post = b => JSON.parse(g.post(Object.assign({ rid: rid() }, b)).text);
const put = (code, k, s, j, o) => post(Object.assign({ op: 'dlvput', code, by: 'Тест', k, s, j, name: 'ВОКБ' }, o || {}));
const K = 'main|p0000aaaa', KM = 'msk|p0000bbbb';

assert.strictEqual(get(null, { a: 'dlv' }).err, 'code', 'без кода не отдаётся');
assert.deepStrictEqual(get(A, { a: 'dlv' }).rows, [], 'пусто');
assert.strictEqual(get(A, { a: 'ping' }).v, 34, 'версия скрипта 34');

// ставку, периоды, режим ДС меняет технолог
let c1 = put(A, K, 'cfg', { name: 'ВОКБ', rate: 111.2, rateAt: 1, rateBy: 'Технолог', ratePer: '2026-11', mk: 15, ds: 'ds', лишнее: 1 });
assert.strictEqual(c1.ok, true, JSON.stringify(c1)); assert.strictEqual(c1.row.ver, 1); assert.strictEqual(c1.row.j.лишнее, undefined, 'лишние поля не сохраняются');
assert.strictEqual(put(E, K, 'cfg', { rate: 1 }).err, 'admin', 'редактор ставку не меняет');
assert.strictEqual(put(F, KM, 'per:2026-11', { days: [] }).err, 'admin', 'тер. управляющий периоды не меняет');
assert.strictEqual(put(V, K, 'pr', { items: [] }).err, 'viewer', 'шеф-повар только читает');
assert.strictEqual(put(U, K, 'pr', { items: [] }).err, 'viewer', 'аудит только читает');
// цены: технолог, редактор, тер. управляющий — в своих регионах
let p1 = put(E, K, 'pr', { sp: 'буфет 1', items: ['r_b', 'r_b', 'bad id!'], setp: { r_b: 44.98, r_x: -5, r_y: 'abc' }, pp: { r_b: 75 }, nm: { r_b: 'Борщ' } });
assert.strictEqual(p1.ok, true, JSON.stringify(p1));
assert.deepStrictEqual(p1.row.j.items, ['r_b'], 'дубли и неверные id убраны'); assert.deepStrictEqual(p1.row.j.setp, { r_b: 44.98 }, 'отрицательные и нечисловые цены убраны');
assert.strictEqual(put(E, KM, 'pr', { items: [] }).err, 'region', 'редактору msk не назначен');
assert.strictEqual(put(F, KM, 'pr', { items: ['r_b'], pp: { r_b: 80 } }).ok, true, 'тер. управляющий — цены в своём регионе');
// период: дни только своего месяца, рейсы, сумма
let pr1 = put(A, K, 'per:2026-11', { costs: [{ n: 'ФОТ', v: 314600 }], days: [{ d: '2026-11-03', w: 128.6 }, { d: '2026-12-01', w: 1 }, { d: '2026-11-31', w: 1 }, { d: '2026-11-04', w: 9.69, src: { 1: 6.19, 2: 3.5 } }], plan: 22 });
assert.strictEqual(pr1.ok, true, JSON.stringify(pr1));
assert.deepStrictEqual(pr1.row.j.days.map(x => x.d), ['2026-11-03', '2026-11-04'], 'чужой месяц и несуществующая дата отброшены');
assert.deepStrictEqual(pr1.row.j.days[1].src, { 1: 6.19, 2: 3.5 }, 'рейсы дня сохраняются');
assert.strictEqual(pr1.row.j.basis, 'day', 'статьи по умолчанию — в день'); assert.strictEqual(put(A, K, 'per:2026-10', { basis: 'month', days: [] }).row.j.basis, 'month', 'статьи за месяц сохраняются');
assert.strictEqual(put(A, K, 'per:2026-13', {}).err, 'sec'); assert.strictEqual(put(A, 'main|', 'cfg', {}).err, 'key'); assert.strictEqual(put(A, 'bad key', 'cfg', {}).err, 'key');
// версии: правка поверх чужой возвращает свежую строку
assert.strictEqual(put(A, K, 'cfg', { rate: 120 }).err, 'conflict', 'без версии поверх существующей — конфликт');
let c2 = put(A, K, 'cfg', { name: 'ВОКБ', rate: 120, mk: 15 }, { base: 1 }); assert.strictEqual(c2.ok, true); assert.strictEqual(c2.row.ver, 2);
let cf = put(A, K, 'cfg', { rate: 130 }, { base: 1 }); assert.strictEqual(cf.err, 'conflict'); assert.strictEqual(cf.cur.ver, 2); assert.strictEqual(cf.cur.j.rate, 120, 'вернулась свежая строка');
// чтение: по регионам
const ra = get(A, { a: 'dlv' }).rows; assert.strictEqual(ra.length, 5, 'технолог видит всё: ' + ra.length);
const re = get(E, { a: 'dlv' }).rows; assert.ok(re.every(x => x.k.indexOf('main|') === 0) && re.length === 4, 'редактор видит только main');
const rf = get(F, { a: 'dlv' }).rows; assert.ok(rf.length === 1 && rf[0].k === KM, 'тер. управляющий — только msk');
assert.strictEqual(get(V, { a: 'dlv' }).rows.length, 5, 'шеф-повар читает main и msk'); assert.strictEqual(get(U, { a: 'dlv' }).rows.length, 5, 'аудит читает всё');
// размер одной записи
const big = {}; for (let i = 0; i < 800; i++) big['r' + i + '_' + 'x'.repeat(40)] = 123.45;
const nmBig = {}; Object.keys(big).forEach(k => { nmBig[k] = 'Очень длинное название блюда '.repeat(6); });
assert.strictEqual(put(A, K, 'pr', { items: Object.keys(big), setp: big, pp: big, nm: nmBig }, { base: 1 }).err, 'big', 'слишком большая запись — понятная ошибка');
// журнал
assert.ok(g.rows('Журнал').some(r => r[2] === 'доставка изменена' && /ВОКБ: ставка и настройки/.test(r[4])), 'запись в журнале');
console.log('t_gas_dlv: OK');
