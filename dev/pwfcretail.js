/* 111.8: «Отчет о розничных продажах» — печатная форма 1С, документы подряд на одном листе (обезличенный образец fixtures/fc1c/roznica.json) */
const { chromium } = require(process.env.PW_MODULE || 'playwright');const path=require('path'),fs=require('fs');
const FX=n=>JSON.parse(fs.readFileSync(path.join('fixtures/fc1c',n),'utf8'));
(async()=>{const br=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,args:['--no-sandbox']});
const p=await (await br.newContext({viewport:{width:1300,height:1000}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
let fail=0,n=0;const ok=(c,m)=>{n++;console.log((c?'ok  ':'FAIL')+' '+m);if(!c)fail++;};
const T=s=>p.evaluate(s=>{const e=document.querySelector(s);return e?e.textContent.replace(/\s+/g,' ').trim():'';},s);
await p.goto('file://'+path.resolve(process.argv[2]||'kbzhu.html'));
await p.evaluate(()=>{localStorage.clear();localStorage.setItem('kbzhu:tab','fc');localStorage.setItem('kbzhu:whatsnew','999');});await p.reload();
await p.waitForFunction(()=>window.kbzhuFc&&kbzhuFc.S.fc.ld,null,{timeout:20000});
await p.evaluate(()=>{const s=kbzhuFc.S.fc.sel;s.objs=['Буфет №2'];s.obj='bufet-2';s.objName='Буфет №2';s.from='2026-09-01';s.to='2026-09-05';kbzhuFc.S.tab='fc';kbzhuC1.render();});
const open=(t,rows,name)=>p.evaluate(([t,rows,name])=>{kbzhuFc.open(t,rows,name);},[t,rows,name]).then(()=>p.waitForTimeout(200));
const im=()=>p.evaluate(()=>{const im=kbzhuFc.S.fc.imp;const P=im.parsed;return{form:im.A.form.id,rej:im.A.rej,ops:P?P.ops.map(o=>[o.d,o.nm,o.q,o.s]):[],sk:P?P.skipped.length:0,bl:kbzhuFc.blockers(im),iss:P?P.issues.map(x=>x.txt):[]};});
const R=FX('roznica.json');
// 1. распознавание и строки
await open('sales',R,'Продажи сентябрь.xlsx');
let r=await im(),t=await T('#fcImp');
ok(r.form==='retail'&&!r.rej&&r.sk===0&&!r.bl.length,'распознана печатная форма, пропусков 0, загрузка разрешена: '+JSON.stringify(r.bl));
ok(/Распознан отчёт 1С: «Отчет о розничных продажах \(документы подряд\)»/.test(t),'подпись формы');
ok(r.ops.length===9,'строк товаров 9 (3+2+3+1): '+r.ops.length);
const E=[['2026-09-01','Хлеб пшеничный 40г',8,48],['2026-09-01','Сырники со сметаной 130/20г',1,150],['2026-09-01','Плов с курицей',6,1320],['2026-09-01','Хлеб пшеничный 40г',8,48],['2026-09-01','Компот 200мл',2,100],
  ['2026-09-02','Суп с фрикадельками 250/32г',4,440],['2026-09-02','Чай с сахаром 200г',3,240],['2026-09-02','Котлета 0,5 порции',0.5,45],['2026-09-04','Салат Мимоза 100г',3,330]];
ok(JSON.stringify(r.ops)===JSON.stringify(E),'позиционно: дата из заголовка документа, товар, количество, сумма — все 9 строк как в документах');
ok(/Документов\s*4/.test(t)&&/Строк товаров\s*9/.test(t)&&/Дней с продажами\s*3/.test(t)&&/Даты документов\s*01\.09\.2026 – 04\.09\.2026/.test(t),'сводка: документов 4, строк 9, дней 3, даты 01.09–04.09');
ok(/Итоги документов сходятся\s*3 из 4/.test(t)&&/ЦБ-4 от 04\.09\.2026: сумма строк 330,00, а «Итого» 400,00; «Итого» 400,00, а «на сумму» 330,00/.test(t),'сверка по документам: ЦБ-4 не сходится, причина названа');
ok(/Несколько документов за день — продажи складываются: 01\.09\.2026 \(ЦБ-1, ЦБ-2\)/.test(t),'два документа за 01.09 — складываются');
ok(/нет документов за будни: 1 дн\. — 03\.09/.test(t),'пропущенный будний день 03.09 (05.09 — суббота, не считается)');
ok(r.iss.some(x=>/Итог суммы в отчёте \(2\s791,00\) не сходится с суммой строк \(2\s721,00\)/.test(x)),'общая сверка: сумма «Итого» документов против строк: '+r.iss.join(' | '));
// 2. загрузка и повторная загрузка того же файла
await p.click('#fcImp [data-act="fcImpGo"]');await p.waitForTimeout(300);
const ops=await p.evaluate(()=>Object.values(kbzhuFc.S.fc.ops.sales||{}));
ok(ops.length===9&&ops.every(o=>o.obj==='bufet-2'&&o.u==='шт'),'загружено 9 операций продаж объекта «Буфет №2», ед. шт');
ok(ops.filter(o=>o.nm==='Хлеб пшеничный 40г'&&o.d==='2026-09-01').length===2,'одинаковые строки двух документов одного дня — две операции, не одна');
await open('sales',R,'Продажи сентябрь.xlsx');t=await T('#fcImp');
ok(/Будет добавлено\s*0/.test(t)&&/Уже были загружены\s*9/.test(t),'повторная загрузка того же файла — дублей нет');
await p.click('#fcImp [data-act="fcImpCancel"]');await p.waitForTimeout(150);
// 3. строка товара без количества — загрузка закрыта
const R2=JSON.parse(JSON.stringify(R));const ri=R2.findIndex(x=>x[3]==='Плов с курицей');R2[ri][39]='';
await open('sales',R2,'Продажи без количества.xlsx');r=await im();t=await T('#fcImp');
ok(r.bl.some(x=>/Строк товаров без даты, количества или суммы: 1/.test(x))&&/Не распознаны строки товаров \(1\)/.test(t)&&/строка \d+ \(документ ЦБ-1\): Плов с курицей/.test(t),'строка без количества — загрузка закрыта, строка названа');
await p.click('#fcImp [data-act="fcImpCancel"]');await p.waitForTimeout(150);
// 4. не тот слот — отказ с переходом в «Продажи»
await open('receipts',R,'Продажи сентябрь.xlsx');r=await im();t=await T('#fcImp');
ok(r.rej&&/Это отчёт «Отчет о розничных продажах \(документы подряд\)» — он для слота «Продажи»/.test(t)&&!!(await p.$('#fcImp [data-act="fcImpAs"][data-t="sales"]')),'в слоте «Поступления» — отказ и кнопка «Загрузить в слот «Продажи»»');
// 5. обычная таблица продаж с колонкой «Дата» распознаётся по-прежнему
await open('sales',[['Дата','Блюдо','Количество','Сумма'],['01.09.2026','Плов',2,440]],'таблица.xlsx');r=await im();
ok(r.form==='table'&&r.ops.length===1&&!r.bl.length,'обычная таблица с колонкой «Дата» — без изменений');
ok(!errs.length,'ошибок на странице нет '+errs.join('; '));
console.log(fail?'PWFCRETAIL FAIL '+fail+' из '+n:'PWFCRETAIL OK '+n+'/'+n);await br.close();process.exit(fail?1:0);})().catch(e=>{console.log('FAIL',e);process.exit(1);});
