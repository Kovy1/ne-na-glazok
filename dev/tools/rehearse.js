/* Репетиция миграции v104 на тестовой копии: имитация общей базы в памяти (sync/gasserver.js), рабочая база не используется,
   любые другие сетевые адреса заблокированы. Путь: копия базы (сырьё + карты из ТТК) → «Начать заново» → спецификация 1С → привязка ТТК из облака →
   сверка и «Итог миграции»; затем второй прогон тех же файлов (дублей быть не должно). Итог — rehearsal.json и Итог миграции.csv в папке вывода.
   node -r ./pwpatch.js tools/rehearse.js <kbzhu.html> <seed index.html> <папка .docx> <spec.xlsx> <папка вывода> */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), fs = require('fs'), vm = require('vm'), assert = require('assert');
const { startGas } = require('../sync/gasserver');
const [SRC, SEED, DOCX, SPEC, OUT, BASE] = process.argv.slice(2), sleep = ms => new Promise(r => setTimeout(r, ms)), R = { steps: [] }, errs = [];
const t0 = Date.now(), lap = () => Math.round((Date.now() - t0) / 1000) + ' с';
(async () => {
  const html = fs.readFileSync(SEED, 'utf8'), i = html.indexOf('KBZHU_SEED='), seed = JSON.parse(html.slice(i + 11, html.indexOf(';window.', i)));
  const gs = await startGas(); vm.runInContext('setup()', gs.gas.ctx); let q = 0;
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'reh-' + (++q) + '-abcdef', code: 'adm-5678', by: 'Технолог' }, b)).text);
  if (process.env.DIR) JSON.parse(process.env.DIR).forEach(o => { const le = o.le ? post({ op: 'dirput', kind: 'le', j: { name: o.le, active: true } }) : null; const x = post({ op: 'dirput', kind: 'pt', j: { name: o.pt, active: true, region: o.reg || 'main', le: le && le.ok ? (le.id || (le.row && le.row.id) || '') : '' } }); if (!x.ok) console.log('dirput', JSON.stringify(x).slice(0, 200)); });
  const files = []; (function walk(d) { fs.readdirSync(d).forEach(f => { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.docx$/i.test(f) && !/^~\$/.test(f)) files.push(p); }); })(DOCX);
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true }), T = await ctx.newPage(); T.setDefaultTimeout(240000);
  T.on('pageerror', e => errs.push(e.message)); const host = new URL(gs.url).origin; let outside = 0;
  await T.route(/^https?:/, r => { if (r.request().url().startsWith(host)) return r.continue(); if (!/fonts\.(googleapis|gstatic)\.com/.test(r.request().url())) outside++; return r.abort(); });
  await T.goto('file://' + path.resolve(SRC));
  await T.evaluate(d => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify({ ings: d.ings, recipes: d.recipes || {}, cfg: d.cfg || {} })); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); }, BASE ? Object.assign(JSON.parse(fs.readFileSync(BASE, 'utf8')), { cfg: { regions: { list: [{ id: 'main', name: 'Волгоград' }, { id: 'msk', name: 'Москва' }] } } }) : seed); await T.reload();
  await T.waitForSelector('#syConn'); await T.fill('#sy-url', gs.url); await T.fill('#sy-name', 'Технолог'); await T.fill('#sy-code', 'adm-5678'); await T.click('[data-act="syConnect"]');
  await T.waitForFunction(() => kbzhuSpec.S.sy.loaded && kbzhuSpec.S.sy.files && kbzhuSpec.S.sy.files.ready, null, { timeout: 60000 });
  const N = () => T.evaluate(() => { const S = kbzhuSpec.S, r = Object.keys(S.recipes); return { cards: r.length, ings: Object.keys(S.ings).length, price: Object.values(S.ings).filter(g => g.price != null).length, pub: Object.values(S.sy.map.rec).filter(m => m.rev > 0).length, del: Object.keys(S.sy.del).length }; });
  const bulk = async how => { await T.evaluate(() => kbzhuSpec.files()); await T.evaluate(() => kbzhuSpec.bulk()); await T.waitForFunction(() => kbzhuSpec.S.sy.bulk && kbzhuSpec.S.sy.bulk.st === 'ready', null, { timeout: 600000 });
    const p = await T.evaluate(() => { const P = kbzhuSpec.S.sy.bulk.plan; return { files: P.cards.length + P.skips.length + P.dups.length + P.probs.length, into: P.cards.filter(c => c.into).length, free: P.cards.filter(c => !c.into).length, skips: P.skips.length, dups: P.dups.length, probs: P.probs.length }; });
    if (how === 'new' ? p.free : p.into) { await T.evaluate(h => h === 'new' ? kbzhuSpec.bulkNew() : kbzhuSpec.bulkGo(), how); await T.waitForFunction(() => kbzhuSpec.S.sy.bulk && kbzhuSpec.S.sy.bulk.st === 'done', null, { timeout: 900000 }); }
    return p; };
  const step = (name, o) => { o.step = name; o.t = lap(); R.steps.push(o); console.log(name, JSON.stringify(o)); };
  // 0. копия рабочей базы: сырьё из выпуска 103.8 и карты из настоящих ТТК, опубликованные в имитации
  await T.evaluate(() => kbzhuSpec.pub()); await T.waitForFunction(() => !Object.keys(kbzhuSpec.S.sy.del).length && Object.values(kbzhuSpec.S.sy.map.ing).filter(m => m.rev > 0).length > 0 && Object.values(kbzhuSpec.S.sy.map.rec).filter(m => m.rev > 0).length >= Object.keys(kbzhuSpec.S.recipes).length, null, { timeout: 300000 }); await sleep(1500);
  files.forEach(f => { const r = post({ op: 'upload', name: path.basename(f), b64: fs.readFileSync(f).toString('base64'), dir: '', reg: '' }); if (!r.ok) console.log('upload', path.basename(f), r.err || r.msg); });
  const b0 = BASE ? { note: 'карты взяты из копии общей базы, из облака не создавались' } : await bulk('new'); step('0. Копия базы', Object.assign({ cloudFiles: files.length, plan: b0 }, await N()));
  /* v105: снимок списков для ручных решений и сами решения (DECIDE=файл .json: {bind:[{card,file}], dup:[[re,re]]}, регулярные выражения) */
  const dump = () => T.evaluate(() => { const S = kbzhuSpec.S, s = kbzhuMig.sum(), L = id => { const r = S.recipes[id]; return (r.ttk.num ? '№' + r.ttk.num + ' ' : '') + r.name; };
    return { noTtk: s.noTtk.map(L).sort(), dupNums: s.dupNums.map(g => g.map(L)), dupDone: s.dupDone.map(g => g.map(L)), orph: kbzhuSpec.flist().filter(f => f.kind === 'main' && kbzhuSpec.fstate(f) === 'none').map(f => f.name).sort() }; });
  const idle = () => T.waitForFunction(() => { const b = kbzhuSpec.S.sy.busy; return !b.send && !b.pull && !b.refresh; }, null, { timeout: 120000 });
  const decide = async () => {
    const D = JSON.parse(fs.readFileSync(process.env.DECIDE, 'utf8')), out = { bind: [], dup: [] };
    await T.evaluate(() => kbzhuSpec.files()); await sleep(1500);
    for (const b of D.bind || []) {
      const ids = await T.evaluate(([c, f]) => { const S = kbzhuSpec.S, rc = new RegExp(c, 'i'), rf = new RegExp(f, 'i'); const id = Object.keys(S.recipes).filter(i => !S.recipes[i].arch && rc.test((S.recipes[i].ttk.num ? '№' + S.recipes[i].ttk.num + ' ' : '') + S.recipes[i].name));
        const fl = kbzhuSpec.flist().filter(x => x.kind === 'main' && rf.test(x.name)); return { id, f: fl.map(x => ({ id: x.id, name: x.name })) }; }, [b.card, b.file]);
      const o = { card: b.card, file: b.file, cards: ids.id.length, files: ids.f.map(x => x.name) };
      if (ids.id.length !== 1 || ids.f.length !== 1) { o.res = 'не однозначно — пропущено'; out.bind.push(o); continue; }
      await idle(); await T.evaluate(([f, i]) => { const r = kbzhuSpec.S.recipes[i]; kbzhuSpec.reg(r.reg || ''); kbzhuSpec.fopen(f, i); }, [ids.f[0].id, ids.id[0]]);
      await T.waitForSelector('#tpCmp', { timeout: 60000 }); o.cmp = (await T.innerText('#tpCmp')).replace(/\s+/g, ' ').slice(0, 600);
      if (await T.$eval('#tpGo', e => e.disabled)) { o.res = 'отказ: ' + (await T.textContent('#tpConf')); await T.click('#ttkCard [data-act="ttkCancel"]'); out.bind.push(o); continue; }
      await T.click('#tpGo'); await sleep(400); await idle();
      o.res = await T.evaluate(i => { const r = kbzhuSpec.S.recipes[i]; return { st: kbzhuSpec.st(i), num: r.ttk.num, docnum: r.ttk.docnum || '', file: !!r.ttk.file, rows: r.rows.length }; }, ids.id[0]); out.bind.push(o);
    }
    for (const d of D.dup || []) {
      const g = await T.evaluate(rs => { const S = kbzhuSpec.S, R = rs.map(x => new RegExp(x, 'i')), L = id => (S.recipes[id].ttk.num ? '№' + S.recipes[id].ttk.num + ' ' : '') + S.recipes[id].name;
        return kbzhuSpec.dupNums().filter(g => R.every(re => g.some(id => re.test(L(id))))).map(g => ({ ids: g, names: g.map(L) })); }, d);
      const o = { want: d, found: g.map(x => x.names) };
      if (g.length !== 1) { o.res = g.length ? 'не однозначно — пропущено' : 'пары в «Повторе номера ТТК» нет'; out.dup.push(o); continue; }
      await idle(); await T.evaluate(ids => kbzhuSpec.dup(ids, true), g[0].ids); await sleep(300); await idle(); o.res = 'сверено'; out.dup.push(o);
    }
    await sleep(1500); await idle(); return out;
  };
  if (!process.env.NOWIPE) {
  // 1. «Начать заново»: ТТК, цены, отчёты фудкоста; база сырья остаётся
  await T.evaluate(() => document.querySelector('#tabs [data-tab="sync"]').click()); await sleep(400); await T.click('[data-act="cabSeg"][data-s="sys"]'); await T.click('[data-act="wpOpen"]');
  const plan = await T.evaluate(() => kbzhuWipe.counts());
  const [dl] = await Promise.all([T.waitForEvent('download'), T.click('[data-act="wpSave"]')]); fs.copyFileSync(await dl.path(), path.join(OUT, 'копия перед очисткой.json'));
  await T.setInputFiles('#wpChk', await dl.path()); await T.waitForSelector('#wpChkRes.ok'); const chk = await T.textContent('#wpChkRes');
  await T.fill('[data-act="wpWord"]', 'ОЧИСТИТЬ'); await T.click('[data-act="wpGo"]'); await T.waitForFunction(() => !kbzhuWipe.job(), null, { timeout: 600000 }); await sleep(800);
  const live = gs.gas.rows('Общая база').filter(r => String(r[6]) !== '{"_del":1}');
  step('1. Начать заново', Object.assign({ plan, check: chk, result: (await T.textContent('#wipeCard')).replace(/\s+/g, ' ').replace(/^.*?Удалено:/, 'Удалено:'), liveRec: live.filter(r => r[1] === 'rec').length, liveIng: live.filter(r => r[1] === 'ing').length }, await N()));
  }
  // 2. спецификация 1С: все регионы, неразобранное сырьё создаётся новым (решения человека здесь не репетируются)
  const loadSpec = async () => { const out = []; for (const f of SPEC.split(',')) out.push(Object.assign({ file: path.basename(f) }, await loadOne(f))); return out.length === 1 ? out[0] : { files: out, applied: out.some(x => x.applied), res: out.map(x => x.res) }; };
  const loadOne = async F0 => {
    const [F, PT] = F0.split('@');
    await T.setInputFiles('#specFile', F); await T.waitForSelector('#specCard'); if (await T.$('[data-act="specReg"]')) await T.selectOption('[data-act="specReg"]', process.env.REG || ''); await sleep(200);
    if (PT) { const v = await T.evaluate(q => { const s = document.querySelector('[data-act="specPt"]'); const o = s && [...s.options].find(o => o.textContent.includes(q)); return o ? o.value : null; }, PT); if (!v) throw new Error('нет объекта ' + PT); await T.selectOption('[data-act="specPt"]', v); await sleep(200); }
    const pv = await T.evaluate(() => { const t = kbzhuSpec.S.spec, st = {}; Object.values(t.ing).forEach(e => { st[e.how] = (st[e.how] || 0) + 1; }); const ds = {}; t.ds.forEach(x => { ds[x.st + (x.sel ? '' : ' (не отмечено)')] = (ds[x.st + (x.sel ? '' : ' (не отмечено)')] || 0) + 1; }); return { dishRows: t.P.dishes.length, ingUniq: Object.keys(t.ing).length, ingHow: st, ds }; });
    let k = 0; while (await T.$('#specCard [data-act="specTake"]') && k++ < 50) await T.click('#specCard [data-act="specTake"]'); if (await T.$('[data-act="specNewAll"]')) await T.click('[data-act="specNewAll"]');
    if (await T.$eval('[data-act="specApply"]', b => b.disabled)) { await T.click('#specCard [data-act="specCancel"]'); return Object.assign(pv, { applied: false }); }
    await T.click('[data-act="specApply"]'); await sleep(1500); return Object.assign(pv, { applied: true, res: await T.evaluate(() => kbzhuMig.db().res.spec), bad: await T.evaluate(() => Object.values(kbzhuMig.db().src).slice(-1)[0].dishes.filter(d => d.bad).map(d => d.name + ' — ' + d.bad)) });
  };
  const s1 = await loadSpec(); step('2. Блюда из спецификации', Object.assign(s1, await N()));
  if (process.env.NOWIPE) { const X = await T.evaluate(() => { const s = kbzhuMig.sum(); return { noTtk: s.noTtk.length, dupNames: s.dupNames.length, dupNums: s.dupNums.length, sample: s.noTtk.slice(0, 12).map(id => kbzhuSpec.S.recipes[id].name) }; }); step('после спецификации', X); if (process.env.DECIDE) { const S1 = () => T.evaluate(() => { const s = kbzhuMig.sum(); return { cards: s.cards, noTtk: s.noTtk.length, dupNums: s.dupNums.length, dupDone: s.dupDone.length }; }); const before = await dump(); fs.writeFileSync(path.join(OUT, 'списки до решений.json'), JSON.stringify(before, null, 1)); const b0 = await S1(); fs.writeFileSync(path.join(OUT, 'Итог миграции до решений.csv'), await T.evaluate(() => kbzhuMig.csv())); const dec = await decide(); const after = await dump(); fs.writeFileSync(path.join(OUT, 'списки после решений.json'), JSON.stringify(after, null, 1)); step('Ручные решения', { decisions: dec, before: b0, after: await S1() }); fs.writeFileSync(path.join(OUT, 'Итог миграции после решений.csv'), await T.evaluate(() => kbzhuMig.csv())); } fs.writeFileSync(path.join(OUT, 'rehearsal.json'), JSON.stringify(R, null, 1)); await browser.close(); process.exit(0); }
  let S0 = await T.evaluate(() => { const s = kbzhuMig.sum(); return { dupNames: s.dupNames.length, dupNums: s.dupNums.length, noNum: s.noNum.length, noTtk: s.noTtk.length }; }); step('3. Дубли и без номера', S0);
  await T.evaluate(() => kbzhuSpec.pub()); await T.waitForFunction(() => Object.values(kbzhuSpec.S.sy.map.rec).filter(m => m.rev > 0).length >= Object.keys(kbzhuSpec.S.recipes).length - 1, null, { timeout: 300000 }).catch(() => {}); await sleep(1500);
  const b1 = await bulk('into'); step('4. ТТК .docx на карточки', Object.assign({ plan: b1, res: await T.evaluate(() => kbzhuMig.db().res.docx) }, await N()));
  if (process.env.C1) { const out = [];
    for (const f of process.env.C1.split(',')) {
      await T.setInputFiles('#c1File', f); await T.waitForSelector('#c1Card, #c1Rej', { timeout: 120000 });
      if (await T.$('#c1Rej')) { out.push({ file: path.basename(f), rej: (await T.innerText('#c1Rej')).slice(0, 300) }); await T.click('[data-act="c1RejClose"]').catch(() => {}); continue; }
      const objs = await T.$$eval('.c1orow:not(.thead)', e => e.map(x => x.innerText.replace(/\s+/g, ' ')));
      const can = await T.$eval('[data-act="c1Review"]', b => !b.disabled).catch(() => false), head = (await T.innerText('#c1Card')).replace(/\s+/g, ' ').slice(0, 700); let conf = '';
      if (can) { await T.click('[data-act="c1Review"]'); await T.waitForSelector('#c1Conf [data-act="c1Apply"]', { timeout: 60000 }); conf = (await T.innerText('#c1Conf')).replace(/\s+/g, ' ').slice(0, 500); await T.click('#c1Conf [data-act="c1Apply"]'); await sleep(3000); } else await T.click('[data-act="c1Cancel"]').catch(() => {});
      out.push({ file: path.basename(f), objs, applied: can, conf, res: can ? await T.evaluate(() => kbzhuMig.db().res.c1) : null, head, quar: await T.evaluate(() => kbzhuMig.sum().quar.length) });
    }
    step('5. Цены и закупки 1С', Object.assign({ files: out }, await N()));
  } else step('5. Цены и закупки 1С', { note: 'нет файла закупок 1С для репетиции: шаг не выполнялся' });
  const sum = async () => { await T.evaluate(() => kbzhuSpec.files()); await sleep(1500); return T.evaluate(() => { const s = kbzhuMig.sum(); return { dishes: s.dishes, cards: s.cards, ings: s.ings, prices: s.prices, noTtk: s.noTtk.length, noPrice: s.noPrice.length, quar: s.quar.length, orph: s.orph && s.orph.length, dupNums: s.dupNums.length, dupNames: s.dupNames.length, noNum: s.noNum.length, check: { dishSrc: s.check.dishSrc, dishUniq: s.check.dishUniq, dishFound: s.check.dishFound, dishMiss: s.check.dishMiss, ingSrc: s.check.ingSrc, ingFound: s.check.ingFound, ingMiss: s.check.ingMiss.length }, orphList: s.orph, noTtkList: s.noTtk.map(id => { const r = kbzhuSpec.S.recipes[id], n = (r.ttk && r.ttk.num) || ''; return r.name + (n ? ' | №' + n + (s.dupNums.some(g => g.includes(id)) ? ' (номер повторяется)' : '') : ' | без номера'); }).filter(n => !/^Блюдо без карты/.test(n)) }; }); };
  const A = await sum(); step('6–7. Карантин, сверка, итог (прогон 1)', A);
  if (process.env.DECIDE) {
    const before = await dump(); fs.writeFileSync(path.join(OUT, 'списки до решений.json'), JSON.stringify(before, null, 1));
    fs.writeFileSync(path.join(OUT, 'Итог миграции до решений.csv'), await T.evaluate(() => kbzhuMig.csv()));      /* v105.1: снимок до решений, отдельным файлом */
    const dec = await decide(); const A2 = await sum(), after = await dump(); fs.writeFileSync(path.join(OUT, 'списки после решений.json'), JSON.stringify(after, null, 1));
    step('Ручные решения', { decisions: dec, before: { noTtk: A.noTtk, dupNums: A.dupNums, orph: A.orph }, after: A2 });
    fs.writeFileSync(path.join(OUT, 'Итог миграции после решений.csv'), await T.evaluate(() => kbzhuMig.csv()));
    Object.assign(A, { noTtk: A2.noTtk, dupNums: A2.dupNums });
  }
  fs.writeFileSync(path.join(OUT, 'Итог миграции.csv'), await T.evaluate(() => kbzhuMig.csv()));
  // второй прогон тех же файлов
  const s2 = await loadSpec(); const b2 = await bulk('into'); const B = await sum();
  step('Повторный прогон', { spec: s2.applied ? s2.res : 'загружать нечего', bulkPlan: b2, cards: B.cards, dupNums: B.dupNums, dupNames: B.dupNames, noTtk: B.noTtk, same: A.cards === B.cards && A.dupNums === B.dupNums && A.noTtk === B.noTtk });
  R.outside = outside; R.errs = errs; R.workBase = 'не использовалась: адрес общей базы — локальная имитация ' + host;
  fs.writeFileSync(path.join(OUT, 'rehearsal.json'), JSON.stringify(R, null, 1));
  assert.ok(A.cards === B.cards && A.dupNums === B.dupNums, 'второй прогон не должен менять число карт'); assert.strictEqual(outside, 0); assert.deepStrictEqual(errs, []);
  console.log('REHEARSAL OK', lap()); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); fs.writeFileSync(path.join(OUT, 'rehearsal.json'), JSON.stringify(R, null, 1)); process.exit(1); });
