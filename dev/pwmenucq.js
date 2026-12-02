/* v99.1: карточки «Меню и цены» по ширине карточки (container queries). Окно 1440 px, рабочая область 900/700/560/420/360 px:
   у всех чисел подписи, значения не выходят из полей, средние не накладываются, «⋯» не перекрывает показатели, нет горизонтального скролла;
   при полной ширине 1440 px раскладка как в v99 (сравнение с эталонной сборкой, если она передана вторым аргументом). */
const { chromium } = require(process.env.PW_MODULE || 'playwright');const path=require('path'),fs=require('fs');
const SRC=process.argv[2]||'kbzhu.html',REF=process.argv[3]||'',SHOT=process.env.SHOT_DIR||'';
let fail=0;const ok=(c,m)=>{console.log((c?'ok  ':'FAIL')+' '+m);if(!c)fail++;};
async function seed(p){await p.evaluate(()=>{const S=kbzhuC1.S;S.ings.a1={name:'Свёкла',p:1,f:0,c:8,kind:'table',source:'',price:45};S.ings.a2={name:'Говядина',p:20,f:10,c:0,kind:'table',source:'',price:780};
  S.cfg.menu={cats:[{id:'c1',name:'Первые блюда'},{id:'c2',name:'Вторые блюда'}]};
  const R=(n,num,out,g1,g2,sell,cat)=>({name:n,output:out,rows:[{rid:'x1',ing:'a1',in:'Свёкла',net:g1,gross:g1,share:50},{rid:'x2',ing:'a2',in:'Говядина',net:g2,gross:g2,share:50}],ref:{},ttk:{num:num},sell:{main:sell},cat:cat});
  S.recipes.r1=R('Борщ постный 1/250 г (ТТК №28)','28',250,80,10,60,'c1');S.recipes.r2=R('Борщ с курицей 250/10 г (ТТК №381)','381',260,90,15,80,'c1');
  S.recipes.r3=R('Борщ сибирский на к/б с курочкой 250/10 г (ТТК №382)','382',260,95,20,90,'c1');
  S.recipes.r4=R('Гуляш из говядины с очень длинным названием для проверки переноса 1/150 г','415',150,10,90,320,'c2');
  S.recipes.r5=R('Котлета домашняя','14',100,5,70,1234567.89,'c2');S.tab='menu';kbzhuC1.render();});await p.waitForTimeout(400);}
