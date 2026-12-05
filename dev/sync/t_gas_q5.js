/* v32: решения по ценам в общей базе — лист «Решения по ценам» только дополняется; права по роли и региону;
   повторная отправка не дублирует; чтение по номеру; связи с 1С видны во всех регионах */
const assert = require('assert'), { createGas } = require('./gasmock');
const g = createGas();
const get = (code, who, p) => g.parseOut(g.get(Object.assign({ code, who }, p))).data;
const post = b => JSON.parse(g.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef' }, b)).text);
const A = 'adm-5678';
const mk = (name, role, regs) => { const r = post({ op: 'usradd', code: A, by: 'Технолог', name, role, own: false, regs }); assert.strictEqual(r.ok, true, JSON.stringify(r)); return { code: r.code, name, id: r.user.id }; };
const ed = mk('Иванов И.И.', 'editor', ['main']), vw = mk('Петров П.П.', 'viewer', ['main']), msk = mk('Москвин М.М.', 'editor', ['msk']), fin = mk('Финансов Ф.Ф.', 'finance', ['main']);
const P = (u, ev) => post({ op: 'q5put', code: u.code, by: u.name, ev });
const G = (u, since) => get(u.code, u.name, { a: 'q5pull', since: since || 0 });
const E = (id, k, t, extra) => Object.assign({ id, k, t, reg: 'main', dev: 'Тест · Chrome', at: 1000, v: { s: 'ok' }, m: { type: 'ok', why: 'проверено' }, prev: [] }, extra || {});

assert.strictEqual(get(A, 'Технолог', { a: 'ping' }).v, 33);
assert.strictEqual(get('zzz', 'x', { a: 'q5pull' }).err, 'code', 'без кода не читается');
let r = G({ code: A, name: 'Технолог' });
assert.strictEqual(r.ok, true); assert.strictEqual(r.ev.length, 0); assert.strictEqual(r.seq, 0);

// редактор пишет решение по строке; шеф-повар — нет; чужой регион — нет
r = P(ed, [E('q-ed-0001', 'st:row1', 'st')]);
assert.deepStrictEqual([r.ok, r.acc, r.rej.length], [true, ['q-ed-0001'], 0], JSON.stringify(r));
assert.strictEqual(P(vw, [E('q-vw-0001', 'st:row1', 'st')]).ok, false, 'шеф-повар только смотрит');
r = P(msk, [E('q-ms-0001', 'st:row1', 'st')]);
assert.strictEqual(r.acc.length, 0); assert.match(r.rej[0].msg, /регион/);
// откат и отмена решения — только технолог; предложение отката — редактор, но не тер. управляющий
r = P(ed, [E('q-ed-0002', 'rb:ph_main_a', 'rb'), E('q-ed-0003', 'st:row1', 'undo'), E('q-ed-0004', 'pr:ph_main_a', 'prop')]);
assert.deepStrictEqual(r.acc, ['q-ed-0004']); assert.strictEqual(r.rej.length, 2); assert.match(r.rej[0].msg, /технолог/);
assert.strictEqual(P(fin, [E('q-fi-0001', 'pr:ph_main_a', 'prop')]).rej.length, 1);
assert.match(P(fin, [E('q-fi-0002', 'st:row2', 'st')]).rej[0].msg, /без права решений/, 'с версии 33 тер. управляющий смотрит без решений');
r = P({ code: A, name: 'Технолог' }, [E('q-ad-0001', 'rb:ph_main_a', 'rb', { v: { by: 'x', at: 2 } }), E('q-ad-0002', 'rb:fc:b123', 'rb')]);
assert.strictEqual(r.acc.length, 2);
// повтор той же записи не дублируется; мусор отклоняется
r = P(ed, [E('q-ed-0001', 'st:row1', 'st'), E('bad id', 'st:row1', 'st'), E('q-ed-0005', 'st:row1', 'zzz'), E('q-ed-0006', 'st:a\nb', 'st'), E('q-ed-0007', 'st:row3', 'st', { reg: '../x' })]);
assert.deepStrictEqual(r.dup, ['q-ed-0001']); assert.strictEqual(r.acc.length, 0); assert.strictEqual(r.rej.length, 4);
// связь с 1С (nm:) из региона main видна редактору другого региона, решения по строкам — нет
assert.strictEqual(P(ed, [E('q-ed-0008', 'nm:перец красный', 'nm', { v: { s: 'link', ing: 'i1' } })]).acc.length, 1);
r = G(msk);
assert.deepStrictEqual(r.ev.map(e => e.k), ['nm:перец красный']);
// чтение по номеру: автор из учётной записи, время сервера, устройство, основание
r = G({ code: A, name: 'Технолог' });
assert.deepStrictEqual(r.ev.map(e => e.n), [1, 2, 3, 4, 5]);
const e1 = r.ev[0];
assert.strictEqual(e1.by, 'Иванов И.И.'); assert.strictEqual(e1.role, 'editor'); assert.strictEqual(e1.dev, 'Тест · Chrome'); assert.ok(e1.sa > 0);
assert.deepStrictEqual(e1.v, { s: 'ok' }); assert.strictEqual(e1.m.why, 'проверено');
assert.strictEqual(G({ code: A, name: 'Технолог' }, 3).ev.length, 2, 'после номера 3');
// основание сохраняется (по нему видны конфликты)
assert.strictEqual(P(ed, [E('q-ed-0009', 'st:row1', 'st', { prev: ['q-ed-0001', 'не-ид'] })]).acc.length, 1);
r = G(ed, 5); assert.deepStrictEqual(r.ev[0].prev, ['q-ed-0001']);
// лист только дополняется: 7 строк, номера по порядку
const rows = g.rows('Решения по ценам');
assert.deepStrictEqual(rows.map(x => x[0]), [1, 2, 3, 4, 5, 6], 'лист «Решения по ценам»: 6 строк по порядку');
// больше 200 за раз — отказ целиком
const many = Array.from({ length: 201 }, (_, i) => E('q-many-' + String(i).padStart(4, '0'), 'st:r' + i, 'st'));
assert.strictEqual(P(ed, many).ok, false);
console.log('t_gas_q5: OK');
