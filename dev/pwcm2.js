/* v103.1: обсуждения для всех ролей и понятные точки входа (ТЕСТОВАЯ база, настоящий Code.gs 33.1 на имитации Apps Script).
   Проверяется: пункт «Обсуждения · N» в меню у каждой роли (и при нуле), у гостя и без кода — нет; «Обсудить» у блюда, у строки цены, у черновика —
   только там, где объект виден роли; пустая панель «Здесь пока нет обсуждений» + «Написать»; подсказка при первом входе; подсказка «Комментарии не меняют данные»;
   аудит комментирует черновик (шеф не видит), «Оставить замечание» на главной; финансы — цену, но не черновик и не ТТК; редактор закрывает своё после ответа,
   автор снимает свой вопрос; фильтры списка; «Отправлено» / «Ожидает отправки»; два устройства; телефон 390 px; журнал; бизнес-данные не изменены. */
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
  ok(post({ op: 'publish', code: A, by: 'Технолог', items: [{ kind: 'ing', sid: 'i-aaa', name: 'Свёкла', json: ing('Свёкла', { price: 60, priceUnit: 'kg', packG: 1000 }) }, { kind: 'rec', sid: 'r-111', name: 'Борщ сибирский', json: rec('Борщ сибирский', { sell: { main: 180 }, reg: 'main' }) }, { kind: 'rec', sid: 'r-333', name: 'Щи суточные', json: rec('Щи суточные', { sell: { main: 150 }, reg: 'main', ttk: { num: '383' } }) }] }).ok, 'тестовая база: утверждённые ТТК «Борщ сибирский», «Щи суточные»');
  ok(post({ op: 'propose', code: 'ed-1234', by: 'Иван', note: 'новая карта', items: [{ kind: 'rec', sid: 'r-222', name: 'Солянка сборная', baseRev: 0, json: rec('Солянка сборная', { ttk: { num: '401' } }) }] }).ok, 'тестовая база: черновая ТТК «Солянка сборная» на проверке');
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
  const T = (p, s) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\u00ad/g, '').replace(/[   ]/g, ' ').replace(/\s+/g, ' ').trim() : ''; }, s);
  const go = (p, tab, extra) => p.evaluate(([tab, extra]) => { const S = kbzhuC1.S; S.tab = tab; Object.assign(S, extra || {}); kbzhuC1.render(); }, [tab, extra]);
  const rid = (p, nm) => p.evaluate(nm => Object.keys(kbzhuC1.S.recipes).find(id => kbzhuC1.S.recipes[id].name === nm) || '', nm);
  const until = async (p, fn, arg, ms) => { try { await p.waitForFunction(fn, arg, { timeout: ms || 20000, polling: 300 }); return true; } catch (e) { return false; } };
  const closeP = p => p.evaluate(() => { kbzhuCm.state().open = false; kbzhuC1.render(); const x = document.getElementById('cmPanel'); if (x) x.remove(); document.body.classList.remove('cmopen'); });
  const vis = (p, s) => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.hidden) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1; }, s);
  const toastWait = (p, re, ms) => until(p, re => { const t = document.querySelector('#toast'); return t && new RegExp(re).test(t.textContent); }, re.source, ms || 20000);
  const shot = async (p, f, sel) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true });
    for (let i = 0; i < 3; i++) { try { if (sel) { const e = await p.$(sel); if (e) await e.screenshot({ path: path.join(SHOTS, f), timeout: 5000 }); } else await p.screenshot({ path: path.join(SHOTS, f) }); return; } catch (e) { await sleep(700); } } };
  const OBJ = 'ТЕСТ Столовая № 1';

  const Tp = await device('T'); await login(Tp, 'Технолог', A);
  const sl = await Tp.evaluate(o => kbzhuFc.slug(o), OBJ);
  const NOV = { region: 'main', from: '2026-11-01', to: '2026-11-30', at: Date.UTC(2026, 11, 1, 9), file: 'ТЕСТ Закупки 11.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: ['ООО Соусы'], it: [{ ing: 'i_sauce', nm: 'Соус Сырный', pr: 373.94, pv: 9.37, ln: [['2026-11-27', 0, 373.94, 5]] }] };
  ok(post({ op: 'phput', code: A, by: 'Технолог', id: 'ph_main_20261101_20261130_' + sl, rec: NOV }).ok, 'тестовая база: загрузка цен 11.2026 (соус в карантине)');
  const CMSH = { 'Обсуждения': 1, 'Вложения обсуждений': 1, 'Журнал': 1 };
  const snap = () => { const o = {}; gs.gas.sheetNames().filter(n => !CMSH[n]).sort().forEach(n => { o[n] = gs.gas.rows(n); }); return JSON.stringify(o); };
  let allBefore = '', tPost0 = 0; const pubBefore = JSON.stringify(gs.gas.rows('Общая база')), pendBefore = JSON.stringify(gs.gas.rows('Предложения'));
  console.log('листы тестовой базы: ' + gs.gas.sheetNames().join(', '));

  // ---------- 0. гость и пользователь без кода ----------
  const G = await device('G');
  await go(G, 'menu'); await sleep(300);
  ok(!(await vis(G, '#tabCm')) && await G.evaluate(() => !document.querySelector('.cmico') && !document.getElementById('cmPanel')), 'без кода: нет пункта «Обсуждения» и кнопок «Обсудить»');
  await G.evaluate(url => { kbzhuC1.S.sy.cfg.url = url; kbzhuC1.render(); }, gs.url); await go(G, 'home'); await sleep(300);
  ok(!(await vis(G, '#tabCm')) && await G.evaluate(() => !document.querySelector('.cmico')), 'гость (ссылка на базу без кода): нет пункта «Обсуждения» и кнопок «Обсудить»');
  ok(posts.G.every(o => o !== 'cmput' && o !== 'cmfile'), 'гость не отправлял обсуждений');

  // ---------- 1. каждая роль: пункт «Обсуждения · 0», «Обсудить» у блюда, пустая панель ----------
  const Au = await device('Au'); await login(Au, 'Аудитов А.А.', 'aud-7788');
  const Ch = await device('Ch'); await login(Ch, 'Шеф', 'view-3456');
  const Fi = await device('Fi'); await login(Fi, 'Финансов Ф.Ф.', 'fin-9012');
  const Ed = await device('Ed'); await login(Ed, 'Иван', 'ed-1234');
  await sleep(3000); allBefore = snap(); tPost0 = posts.T.length;
  console.log('снимок листов после входа всех устройств (вход технолога сам публикует цены региона — это не обсуждения): ' + [...new Set(posts.T)].join(', '));
  const R = { T: Tp, Au, Ch, Fi, Ed }, RN = { T: 'Технолог', Au: 'Аудит', Ch: 'Шеф-повар', Fi: 'Тер. управляющий (финансы)', Ed: 'Редактор' };
  for (const k of Object.keys(R)) {
    const p = R[k]; await go(p, 'menu'); await sleep(300);
    const nav = await T(p, '#tabCm .cmnavt');
    ok(await vis(p, '#tabCm') && /^Обсуждения · 0$/.test(nav), RN[k] + ': пункт меню виден при нуле: «' + nav + '»');
    const b = await rid(p, 'Борщ сибирский');
    const lbl = await T(p, `.mrow[data-rid="${b}"] .cmico`);
    ok(lbl === 'Обсудить', RN[k] + ': у блюда в меню кнопка «Обсудить»: «' + lbl + '»');
    const tip = await p.evaluate(id => (document.querySelector(`.mrow[data-rid="${id}"] .cmico`) || {}).title || '', b);
    ok(/Комментарии не меняют данные/.test(tip), RN[k] + ': подсказка у кнопки: «' + tip + '»');
    const h = await T(p, '#cmHint');
    ok(k === 'T' ? /Обсуждения/.test(h) : /здесь можно задать вопрос технологу/.test(h), RN[k] + ': подсказка при первом входе: «' + h.slice(0, 90) + '»');
    if (k === 'Ch') await shot(p, 'Шеф - меню, Обсуждения 0 и Обсудить.png');
    await p.click(`.mrow[data-rid="${b}"] .cmico`); await p.waitForSelector('#cmPanel');
    const em = await T(p, '#cmEmpty');
    ok(/Здесь пока нет обсуждений/.test(em) && !!(await p.$('#cmEmpty [data-cm="write"]')), RN[k] + ': пустая панель «Здесь пока нет обсуждений» + «Написать»');
    if (k === 'Au') await shot(p, 'Пустое состояние - Здесь пока нет обсуждений.png');
    await p.click('#cmEmpty [data-cm="write"]');
    ok(await p.evaluate(() => document.activeElement && document.activeElement.id === 'cmTxt'), RN[k] + ': «Написать» ставит курсор в поле сообщения');
    await closeP(p);
  }
  // подсказка «Понятно» запоминается
  await Ch.click('#cmHint [data-cm="hint-ok"]'); await go(Ch, 'home'); await go(Ch, 'menu');
  ok(!(await Ch.$('#cmHint')), 'подсказка первого входа после «Понятно» больше не показывается');
  // список при нуле
  await Ed.click('#tabCm'); await Ed.waitForSelector('#cmPanel .cmflt');
  ok(/Здесь пока нет обсуждений/.test(await T(Ed, '#cmPanel')), 'общий список при нуле: «Здесь пока нет обсуждений»');
  await closeP(Ed);

  // ---------- 2. аудит: черновик, строка цены, журнал, «Оставить замечание» ----------
  await go(Au, 'sync', { cabSeg: 'review' });
  ok(await until(Au, () => /Солянка сборная/.test((document.querySelector('#syPend') || {}).textContent || '')), 'аудит видит черновик на проверке');
  ok((await T(Au, '#syPend .cmico')) === 'Обсудить', 'у черновика у аудита «Обсудить»');
  await Au.click('#syPend .cmico'); await Au.waitForSelector('#cmTxt');
  await Au.click('#cmPanel [data-cm="type"][data-k="n"]'); await Au.fill('#cmTxt', 'В черновике нет органолептики.'); await Au.click('#cmPanel [data-cm="send"]');
  ok(await toastWait(Au, /^Отправлено/), 'после отправки — «Отправлено»');
  ok(await until(Au, () => kbzhuCm.db().out.length === 0 && kbzhuCm.threads().list.some(t => /^pend:/.test(t.obj))), 'замечание к черновику в общей базе');
  await closeP(Au);
  await go(Au, 'base', { bsub: 'price', pview: 'q5' }); await Au.waitForSelector('#q5View [data-act="q5Rows"]'); await Au.click('#q5View [data-act="q5Rows"]');      /* v107 */
  ok(await until(Au, () => !!document.querySelector('#q5View tr.q5row .cmico.row')), 'в строке карантина у аудита отдельная иконка обсуждения');
  await go(Au, 'base', { bsub: 'price', pview: 'jr' });
  ok(await until(Au, () => !!document.querySelector('#q5Jr .cmico.row')), 'в журнале у аудита та же иконка');
  await go(Au, 'home');
  ok(/Оставить замечание/.test(await T(Au, '#hmRole')), 'у аудита в «Что проверить» есть «Оставить замечание»');
  await Au.click('#auGenBtn'); await Au.waitForSelector('#cmTxt');
  ok(/Общие замечания/.test(await T(Au, '#cmPanel')), 'панель общего замечания по региону');
  await Au.fill('#cmTxt', 'Общее: проверить сроки годности соусов.'); await Au.click('#cmPanel [data-cm="send"]');
  ok(await until(Au, () => kbzhuCm.db().out.length === 0 && kbzhuCm.threads().list.some(t => /^gen:/.test(t.obj))), 'общее замечание аудита сохранено');
  await shot(Au, 'Аудит - главная, Оставить замечание.png');
  await closeP(Au);

  // ---------- 3. шеф: черновика и цен не видит ----------
  await sleep(4000);
  ok(await Ch.evaluate(() => kbzhuCm.threads().list.length === 0), 'шеф не видит замечаний к черновику и общих по ценам');
  ok(await Ch.evaluate(() => !kbzhuCm.post('n', { key: 'pend:x:r-222', vis: 'draft', reg: 'main', lbl: 'x' }, null, 'тест', false, [])), 'шеф не может написать к черновику (устройство)');
  await go(Ch, 'sync'); ok(!(await Ch.$('#syPend')), 'у шефа нет черновиков — и кнопки к ним');

  // ---------- 4. финансы: цена — да, черновик и ТТК — нет ----------
  ok(await until(Fi, () => kbzhuCm.threads().list.length === 1 && /^gen:/.test(kbzhuCm.threads().list[0].obj), null, 25000), 'финансы видят общее замечание по ценам, черновик — нет');
  await go(Fi, 'base', { pview: 'q5' }); await Fi.waitForSelector('#q5View [data-act="q5Rows"]'); await Fi.click('#q5View [data-act="q5Rows"]');      /* v107 */
  ok(await until(Fi, () => !!document.querySelector('#q5View tr.q5row .cmico.row')), 'у финансов в строке цены есть иконка обсуждения');
  await Fi.click('#q5View tr.q5row .cmico'); await Fi.waitForSelector('#cmTxt');
  await Fi.fill('#cmTxt', 'Соус по 373,94 — это кг? Уточните у поставщика.'); await Fi.check('#cmNeed'); await Fi.click('#cmPanel [data-cm="send"]');
  ok(await until(Fi, () => kbzhuCm.db().out.length === 0 && kbzhuCm.threads().list.some(t => /^row:/.test(t.obj))), 'финансы прокомментировали цену');
  await shot(Fi, 'Финансы - вопрос к строке цены.png');
  ok(await Fi.evaluate(() => !kbzhuCm.post('q', { key: 'pend:x:r-222', vis: 'draft', reg: 'main', lbl: 'x' }, null, 'тест', false, [])), 'финансы не могут написать к черновику (устройство)');
  const fiSrv = post({ op: 'cmput', code: 'fin-9012', by: 'Финансов Ф.Ф.', ev: [{ id: 'cfin-draft-1', t: 'q', obj: 'pend:x:r-222', vis: 'draft', reg: 'main', dev: 'тест', d: { txt: 'к черновику', att: [], men: [], need: 0 } }] });
  ok(!(fiSrv.acc || []).includes('cfin-draft-1'), 'финансы → черновик: общая база не приняла: ' + JSON.stringify(fiSrv).slice(0, 160));
  ok(await Fi.evaluate(() => document.querySelector('#tabCalc').hidden && !document.querySelector('#ttkView')), 'ТТК финансам закрыты — комментировать ТТК негде');
  const fiCloseBtn = await Fi.evaluate(() => !!document.querySelector('#cmPanel [data-cm="close"]'));
  ok(!fiCloseBtn, 'финансы не закрывают замечания (кнопки нет)');
  await closeP(Fi);

  // ---------- 5. технолог: отвечает и закрывает; редактор закрывает своё после ответа; автор снимает вопрос ----------
  const eB = await rid(Ed, 'Борщ сибирский'), eS = await rid(Ed, 'Щи суточные');
  await go(Ed, 'menu'); await Ed.click(`.mrow[data-rid="${eB}"] .cmico`); await Ed.waitForSelector('#cmTxt');
  await Ed.fill('#cmTxt', 'Можно заменить свёклу на маринованную?'); await Ed.check('#cmNeed'); await Ed.click('#cmPanel [data-cm="send"]');
  ok(await until(Ed, () => kbzhuCm.db().out.length === 0 && kbzhuCm.threads().list.some(t => t.obj === 'rec:r-111')), 'редактор задал вопрос по «Борщ сибирский»');
  ok(!(await Ed.$('#cmPanel [data-cm="close"]')) && !!(await Ed.$('#cmPanel [data-cm="wd"]')), 'до ответа: у автора «Снять вопрос», «Закрыть» нет');
  await closeP(Ed);
  await Ed.click(`.mrow[data-rid="${eS}"] .cmico`); await Ed.waitForSelector('#cmTxt');
  await Ed.fill('#cmTxt', 'Вопрос по выходу щей — уже не актуально.'); await Ed.click('#cmPanel [data-cm="send"]');
  ok(await until(Ed, () => kbzhuCm.db().out.length === 0 && kbzhuCm.threads().list.some(t => t.obj === 'rec:r-333')), 'редактор задал второй вопрос');
  await Ed.click('#cmPanel [data-cm="wd"]');
  ok(await until(Ed, () => kbzhuCm.db().out.length === 0 && kbzhuCm.threads().list.find(t => t.obj === 'rec:r-333').st === 'wd'), 'автор снял свой открытый вопрос');
  await closeP(Ed);
  // технолог: список, фильтры, ответ
  await go(Tp, 'menu');
  ok(await until(Tp, () => /Обсуждения · [1-9]/.test(document.querySelector('#tabCm .cmnavt').textContent.replace(/\u00ad/g, '')), null, 25000), 'у технолога счётчик в меню вырос: ' + await T(Tp, '#tabCm .cmnavt') + ', новых: ' + await T(Tp, '#tabCm .cmbadge'));
  await Tp.click('#tabCm'); await Tp.waitForSelector('#cmPanel .cmflt');
  const cnt = async f => { if (f) await Tp.click(`#cmPanel .cmflt [data-cml="${f}"]`); await sleep(200); return Tp.evaluate(() => document.querySelectorAll('#cmPanel .cmrow').length); };
  const nAll = await cnt('all'), nNeed = await cnt('need'), nAud = await cnt('audit'), nMine = await cnt('mine');
  await Tp.click('#cmPanel .cmflt [data-cml="all"]'); await Tp.selectOption('#cmOt', 'row'); await sleep(200); const nRow = await Tp.evaluate(() => document.querySelectorAll('#cmPanel .cmrow').length);
  await Tp.selectOption('#cmOt', ''); await sleep(100);
  ok(nAll === 5 && nNeed === 4 && nAud === 2 && nMine === 0 && nRow === 1, 'фильтры списка: все ' + nAll + ', требуют ответа ' + nNeed + ', аудит ' + nAud + ', мои ' + nMine + ', цены и приходы ' + nRow);
  await Tp.click('#cmPanel .cmflt [data-cml="all"]');
  await shot(Tp, 'Технолог - Обсуждения, список с фильтрами.png');
  await closeP(Tp);
  const tB = await rid(Tp, 'Борщ сибирский');
  await go(Tp, 'menu');
  ok(/Обсуждения · 1/.test(await T(Tp, `.mrow[data-rid="${tB}"] .cmico`)), 'у блюда с сообщением — «Обсуждения · 1»');
  await Tp.click(`.mrow[data-rid="${tB}"] .cmico`); await Tp.waitForSelector('#cmPanel [data-cm="reply"]');
  await Tp.click('#cmPanel [data-cm="reply"]'); await Tp.fill('#cmTxt', 'Нет, только свежая — по ТТК.'); await Tp.click('#cmPanel [data-cm="send"]');
  ok(await until(Tp, () => kbzhuCm.db().out.length === 0), 'технолог ответил');
  await closeP(Tp);
  // редактор после ответа закрывает своё
  await go(Ed, 'menu');
  ok(await until(Ed, () => kbzhuCm.threads().list.find(t => t.obj === 'rec:r-111').ans, null, 25000), 'редактор видит ответ без ручной синхронизации');
  await Ed.click(`.mrow[data-rid="${eB}"] .cmico`); await Ed.waitForSelector('#cmPanel [data-cm="close"]');
  ok(!(await Ed.$('#cmPanel [data-cm="wd"]')), 'после ответа «Снять вопрос» нет, есть «Закрыть замечание»');
  await Ed.click('#cmPanel [data-cm="close"]');
  ok(await toastWait(Ed, /Замечание закрыто/), 'после закрытия — «Замечание закрыто: «решено»»');
  ok(await until(Ed, () => kbzhuCm.db().out.length === 0 && kbzhuCm.threads().list.find(t => t.obj === 'rec:r-111').st === 'done'), 'редактор закрыл своё замечание после ответа');
  await shot(Ed, 'Редактор - закрыл своё после ответа.png');
  ok(await until(Tp, () => kbzhuCm.threads().list.find(t => t.obj === 'rec:r-111').st === 'done', null, 25000), 'второе устройство (технолог) видит «решено»');
  await closeP(Ed);
  // редактор не закрывает чужое
  await go(Ed, 'sync', { cabSeg: 'review' });
  if (await Ed.$('#syPend .cmico')) { await Ed.click('#syPend .cmico'); await Ed.waitForSelector('#cmPanel'); ok(!(await Ed.$('#cmPanel [data-cm="close"]')), 'редактор не закрывает замечание аудита (кнопки нет)'); await closeP(Ed); }
  else ok(false, 'редактор: у черновика нет кнопки обсуждения');
  // технолог закрывает замечание аудита
  await go(Tp, 'sync', { cabSeg: 'review' });
  ok(await until(Tp, () => !!document.querySelector('#syPend .cmico.has')), 'у технолога у черновика «Обсуждения · 1»');
  await Tp.click('#syPend .cmico'); await Tp.waitForSelector('#cmPanel [data-cm="reply"]');
  await Tp.click('#cmPanel [data-cm="reply"]'); await Tp.fill('#cmTxt', 'Добавлю органолептику до утверждения.'); await Tp.click('#cmPanel [data-cm="send"]');
  await until(Tp, () => kbzhuCm.db().out.length === 0); await Tp.click('#cmPanel [data-cm="close"]');
  ok(await until(Tp, () => kbzhuCm.db().out.length === 0 && kbzhuCm.threads().list.find(t => /^pend:/.test(t.obj)).st === 'done'), 'технолог ответил аудиту и закрыл');
  await closeP(Tp);
  // аудит: «Проверено», закрыть не может
  await go(Au, 'sync', { cabSeg: 'review' });
  ok(await until(Au, () => kbzhuCm.threads().list.find(t => /^pend:/.test(t.obj)).st === 'done', null, 25000), 'аудит видит «решено»');
  await Au.click('#syPend .cmico'); await Au.waitForSelector('#cmPanel [data-cm="chk"]');
  ok(!(await Au.$('#cmPanel [data-cm="close"]')), 'аудит не закрывает (кнопки нет)');
  await Au.click('#cmPanel [data-cm="chk"]');
  ok(await until(Au, () => kbzhuCm.db().out.length === 0 && kbzhuCm.threads().list.find(t => /^pend:/.test(t.obj)).st === 'chk'), 'аудит поставил «Проверено»');
  await closeP(Au);

  // ---------- 6. без сети: «Ожидает отправки», потом одна запись ----------
  gs.setMode('down');
  await go(Ch, 'menu'); const cB = await rid(Ch, 'Борщ сибирский');
  await Ch.click(`.mrow[data-rid="${cB}"] .cmico`); await Ch.waitForSelector('#cmPanel [data-cm="reply"]');
  await Ch.click('#cmPanel [data-cm="reply"]'); await Ch.fill('#cmTxt', 'Шеф: свёклу берём свежую, принято.'); await Ch.click('#cmPanel [data-cm="send"]');
  ok(await toastWait(Ch, /Ожидает отправки/, 25000), 'без сети — «Ожидает отправки»: ' + await T(Ch, '#toast'));
  ok(/ожидает отправки/.test(await T(Ch, '#cmPanel')), 'в ветке сообщение помечено «ожидает отправки»');
  await shot(Ch, 'Очередь - шеф без сети.png');
  gs.setMode('ok');
  ok(await until(Ch, () => kbzhuCm.db().out.length === 0, null, 25000), 'после сети отправлено само');
  ok(await until(Tp, () => kbzhuCm.threads().list.find(t => t.obj === 'rec:r-111').msgs.some(m => /Шеф: свёклу/.test(m.d.txt)), null, 25000), 'технолог видит ответ шефа');
  ok(gs.gas.rows('Обсуждения').filter(r => /Шеф: свёклу/.test(r[13])).length === 1, 'в общей базе одна запись (без дублей)');
  await closeP(Ch);

  // ---------- 7. телефон 390 px ----------
  const M = await device('M', 390, 800); await login(M, 'Шеф телефон', 'view-3456');
  await go(M, 'menu'); await until(M, () => kbzhuCm.threads().list.length >= 2, null, 25000);
  ok(await vis(M, '#tabCm'), 'телефон: пункт «Обсуждения» виден без прокрутки меню: «' + await T(M, '#tabCm .cmnavt') + '»');
  const mB = await rid(M, 'Борщ сибирский');
  ok(await M.evaluate(id => { const b = document.querySelector(`.mrow[data-rid="${id}"] .cmico`); if (!b) return false; const r = b.getBoundingClientRect(); return r.width > 20 && r.right <= innerWidth + 1; }, mB), 'телефон: кнопка обсуждения у блюда не обрезана');
  await shot(M, 'Телефон - меню и пункт Обсуждения.png');
  await M.click('#tabCm'); await M.waitForSelector('#cmPanel .cmflt');
  const geo = await M.evaluate(() => { const p = document.querySelector('#cmPanel').getBoundingClientRect(); return { top: p.top, w: p.width, vh: innerHeight }; });
  ok(geo.w >= 380 && geo.top > geo.vh * 0.2, 'телефон: список обсуждений — шторка снизу (' + Math.round(geo.top) + ' из ' + geo.vh + ')');
  const mObjs = await M.evaluate(() => kbzhuCm.threads().list.map(t => t.obj));
  ok(mObjs.length === 2 && mObjs.every(o => /^rec:/.test(o)) && await M.evaluate(() => document.querySelectorAll('#cmPanel .cmrow').length === 2), 'шеф на телефоне видит только обсуждения утверждённых карт: ' + mObjs.join(', '));
  await shot(M, 'Телефон - шторка Обсуждения.png');

  // ---------- 8. журнал ----------
  await go(Tp, 'base', { bsub: 'price', pview: 'jr' });
  const csv = (await Tp.evaluate(() => kbzhuQ5.csv())).replace(/^﻿/, '');
  ok(/^Когда;Кто;Роль;Устройство;Тип;Объект/.test(csv), 'журнал: столбцы Когда, Кто, Роль, Устройство, Тип, Объект');
  const L = csv.split('\n');
  const has = re => L.some(l => re.test(l));
  ok(has(/Иван;Редактор;[^;]+;обсуждение;Борщ сибирский/) && has(/Финансов Ф\.Ф\.;[^;]*;[^;]+;обсуждение;Соус Сырный/) && has(/Аудитов А\.А\.;Аудит;[^;]+;обсуждение;Солянка сборная/), 'журнал: записи обсуждений от редактора, финансов и аудита с ролью и устройством');
  console.log(L.filter(l => /обсуждение/.test(l)).slice(0, 12).map(l => '   ' + l.slice(0, 200)).join('\n'));
  await shot(Tp, 'Журнал - обсуждения всех ролей.png', '#q5Jr');

  // ---------- 9. бизнес-данные не изменены; POST не технолога — только вход и обсуждения ----------
  ok(JSON.stringify(gs.gas.rows('Общая база')) === pubBefore, 'общая база (карты, сырьё, цены) не изменилась');
  ok(JSON.stringify(gs.gas.rows('Предложения')) === pendBefore, 'черновики не изменились');
  const allAfter = snap(); ok(allAfter === allBefore, 'все листы, кроме «Обсуждения», «Вложения обсуждений» и «Журнал», не изменились (' + Object.keys(JSON.parse(allAfter)).length + ' листов)');
  ok(gs.gas.rows('Решения по ценам').length === 0, 'решений по ценам не было');
  for (const k of ['Au', 'Ch', 'Fi', 'Ed', 'M']) { const ops = [...new Set(posts[k])]; ok(ops.every(o => o === 'auth' || o === 'usrmine' || o === 'cmput' || o === 'cmfile'), 'POST ' + k + ': ' + ops.join(', ')); }
  const tOps = [...new Set(posts.T.slice(tPost0))]; ok(tOps.every(o => o === 'cmput' || o === 'cmfile'), 'POST технолога после снимка — только обсуждения: ' + tOps.join(', '));
  console.log('записей на листе «Обсуждения» тестовой базы: ' + gs.gas.rows('Обсуждения').length);
  ok(!errs.length, 'ошибок страницы нет' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await browser.close(); gs.close();
  console.log(fail ? 'PWCM2 FAIL ' + fail : 'PWCM2 OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('PWCM2 FAIL', e && e.stack || e); process.exit(1); });
