/* 102.2: запись решений q5put — итог забирается по номеру запроса (a=result), повтор — dup без второй записи, у запроса без итога видно,
   дошёл ли он до скрипта; повреждённый запрос получает итог с причиной; занятая таблица — «busy» с причиной; ошибки — в «Журнал» с номером */
const assert = require('assert'), vm = require('vm'), { createGas } = require('./gasmock');
const g = createGas(); vm.runInContext('setup()', g.ctx);
const get = p => g.parseOut(g.get(Object.assign({ code: 'adm-5678', who: 'Технолог' }, p))).data;
const raw = body => JSON.parse(g.post(body).text);
const ev = (id, extra) => Object.assign({ id, k: 'st:row-zuc-330', t: 'st', reg: 'main', dev: 'Chrome, Windows · a1b2c3', at: 1000, v: { s: 'ok', why: 'проверено по накладной' }, m: { type: 'ok', nm: 'Кабачок', from: 'карантин', to: 'подтверждена', why: 'проверено по накладной' }, prev: [] }, extra || {});
const q5rows = () => g.rows('Решения по ценам');

// 1. одно событие: +1 строка, a=result отдаёт accepted
let r = raw(JSON.stringify({ op: 'q5put', code: 'adm-5678', by: 'Технолог', bkt: 'x', rid: 'qrid-000001', ev: [ev('q-zuc-000001')] }));
assert.deepStrictEqual([r.ok, r.acc, r.dup, r.rej], [true, ['q-zuc-000001'], [], []], JSON.stringify(r));
assert.strictEqual(q5rows().length, 1, 'лист «Решения по ценам» +1');
let res = get({ a: 'result', rid: 'qrid-000001' });
assert.strictEqual(res.done, true); assert.deepStrictEqual(res.res.acc, ['q-zuc-000001']); assert.strictEqual(res.res.rid, 'qrid-000001'); assert.ok(res.res.ms >= 0);
// 2. повтор того же события (другой номер запроса): dup, записей не прибавилось
r = raw(JSON.stringify({ op: 'q5put', code: 'adm-5678', by: 'Технолог', rid: 'qrid-000002', ev: [ev('q-zuc-000001')] }));
assert.deepStrictEqual([r.acc, r.dup], [[], ['q-zuc-000001']]); assert.strictEqual(q5rows().length, 1);
// тот же номер запроса ещё раз: итог из кэша, повторно не выполняется
r = raw(JSON.stringify({ op: 'q5put', code: 'adm-5678', by: 'Технолог', rid: 'qrid-000001', ev: [ev('q-zuc-000099')] }));
assert.deepStrictEqual(r.acc, ['q-zuc-000001'], 'повтор номера запроса — прежний итог'); assert.strictEqual(q5rows().length, 1);
// 3. отмена решения — новая запись, основанная на прежней
r = raw(JSON.stringify({ op: 'q5put', code: 'adm-5678', by: 'Технолог', rid: 'qrid-000003', ev: [ev('q-zuc-000002', { t: 'undo', v: null, prev: ['q-zuc-000001'], m: { type: 'undo', nm: 'Кабачок', from: 'подтверждена', to: 'карантин' } })] }));
assert.deepStrictEqual(r.acc, ['q-zuc-000002']); assert.strictEqual(q5rows().length, 2);
const pl = get({ a: 'q5pull', since: 0 });
assert.deepStrictEqual(pl.ev.map(e => [e.n, e.id, e.t]), [[1, 'q-zuc-000001', 'st'], [2, 'q-zuc-000002', 'undo']]);
assert.deepStrictEqual(pl.ev[1].prev, ['q-zuc-000001']); assert.strictEqual(pl.seq, 2);
assert.strictEqual(get({ a: 'q5pull', since: 2 }).ev.length, 0, 'после номера 2 — пусто');
// 4. итог ещё не готов: видно, дошёл ли запрос до скрипта
assert.deepStrictEqual(get({ a: 'result', rid: 'qrid-nothere' }), { ok: true, done: false, seen: false, since: 0 });
// 5. повреждённый (обрезанный) запрос: итог с причиной по номеру запроса, ошибка — в «Журнал» с номером
r = raw('{"op":"q5put","code":"adm-5678","by":"Технолог","rid":"qrid-000004","ev":[{"id":"q-cut');
assert.strictEqual(r.err, 'json');
res = get({ a: 'result', rid: 'qrid-000004' });
assert.strictEqual(res.done, true); assert.strictEqual(res.res.err, 'json'); assert.match(res.res.msg, /неполным или повреждённым/);
assert.ok(g.rows('Журнал').some(x => /ошибка записи решений/.test(x[2]) && /qrid-000004/.test(x[4])), 'ошибка с номером запроса в «Журнале»');
// 6. ошибка в обработке (код не подходит) — итог с причиной, тоже с номером в «Журнале»
r = raw(JSON.stringify({ op: 'q5put', code: 'zzz', by: 'X', rid: 'qrid-000005', ev: [ev('q-zuc-000003')] }));
assert.strictEqual(get({ a: 'result', rid: 'qrid-000005' }).res.err, 'code');
// 7. таблица занята: q5put отвечает «busy» с причиной (не молчит)
const L = vm.runInContext('LockService', g.ctx), orig = L.getScriptLock;
L.getScriptLock = () => ({ waitLock() { throw new Error('Lock timeout'); }, tryLock() { return false; }, releaseLock() {} });
r = raw(JSON.stringify({ op: 'q5put', code: 'adm-5678', by: 'Технолог', rid: 'qrid-000006', ev: [ev('q-zuc-000004')] }));
assert.strictEqual(r.err, 'busy'); assert.strictEqual(get({ a: 'result', rid: 'qrid-000006' }).res.err, 'busy');
assert.ok(g.rows('Журнал').some(x => /qrid-000006/.test(x[4]) && /busy/.test(x[5])));
const d1 = get({ a: 'q5diag' }); assert.strictEqual(d1.lockFree, false, 'проверка видит занятую таблицу: ' + JSON.stringify(d1));
L.getScriptLock = orig;
// 8. проверка записи (только чтение)
const d = get({ a: 'q5diag' });
assert.deepStrictEqual([d.ok, d.v, d.fix, d.sheet, d.rows, d.lastSeq, d.lockFree, d.cache, d.canWrite], [true, 34, 2, true, 2, 2, true, true, true]);
assert.strictEqual(q5rows().length, 2, 'проверка ничего не записала');
assert.strictEqual(g.parseOut(g.get({ a: 'ping' })).data.fix, 4);      // 34.1 (111.11): удалённое сырьё не возвращается двойником
console.log('t_gas_q5p: OK');
