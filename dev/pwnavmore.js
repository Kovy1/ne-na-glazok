/* v103.2: мобильное «Ещё» — отдельная шторка «Разделы». 360/390/430 px и альбомная ориентация; без кода, технолог и шеф (тестовая база).
   Проверяется: нижняя панель не растёт и не уезжает; нет горизонтальной прокрутки; подписи не обрезаны и слова не разорваны; шторка с заголовком
   «Разделы» и всеми разделами роли; текущий раздел подсвечен (и когда он в «Ещё»); переход закрывает шторку и возвращает фокус на «Ещё»;
   закрытие кнопкой, фоном, Escape; страница под шторкой не прокручивается; повторное открытие без мусора; на компьютере вид прежний. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), vm = require('vm'), fs = require('fs');
const { startGas } = require('./sync/gasserver');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
const SHOTS = process.env.NAV_SHOTS || '';
const SRC = 'file://' + path.resolve(process.argv[2] || 'out/КБЖУ_калькулятор_автономный.html');
const OLD = process.argv[3] ? 'file://' + path.resolve(process.argv[3]) : '';
(async () => {
  const gs = await startGas({ rs: { editor: ['main'], finance: ['main'], viewer: ['main'], audit: ['main'] } }); vm.runInContext('setup()', gs.gas.ctx);
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef' }, b)).text);
  ok(post({ op: 'publish', code: 'adm-5678', by: 'Технолог', items: [{ kind: 'ing', sid: 'i-aaa', name: 'Свёкла', json: { name: 'Свёкла', p: 1, f: 2, c: 3, kind: 'table', source: '', price: 60, priceUnit: 'kg', packG: 1000 } }, { kind: 'rec', sid: 'r-111', name: 'Борщ сибирский', json: { name: 'Борщ сибирский', output: 250, rows: [{ ing: 'i-aaa', in: 'Свёкла', net: 120, share: 100 }], ref: {}, ttk: { num: '382' }, sell: { main: 180 }, reg: 'main' } }] }).ok, 'тестовая база: одна утверждённая ТТК');
  const pubBefore = JSON.stringify(gs.gas.rows('Общая база'));
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  async function device(nm, w, h, src) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000, isMobile: false }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(nm + ': ' + e.message));
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await p.goto(src || SRC); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'home'); localStorage.setItem('kbzhu:cmhint', '1'); });
    await p.reload(); await p.waitForFunction(() => window.kbzhuC1 && document.querySelector('#tabs'), null, { timeout: 20000 }); await sleep(400); return p;
  }
  async function login(p, name, code) {
    await p.evaluate(() => { kbzhuC1.S.tab = 'sync'; kbzhuC1.render(); });
    await p.waitForSelector('[data-act="syConnect"]'); await p.fill('#sy-url', gs.url); await p.fill('#sy-name', name); await p.fill('#sy-code', code);
    await p.click('[data-act="syConnect"]'); await p.waitForFunction(() => kbzhuC1.S.sy.cfg.role, null, { timeout: 30000 });
    await p.waitForFunction(() => Object.keys(kbzhuC1.S.recipes).length > 0, null, { timeout: 30000 }); await sleep(1200);
    await p.evaluate(() => { kbzhuC1.S.tab = 'home'; kbzhuC1.render(); }); await sleep(300);
  }
  const shot = async (p, f) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, f) }); };
  /* нижняя панель: размеры, видимость, подписи */
  const bar = p => p.evaluate(() => {
    const n = document.getElementById('tabs'), r = n.getBoundingClientRect();
    const btns = [...n.querySelectorAll('.tab')].filter(b => getComputedStyle(b).display !== 'none' && !b.hidden);
    const bad = [];
    btns.forEach(b => {
      const br = b.getBoundingClientRect(); if (br.left < -0.5 || br.right > innerWidth + 0.5 || br.bottom > innerHeight + 0.5) bad.push('за краем: ' + b.textContent.trim());
      if (b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1) bad.push('обрезано: ' + b.textContent.trim());
      const cs = getComputedStyle(b), w = b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const words = [...b.childNodes].filter(x => x.nodeType === 3 || (x.nodeType === 1 && getComputedStyle(x).display !== 'none')).map(x => x.textContent).join(' ').replace(/\u00ad/g, '\u00ad').split(/\s+/).filter(Boolean);
      const m = document.createElement('span'); m.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + cs.font + ';letter-spacing:' + cs.letterSpacing; document.body.appendChild(m);
      words.forEach(wd => { const parts = wd.split(/\u00ad|(?<=-)/); parts.forEach((pt, i) => { m.textContent = pt + (i < parts.length - 1 && !/-$/.test(pt) ? '-' : ''); if (m.getBoundingClientRect().width > w + 0.5) bad.push('слово не помещается: «' + pt + '» в «' + b.textContent.trim() + '»'); }); });
      m.remove();
    });
    return { top: Math.round(r.top), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), n: btns.length, labels: btns.map(b => b.textContent.replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim()), bad, hs: document.documentElement.scrollWidth > innerWidth };
  });
  const sheet = p => p.evaluate(() => {
    const w = document.getElementById('navSheet'); if (!w || w.hidden) return null;
    const pn = w.querySelector('.nspanel').getBoundingClientRect(), its = [...w.querySelectorAll('.nsit')];
    const bad = [];
    its.forEach(b => { const r = b.getBoundingClientRect(), t = b.querySelector('.nst'); if (r.height < 44) bad.push('низкий пункт ' + Math.round(r.height) + ': ' + b.textContent); if (r.left < pn.left - 0.5 || r.right > pn.right + 0.5) bad.push('за краем: ' + b.textContent); if (t.scrollWidth > t.clientWidth + 1) bad.push('обрезано: ' + b.textContent); });
    const cl = w.querySelector('.nsclose').getBoundingClientRect(); if (cl.height < 44 || cl.width < 44) bad.push('кнопка «Закрыть» мала');
    const list = w.querySelector('.nslist');
    return { title: w.querySelector('#nsTtl').textContent, items: its.map(b => b.querySelector('.nst').textContent), cur: its.filter(b => b.classList.contains('cur')).map(b => b.querySelector('.nst').textContent),
      panel: { l: Math.round(pn.left), r: Math.round(pn.right), t: Math.round(pn.top), b: Math.round(pn.bottom) }, vw: innerWidth, vh: innerHeight, bad, scrollable: list.scrollHeight > list.clientHeight,
      sheets: document.querySelectorAll('#navSheet').length, hs: document.documentElement.scrollWidth > innerWidth, modal: w.querySelector('.nspanel').getAttribute('aria-modal') };
  });
  /* разделы роли: всё видимое в навигации (кроме самого «Ещё») */
  const roleTabs = p => p.evaluate(() => [...document.querySelectorAll('#tabs .tab')].filter(b => !b.hidden && b.id !== 'tabMore' && (b.hasAttribute('data-tab') || b.id === 'tabCm')).map(b => b.id));
  const itemIds = p => p.evaluate(() => [...document.querySelectorAll('#navSheet .nsit')].map(b => b.getAttribute('data-ns-go')));

  const SIZES = [[360, 780, '360'], [390, 844, '390'], [430, 932, '430'], [844, 390, 'альбомная 844×390'], [740, 360, 'альбомная 740×360']];
  const ROLES = [['без кода', null], ['технолог', ['Технолог', 'adm-5678']], ['шеф', ['Шеф', 'view-3456']]];
  for (const [rn, cred] of ROLES) {
    if (process.env.NAV_NOLOGIN && cred) continue;     /* релизная сборка со встроенной ссылкой на базу: проверяется вход без кода (гость) */
    for (const [w, h, sn] of SIZES) {
      const tag = rn + ' · ' + sn;
      const p = await device(tag, w, h); if (cred) await login(p, cred[0], cred[1]);
      const b0 = await bar(p);
      ok(!b0.hs && !b0.bad.length && b0.left >= 0 && b0.right <= w, tag + ': нижняя панель в экране, без горизонтальной прокрутки, подписи целиком: ' + b0.labels.join(' | ') + (b0.bad.length ? ' — ' + b0.bad.join('; ') : ''));
      if (/технолог|шеф/.test(rn)) await shot(p, 'Панель - ' + rn + ' - ' + sn.replace('×', 'x') + '.png');
      const hasMore = await p.evaluate(() => !document.getElementById('tabMore').hidden);
      if (!hasMore) { ok(b0.n <= 6, tag + ': все разделы помещаются, «Ещё» не нужно (' + b0.n + ')'); await p.context().close(); continue; }
      ok(b0.n <= 6, tag + ': в панели ' + b0.n + ' кнопок (4 раздела' + (await p.evaluate(() => !document.getElementById('tabCm').hidden) ? ', «Обсуждения»' : '') + ' и «Ещё»)');
      // открыть
      await p.evaluate(() => { const d = document.createElement('div'); d.id = 'tallSpacer'; d.style.height = '3000px'; document.getElementById('view').appendChild(d); window.scrollTo(0, 300); }); await sleep(100); const y0 = await p.evaluate(() => scrollY);
      await p.click('#tabMore'); await sleep(250);
      const s1 = await sheet(p), b1 = await bar(p), want = await roleTabs(p), got = await itemIds(p);
      ok(!!s1 && s1.title === 'Разделы', tag + ': «Ещё» открывает шторку «Разделы»');
      if (!s1) { await p.context().close(); continue; }
      ok(s1.panel.l >= 0 && s1.panel.r <= s1.vw && s1.panel.t >= 0 && s1.panel.b <= s1.vh + 0.5 && !s1.hs, tag + ': шторка целиком в экране (' + JSON.stringify(s1.panel) + '), ничего не выезжает слева');
      ok(!s1.bad.length, tag + ': пункты ≥ 44 px, подписи не обрезаны' + (s1.bad.length ? ': ' + s1.bad.join('; ') : ''));
      ok(JSON.stringify(want) === JSON.stringify(got), tag + ': все разделы роли (' + s1.items.length + '): ' + s1.items.join(', '));
      const curNow = await p.evaluate(() => { const b = [...document.querySelectorAll('#tabs .tab[data-tab]')].find(x => x.getAttribute('aria-selected') === 'true'); return b ? b.id : ''; });
      ok(s1.cur.length === 1 && (await p.evaluate(() => document.querySelector('#navSheet .nsit.cur').getAttribute('data-ns-go'))) === curNow, tag + ': текущий раздел подсвечен: ' + s1.cur.join(','));
      ok(b1.top === b0.top && b1.h === b0.h, tag + ': нижняя панель не выросла и не сместилась (' + b0.top + '/' + b0.h + ' → ' + b1.top + '/' + b1.h + ')');
      ok(await p.evaluate(() => document.activeElement && !!document.activeElement.closest('#navSheet')), tag + ': фокус в шторке');
      ok(s1.modal === 'true' && await p.evaluate(() => document.getElementById('tabMore').getAttribute('aria-expanded') === 'true'), tag + ': aria-modal, «Ещё» aria-expanded');
      if (/^без кода|технолог/.test(rn)) await shot(p, 'Ещё - ' + rn + ' - ' + sn.replace('×', 'x') + '.png');
      // прокрутка под шторкой
      await p.mouse.move(w / 2, 10); await p.mouse.wheel(0, 600); await sleep(200);
      const lockTop = await p.evaluate(() => document.body.style.top);
      ok(y0 === 300 && lockTop === '-300px' && await p.evaluate(() => document.documentElement.classList.contains('nslock')), tag + ': страница под шторкой не прокручивается (позиция ' + y0 + ' сохранена)');
      // Escape
      await p.keyboard.press('Escape'); await sleep(150);
      const ec = await p.evaluate(() => ({ foc: document.activeElement && (document.activeElement.id || document.activeElement.tagName), y: scrollY }));
      ok(!(await sheet(p)) && ec.foc === 'tabMore' && ec.y === y0, tag + ': Escape закрывает, фокус на «Ещё», прокрутка на месте (' + y0 + ' → ' + ec.y + ', фокус ' + ec.foc + ')');
      // фон
      await p.click('#tabMore'); await sleep(200);
      await p.mouse.click(Math.round(w / 2), 6); await sleep(150);
      ok(!(await sheet(p)), tag + ': нажатие на фон закрывает');
      // кнопка
      await p.click('#tabMore'); await sleep(200); await p.click('#navSheet .nsclose'); await sleep(150);
      ok(!(await sheet(p)) && !(await p.evaluate(() => document.documentElement.classList.contains('nslock'))), tag + ': «Закрыть» закрывает и снимает блокировку');
      // переход в раздел из «Ещё»
      await p.click('#tabMore'); await sleep(200);
      const target = await p.evaluate(() => { const o = document.querySelector('#tabs .tab.tab-over:not([hidden])'); return o ? { id: o.id, tab: o.getAttribute('data-tab'), nm: o.textContent.trim() } : null; });
      if (target) {
        await p.click(`#navSheet [data-ns-go="${target.id}"]`); await sleep(400);
        const st = await p.evaluate(id => ({ tab: kbzhuC1.S.tab, sel: document.getElementById(id).getAttribute('aria-selected'), more: document.getElementById('tabMore').getAttribute('aria-selected'), foc: document.activeElement && document.activeElement.id, lock: document.documentElement.classList.contains('nslock') }), target.id);
        ok(!(await sheet(p)) && st.tab === target.tab && st.sel === 'true' && st.more === 'true' && st.foc === 'tabMore' && !st.lock, tag + ': выбор «' + target.nm + '» — переход, шторка закрыта, «Ещё» подсвечено, фокус на «Ещё»');
        await p.click('#tabMore'); await sleep(200);
        const s2 = await sheet(p);
        ok(s2 && s2.cur.length === 1 && s2.cur[0] === target.nm.replace(/\s*\d+$/, '') || (s2 && s2.cur.length === 1 && target.nm.indexOf(s2.cur[0]) === 0), tag + ': повторно — подсвечен «' + (s2 ? s2.cur.join(',') : '') + '», раздел из «Ещё»');
        ok(s2 && s2.sheets === 1 && JSON.stringify(s2.items) === JSON.stringify(s1.items), tag + ': повторное открытие без мусора (одна шторка, тот же список)');
        if (/технолог/.test(rn)) await shot(p, 'Ещё - текущий из Ещё - ' + rn + ' - ' + sn.replace('×', 'x') + '.png');
        await p.keyboard.press('Escape'); await sleep(100);
        // пункт в нижней панели — тоже работает из шторки
        await p.click('#tabMore'); await sleep(200); const first = await p.evaluate(() => document.querySelector('#navSheet .nsit').getAttribute('data-ns-go'));
        await p.click(`#navSheet [data-ns-go="${first}"]`); await sleep(300);
        ok(!(await sheet(p)) && await p.evaluate(id => document.getElementById(id).getAttribute('aria-selected') === 'true', first), tag + ': переход в раздел из панели через шторку');
      }
      // Tab не уходит из шторки
      await p.click('#tabMore'); await sleep(200);
      for (let i = 0; i < 40; i++) await p.keyboard.press('Tab');
      ok(await p.evaluate(() => !!document.activeElement.closest('#navSheet')), tag + ': Tab остаётся в шторке');
      await p.keyboard.press('Escape'); await sleep(100);
      await p.context().close();
    }
  }
  // клавиатура на экране: шторка над видимой частью (visualViewport меньше окна)
  {
    const p = await device('клавиатура', 390, 844);
    await p.evaluate(() => { const vv = window.visualViewport; Object.defineProperty(vv, 'height', { get: () => 500, configurable: true }); });
    if (await p.evaluate(() => document.getElementById('tabMore').hidden)) console.log('     клавиатура: у этой роли нет «Ещё» — пропущено'); else {
    await p.click('#tabMore'); await sleep(200);
    const g = await p.evaluate(() => { const pn = document.querySelector('#navSheet .nspanel').getBoundingClientRect(); return { b: pn.bottom, t: pn.top, kb: getComputedStyle(document.getElementById('navSheet')).getPropertyValue('--nskb') }; });
    ok(g.b <= 500.5 && g.t >= 0, 'клавиатура (видимая высота 500 из 844): шторка над ней (' + Math.round(g.t) + '–' + Math.round(g.b) + ', отступ ' + g.kb + ')'); }
    await p.context().close();
  }
  // компьютер: вид не изменился (сравнение с прежней сборкой)
  for (const [w, h] of [[1500, 1000], [1280, 800], [1024, 768]]) {
    const geo = async src => { const p = await device('пк ' + w, w, h, src); const g = await p.evaluate(() => ({ more: !document.getElementById('tabMore').hidden || getComputedStyle(document.getElementById('tabMore')).display !== 'none', tabs: [...document.querySelectorAll('#tabs > *')].filter(e => e.getBoundingClientRect().width > 0).map(e => { const r = e.getBoundingClientRect(); return e.id + ':' + [r.left, r.top, r.width, r.height].map(Math.round).join(','); }).join(' '), css: getComputedStyle(document.getElementById('tabs')).cssText || ['position', 'left', 'top', 'width', 'height', 'display', 'flexDirection', 'background'].map(k => getComputedStyle(document.getElementById('tabs'))[k]).join('|') }));
      const img = await (await p.$('#tabs')).screenshot(); await p.context().close(); return Object.assign(g, { img: img.toString('base64') }); };
    const pxDiff = async (x, y) => { const c = await browser.newContext(); const q = await c.newPage(); const r = await q.evaluate(async ([x, y]) => {
      const ld = s => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = 'data:image/png;base64,' + s; });
      const [a, b] = await Promise.all([ld(x), ld(y)]); if (a.width !== b.width || a.height !== b.height) return { size: false };
      const cv = n => { const c = document.createElement('canvas'); c.width = n.width; c.height = n.height; const g = c.getContext('2d'); g.drawImage(n, 0, 0); return g.getImageData(0, 0, n.width, n.height).data; };
      const A = cv(a), B = cv(b); let n = 0, mx = 0; for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (d) { n++; if (d > mx) mx = d; } }
      return { size: true, n, mx, all: A.length / 4 }; }, [x, y]); await c.close(); return r; };
    const a = await geo(SRC);
    ok(!a.more, 'компьютер ' + w + ': «Ещё» не показывается');
    if (OLD) { const b = await geo(OLD); ok(a.tabs === b.tabs && a.css === b.css, 'компьютер ' + w + ': расположение и стиль меню как в прежней сборке'); const d = await pxDiff(a.img, b.img); ok(d.size && (d.n === 0 || d.mx <= 8), 'компьютер ' + w + ': меню на снимке как в прежней сборке (отличающихся пикселей ' + d.n + ' из ' + d.all + ', наибольшая разница ' + d.mx + ' из 255 — сглаживание)'); }
  }
  ok(JSON.stringify(gs.gas.rows('Общая база')) === pubBefore, 'общая база не изменилась');
  ok(!errs.length, 'ошибок страницы нет' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await browser.close(); gs.close();
  console.log(fail ? 'PWNAVMORE FAIL ' + fail : 'PWNAVMORE OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('PWNAVMORE FAIL', e && e.stack || e); process.exit(1); });
