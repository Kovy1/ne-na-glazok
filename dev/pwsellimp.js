/* 111.14: цены продажи из файла — сопоставление названий прейскуранта с блюдами меню и ручной выбор */
const { chromium } = require(process.env.PW_MODULE || 'playwright');const path=require('path');
(async()=>{const br=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,args:['--no-sandbox']});
const p=await (await br.newContext({viewport:{width:1100,height:1000}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
let fail=0,n=0;const ok=(c,m)=>{n++;console.log((c?'ok  ':'FAIL')+' '+m);if(!c)fail++;};
await p.goto('file://'+path.resolve(process.argv[2]||'kbzhu.html'));
await p.evaluate(()=>{localStorage.clear();localStorage.setItem('kbzhu:tab','menu');localStorage.setItem('kbzhu:whatsnew','999');});await p.reload();
await p.waitForFunction(()=>window.kbzhuFc&&window.kbzhuC1,null,{timeout:20000});await p.waitForTimeout(500);
const regs=await p.evaluate(()=>{const S=kbzhuFc.S;S.cfg.regions={list:[{id:'main',name:'Москва'},{id:'spb',name:'Санкт-Петербург'}]};const g=S.region='main',other='spb';
  const mk=(name,output,x)=>Object.assign({name,output,rows:[]},x||{});
  S.recipes={a1:mk('Рассольник 250/20г (ТТК №11)',270),a2:mk('Капуста белокачаная жаренная 150г',150),a3:mk('Блинчики с джемом в ассортименте 100г',100),
    a4:mk('Блинчики с грибами 168г',168),a5:mk('Блинчики с творогом 180г',180),a6:mk('Блинчики с мясом 157г',157,{arch:1}),a7:mk('Макароны с ветчиной и сыром',200),
    a8:mk('Запеканка творожная 150г',150),a9:mk('Суп сырный с курочкой 250г',250,{sell:{[g]:105}}),b1:mk('Котлета рыбная 100г',100),b2:mk('Котлета рубленая 100г',100),b3:mk('Комплекс 1/2',300),
    b4:mk('Плов 200г',200),b5:mk('Плов 200г',210)};
  if(other){S.recipes.c1=mk('Борщ 300г · '+S.cfg.regions.list.find(x=>x.id===other).name,300,{reg:other});S.recipes.c2=mk('Азу 180г · '+S.cfg.regions.list.find(x=>x.id===g).name,180,{reg:g});}
  kbzhuC1.render();return{g,other};});
const csv=['Наименование;Ед;Стоимость','Рассольник 250/20;шт;110','Капуста белокачанная жаренная 150г;шт;60','Блинчики с джемом в ассортименте 100г;шт;50','Блинчики с джемом в ассортименте 130г;шт;60',
 'Блинчики с мясом 157г;шт;140','Блинчики с ветчиной и сыром 170г;шт;135','Запиканка творожная 150г;шт;90','Суп сырный с курочкой 250;шт;105','Котлета рыбная 100г;шт;120','Плов 200г;шт;150','Борщ 300г;шт;95','Азу 180г;шт;170'].join('\n');
await p.setInputFiles('#sxFile',{name:'прейскурант.csv',mimeType:'text/csv',buffer:Buffer.from(csv,'utf8')});await p.waitForSelector('#sxCard');
const st=()=>p.evaluate(()=>{const m=kbzhuFc.S.sx.m,f=e=>[e.id,e.price,e.how];return{upd:m.upd.map(f),same:m.same.map(f),sim:m.sim.map(f),miss:m.miss.map(i=>[i.name,i.why,(i.near||[]).join('; ')]),amb:m.amb.map(i=>i.name),dup:m.dup.map(i=>i.name)};});
const has=(l,id,pr)=>l.some(e=>e[0]===id&&e[1]===pr);
let r=await st();console.log(JSON.stringify(r));
ok(has(r.upd,'a1',110),'«Рассольник 250/20» = «Рассольник 250/20г»');
ok(has(r.upd,'a2',60),'«белокачанная» = «белокачаная»');
ok(has(r.upd,'a3',50)&&!has(r.upd,'a3',60)&&r.miss.some(m=>/130г/.test(m[0])&&/порция/.test(m[1])),'порция 130г не заменяет цену блюда 100г');
ok(has(r.same,'a9',105),'«250» = «250г», цена та же — без изменений');
ok(has(r.sim,'a8',90),'опечатка «Запиканка» — в «Похожие», сама не загружается');
ok(has(r.upd,'b1',120)&&!r.upd.some(e=>e[0]==='b2'),'«рыбная» и «рубленая» не спутаны');
ok(r.miss.some(m=>/с мясом/.test(m[0])&&m[1]==='есть в архиве'),'блюдо в архиве — написано, где оно');
if(regs.other)ok(r.miss.some(m=>/Борщ/.test(m[0])&&/в регионе/.test(m[1]))&&has(r.upd,'c2',170),'карта другого региона названа, карта своего региона с припиской найдена');
ok(r.amb.includes('Плов 200г'),'два одинаковых блюда — неоднозначно');
ok(!r.upd.concat(r.same,r.sim).some(e=>['a4','a5','a7'].includes(e[0])),'другие блюда цену не получили');
const pick=async(nm,v)=>{const i=p.locator('#sxCard .sxrow',{hasText:nm}).locator('.sxpick').first();await i.fill(v);await i.dispatchEvent('change');await p.waitForTimeout(150);};
await pick('Блинчики с ветчиной','Макароны');r=await st();ok(!r.upd.some(e=>e[2]==='pick'),'неполное название не принимается');
await pick('Блинчики с ветчиной','Макароны с ветчиной и сыром');r=await st();ok(has(r.upd,'a7',135)&&r.upd.some(e=>e[0]==='a7'&&e[2]==='pick'),'ручной выбор попал в «Что изменится»');
await pick('Блинчики с джемом в ассортименте 130г','Блинчики с джемом в ассортименте 100г');r=await st();ok(has(r.upd,'a3',60)&&r.dup.some(x=>/100г/.test(x)),'ручной выбор важнее автоматического');
await p.locator('#sxCard .sxrow',{hasText:'выбрано вручную для «Блинчики с джемом'}).locator('[data-act="sxUnpick"]').click();r=await st();ok(has(r.upd,'a3',50),'«Отменить» возвращает прежнюю пару');
await pick('Плов 200г','Плов 200г · выход 210 г');r=await st();ok(has(r.upd,'b5',150),'одинаковые названия различаются выходом');
if(process.env.SHOT)await p.locator('#sxCard').screenshot({path:process.env.SHOT});
await p.click('[data-act="sxApply"]');await p.waitForTimeout(200);
const s=await p.evaluate(g=>{const o={};for(const [k,v] of Object.entries(kbzhuFc.S.recipes))o[k]=v.sell&&v.sell[g];return o;},regs.g);
ok(s.a1===110&&s.a2===60&&s.a3===50&&s.a7===135&&s.b5===150&&!s.a8&&!s.b4&&!s.a6,'цены записаны: '+JSON.stringify(s));
ok(!errs.length,'ошибок страницы нет '+errs.join('|'));
console.log(fail?'FAIL '+fail:n+' OK');await br.close();process.exit(fail?1:0);})();
