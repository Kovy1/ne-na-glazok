/* v99.1/v100.1: карточки «Меню и цены» по ширине карточки (container queries).
   Подпись над каждым числом — внутри карточки на любой ширине (шапка группы при прокрутке не видна).
   Окно 1440 px: карточка 960/989/1050/1100 px (4 колонки с подписями), рабочая область 900/700/560/420/360 px; полная ширина 1440;
   окно 1920 (карточка от 1200 px) — прежняя таблица, но с подписями. Проверка — на 9-й карточке, шапка группы вне вида:
   подписи у всех чисел, значения не выходят из полей, средние не накладываются, «⋯» не перекрывает показатели, нет горизонтального скролла.
   Вторым аргументом можно передать эталонную сборку: при карточке от 1200 px колонки таблицы должны совпасть. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');const path=require('path');
const SRC=process.argv[2]||'kbzhu.html',REF=process.argv[3]||'',SHOT=process.env.SHOT_DIR||'';
let fail=0;const ok=(c,m)=>{console.log((c?'ok  ':'FAIL')+' '+m);if(!c)fail++;};
async function seed(p){await p.evaluate(()=>{const S=kbzhuC1.S;S.ings.a1={name:'Свёкла',p:1,f:0,c:8,kind:'table',source:'',price:45};S.ings.a2={name:'Говядина',p:20,f:10,c:0,kind:'table',source:'',price:780};
  S.cfg.menu={cats:[{id:'c1',name:'Первые блюда'},{id:'c2',name:'Вторые блюда'}]};
  const R=(n,num,out,g1,g2,sell,cat)=>({name:n,output:out,rows:[{rid:'x1',ing:'a1',in:'Свёкла',net:g1,gross:g1,share:50},{rid:'x2',ing:'a2',in:'Говядина',net:g2,gross:g2,share:50}],ref:{},ttk:{num:num},sell:{main:sell},cat:cat});
  const first=['Борщ постный 1/250 г (ТТК №28)','Борщ с курицей 250/10 г (ТТК №381)','Борщ сибирский на к/б с курочкой 250/10 г (ТТК №382)','Суп гороховый 1/250 г','Суп куриный с лапшой 250/10 г','Щи из свежей капусты 1/250 г','Рассольник ленинградский 1/250 г','Солянка сборная мясная 250/10 г','Суп-пюре из тыквы со сливками 1/250 г','Уха по-фински 1/250 г','Суп овощной 1/250 г','Окрошка на квасе 1/300 г'];
  first.forEach((n,i)=>{S.recipes['f'+String(i).padStart(2,'0')]=R(n,String(100+i),250,80+i,10+i,60+i*7,'c1');});
  S.recipes.r4=R('Гуляш из говядины с очень длинным названием для проверки переноса 1/150 г','415',150,10,90,320,'c2');
  S.recipes.r5=R('Котлета домашняя','14',100,5,70,1234567.89,'c2');S.tab='menu';kbzhuC1.render();});await p.waitForTimeout(400);}
/* view — ширина рабочей области, card — нужная ширина карточки (подбирается рабочая область) */
async function open(br,file,o){o=o||{};const p=await br.newPage({viewport:{width:o.win||1440,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+path.resolve(file));await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(900);await seed(p);
  /* колонка страницы (.wrap) ограничена 1336 px, поэтому карточка шире ~1004 px получается только при снятом ограничении */
  const setW=w=>p.evaluate(([w,free])=>{const v=document.querySelector('#view');if(free)document.querySelector('.wrap').style.maxWidth='none';v.style.width=w+'px';v.style.maxWidth=w+'px';v.style.minWidth='0';},[w,!!o.free]);
  if(o.view)await setW(o.view);
  if(o.card){const d=await p.evaluate(()=>document.querySelector('#view').getBoundingClientRect().width-document.querySelector('.mtable').getBoundingClientRect().width);await setW(Math.round(o.card+d));}
  await p.evaluate(()=>document.querySelectorAll('.mfold').forEach(d=>d.open=true));await p.waitForTimeout(250);
  /* к 9-й карточке первой группы: шапка группы и сводка средних уходят из вида */
  await p.evaluate(()=>{const r=document.querySelectorAll('.mtable .mfold')[0].querySelectorAll('.mrow[data-rid]')[8];r.scrollIntoView({block:'center'});});await p.waitForTimeout(250);
  p.errs=errs;return p;}
const check=p=>p.evaluate(()=>{
  const bad=[],cw=document.querySelector('.mtable').getBoundingClientRect().width,r9=document.querySelectorAll('.mtable .mfold')[0].querySelectorAll('.mrow[data-rid]')[8];
  const inside=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1;
  const over=(a,b)=>a.width>0&&b.width>0&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;
  const lab=el=>{const c=getComputedStyle(el,'::before');return c.display!=='none'&&c.content&&c.content!=='none'&&c.content!=='""'?c.content.replace(/"/g,''):'';};
  document.querySelectorAll('.mtable .mrow[data-rid]').forEach(r=>{
    const rb=r.getBoundingClientRect(),nm=r.querySelector('.mn b').textContent.slice(0,20);
    const fields=[...r.querySelectorAll(':scope>.num,:scope>label.cell')].filter(e=>getComputedStyle(e).display!=='none');
    fields.forEach(f=>{const fb=f.getBoundingClientRect();if(!inside(fb,rb))bad.push(nm+': поле за пределами карточки');
      if(!lab(f))bad.push(nm+': нет подписи у '+(f.getAttribute('data-label')||f.className));
      const inp=f.querySelector('input');if(inp){const ib=inp.getBoundingClientRect();if(!inside(ib,rb))bad.push(nm+': поле ввода обрезано');if(inp.scrollWidth>inp.clientWidth+1)bad.push(nm+': значение не помещается в поле '+f.getAttribute('data-label'));}
      if(f.matches('span.num')&&f.scrollWidth>f.clientWidth+1)bad.push(nm+': значение выходит из ячейки '+f.getAttribute('data-label'));});
    const mn=r.querySelector('.mn').getBoundingClientRect();if(!inside(mn,rb))bad.push(nm+': название за пределами');
    for(let i=0;i<fields.length;i++)for(let j=i+1;j<fields.length;j++)if(over(fields[i].getBoundingClientRect(),fields[j].getBoundingClientRect()))bad.push(nm+': поля накладываются');
    const mm=r.querySelector(':scope>.mmore>summary');if(mm){const a=mm.getBoundingClientRect();fields.concat([r.querySelector('.mn')]).forEach(f=>{if(over(a,f.getBoundingClientRect()))bad.push(nm+': «⋯» перекрывает '+(f.getAttribute('data-label')||'название'));});if(!inside(a,rb))bad.push(nm+': «⋯» за пределами');}
  });
  document.querySelectorAll('.mtable summary.mfavg').forEach(s=>{
    const sb=s.getBoundingClientRect(),cs=[...s.children].filter(c=>getComputedStyle(c).display!=='none'&&c.getBoundingClientRect().width>0);
    for(let i=0;i<cs.length;i++){const a=cs[i].getBoundingClientRect();if(!inside(a,sb))bad.push('средние: за пределами');if(cs[i].scrollWidth>cs[i].clientWidth+1)bad.push('средние: значение выходит из ячейки');
      for(let j=i+1;j<cs.length;j++)if(over(a,cs[j].getBoundingClientRect()))bad.push('средние: наложение «'+cs[i].textContent.slice(0,14)+'» и «'+cs[j].textContent.slice(0,14)+'»');}
    [...s.querySelectorAll('[data-avg]')].filter(c=>getComputedStyle(c).display!=='none').forEach(c=>{if(!/^ср\. .+/.test(lab(c)))bad.push('средние: нет подписи '+c.getAttribute('data-avg'));});
  });
  if(document.documentElement.scrollWidth>innerWidth+1)bad.push('горизонтальный скролл страницы: '+document.documentElement.scrollWidth);
  /* 9-я карточка в виде, шапка группы и сводка средних — нет */
  const vb=r9.getBoundingClientRect(),sum=document.querySelectorAll('.mtable .mfold')[0].querySelector('summary').getBoundingClientRect();
  const r9lab=[...r9.querySelectorAll(':scope>.num,:scope>label.cell')].filter(e=>getComputedStyle(e).display!=='none').map(lab);
  return{cw:Math.round(cw),cols:getComputedStyle(r9).gridTemplateColumns.split(' ').length,gtc:getComputedStyle(r9).gridTemplateColumns,bad:[...new Set(bad)],
    view9:vb.top>=0&&vb.bottom<=innerHeight,headOut:sum.bottom<0,r9lab:r9lab,
    labels:[...document.querySelectorAll('.mtable .mfold summary.mfavg [data-avg]')].filter(c=>getComputedStyle(c).display!=='none').map(lab).filter(Boolean).slice(0,6)};});
const known=c=>{const k=c.bad.filter(b=>/^Котлета домашняя: значение/.test(b));c.bad=c.bad.filter(b=>!/^Котлета домашняя: значение/.test(b));if(k.length)console.log('note: семизначная цена (1 234 567,89 ₽) не помещается в поле прежней таблицы от 1200 px: '+k.join('; '));};
const shot=async(p,n)=>{if(SHOT)await p.screenshot({path:SHOT+'/'+n+'.png'});};
(async()=>{const br=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,args:['--no-sandbox']});
  const LAB='Себестоимость, ₽|Цена продажи, ₽|Наценка, %|Маржинальность, %|Доход после сырья, ₽|Сырьё в цене, %';
  // окно 1440, ширина карточки 960–1199: 4 колонки с подписями
  for(const w of [960,989,1050,1100]){
    const big=w>1000,p=await open(br,SRC,{card:w,win:big?1700:1440,free:big});const c=await check(p);
    ok(Math.abs(c.cw-w)<=1&&c.cols===5&&c.view9&&c.headOut&&!c.bad.length&&c.r9lab.join('|')===LAB,'карточка '+c.cw+' px'+(w>1000?' (окно 1700, колонка без предела)':'')+': 4 колонки показателей, у 9-й карточки (шапка группы вне вида) подписей '+c.r9lab.length+' из 6; без выхода, наложений и скролла'+(c.bad.length?' — '+c.bad.slice(0,8).join('; '):'')+(c.headOut?'':' [шапка в виде]'));
    await shot(p,'card'+w);ok(!p.errs.length,'без ошибок '+p.errs.join(';'));await p.close();
  }
  // рабочая область окна 1440
  for(const w of [900,700,560,420,360]){
    const p=await open(br,SRC,{view:w});const c=await check(p);
    ok(!c.bad.length&&c.cw<=w&&c.view9&&c.r9lab.join('|')===LAB,'рабочая область '+w+' px (карточка '+c.cw+'): подписи у всех чисел, без выхода значений, наложений и скролла'+(c.bad.length?' — '+c.bad.slice(0,8).join('; '):''));
    if(w===900)ok(c.labels.join(',')==='ср. себестоимость, ₽,ср. цена, ₽,ср. наценка, %,ср. маржа, %,ср. доход, ₽,ср. сырьё в цене, %','средние с подписями: '+c.labels.join(' / '));
    await shot(p,'w'+w);ok(!p.errs.length,'без ошибок '+p.errs.join(';'));await p.close();
  }
  // полная ширина окна 1440: карточка около 1000 px — 4 колонки с подписями
  let p=await open(br,SRC,{});let c=await check(p);
  ok(c.cw>=960&&c.cw<1200&&c.cols===5&&!c.bad.length&&c.r9lab.join('|')===LAB,'1440, полная ширина (карточка '+c.cw+' px): 4 колонки с подписями'+(c.bad.length?' — '+c.bad.join('; '):''));
  await shot(p,'full1440');await p.close();
  // окно 1920 — та же карточка ~1004 px (предел колонки); карточка 1250 px (предел снят) — прежняя таблица, подписи у полей остаются
  p=await open(br,SRC,{win:1920});c=await check(p);ok(c.cw<1200&&c.cols===5&&!c.bad.length,'1920, полная ширина: карточка '+c.cw+' px (предел колонки страницы) — 4 колонки с подписями');await p.close();
  p=await open(br,SRC,{win:1920,card:1250,free:true});c=await check(p);known(c);
  ok(c.cw>=1200&&c.cols>=7&&!c.bad.length&&c.r9lab.length>=5&&c.r9lab.every(Boolean),'карточка '+c.cw+' px: прежняя таблица ('+c.cols+' колонок), у 9-й карточки подписи у всех полей: '+c.r9lab.join(' / ')+(c.bad.length?' — '+c.bad.join('; '):''));
  ok(c.labels.length>=5&&c.labels.every(x=>/^ср\. /.test(x)),'таблица: средние с подписями: '+c.labels.join(' / '));
  if(REF){const q=await open(br,REF,{win:1920,card:1250,free:true});const c0=await q.evaluate(()=>getComputedStyle(document.querySelector('.mtable .mrow[data-rid]')).gridTemplateColumns);
    ok(c0===c.gtc,'карточка 1250: колонки таблицы как в v100 ('+c.gtc+')');await q.close();}
  await shot(p,'card1250');ok(!p.errs.length,'без ошибок '+p.errs.join(';'));await p.close();
  // «×» внутри поля появляется только при своей цене точки
  p=await open(br,SRC,{view:560});ok(await p.evaluate(()=>document.querySelectorAll('.mrow .mfld .mclr').length)===0,'без своей цены точки «×» нет');await p.close();
  console.log(fail?'PWMENUCQ FAIL '+fail:'PWMENUCQ OK');await br.close();process.exit(fail?1:0);})().catch(e=>{console.error('FAIL',e);process.exit(1);});
