/* v33: обсуждения — лист «Обсуждения» только дополняется; писать может любая роль; видимость по объекту (черновик, цены) и региону;
   «проверено» — аудит, «решено» — технолог, снять вопрос — автор, пока нет ответа; вложения — автор, читать — кому виден объект */
const assert = require('assert'), { createGas } = require('./gasmock');
const g = createGas();
const get = (code, who, p) => g.parseOut(g.get(Object.assign({ code, who }, p))).data;
const post = b => JSON.parse(g.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef' }, b)).text);
const A = { code: 'adm-5678', name: 'Технолог' };
const mk = (name, role, regs) => { const r = post({ op: 'usradd', code: A.code, by: 'Технолог', name, role, own: false, regs }); assert.strictEqual(r.ok, true, JSON.stringify(r)); return { code: r.code, name }; };
const ed = mk('Иванов И.И.', 'editor', ['main']), msk = mk('Москвин М.М.', 'editor', ['msk']), vw = mk('Петров П.П.', 'viewer', ['main']), fin = mk('Финансов Ф.Ф.', 'finance', ['main']), au = { code: 'aud-7788', name: 'Аудитов А.А.' };
const P = (u, ev) => post({ op: 'cmput', code: u.code, by: u.name, ev });
const G = (u, since) => get(u.code, u.name, { a: 'cmpull', since: since || 0 });
const C = (id, t, x) => Object.assign({ id, t, dev: 'Тест · Chrome', d: { txt: 'текст ' + id, at: 1000 } }, x || {});
const ids = r => r.ev.map(e => e.id);

assert.strictEqual(get(A.code, A.name, { a: 'ping' }).v, 33);
assert.strictEqual(get(A.code, A.name, { a: 'ping' }).cmv, 0);
assert.strictEqual(get('zzz', 'x', { a: 'cmpull' }).err, 'code', 'без кода обсуждения не читаются');
assert.strictEqual(post({ op: 'cmput', code: 'zzz', by: 'x', ev: [C('c-gu-000001', 'q', { obj: 'rec:s1', vis: 'pub', reg: 'main' })] }).err, 'code', 'гость не пишет');

// аудит: вопрос к утверждённой карте (с «нужен ответ» и упоминанием), замечание к черновику, вопрос к строке цены
let r = P(au, [
  C('c-au-000001', 'q', { obj: 'rec:s1', vis: 'pub', reg: 'main', d: { txt: 'Почему соус 373,94 ₽/кг?', need: 1, men: ['технолог'], lbl: 'Борщ сибирский · ТТК №382', at: 5 } }),
  C('c-au-000002', 'n', { obj: 'pend:b1:s2', vis: 'draft', reg: 'main', d: { txt: 'В черновике нет выхода' } }),
  C('c-au-000003', 'q', { obj: 'row:ph1:3', vis: 'price', reg: 'main', d: { txt: 'Цена за кг или за грамм?', att: [{ aid: 'c-at-000001', name: 'накладная.jpg', type: 'image/jpeg', size: 4 }] } })]);
assert.deepStrictEqual(r.acc, ['c-au-000001', 'c-au-000002', 'c-au-000003'], JSON.stringify(r));
assert.strictEqual(get(A.code, A.name, { a: 'ping' }).cmv, 3, 'счётчик обсуждений для опроса');
// видимость: шеф — только утверждённое; тер. управляющий — без черновиков; редактор другого региона — ничего из main; аудит — всё
assert.deepStrictEqual(ids(G(vw)), ['c-au-000001'], 'шеф видит только обсуждение утверждённой карты');
assert.deepStrictEqual(ids(G(fin)), ['c-au-000001', 'c-au-000003'], 'тер. управляющий не видит черновик');
assert.deepStrictEqual(ids(G(msk)), [], 'редактор другого региона не видит');
assert.deepStrictEqual(ids(G(ed)), ['c-au-000001', 'c-au-000002', 'c-au-000003']);
const e1 = G(ed).ev[0];
assert.deepStrictEqual([e1.by, e1.role, e1.dev, e1.obj, e1.vis, e1.t, e1.th, e1.d.need, e1.d.men[0]], ['Аудитов А.А.', 'audit', 'Тест · Chrome', 'rec:s1', 'pub', 'q', 'c-au-000001', 1, 'технолог']);
assert.ok(e1.sa > 0, 'время сервера');
// шеф пишет только к видимому; черновик ему недоступен даже для ответа
assert.strictEqual(P(vw, [C('c-vw-000001', 'r', { th: 'c-au-000001' })]).acc.length, 1, 'шеф-повар может ответить');
assert.match(P(vw, [C('c-vw-000002', 'r', { th: 'c-au-000002' })]).rej[0].msg, /не виден/);
assert.match(P(vw, [C('c-vw-000003', 'q', { obj: 'pend:b1:s2', vis: 'draft', reg: 'main' })]).rej[0].msg, /не виден/);
// ответ не переносит ветку: объект и видимость берутся из ветки
assert.strictEqual(P(ed, [C('c-ed-000001', 'r', { th: 'c-au-000002', obj: 'rec:s1', vis: 'pub', prev: ['c-au-000002'] })]).acc.length, 1);
assert.ok(!ids(G(vw)).includes('c-ed-000001'), 'ответ в черновике шефу не виден');
assert.deepStrictEqual(G(ed).ev.find(e => e.id === 'c-ed-000001').prev, ['c-au-000002']);
// статусы: «решено» — только технолог; «проверено» — только аудит
assert.match(P(ed, [C('c-ed-000002', 'close', { th: 'c-au-000001' })]).rej[0].msg, /технолог/);
assert.match(P(A, [C('c-ad-000001', 'ok', { th: 'c-au-000001' })]).rej[0].msg, /аудит/);
assert.strictEqual(P(A, [C('c-ad-000002', 'r', { th: 'c-au-000001', d: { txt: 'Сверил накладную, цена верная.' } }), C('c-ad-000003', 'close', { th: 'c-au-000001', d: { txt: '', from: 'need' } })]).acc.length, 2);
assert.strictEqual(P(au, [C('c-au-000004', 'ok', { th: 'c-au-000001', d: { txt: 'Проверено.' } })]).acc.length, 1);
// пустое сообщение не принимается; «проверено» без текста — можно
assert.match(P(au, [C('c-au-000005', 'q', { obj: 'rec:s9', vis: 'pub', reg: 'main', d: { txt: '   ' } })]).rej[0].msg, /пустое/);
// снять вопрос: только автор и пока нет ответа
assert.strictEqual(P(fin, [C('c-fi-000001', 'q', { obj: 'row:ph1:4', vis: 'price', reg: 'main' })]).acc.length, 1);
assert.match(P(au, [C('c-au-000006', 'wd', { th: 'c-fi-000001' })]).rej[0].msg, /автор/);
assert.strictEqual(P(fin, [C('c-fi-000002', 'wd', { th: 'c-fi-000001' })]).acc.length, 1, 'автор снял вопрос без ответа');
assert.match(P(au, [C('c-au-000007', 'wd', { th: 'c-au-000001' })]).rej[0].msg, /ответили/);
// повтор не дублируется; неизвестная ветка, неверный тип, неверный ид
r = P(au, [C('c-au-000001', 'q', { obj: 'rec:s1', vis: 'pub', reg: 'main' }), C('c-au-000008', 'r', { th: 'c-nope-0001' }), C('c-au-000009', 'zz', { th: 'c-au-000001' }), C('bad', 'r', { th: 'c-au-000001' })]);
assert.deepStrictEqual([r.dup, r.acc.length, r.rej.length], [['c-au-000001'], 0, 3]);
// вложение: догружается автором после сообщения; читает тот, кому виден объект
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64');
assert.strictEqual(post({ op: 'cmfile', code: ed.code, by: ed.name, aid: 'c-at-000001', cid: 'c-au-000003', data: jpg }).err, 'cmown', 'чужое вложение не добавить');
assert.strictEqual(post({ op: 'cmfile', code: au.code, by: au.name, aid: 'c-at-000009', cid: 'c-au-000003', data: jpg }).err, 'noatt');
r = post({ op: 'cmfile', code: au.code, by: au.name, aid: 'c-at-000001', cid: 'c-au-000003', data: jpg });
assert.deepStrictEqual([r.ok, r.size], [true, 4]);
assert.strictEqual(post({ op: 'cmfile', code: au.code, by: au.name, aid: 'c-at-000001', cid: 'c-au-000003', data: jpg }).dup, true, 'повтор вложения не дублируется');
assert.strictEqual(get(fin.code, fin.name, { a: 'cmatt', id: 'c-at-000001' }).data, jpg, 'тер. управляющий видит вложение к строке цены');
assert.strictEqual(get(vw.code, vw.name, { a: 'cmatt', id: 'c-at-000001' }).err, 'nofile', 'шефу вложение к цене не отдаётся');
// лист только дополняется; номера по порядку; чтение после номера
const rows = g.rows('Обсуждения');
assert.deepStrictEqual(rows.map(x => x[0]), rows.map((x, i) => i + 1));
assert.strictEqual(rows.length, 10);
assert.strictEqual(g.rows('Вложения обсуждений').length, 1);
assert.deepStrictEqual(ids(G(au, 8)), ['c-fi-000001', 'c-fi-000002'], 'чтение после номера 8');
assert.strictEqual(get(A.code, A.name, { a: 'ping' }).cmv, 10);
// 33.1: редактор закрывает своё замечание только после ответа другого человека; чужое — нет; тер. управляющий — нет
assert.strictEqual(P(ed, [C('c-ed-000101', 'n', { obj: 'row:ph1:7', vis: 'price', reg: 'main', d: { txt: 'Проверьте единицу' } })]).acc.length, 1);
assert.match(P(ed, [C('c-ed-000102', 'close', { th: 'c-ed-000101' })]).rej[0].msg, /после ответа/, 'без ответа своё не закрыть');
assert.strictEqual(P(A, [C('c-ad-000101', 'r', { th: 'c-ed-000101', d: { txt: 'Исправлено' } })]).acc.length, 1);
assert.match(P(fin, [C('c-fi-000101', 'close', { th: 'c-ed-000101' })]).rej[0].msg, /технолог/, 'тер. управляющий не закрывает');
assert.strictEqual(P(ed, [C('c-ed-000103', 'close', { th: 'c-ed-000101' })]).acc.length, 1, 'редактор закрыл своё после ответа');
assert.match(P(ed, [C('c-ed-000104', 'close', { th: 'c-au-000003' })]).rej[0].msg, /технолог/, 'чужое замечание редактор не закрывает');
assert.strictEqual(get(A.code, A.name, { a: 'ping' }).cmrev, 1);
console.log('t_gas_cm: OK');
