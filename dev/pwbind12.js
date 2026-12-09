/* v105.1: метка привязанного файла в «ТТК в облаке» считается от его карты, теми же правилами, что у остальных файлов:
   не опубликована → «Не опубликована», без цены → «Нет цены», с ценой → «✓ В меню», общая база не получена → пусто,
   карта удалена → «Нет в базе» (файл снова в «ТТК без блюда»); живая карта не даёт «Нет в базе» даже для файла другого региона.
   Итог над списком считает привязанные файлы по этим же состояниям. Результат не зависит от времени вызова. */
const { setup, run } = require('./pwbindlib');
run(async () => {
  const X = await setup('b12'), { T, assert } = X;
  await X.spec(['olad'], 'main'); await X.pubAll();      /* общая база не пустая: у устройства есть её версия */
  await X.spec(['vin', 'bread'], 'main');
  X.up('595', 'Винегрет с сельдью', 150, [['Свекла', 60], ['Сельдь', 40]]);
  const rm = X.post({ op: 'upload', name: 'ТТК №777 Салат дальний.docx', b64: require('./fixtures/spec/mkdocx').docx('777', 'Салат дальний» 1/100гр', [['Капуста', 100]], ['Выход', '100']).toString('base64'), dir: '', reg: 'msk' }); assert.ok(rm.ok, JSON.stringify(rm));
  await X.files();
  const v = await X.find('Винегрет'), b = await X.find('Хлеб'), fv = await X.fid('№595'), fm = await X.fid('№777');
  const st = () => T.evaluate(([a, c]) => { const L = kbzhuSpec.flist(), f = i => L.find(x => x.id === i); return [kbzhuSpec.fstate(f(a)), kbzhuSpec.fstate(f(c))]; }, [fv, fm]);
  const sum = () => T.evaluate(() => kbzhuSpec.fsum());
  assert.ok(await T.evaluate(() => !!kbzhuSpec.S.sy.cfg.rev), 'общая база получена');
  assert.deepStrictEqual(await st(), ['none', 'none']);
  await T.evaluate(([a, fa, c, fc]) => { const R = kbzhuSpec.S.recipes; R[a].ttk.file = fa; R[c].ttk.file = fc; }, [v, fv, b, fm]);      /* привязка без публикации: карты есть только на этом устройстве */
  assert.deepStrictEqual(await st(), ['local', 'local']); assert.ok(/не опубликовано: 2/.test(await sum()), await sum());
  console.log('1 OK: карта не опубликована → «Не опубликована»; файл другого региона, привязанный к живой карте, — не «Нет в базе»; итог: не опубликовано 2');
  await X.pubAll();
  assert.deepStrictEqual(await st(), ['noprice', 'noprice']); assert.ok(/без цены продажи: 2/.test(await sum()), await sum());
  console.log('2 OK: опубликована без цены продажи → «Нет цены»; итог: без цены 2');
  await T.evaluate(([a, c]) => { const R = kbzhuSpec.S.recipes; R[a].sell = { main: 150 }; R[c].sell = { main: 40 }; }, [v, b]);
  assert.deepStrictEqual(await st(), ['menu', 'menu']); assert.ok(!/без цены|не опубликовано|нет в базе/.test(await sum()), await sum());
  console.log('3 OK: опубликована с ценой → «✓ В меню»; итог без замечаний');
  const rev = await T.evaluate(() => { const r = kbzhuSpec.S.sy.cfg.rev; kbzhuSpec.S.sy.cfg.rev = 0; return r; });
  assert.deepStrictEqual(await st(), ['', '']); assert.strictEqual(await sum(), '');
  await T.evaluate(r => { kbzhuSpec.S.sy.cfg.rev = r; }, rev);
  console.log('4 OK: общая база не получена → метки нет, как у остальных файлов');
  /* без кэша по времени: сразу после изменения карты, без пауз, 50 раз подряд */
  const flips = await T.evaluate(([a, c, fa]) => { const R = kbzhuSpec.S.recipes, L = kbzhuSpec.flist(), f = L.find(x => x.id === fa); let bad = 0;
    for (let i = 0; i < 50; i++) { const on = i % 2 === 0; if (on) R[a].sell = {}; else R[a].sell = { main: 150 }; if (kbzhuSpec.fstate(f) !== (on ? 'noprice' : 'menu')) bad++; } R[a].sell = { main: 150 }; return bad; }, [v, b, fv]);
  assert.strictEqual(flips, 0);
  console.log('5 OK: метка меняется сразу после правки карты (50 переключений подряд без пауз)');
  await T.evaluate(([a, c]) => { const R = kbzhuSpec.S.recipes; R[a].arch = true; delete R[c]; }, [v, b]);
  assert.deepStrictEqual(await st(), ['none', 'none']); assert.ok(/нет в базе: 2/.test(await sum()), await sum());
  assert.deepStrictEqual(await X.noDish(), ['ТТК №595 Винегрет с сельдью.docx', 'ТТК №777 Салат дальний.docx']);
  console.log('6 OK: карта в архиве или удалена → «Нет в базе», файлы снова в «ТТК без блюда»');
  await X.done('PWBIND12');
});