async function open(br,file,w){const p=await br.newPage({viewport:{width:1440,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+path.resolve(file));await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(900);await seed(p);
  if(w)await p.evaluate(w=>{const v=document.querySelector('#view');v.style.width=w+'px';v.style.maxWidth=w+'px';v.style.minWidth='0';},w);
  await p.evaluate(()=>document.querySelectorAll('.mfold').forEach(d=>d.open=true));await p.waitForTimeout(250);p.errs=errs;return p;}
/* раскладка для сравнения: прямоугольники детей карточек и сводок относительно карточки */
const layout=p=>p.evaluate(()=>[...document.querySelectorAll('.mtable .mrow,.mtable summary.mfavg')].slice(0,8).map(r=>{const b=r.getBoundingClientRect();
  return[r.className,Math.round(b.width),Math.round(b.height),getComputedStyle(r).gridTemplateColumns,...[...r.children].map(c=>{const q=c.getBoundingClientRect();return[Math.round(q.left-b.left),Math.round(q.top-b.top),Math.round(q.width),Math.round(q.height),getComputedStyle(c).display].join(',');})].join('|');}));
const check=p=>p.evaluate(()=>{
  const bad=[],cw=document.querySelector('.mtable').getBoundingClientRect().width,head=document.querySelector('.mtable .mrow.mcols'),headOn=head&&getComputedStyle(head).display!=='none';
  const inside=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1;
  const over=(a,b)=>a.width>0&&b.width>0&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;
  const lab=el=>{const c=getComputedStyle(el,'::before');return c.display!=='none'&&c.content&&c.content!=='none'&&c.content!=='""'?c.content:'';};
  document.querySelectorAll('.mtable .mrow[data-rid]').forEach(r=>{
    const rb=r.getBoundingClientRect(),nm=r.querySelector('.mn b').textContent.slice(0,20);
    const fields=[...r.querySelectorAll(':scope>.num,:scope>label.cell')].filter(e=>getComputedStyle(e).display!=='none');
    fields.forEach(f=>{const fb=f.getBoundingClientRect();if(!inside(fb,rb))bad.push(nm+': поле за пределами карточки');
      if(!headOn&&!lab(f))bad.push(nm+': нет подписи у '+(f.getAttribute('data-label')||f.className));
      const inp=f.querySelector('input');if(inp&&inp.scrollWidth>inp.clientWidth+1)bad.push(nm+': значение не помещается в поле '+f.getAttribute('data-label'));
      if(f.matches('span.num')&&f.scrollWidth>f.clientWidth+1)bad.push(nm+': значение выходит из ячейки '+f.getAttribute('data-label'));});
    const mn=r.querySelector('.mn').getBoundingClientRect();if(!inside(mn,rb))bad.push(nm+': название за пределами');
    for(let i=0;i<fields.length;i++)for(let j=i+1;j<fields.length;j++)if(over(fields[i].getBoundingClientRect(),fields[j].getBoundingClientRect()))bad.push(nm+': поля накладываются');
    const mm=r.querySelector(':scope>.mmore>summary');if(mm){const a=mm.getBoundingClientRect();fields.concat([r.querySelector('.mn')]).forEach(f=>{if(over(a,f.getBoundingClientRect()))bad.push(nm+': «⋯» перекрывает '+(f.getAttribute('data-label')||'название'));});if(!inside(a,rb))bad.push(nm+': «⋯» за пределами');}
  });
  document.querySelectorAll('.mtable summary.mfavg').forEach(s=>{
    const sb=s.getBoundingClientRect(),cs=[...s.children].filter(c=>getComputedStyle(c).display!=='none'&&c.getBoundingClientRect().width>0);
    for(let i=0;i<cs.length;i++){const a=cs[i].getBoundingClientRect();if(!inside(a,sb))bad.push('средние: за пределами');if(cs[i].scrollWidth>cs[i].clientWidth+1)bad.push('средние: значение выходит из ячейки');
      for(let j=i+1;j<cs.length;j++)if(over(a,cs[j].getBoundingClientRect()))bad.push('средние: наложение «'+cs[i].textContent.slice(0,14)+'» и «'+cs[j].textContent.slice(0,14)+'»');}
    if(!headOn)[...s.querySelectorAll('[data-avg]')].filter(c=>getComputedStyle(c).display!=='none').forEach(c=>{if(!/ср\. /.test(lab(c)))bad.push('средние: нет подписи '+c.getAttribute('data-avg'));});
  });
  if(document.documentElement.scrollWidth>innerWidth+1)bad.push('горизонтальный скролл страницы: '+document.documentElement.scrollWidth);
  const labels=[...document.querySelectorAll('.mtable .mfold summary.mfavg [data-avg]')].map(c=>lab(c).replace(/"/g,'')).filter(Boolean);
  return{cw:Math.round(cw),head:headOn,bad:[...new Set(bad)],labels:labels.slice(0,6)};});
(async()=>{const br=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,args:['--no-sandbox']});
  // полная ширина 1440: как в v99
  let p=await open(br,SRC,0);const L1=await layout(p);let c=await check(p);
  const known=c.bad.filter(b=>/^Котлета домашняя/.test(b)),rest=c.bad.filter(b=>!/^Котлета домашняя/.test(b));
  ok(c.head&&c.cw>=960&&!rest.length,'1440, полная ширина: таблица с шапкой ('+c.cw+' px), без нарушений '+rest.join('; '));
  if(known.length)console.log('note 1440: семизначная цена (1 234 567,89 ₽) не помещается в колонки прежней таблицы, как и в v99: '+known.join('; '));
  if(SHOT)await p.screenshot({path:SHOT+'/1440-full.png',fullPage:false});
  if(REF){const q=await open(br,REF,0);const L0=await layout(q);ok(JSON.stringify(L0)===JSON.stringify(L1),'1440, полная ширина: раскладка совпадает с v99'+(JSON.stringify(L0)===JSON.stringify(L1)?'':'\nбыло '+L0.join('\n')+'\nстало '+L1.join('\n')));await q.close();}
  ok(!p.errs.length,'без ошибок '+p.errs.join(';'));await p.close();
  for(const w of [900,700,560,420,360]){
    p=await open(br,SRC,w);c=await check(p);
    ok(!c.head&&!c.bad.length&&c.cw<=w,'рабочая область '+w+' px (карточка '+c.cw+'): подписи у всех чисел, без выхода значений, наложений и скролла'+(c.bad.length?' — '+c.bad.slice(0,8).join('; '):''));
    if(w===900)ok(c.labels.join(',')==='ср. себестоимость, ₽,ср. цена, ₽,ср. наценка, %,ср. маржа, %,ср. доход, ₽,ср. сырьё в цене, %','средние с подписями: '+c.labels.join(' / '));
    if(SHOT){await p.evaluate(()=>{const f=document.querySelector('.mtable .mfold');f.scrollIntoView();scrollBy(0,-90);});await p.waitForTimeout(150);await p.screenshot({path:SHOT+'/w'+w+'.png'});}
    ok(!p.errs.length,'без ошибок '+p.errs.join(';'));await p.close();
  }
  // «×» внутри поля: очищает цену точки
  p=await open(br,SRC,560);
  await p.evaluate(()=>{const S=kbzhuC1.S;S.recipes.r1.sell.main=60;kbzhuC1.render();});
  const hasClr=await p.evaluate(()=>document.querySelectorAll('.mrow .mfld .mclr').length);
  ok(hasClr===0,'без своей цены точки «×» нет');
  await p.close();
  console.log(fail?'PWMENUCQ FAIL '+fail:'PWMENUCQ OK');await br.close();process.exit(fail?1:0);})().catch(e=>{console.error('FAIL',e);process.exit(1);});
