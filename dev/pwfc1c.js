/* Этап 2: приём отчётов 1С в фудкосте и в загрузке цен — обезличенные формы реальных выгрузок (fixtures/fc1c) */
const { chromium } = require(process.env.PW_MODULE || 'playwright');const path=require('path'),fs=require('fs'),os=require('os');
const FX=n=>JSON.parse(fs.readFileSync(path.join('fixtures/fc1c',n),'utf8'));
const csv=rows=>rows.map(r=>r.map(c=>{c=String(c==null?'':c);return/[;"\n]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c;}).join(';')).join('\r\n');
(async()=>{const br=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,args:['--no-sandbox']});
const ctx=await br.newContext({viewport:{width:1300,height:1000},acceptDownloads:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
let fail=0;const ok=(c,m)=>{console.log((c?'ok  ':'FAIL')+' '+m);if(!c)fail++;};
const T=s=>p.evaluate(s=>{const e=document.querySelector(s);return e?e.textContent.replace(/\s+/g,' ').trim():'';},s);
await p.goto('file://'+path.resolve('kbzhu.html'));
await p.evaluate(()=>{localStorage.clear();localStorage.setItem('kbzhu:tab','fc');});await p.reload();
await p.waitForFunction(()=>window.kbzhuFc&&kbzhuFc.S.fc.ld,null,{timeout:20000});
await p.evaluate(()=>{const s=kbzhuFc.S.fc.sel;s.objs=['Буфет №2'];s.obj='bufet-2';s.objName='Буфет №2';s.from='2026-09-01';s.to='2026-09-30';kbzhuFc.S.tab='fc';kbzhuC1.render();});
const open=(t,f,name)=>p.evaluate(([t,rows,name])=>{kbzhuFc.open(t,rows,name);},[t,typeof f==='string'?FX(f):f,name]).then(()=>p.waitForTimeout(150));
const im=()=>p.evaluate(()=>{const im=kbzhuFc.S.fc.imp;if(!im)return null;const P=im.parsed;return{form:im.A.form.id,rej:!!im.A.rej,ops:P?P.ops.length:0,sk:P?P.skipped.length:0,bl:kbzhuFc.blockers(im),sel:Object.assign({},kbzhuFc.S.fc.sel),go:(document.querySelector('#fcImp [data-act="fcImpGo"]')||{disabled:true}).disabled};});
const go=async()=>{await p.click('#fcImp [data-act="fcImpGo"]');await p.waitForTimeout(250);};
const nOps=t=>p.evaluate(t=>Object.keys(kbzhuFc.S.fc.ops[t]||{}).length,t);
const shot=async n=>{if(process.env.SHOT){const e=await p.$('#fcImp')||await p.$('.fctypes');if(e)await e.screenshot({path:'/tmp/fc1c-'+n+'.png'});}};

// 2.6 до загрузки: подсказки по слотам и напоминание о двух ревизиях
let ty=await T('.fctypes');
ok(/не загружено/.test(ty)&&/Обязательные колонки: Дата, Номенклатура, Количество, Сумма/.test(ty),'слоты: «не загружено» и обязательные колонки');
ok(/Нужны две ревизии: на начало \(01\.09\.2026\) и на конец периода \(30\.09\.2026\).*на начало — нет, на конец — нет/.test(ty),'напоминание о ревизиях на обе границы — до загрузки');

// Пример 1. Ведомость с регистраторами: свёртка, сверка, период и объект из шапки
await open('moves','vedomost.json','Товары 01.08-31.10.xls');
let r=await im();
ok(r.form==='moves'&&r.ops===25&&r.sk===0&&!r.bl.length,'ведомость: 25 позиций, 0 пропущено, загрузка разрешена ('+r.ops+'/'+r.sk+')');
ok(r.sel.from==='2026-08-01'&&r.sel.to==='2026-10-31','период из шапки подставлен: '+r.sel.from+' – '+r.sel.to);
let t=await T('#fcImp');
ok(/Строк регистраторов\s*\d+ — свёрнуты до итогов по позициям/.test(t)&&/Итоги сходятся\s*25 из 25/.test(t),'регистраторы свёрнуты, итоги 25 из 25 сходятся');
ok(/Период и объект подставлены из шапки отчёта/.test(t),'подпись о подстановке из шапки');
ok(/такого объекта в списке нет, выбран «Буфет №2»/.test(t),'объекта из шапки нет — предупреждение до загрузки');
await p.click('#fcImp [data-act="fcObjNew"]');await p.waitForTimeout(150);
r=await im();ok(/Столовая №1/.test(r.sel.objName),'объект добавлен и выбран: '+r.sel.objName);
await p.click('#fcImp [data-act="fcSelBack"]');await p.waitForTimeout(150);
t=await T('#fcImp');ok(/В шапке отчёта период 01\.08\.2026 – 31\.10\.2026, а выбран 01\.09\.2026 – 30\.09\.2026/.test(t),'после возврата прежнего периода — предупреждение о несовпадении');
await shot('mismatch');
await p.click('#fcImp [data-act="fcSelHead"]');await p.waitForTimeout(150);
t=await T('#fcImp');ok(!/а выбран 01\.09/.test(t),'«Взять период из файла» снимает предупреждение о периоде');
if(/а выбран объект/.test(t)){await p.click('#fcImp [data-act="fcObjHead"]');await p.waitForTimeout(150);}
await go();
ok(await nOps('moves')===25,'ведомость загружена: 25 операций');
const mv=await p.evaluate(()=>Object.values(kbzhuFc.S.fc.ops.moves).find(o=>/Ананас/.test(o.nm)));
ok(mv&&mv.open===3.8&&mv.in===28.42&&mv.out===20.243&&mv.close===11.977,'позиция: начало 3,8 / приход 28,42 / расход 20,243 / конец 11,977');

// Пример 2. Ревизия без колонки даты: дата из заголовка / имени файла после подтверждения
await open('revision','reviziya.json','Ревизия 30.09.xls');
r=await im();t=await T('#fcImp');
ok(r.form==='revision'&&r.ops===40&&r.sk===0,'ревизия: 40 позиций, 0 пропущено');
ok(r.go===true&&/Предлагаем дату из заголовка документа \(совпадает с датой в имени файла\): 30\.09\.2026/.test(t),'без подтверждения даты загрузка закрыта, предложена 30.09.2026');
const rv2=FX('reviziya.json');rv2[0][1]='Результаты пересчета товаров № 1';
await open('revision',rv2,'Ревизия 30.09.xls');t=await T('#fcImp');
ok(/Предлагаем дату из имени файла: 30\.09\.2026/.test(t),'нет даты в заголовке — дата из имени файла «Ревизия 30.09.xls»');
await shot('revdate');
await p.click('#fcImp [data-act="fcRevOk"]');await p.waitForTimeout(150);
r=await im();ok(r.go===false&&/подтверждена/.test(await T('#fcImp')),'после подтверждения загрузка разрешена');
await go();
const rv=await p.evaluate(()=>Object.values(kbzhuFc.S.fc.ops.revision));
ok(rv.length===40&&rv.every(o=>o.d==='2026-09-30'),'ревизия загружена: 40 строк с датой 30.09.2026');

// Пример 3. Закупки с группировкой: строки детализации, итоги групп не импортируются, контроль по группам
const Z=FX('zakupki.json');const det=Z.filter(x=>/^\d{2}\.\d{2}\.\d{4}/.test(String(x[0]))).length;
await open('receipts',Z,'Закупки 01.08-31.10.xls');
r=await im();t=await T('#fcImp');
ok(r.form==='grouped'&&r.ops===det&&r.sk===0&&!r.bl.length,'закупки: '+r.ops+' строк детализации из '+det+', 0 пропущено');
ok(/Итоговых строк групп\s*30 — не загружаются/.test(t)&&/Количество по строкам = итогу группы\s*\d+ из 30/.test(t),'итоги групп не загружаются, контроль по группам показан');
await shot('grouped');
await go();
const rc=await p.evaluate(()=>Object.values(kbzhuFc.S.fc.ops.receipts));
ok(rc.length===det&&rc.every(o=>o.d&&o.sup&&o.wh&&o.q>0&&o.s>0&&/^сводный отчёт «Закупки 01\.08-31\.10\.xls»/.test(o.doc)),'каждая строка: дата, склад, поставщик, количество, сумма, документ «сводный отчёт»');
const a1=rc.find(o=>/Ананас/.test(o.nm)&&o.d==='2026-09-04');ok(a1&&Math.abs(a1.s-342.24*5.8)<0.01,'сумма = цена × количество (342,24 × 5,8)');
// без детализации — отказ
await open('receipts','zakupki_bez_detalizacii.json','Закупки итоги.xls');
r=await im();t=await T('#fcImp');
ok(r.rej&&/строк детализации с датой, складом, поставщиком, ценой и количеством в нём нет: 30 итоговых строк позиций/.test(t)&&!/fcImpGo/.test(await p.evaluate(()=>document.querySelector('#fcImp').innerHTML)),'закупки без детализации: явный отказ, кнопки загрузки нет');
ok(await nOps('receipts')===det,'ничего не добавлено');

// Пример 4. Валовая прибыль → продажи: отказ, сверка выручки
await open('sales','valovaya.json','Прибыль 01.09-31.10.xls');
t=await T('#fcImp');
ok(/Файл не загружен\. Это «Валовая прибыль розницы» \(периодичность: месяц\): в ней нет дат продаж и количества порций/.test(t)&&/нужен отчёт по продажам с количеством/.test(t)&&/Загрузить в слот «Выручка и себестоимость/.test(t),'валовая прибыль: целевое сообщение');
await p.click('#fcImp [data-act="fcGross"]');await p.waitForTimeout(100);
t=await T('#fcImp');ok(/Сверка выручки за период 01\.09\.2026 – 31\.10\.2026/.test(t)&&/Выручка/.test(t)&&/не загружаются как продажи/.test(t),'режим «сверка выручки за период»');
await shot('gross');
ok(await nOps('sales')===0,'продаж 0');

// Примеры 5–6. Карточки счетов
await open('writeoff','kartochka_91_02.json','Карточка счета 91.02.xlsx');t=await T('#fcImp');
ok(/Карточка счета 91\.02.*Списание недостач товаров/.test(t)&&/табличная часть документа «Списание недостач товаров»: Товар, Ед\. изм\., Количество, Причина/.test(t)&&!/нет названия/.test(t),'91.02: целевое сообщение про «Списание недостач товаров»');
await shot('card91');
await open('writeoff','kartochka_26.json','Карточка счета 26.xlsx');t=await T('#fcImp');
ok(/Карточка счета 26.*Внутреннее потребление/.test(t)&&/«Внутреннее потребление товаров» по номенклатуре/.test(t),'26: целевое сообщение про внутреннее потребление');
await open('output','kartochka_26.json','Карточка счета 26.xlsx');t=await T('#fcImp');
ok(/«Производство без заказа» по блюдам с количеством порций/.test(t),'слот «выпуск»: подсказка про «Производство без заказа»');
ok(await nOps('writeoff')===0&&await nOps('output')===0,'списаний и выпуска 0');
// отчёт не в своём слоте
await open('moves',Z,'Закупки 01.08-31.10.xls');t=await T('#fcImp');
ok(/он для слота «Поступления», а выбран слот «Движение товаров»/.test(t),'закупки в слоте «Движение»: отказ');
await p.click('#fcImp [data-act="fcImpAs"]');await p.waitForTimeout(150);r=await im();
ok(r.form==='grouped'&&!r.rej,'кнопка «Загрузить в слот «Поступления»» открывает правильный слот');
await p.click('#fcImp [data-act="fcImpCancel"]');

// 2.1 обычная таблица: >30 % пропусков и нет обязательных колонок
const W=[['Дата','Номенклатура','Ед. изм.','Количество','Причина']];
for(let i=0;i<10;i++)W.push(['1'+i+'.09.2026','Позиция '+i,i<4?'ящ':'кг',String(i+1),'порча']);
await open('writeoff',W,'Списания.csv');r=await im();t=await T('#fcImp');
ok(r.ops===6&&r.sk===4&&r.go===true&&/Загрузка не применяется\..*Пропущено 4 из 10 строк \(40 %\) — больше 30 %/.test(t),'40 % пропусков: загрузка не применяется');
ok(/4 × единица «…» не распознана/.test(t)&&/Какой отчёт нужен для слота «Списания и внутреннее потребление»/.test(t),'причины сгруппированы, инструкция по отчёту');
await shot('skip40');
await p.click('#fcImp details.fcsk summary');
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#fcImp [data-act="fcSkCsv"]')]);
const sc=fs.readFileSync(await dl.path(),'utf8').trim().split(/\r?\n/);
ok(sc.length===5&&/Строка файла;Позиция;Причина/.test(sc[0])&&/^2;Позиция 0;единица «ящ»/.test(sc[1]),'CSV всех пропущенных строк (4 + шапка)');
await open('writeoff',[['Дата','Номенклатура','Причина'],['10.09.2026','Мука','порча']],'Списания2.csv');t=await T('#fcImp');
ok(/Загрузка не применяется: не найдены обязательные колонки — Количество/.test(t),'нет колонки «Количество»: загрузка не применяется');
await p.click('#fcImp [data-act="fcImpCancel"]');await p.waitForTimeout(150);

// 2.6 статусы после загрузок и отказов
ty=await T('.fctypes');
const row=k=>p.evaluate(k=>{const e=document.querySelector('.fctrow[data-t="'+k+'"] .tsel');return e?e.textContent.replace(/\s+/g,' '):'';},k);
ok(/Распознано и загружено строк: 25/.test(await row('moves')),'статус «Движение»: '+await row('moves'));
ok(/Отклонено.*Прибыль 01\.09-31\.10\.xls.*Валовая прибыль/.test(await row('sales')),'статус «Продажи»: отклонено с причиной');
ok(/Отклонено.*Списания2\.csv.*Количество/.test(await row('writeoff')),'статус «Списания»: последняя попытка отклонена');
ok(/Отклонено.*Карточка счета 26/.test(await row('output')),'статус «Выпуск»: отклонено');
await p.evaluate(()=>{const s=kbzhuFc.S.fc.sel;s.from='2026-09-01';s.to='2026-09-30';kbzhuC1.render();});
ok(/на начало — нет, на конец — есть/.test(await T('.fctypes')),'ревизия 30.09: на конец — есть, на начало — нет');
await shot('slots');
if(process.env.SHOT){const e=await p.$('.fctypes');if(e)await e.screenshot({path:'/tmp/fc1c-slots.png'});}

// 2.7 большой файл: ход чтения виден (файл через поле загрузки, CSV)
const big=FX('vedomost.json');const tmp=path.join(os.tmpdir(),'Товары 01.08-31.10.csv');fs.writeFileSync(tmp,csv(big));
await p.evaluate(()=>{window.__seenRead=false;new MutationObserver(()=>{if(document.querySelector('#fcRead'))window.__seenRead=document.querySelector('#fcRead').textContent;}).observe(document.body,{childList:true,subtree:true});kbzhuFc.S.fc.pendType='moves';window.__fl=[];const F=window.flash;});
await p.setInputFiles('#fcFile',{name:'Товары 01.08-31.10.csv',mimeType:'text/csv',buffer:Buffer.from(csv(big),'utf8')});await p.waitForSelector('#fcImp',{timeout:15000}).catch(async e=>{console.log('DBG',await p.evaluate(()=>JSON.stringify({toast:document.querySelector('#toast').textContent,rd:kbzhuFc.S.fc.reading,tab:kbzhuFc.S.tab,view:kbzhuFc.S.fc.view,imp:!!kbzhuFc.S.fc.imp,obj:kbzhuFc.S.fc.sel.obj,pt:kbzhuFc.S.fc.pendType})),await p.evaluate(()=>document.querySelector('#view').textContent.slice(0,200)));throw e;});
const seen=await p.evaluate(()=>window.__seenRead);

ok(seen&&/Чтение файла/.test(seen),'ход загрузки показан: '+String(seen).slice(0,80));
r=await im();ok(r.form==='moves'&&r.ops===25,'тот же файл в CSV: 25 позиций');
await p.click('#fcImp [data-act="fcImpCancel"]');

// Загрузка цен: файл другого вида — отказ с причиной
await p.evaluate(()=>{kbzhuC1.S.tab='base';kbzhuC1.S.bsub='price';kbzhuC1.render();});
const tmp2=path.join(os.tmpdir(),'Карточка счета 91.02.csv');fs.writeFileSync(tmp2,csv(FX('kartochka_91_02.json')));
await p.setInputFiles('#c1File',{name:'Карточка счета 91.02.csv',mimeType:'text/csv',buffer:Buffer.from(csv(FX('kartochka_91_02.json')),'utf8')});await p.waitForSelector('#c1Rej',{timeout:10000});
t=await T('#c1Rej');ok(/Цены из файла не загружены/.test(t)&&/Карточка счета 91\.02/.test(t)&&/Какой отчёт нужен/.test(t),'цены: карточка счета — отказ');
const tmp3=path.join(os.tmpdir(),'Товары.csv');fs.writeFileSync(tmp3,csv(big));
await p.setInputFiles('#c1File',{name:'Товары.csv',mimeType:'text/csv',buffer:Buffer.from(csv(big),'utf8')});await p.waitForTimeout(500);
t=await T('#c1Rej');ok(/Ведомость по товарам на складах/.test(t),'цены: ведомость — отказ с подсказкой про слот «Движение товаров»');
if(process.env.SHOT){const e=await p.$('#c1Rej');if(e)await e.screenshot({path:'/tmp/fc1c-c1rej.png'});}
ok(!(await p.$('#c1Card')),'карточка загрузки цен не открыта');
ok(!errs.length,'ошибок JS нет '+errs.join('|'));
console.log(fail?'ИТОГ: FAIL '+fail:'ИТОГ: OK');await br.close();process.exit(fail?1:0);})();
