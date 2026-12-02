/* Этап 2.5.1: сопоставление позиций отчёта о прибыли с ТТК — номер + название, суффикс варианта, выбор по выходу, расхождение выхода */
const {chromium}=require(process.env.PW_MODULE||'playwright');const path=require('path'),fs=require('fs');
const FX=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/fc1c',f),'utf8'));
let fail=0;const ok=(c,m)=>{console.log((c?'  ✓ ':'FAIL ')+m);if(!c)fail++;};
(async()=>{const b=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined});const p=await b.newPage();
p.on('pageerror',e=>{console.log('pageerror',e.message);fail++;});
const T=async s=>(await p.textContent(s)||'').replace(/\s+/g,' ');
await p.goto('file://'+path.resolve('kbzhu.html'));
await p.evaluate(()=>{localStorage.clear();localStorage.setItem('kbzhu:tab','fc');});await p.reload();
await p.waitForFunction(()=>window.kbzhuFc&&kbzhuFc.S.fc.ld,null,{timeout:20000});
/* разбор номеров: базовый номер + суффикс варианта */
const nums=await p.evaluate(()=>['СМ Салат ТТК №771/2','СМ Пицца 170г ТТК №26/1','Суп ТТК 3','Тефтели 80/40г ТТК № 459','Пирожок СП ТТК№37'].map(s=>{const n=kbzhuFc.gNum(s);return n.b+'/'+n.v;}));
ok(nums.join(' ')==='771/2 26/1 3/ 459/ 37/','разбор номеров: '+nums.join(' '));
const ws=await p.evaluate(()=>['СМ Суп кудрявый с курочкой 250/10г ТТК № 362','СМ Чай черный с сахаром 200/15г ТТК 3','Котлета 1/100 г ТТК №14','Салат 250 г','Картофель 1,5 кг','Морс 250 мл ТТК №12','СМ Пицца 4 сыра 300г ТТК №26/1','Блюдо ТТК №250/10'].map(s=>kbzhuFc.gW(s)));
ok(ws.join(' ')==='260 215 100 250 1500 250 300 ','составной выход: '+ws.join(' '));
const tk=await p.evaluate(()=>kbzhuFc.gTok('СМ Салат «Цезарь с курицей» 140г СП Ж ТТК №771/1').join(' '));
ok(tk==='салат цезарь курицей','название без пометок 1С: «'+tk+'»');
await p.evaluate(()=>{const S=kbzhuFc.S,g=S.region||'main';
  S.ings.zz2={name:'Бедро',p:20,f:5,c:0,kind:'table',source:'',price:400,priceUnit:'kg',packG:1000};
  const rr=(n,num,out,sell)=>({name:n,output:out,rows:[{ing:'zz2',in:'Бедро',net:80,gross:80,share:100}],ref:{},ttk:{num:num},sell:{[g]:sell}});
  Object.assign(S.recipes,{
    q1:rr('Чиабатта с курицей','1481',210,250),            /* номер как у «Хот-дог … ТТК №1481» — другое блюдо */
    q2:rr('Пицца домашняя','26',170,170),                 /* в отчёте №26/1 */
    q3:rr('Салат «Цезарь с курицей» 1/140 г','771',140,250),
    q4:rr('Салат «Цезарь с курицей» 1/260 г','771',260,400),
    q5:rr('Сэндвич с курицей','494',170,200),q6:rr('Шаурма с курицей','761',200,260),
    q7:rr('Пирожок печёный с картофелем и луком','37',60,60),   /* в отчёте 130г — выход расходится */
    q8:rr('Завтрак по-французски','1275',195,300),
    q9:rr('Лодочка с творогом и сыром 1/60','1284',60,90),q10:rr('Лодочка с творогом и сыром 1/90','1284',90,120)});
  const s=S.fc.sel;s.objs=['Буфет №2'];s.obj='bufet-2';s.objName='Буфет №2';s.from='2026-10-01';s.to='2026-10-31';kbzhuC1.render();});
