/* v103: роли и обсуждения на ТЕСТОВОЙ базе (настоящий Code.gs v33 на имитации Apps Script). Устройства — отдельные контексты браузера:
   T — технолог, Au — аудит (общий код), Ch — шеф-повар, Fi — тер. управляющий, Ed — редактор, M — аудит на телефоне (390 px).
   Проверяется: аудит видит черновую ТТК и цену в карантине, шеф — нет; аудит ничего не меняет и не делает POST (кроме обсуждений);
   финансы видят историю цен только для чтения и не видят ТТК; плашка редактора; «Код аудита»; обсуждение к блюду, к строке цены и к черновику;
   второе устройство видит без ручной синхронизации; технолог отвечает и закрывает, аудит видит «решено» и ставит «Проверено»; журнал с устройством;
   без сети — «ожидает отправки», после — одна запись; два одновременных ответа сохраняются оба; шторка на телефоне; бизнес-данные не изменились. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), vm = require('vm'), fs = require('fs');
const { startGas } = require('./sync/gasserver');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
const SHOTS = process.env.CM_SHOTS || '';
(async () => {
  const gs = await startGas({ rs: { editor: ['main'], finance: ['main'], viewer: ['main'], audit: ['main'] } }); vm.runInContext('setup()', gs.gas.ctx);
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef' }, b)).text);
  const A = 'adm-5678';
  const ing = (name, extra = {}) => Object.assign({ name, p: 1, f: 2, c: 3, kind: 'table', source: '' }, extra);
  const rec = (name, extra = {}) => Object.assign({ name, output: 250, rows: [{ ing: 'i-aaa', in: 'Свёкла', net: 120, share: 100 }], ref: {}, ttk: { num: '382' } }, extra);
  ok(post({ op: 'publish', code: A, by: 'Технолог', items: [{ kind: 'ing', sid: 'i-aaa', name: 'Свёкла', json: ing('Свёкла', { price: 60, priceUnit: 'kg', packG: 1000 }) }, { kind: 'rec', sid: 'r-111', name: 'Борщ сибирский', json: rec('Борщ сибирский', { sell: { main: 180 }, reg: 'main' }) }] }).ok, 'тестовая база: утверждённая ТТК «Борщ сибирский»');
  ok(post({ op: 'propose', code: 'ed-1234', by: 'Иван', note: 'новая карта', items: [{ kind: 'rec', sid: 'r-222', name: 'Солянка сборная', baseRev: 0, json: rec('Солянка сборная', { ttk: { num: '401' } }) }] }).ok, 'тестовая база: черновая ТТК «Солянка сборная» на проверке');
  const pubBefore = JSON.stringify(gs.gas.rows('Общая база')), pendBefore = JSON.stringify(gs.gas.rows('Предложения'));
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const SRC = 'file://' + path.resolve(process.argv[2] || 'out/КБЖУ_калькулятор_автономный.html');
  const errs = [], posts = {};
  async function device(nm, w, h) {
    const ctx = await browser.newContext({ viewport: { width: w || 1500, height: h || 1000 } }); const p = await ctx.newPage(); posts[nm] = [];
    p.on('pageerror', e => errs.push(nm + ': ' + e.message));
    p.on('request', r => { if (r.method() === 'POST') { let op = '?'; try { op = JSON.parse(r.postData() || '{}').op; } catch (e) {} posts[nm].push(op); } });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await p.goto(SRC); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:cmpoll', '3000'); });
    await p.reload(); await p.waitForFunction(() => window.kbzhuCm && window.kbzhuC1, null, { timeout: 20000 }); return p;
  }
  async function login(p, name, code) {
    await p.waitForSelector('[data-act="syConnect"]'); await p.fill('#sy-url', gs.url); await p.fill('#sy-name', name); await p.fill('#sy-code', code);
    await p.click('[data-act="syConnect"]'); await p.waitForFunction(() => kbzhuC1.S.sy.cfg.role, null, { timeout: 30000 });
    await p.waitForFunction(() => Object.keys(kbzhuC1.S.recipes).length > 0, null, { timeout: 30000 }); await sleep(1200);
  }
  const T = (p, s) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/[   ]/g, ' ').replace(/\s+/g, ' ').trim() : ''; }, s);
  const go = (p, tab, extra) => p.evaluate(([tab, extra]) => { const S = kbzhuC1.S; S.tab = tab; Object.assign(S, extra || {}); kbzhuC1.render(); }, [tab, extra]);
  const rid = (p, nm) => p.evaluate(nm => Object.keys(kbzhuC1.S.recipes).find(id => kbzhuC1.S.recipes[id].name === nm) || '', nm);
  const until = async (p, fn, arg, ms) => { try { await p.waitForFunction(fn, arg, { timeout: ms || 20000, polling: 300 }); return true; } catch (e) { return false; } };
  const shot = async (p, f, sel) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true });
    for (let i = 0; i < 3; i++) { try { if (sel) { const e = await p.$(sel); if (e) await e.screenshot({ path: path.join(SHOTS, f), timeout: 5000 }); } else await p.screenshot({ path: path.join(SHOTS, f) }); return; } catch (e) { await sleep(700); } } };
  const OBJ = 'ТЕСТ Столовая № 1';

  // ---------- технолог: история цен ноября с подозрительной ценой (в общую базу, как после загрузки 1С) ----------
  const Tp = await device('T'); await login(Tp, 'Технолог', A);
  const sl = await Tp.evaluate(o => kbzhuFc.slug(o), OBJ);
  const NOV = { region: 'main', from: '2026-11-01', to: '2026-11-30', at: Date.UTC(2026, 11, 1, 9), file: 'ТЕСТ Закупки 11.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: ['ООО Соусы'], it: [{ ing: 'i_sauce', nm: 'Соус Сырный', pr: 373.94, pv: 9.37, ln: [['2026-11-27', 0, 373.94, 5]] }] };
  ok(post({ op: 'phput', code: A, by: 'Технолог', id: 'ph_main_20261101_20261130_' + sl, rec: NOV }).ok, 'тестовая база: загрузка цен 11.2026 (соус 373,94 ₽/кг при прежней 9,37)');

  // ---------- 1. аудит: всё видит, ничего не меняет ----------
  const Au = await device('Au'); await login(Au, 'Аудитов А.А.', 'aud-7788');
  ok(await until(Au, () => window.kbzhuQ5 && kbzhuQ5.rows().length > 0), 'аудит получил историю цен');
  const auQ = await Au.evaluate(() => kbzhuQ5.rows().filter(x => x.s.s === 'q').map(x => x.v.nm + ' ' + x.v.d));
  ok(auQ.includes('Соус Сырный 2026-11-27'), 'аудит видит цену в карантине: ' + auQ.join(', '));
  await go(Au, 'sync', { cabSeg: 'review' });
  ok(await until(Au, () => /Солянка сборная/.test((document.querySelector('#syPend') || {}).textContent || '')), 'аудит видит очередь согласования');
  const pendT = await T(Au, '#syPend');
  ok(/Солянка сборная/.test(pendT) && /не утверждено/.test(pendT), 'черновая ТТК с меткой «не утверждено»: ' + pendT.slice(0, 120));
  await Au.click('#syPend [data-act="auDraft"]'); await Au.waitForSelector('#ttkView');
  const tvT = await T(Au, '#ttkView .tvbar');
  ok(/Солянка сборная/.test(tvT) && /не утверждено/.test(tvT), 'черновик открывается только для просмотра: ' + tvT.slice(0, 120));
  ok(await Au.evaluate(() => !Object.values(kbzhuC1.S.recipes).some(r => r.name === 'Солянка сборная')), 'черновик не сохранён в базу устройства');
  await shot(Au, 'Аудит - черновик не утверждено.png', '#ttkViewBox');
  await Au.click('[data-tv="close"]');
  ok(/Код аудита/.test(await T(Au, '#syMine')) || /Код аудита/.test(await Au.evaluate(() => document.body.textContent)), 'у аудита «Код аудита», а не «Код шеф-повара»');
  ok(!/Код шеф-повара/.test(await Au.evaluate(() => document.querySelector('#view').textContent)), 'текста «Код шеф-повара» у аудита нет');
  for (const tab of ['menu', 'home', 'base', 'sync']) { await go(Au, tab); ok(/Только просмотр/.test(await T(Au, '#roleBar')), 'баннер «Только просмотр» у аудита: ' + tab); }
  ok(await Au.evaluate(() => document.querySelector('#tabCalc').textContent.trim()) === 'ТТК в облаке', 'вкладка у аудита называется «ТТК в облаке»');
  await go(Au, 'home'); const hm = await T(Au, '#hmRole');
  ok(/Что проверить/.test(hm) && /Цены в карантине/.test(hm) && /Непринятые карты/.test(hm) && /Выгрузить журнал/.test(hm), 'главная аудита «Что проверить»: ' + hm.slice(0, 160));
  await shot(Au, 'Аудит - главная Что проверить.png', '#view');
  // попытки изменить: карта, цена, статус, откат — без POST
  const p0 = posts.Au.length;
  await go(Au, 'menu'); ok(await Au.evaluate(() => [...document.querySelectorAll('#view [data-edit]')].every(e => e.disabled)), 'в меню у аудита все кнопки правки выключены');
  await go(Au, 'base'); ok(await Au.evaluate(() => [...document.querySelectorAll('#view [data-edit]')].every(e => e.disabled)), 'в базе сырья у аудита все кнопки правки выключены');
  const dec = await Au.evaluate(() => { const x = kbzhuQ5.rows().find(x => x.s.s === 'q'); const r = kbzhuQ5.decide(x, 'ok', 'попытка'); return { r, st: kbzhuQ5.find(x.v.id).s.s, out: kbzhuQ5.store().out.length }; });
  ok(dec.r === null && dec.st === 'q' && dec.out === 0, 'статус цены аудит не меняет: ' + JSON.stringify(dec));
  await go(Au, 'base', { bsub: 'price', pview: 'q5' });
  ok(await Au.evaluate(() => !document.querySelector('#q5View [data-act="q5Ed"]')), 'в карантине у аудита нет кнопок решения');
  await go(Au, 'base', { bsub: 'price', pview: 'jr' });
  ok(await Au.evaluate(() => !document.querySelector('#q5Jr [data-act="q5PvRb"]')), 'в журнале у аудита нет «Откатить»');
  const sendTry = await Au.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-act', 'newRecipe'); b.setAttribute('data-edit', ''); document.querySelector('#view').appendChild(b); b.click(); return document.querySelector('#toast') ? document.querySelector('#toast').textContent : ''; });
  ok(/Только просмотр/.test(sendTry), 'нажатие правки у аудита — сообщение «только просмотр»: ' + sendTry.slice(0, 90));
  ok(posts.Au.length === p0, 'попытки изменений: POST не было (' + (posts.Au.length - p0) + ')');

  // ---------- 2. шеф: только утверждённое ----------
  const Ch = await device('Ch'); await login(Ch, 'Шеф', 'view-3456');
  await sleep(1500);
  ok(await Ch.evaluate(() => kbzhuQ5.rows().length === 0 && Object.keys(kbzhuC1.S.cfg).filter(k => /^ph_/.test(k)).length === 0), 'шеф не получает историю цен и карантин');
  ok(await Ch.evaluate(() => !(kbzhuC1.S.sy.pend || []).length), 'шеф не получает очередь согласования (черновики)');
  ok(await Ch.evaluate(() => document.querySelector('#tabPx').hidden && document.querySelector('#tabRev').hidden && document.querySelector('#tabCalc').textContent.trim() === 'ТТК в облаке'), 'у шефа нет «Цен и динамики» и ревизий; вкладка «ТТК в облаке»');
  await go(Ch, 'sync'); ok(!(await Ch.$('#syPend')), 'в кабинете шефа нет «На проверке»');

  // ---------- 3. тер. управляющий: история цен только для чтения, ТТК закрыты ----------
  const Fi = await device('Fi'); await login(Fi, 'Финансов Ф.Ф.', 'fin-9012');
  ok(await until(Fi, () => kbzhuQ5.rows().length > 0), 'тер. управляющий видит историю цен и карантин');
  await go(Fi, 'base', { pview: 'q5' }); await sleep(200);
  ok(await Fi.evaluate(() => !!document.querySelector('#q5View') && !document.querySelector('#q5View [data-act="q5Ed"]')), '«Цены и динамика» у тер. управляющего — только просмотр (нет кнопок решения)');
  ok(await Fi.evaluate(() => document.querySelector('#tabCalc').hidden), 'ТТК тер. управляющему закрыты');
  await shot(Fi, 'Тер управляющий - Цены и динамика только просмотр.png', '#view');

  // ---------- 4. редактор: плашка ----------
  const Ed = await device('Ed'); await login(Ed, 'Иван', 'ed-1234');
  for (const tab of ['menu', 'base']) { await go(Ed, tab); ok(/Изменения уйдут технологу/.test(await T(Ed, '#roleBar')), 'плашка редактора: ' + tab); }
  await shot(Ed, 'Редактор - плашка.png', '#roleBar');

  // ---------- 4б. технолог: у общих кодов — регионы и «видит N карт» ----------
  await go(Tp, 'sync', { cabSeg: 'admin' }); await Tp.click('#syUsr summary');
  ok(await until(Tp, () => document.querySelectorAll('.usSees').length > 0, null, 20000), 'у общих кодов есть проверка «видит N карт»');
  const sees = await Tp.evaluate(() => [...document.querySelectorAll('.usSees')].map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  ok(sees.some(t => /Видит карт: 1 из 1/.test(t)), 'код с регионом main видит 1 карту из 1: ' + sees.join(' | '));
  const chk = await Tp.$('.usrg input[data-act="usRgChk"][data-rid="main"]');
  if (chk) { await chk.click(); await sleep(200); const t0 = await chk.evaluate(e => { const f = e.closest('fieldset'); return f && f.nextElementSibling ? f.nextElementSibling.textContent : ''; }).catch(() => '');
    const t1 = t0 || await Tp.evaluate(() => [...document.querySelectorAll('.usrg .usSees')].map(e => e.textContent).join(' | '));
    ok(/Видит карт: 0 из 1/.test(t1), 'снятый регион — сразу «видит 0 карт» (до сохранения): ' + t1.slice(0, 120)); }
  await shot(Tp, 'Технолог - регионы общего кода видит N карт.png', '#view');

  // ---------- 5. обсуждение к блюду: аудит → технолог (без ручной синхронизации) ----------
  const borsch = await rid(Au, 'Борщ сибирский');
  await go(Au, 'menu');
  await Au.click(`.mrow[data-rid="${borsch}"] .cmico`); await Au.waitForSelector('#cmPanel #cmTxt');
  await Au.fill('#cmTxt', 'Почему соус 373,94 ₽/кг? Прикладываю накладную. @технолог');
  await Au.check('#cmNeed');
  const [fc] = await Promise.all([Au.waitForEvent('filechooser'), Au.click('#cmPanel [data-cm="attach"]')]);
  await fc.setFiles({ name: 'накладная.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0xff, 0xd9]) });
  await until(Au, () => /накладная/.test(document.querySelector('#cmComp').textContent));
  await Au.click('#cmPanel [data-cm="send"]');
  const pendNow = await T(Au, '#cmPanel');
  ok(/ожидает отправки/.test(pendNow) || /нужен ответ/.test(pendNow), 'после отправки комментарий сразу виден в ветке');
  ok(await until(Au, () => kbzhuCm.db().out.length === 0 && kbzhuCm.db().ev.length >= 1), 'комментарий сохранён в общей базе');
  ok(await until(Au, () => Object.values(kbzhuCm.db().att).some(a => a.st === 'ok')), 'фото догрузилось после текста');
  // технолог: значок у блюда и «Требуют ответа» — без нажатия «Синхронизировать»
  const tBorsch = await rid(Tp, 'Борщ сибирский');
  await go(Tp, 'menu');
  ok(await until(Tp, id => { const b = document.querySelector(`.mrow[data-rid="${id}"] .cmico`); return b && /нужен ответ/.test(b.textContent); }, tBorsch, 25000), 'технолог на другом устройстве видит «💬 1 · нужен ответ» у блюда без ручной синхронизации');
  const tb = await T(Tp, '#roleBar');
  ok(/Требуют ответа · 1/.test(tb) && /Мои упоминания · 1/.test(tb), 'у технолога «Требуют ответа · 1» и «Мои упоминания · 1» (@технолог): ' + tb);
  await Tp.click(`.mrow[data-rid="${tBorsch}"] .cmico`); await Tp.waitForSelector('#cmPanel .cmth');
  const tp1 = await T(Tp, '#cmPanel');
  ok(/Аудит/.test(tp1) && /Почему соус 373,94/.test(tp1) && /фото: накладная/.test(tp1) && /нужен ответ/.test(tp1), 'технолог видит вопрос, автора, фото: ' + tp1.slice(0, 200));
  await shot(Tp, 'Технолог - вопрос аудита (компьютер).png');
  await Tp.click('#cmPanel [data-cm="reply"]'); await Tp.fill('#cmTxt', 'Сверил накладную, цена верная.'); await Tp.click('#cmPanel [data-cm="send"]');
  await until(Tp, () => kbzhuCm.db().out.length === 0);
  await Tp.click('#cmPanel [data-cm="close"]');
  ok(await until(Tp, () => kbzhuCm.db().out.length === 0 && kbzhuCm.threads().list[0].st === 'done'), 'технолог ответил и закрыл: «решено»');
  // аудит видит «решено» сам (опрос), ставит «Проверено»
  ok(await until(Au, () => kbzhuCm.threads().list.some(t => t.obj === 'rec:r-111' && t.st === 'done'), null, 25000), 'аудит видит «решено» без ручной синхронизации');
  await Au.evaluate(() => { const c = kbzhuCm.state(); c.open = false; }); await go(Au, 'menu');
  await Au.click(`.mrow[data-rid="${borsch}"] .cmico`); await Au.waitForSelector('#cmPanel [data-cm="chk"]');
  await Au.click('#cmPanel [data-cm="chk"]');
  ok(await until(Au, () => kbzhuCm.db().out.length === 0 && kbzhuCm.threads().list.find(t => t.obj === 'rec:r-111').st === 'chk'), 'аудит поставил «Проверено»');
  ok(await until(Tp, () => kbzhuCm.threads().list.find(t => t.obj === 'rec:r-111').st === 'chk', null, 25000), 'технолог видит «проверено»');
  await shot(Au, 'Аудит - ветка решено и проверено (компьютер).png');
  // два устройства: одна и та же ветка
  const thA = await Au.evaluate(() => kbzhuCm.threads().list.find(t => t.obj === 'rec:r-111').msgs.map(m => m.t + '|' + m.by + '|' + m.dev).join(';'));
  const thT = await Tp.evaluate(() => kbzhuCm.threads().list.find(t => t.obj === 'rec:r-111').msgs.map(m => m.t + '|' + m.by + '|' + m.dev).join(';'));
  ok(thA === thT, 'ветка на двух устройствах одинаковая: ' + thA);
  await shot(Tp, 'Два устройства - технолог.png'); await shot(Au, 'Два устройства - аудит.png');

  // ---------- 6. к строке цены и к черновику ----------
  await go(Au, 'base', { bsub: 'price', pview: 'q5' }); await Au.evaluate(() => { kbzhuCm.state().open = false; kbzhuC1.render(); });
  await Au.click('#q5View [data-act="q5Rows"]');      /* v107: построчная таблица — по «Показать все строки» */
  await Au.click('#q5View tr.q5row .cmico'); await Au.waitForSelector('#cmTxt');
  await Au.click('#cmPanel [data-cm="type"][data-k="n"]'); await Au.fill('#cmTxt', 'Цена за кг или за грамм? Проверьте единицу.'); await Au.click('#cmPanel [data-cm="send"]');
  await go(Au, 'sync', { cabSeg: 'review' }); await Au.evaluate(() => { kbzhuCm.state().open = false; kbzhuC1.render(); });
  await Au.click('#syPend .cmico'); await Au.waitForSelector('#cmTxt');
  await Au.click('#cmPanel [data-cm="type"][data-k="n"]'); await Au.fill('#cmTxt', 'В черновике нет органолептики.'); await Au.click('#cmPanel [data-cm="send"]');
  ok(await until(Au, () => kbzhuCm.db().out.length === 0 && kbzhuCm.threads().list.length === 3), 'аудит оставил замечания к строке цены и к черновику');
  ok(await until(Ch, () => kbzhuCm.threads().list.length === 1, null, 25000) && await Ch.evaluate(() => kbzhuCm.threads().list[0].obj === 'rec:r-111'), 'шеф видит обсуждение утверждённой карты, а к черновику и к цене — нет');
  ok(await until(Fi, () => kbzhuCm.threads().list.length === 2, null, 25000) && await Fi.evaluate(() => !kbzhuCm.threads().list.some(t => /^pend:/.test(t.obj))), 'тер. управляющий видит обсуждение цены, черновика — нет');
  // журнал: автор, роль, время, устройство, объект, было/стало
  await Au.evaluate(() => { kbzhuCm.state().open = false; }); await go(Au, 'base', { bsub: 'price', pview: 'jr' });
  const csv = await Au.evaluate(() => kbzhuQ5.csv());
  const cl = csv.split('\n').find(l => /Технолог;Технолог;/.test(l) && /обсуждение/.test(l) && /Закрыто: решено/.test(l)) || '';
  ok(/нужен ответ;решено/.test(cl) || /открыто;решено|нужен ответ;решено/.test(cl), 'журнал: закрытие с автором, ролью, устройством, было → стало: ' + cl.slice(0, 220));
  ok(/^Когда;Кто;Роль;Устройство;Тип;Объект/.test(csv.replace(/^﻿/, '')), 'в журнале есть столбцы «Роль» и «Устройство»');
  await shot(Au, 'Журнал с обсуждениями.png', '#q5Jr');

  // ---------- 7. без сети: «ожидает отправки», после — одна запись ----------
  gs.setMode('down');
  await go(Au, 'menu'); await Au.click(`.mrow[data-rid="${borsch}"] .cmico`); await Au.waitForSelector('#cmPanel [data-cm="reply"]');
  await Au.click('#cmPanel [data-cm="reply"]'); await Au.fill('#cmTxt', 'Спасибо, вопрос снят с контроля.'); await Au.click('#cmPanel [data-cm="send"]');
  await sleep(2500);
  const offT = await T(Au, '#cmPanel');
  ok(/ожидает отправки/.test(offT) && await Au.evaluate(() => kbzhuCm.db().out.length === 1), 'без сети комментарий «ожидает отправки»');
  ok(/ожидает отправки: 1/.test(await T(Au, '#roleBar')), 'в шапке: «ожидает отправки: 1»');
  await shot(Au, 'Очередь - ожидает отправки.png');
  ok(await Tp.evaluate(() => kbzhuCm.threads().list.find(t => t.obj === 'rec:r-111').msgs.length === 4), 'другие пока не видят неотправленный комментарий');
  gs.setMode('ok');
  ok(await until(Au, () => kbzhuCm.db().out.length === 0, null, 25000), 'после сети отправлено само');
  ok(await until(Tp, () => kbzhuCm.threads().list.find(t => t.obj === 'rec:r-111').msgs.length === 5, null, 25000), 'технолог видит его');
  const offRows = gs.gas.rows('Обсуждения').filter(r => /Спасибо, вопрос снят/.test(r[13])).length;
  ok(offRows === 1, 'в общей базе одна запись (без дублей): ' + offRows);

  // ---------- 8. конфликт: два ответа одновременно ----------
  gs.setMode('down');
  await go(Tp, 'menu'); await Tp.evaluate(() => { kbzhuCm.state().open = false; kbzhuC1.render(); });
  const eBorsch = await rid(Ed, 'Борщ сибирский');
  await Tp.click(`.mrow[data-rid="${tBorsch}"] .cmico`); await Tp.click('#cmPanel [data-cm="reply"]'); await Tp.fill('#cmTxt', 'Ответ технолога (офлайн).'); await Tp.click('#cmPanel [data-cm="send"]');
  await go(Ed, 'menu'); await until(Ed, () => kbzhuCm.threads().list.length >= 1, null, 5000);
  await Ed.click(`.mrow[data-rid="${eBorsch}"] .cmico`); await Ed.click('#cmPanel [data-cm="reply"]'); await Ed.fill('#cmTxt', 'Ответ редактора (офлайн).'); await Ed.click('#cmPanel [data-cm="send"]');
  await sleep(1500); gs.setMode('ok');
  ok(await until(Tp, () => kbzhuCm.db().out.length === 0, null, 25000) && await until(Ed, () => kbzhuCm.db().out.length === 0, null, 25000), 'оба ответа отправлены');
  const cf = n => n.evaluate(() => { const t = kbzhuCm.threads().list.find(t => t.obj === 'rec:r-111'); return { n: t.msgs.length, sim: t.msgs.filter(m => m.sim).map(m => m.by), conf: t.conf }; });
  ok(await until(Au, () => kbzhuCm.threads().list.find(t => t.obj === 'rec:r-111').msgs.length === 7, null, 25000), 'аудит видит оба ответа');
  const c1 = await cf(Au), c2 = await cf(Tp);
  ok(c1.conf && c1.sim.length === 2 && c2.conf, 'одновременные ответы сохранены оба, отмечены: ' + JSON.stringify(c1));
  await Au.evaluate(() => { kbzhuCm.state().open = false; }); await go(Au, 'menu'); await Au.click(`.mrow[data-rid="${borsch}"] .cmico`);
  ok(/написано одновременно/.test(await T(Au, '#cmPanel')), 'в ветке видно: «написано одновременно с другим ответом — сохранены оба»');

  // ---------- 9. телефон: шторка снизу, таблица видна ----------
  const M = await device('M', 390, 800); await login(M, 'Аудит телефон', 'aud-7788');
  await go(M, 'menu'); const mb = await rid(M, 'Борщ сибирский');
  await until(M, () => kbzhuCm.threads().list.length >= 1, null, 20000);
  await M.click(`.mrow[data-rid="${mb}"] .cmico`); await M.waitForSelector('#cmPanel .cmth');
  const geo = await M.evaluate(() => { const p = document.querySelector('#cmPanel').getBoundingClientRect(), v = document.querySelector('#view').getBoundingClientRect(); return { top: p.top, h: p.height, w: p.width, vh: innerHeight, pad: parseFloat(getComputedStyle(document.body).paddingBottom), viewTop: v.top }; });
  ok(geo.w >= 380 && geo.top > geo.vh * 0.2 && geo.pad >= geo.h - 2 && geo.viewTop < geo.top, 'телефон: шторка снизу (' + Math.round(geo.top) + ' из ' + geo.vh + ' px), страница над ней не перекрыта и прокручивается до конца');
  await shot(M, 'Телефон - шторка обсуждения.png');

  // ---------- 10. бизнес-данные не изменились; POST аудита — только обсуждения ----------
  ok(JSON.stringify(gs.gas.rows('Общая база')) === pubBefore, 'общая база (карты, сырьё, цены) не изменилась');
  ok(JSON.stringify(gs.gas.rows('Предложения')) === pendBefore, 'черновики не изменились');
  ok(gs.gas.rows('Решения по ценам').length === 0, 'решений по ценам не было');
  const auOps = [...new Set(posts.Au.concat(posts.M))];
  ok(auOps.every(o => o === 'auth' || o === 'cmput' || o === 'cmfile'), 'POST аудита — только вход и обсуждения: ' + auOps.join(', '));
  ok(gs.gas.rows('Вложения обсуждений').length === 1, 'вложение в общей базе одно');
  console.log('записей на листе «Обсуждения» тестовой базы: ' + gs.gas.rows('Обсуждения').length);
  ok(!errs.length, 'ошибок страницы нет' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await browser.close(); gs.close();
  console.log(fail ? 'PWCM FAIL ' + fail : 'PWCM OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('PWCM FAIL', e && e.stack || e); process.exit(1); });