await p.evaluate(rows=>{kbzhuFc.open('gross',rows,'valovaya.xlsx');kbzhuC1.render();},FX('valovaya.json'));
for(const a of ['fcObjNew','fcObjHead'])if(await p.$('#fcImp [data-act="'+a+'"]'))await p.click('#fcImp [data-act="'+a+'"]');
await p.click('#fcImp [data-act="fcImpGo"]');await p.waitForTimeout(200);
await p.evaluate(()=>{const s=kbzhuFc.S.fc.sel;s.from='2026-09-01';s.to='2026-09-30';kbzhuFc.S.fc.view='res';kbzhuC1.render();});await p.waitForTimeout(150);
const sm=await p.evaluate(()=>{const S=kbzhuFc.S,g=S.region||'main',rr=(n,num,out)=>({name:n,output:out,rows:[{ing:'zz2',in:'Бедро',net:80,gross:80,share:100}],ref:{},ttk:{num:num},sell:{[g]:100}});
  S.recipes.qs=rr('Суп кудрявый с курочкой','362',260);S.recipes.qt=rr('Чай черный с сахаром','3',215);
  const a=kbzhuFc.gMatch({nm:'СМ Суп кудрявый с курочкой 250/10г ТТК № 362'}),b=kbzhuFc.gMatch({nm:'СМ Чай черный с сахаром 200/15г ТТК 3'});delete S.recipes.qs;delete S.recipes.qt;return[a,b];});
ok(sm[0].id==='qs'&&!sm[0].note&&sm[1].id==='qt'&&!sm[1].note,'суп 250/10 г ↔ карта 260 г и чай 200/15 г ↔ 215 г — без ложной пометки о выходе');
const R=await p.evaluate(()=>kbzhuFc.S.fc.lastRes),G=R.gross,it=n=>G.est.items.find(x=>n.test(x.nm));
const hd=G.numMis.find(x=>/Хот-дог/.test(x.nm));
ok(hd&&hd.cand[0]==='Чиабатта с курицей'&&!it(/Хот-дог/),'«Хот-дог … ТТК №1481» не сопоставлен с «Чиабатта» (номер совпал, название другое)');
ok(it(/Цезарь с курицей.? 140г/)&&it(/Цезарь с курицей.? 140г/).rec==='Салат «Цезарь с курицей» 1/140 г','Цезарь 140г №771/1 → карта 1/140 г (выбор по выходу)');
ok(it(/Цезарь с курицей.? 260г/)&&it(/Цезарь с курицей.? 260г/).rec==='Салат «Цезарь с курицей» 1/260 г','Цезарь 260г №771/2 → карта 1/260 г');
ok(it(/Пицца домашняя/)&&it(/Пицца домашняя/).rec==='Пицца домашняя','Пицца №26/1 → ТТК №26 (суффикс варианта не мешает)');
ok(it(/Сэндвич с курицей/)&&it(/Шаурма/),'Сэндвич №494/1 и Шаурма №761/1 сопоставлены');
ok(it(/Французский завтрак/)&&it(/Французский завтрак/).rec==='Завтрак по-французски','Французский завтрак №1275 по-прежнему сопоставлен');
const pr=it(/Пирожок печеный с картофелем/);
ok(pr&&/выход отчёта 130 г ≠ карты 60 г, расход по карте/.test(pr.note)&&G.outMis.length===1,'Пирожок 130г ↔ карта 60 г: сопоставлен только с явной пометкой');
const ld=G.un.find(x=>/Лодочка/.test(x.nm));
ok(ld&&/неоднозначно/.test(ld.why)&&!it(/Лодочка/),'две карты №1284 с выходом 60 и 90 г при 130г в отчёте — неоднозначно');
ok(it(/Чиабатта/)&&it(/Чиабатта/).how==='по названию без пометок 1С','Чиабатта №1319 (номера нет среди ТТК) — по точному названию');
ok(G.un.length>0&&G.un.every(x=>x.rev>=0),'перепродажа и прочее не сопоставлено, с суммами выручки: '+G.un.length);
let t=await T('#fcRes');
ok(/Фудкост по отчёту о прибыли[^·]*· период отчёта 01\.09\.2026 – 31\.10\.2026/.test(t),'плитка: период самого отчёта 01.09–31.10 при фильтре 01.09–30.09');
t=await T('#fcGross');
ok(/Номер совпал, название другое \(1/.test(t)&&/Хот-дог[^—]*— карта с этим номером: «Чиабатта с курицей»/.test(t),'список «номер совпал, название другое» с кандидатом');
ok(/Выход в отчёте отличается от карты больше чем на 10 %/.test(t),'сводная строка расхождений выхода');
console.log('ИТОГ: '+(fail?'FAIL '+fail:'OK'));await b.close();process.exit(fail?1:0);})();
