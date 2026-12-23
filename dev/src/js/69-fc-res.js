/* ---------- Фудкост: «Результат по имеющимся данным» (этап 2.5) ----------
   Принцип: из того, что загружено, выдаётся максимум, у каждого раздела — источник («факт», «учёт», «оценка») и покрытие в ₽ и в позициях.
   Ничего не блокируется из-за отсутствующих отчётов: недостающее только снижает точность и перечислено в «Что повысит точность».
   Считается на уровне позиций 1С (название + единица): ревизия, ведомость и закупки из одной 1С называют позиции одинаково,
   поэтому акт ревизии и учётный расход не зависят от сопоставления с базой сырья. База нужна только для цены, если закупок нет,
   и для оценки расхода по ТТК. */
var FC_SENS=[5,10];
function fcResAny(){var s=S.fc.sel;return FC_TYPES_KEYS.some(function(t){return fcOps(t,s.obj,'0000-01-01','9999-12-31').length>0;})||fcPhAll(s.obj).rows.length>0;}
function fcNmKey(o){return normKey(o.nm)+'|'+(o.u||'');}
/* после загрузки ревизии: период — так, чтобы дата ревизии была его границей (конец месяца → весь месяц) */
function fcRevPeriod(im){
  var d=im.revOk?im.revD:'';
  if(!d&&im.parsed&&im.parsed.dates&&im.parsed.dates.max)d=im.parsed.dates.max;
  if(!d)return;
  var y=+d.slice(0,4),m=+d.slice(5,7),last=new Date(Date.UTC(y,m,0)).getUTCDate(),z=function(n){return('0'+n).slice(-2);},s=S.fc.sel,f,t;
  if(+d.slice(8,10)===1){f=d;t=y+'-'+z(m)+'-'+z(last);}else{f=y+'-'+z(m)+'-01';t=d;}
  if(s.from!==f||s.to!==t){s.from=f;s.to=t;S.fc.revPerNote='Период установлен '+fcIsoRu(f)+' – '+fcIsoRu(t)+': дата ревизии '+fcIsoRu(d)+' — его '+(f===d?'начало':'конец')+'.';}
}
function fcResult(obj,from,to){
  var region=curRegion(),cfg=fcCfg(),tol=cfg.revTol||3,R={obj:obj,from:from,to:to,actions:[],acc:[]},ALL=['0000-01-01','9999-12-31'];
  /* цены: закупка периода → закупка за другой период → цена базы (сопоставленное сырьё) */
  var RO=fcRecOps(obj,ALL[0],ALL[1]),recAll=RO.ops,P={},A={},recRub=0,recN=0,recIn=[];
  recAll.forEach(function(o){
    if(!(o.q>0)||o.s==null)return;var k=fcNmKey(o),inP=o.d>=from&&o.d<=to;
    var a=A[k]||(A[k]={q:0,s:0});a.q+=o.q;a.s+=o.s;
    if(inP){var p=P[k]||(P[k]={q:0,s:0,rows:[],nm:o.nm,u:o.u});p.q+=o.q;p.s+=o.s;p.rows.push(o);recRub+=o.s;recN++;recIn.push(o);}
  });
  /* 111.13: закупки вне цены — в сумме закупок, но не в ценах P/A */
  var recOut={n:0,rub:0,q:0,qRub:0};
  RO.quar.forEach(function(x){var o=x.o;if(x.s==='cancel'||o.s==null||o.d<from||o.d>to)return;recRub+=o.s;recN++;recIn.push(o);recOut.n++;recOut.rub+=o.s;if(x.s==='q'){recOut.q++;recOut.qRub+=o.s;}});R.recOut=recOut;
  /* аномалия единицы: цена за грамм или миллилитр выше 20 ₽ (20 000 ₽/кг) — в 1С, скорее всего, неверная единица; в ₽ не берётся */
  var anom={};R.anom=[];
  function sane(o,v,src){
    if((o.u==='г'||o.u==='мл')&&v>20){var k=fcNmKey(o);if(!anom[k]){anom[k]=1;R.anom.push({nm:o.nm,u:o.u,v:v,src:src});}return null;}
    return{v:v,src:src};
  }
  function priceOf(o){
    var k=fcNmKey(o),p=P[k],a=A[k];
    if(p&&p.q>0&&p.s>0)return sane(o,p.s/p.q,'закупка периода');
    if(a&&a.q>0&&a.s>0)return sane(o,a.s/a.q,'закупка другого периода');
    var h=PH[normKey(o.nm)];
    if(h&&h.v>0&&(!o.u||o.u==='кг'||o.u==='г'))return sane(o,o.u==='г'?h.v/1000:h.v,'история цен 1С ('+phLabel(h.b)+')');
    var m=fcMatch('i',o.nm,o.code);
    if(m.id&&(m.how==='exact'||m.how==='alias'||m.how==='map')){
      var pk=pricePerKg(S.ings[m.id],region);
      if(pk!==null){if(!o.u||o.u==='кг')return{v:pk,src:'цена базы'};if(o.u==='г')return{v:pk/1000,src:'цена базы'};}
    }
    return null;
  }
  /* история цен 1С (загрузка цен): последняя цена по названию позиции 1С, ₽/кг */
  var PH={};
  Object.keys(S.cfg).filter(isPhId).forEach(function(k){var b=S.cfg[k];if(!b||!b.it||b.region!==region)return;b.it.forEach(function(x){var kk=normKey(x.nm);if(kk&&(!PH[kk]||b.to>PH[kk].to))PH[kk]={v:x.pr,to:b.to,b:b};});});
  var RS=fcRowsSum(recIn),nPh=recIn.filter(function(o){return o.ph;}).length;
  R.rec={rub:recRub,n:recN,pos:RS.pos,sup:RS.sup,ph:nPh,src:nPh?(nPh<recN?'отчёт «Поступления» и загрузка цен 1С':'загрузка цен 1С'):'отчёт «Поступления»'};
  /* v102: карантин показан отдельно; 111.13: вне сумм — только отменённые загрузки */
  var qz={n:0,rub:0,rej:0,nRej:0};(RO.quar||[]).forEach(function(x){var o=x.o;if(o.d<from||o.d>to||o.s==null)return;if(x.s==='q'){qz.n++;qz.rub+=o.s;}else if(x.s==='cancel'){qz.nRej++;qz.rej+=o.s;}});R.quar=qz;
  /* 1. ведомость: учётный расход за период, виды расхода по документам */
  var mv={rub:0,pos:0,posRub:0,noPrice:[],doc:{w:0,i:0,p:0,s:0},docQ:{w:0,i:0},sliced:0,byKey:{},batch:null};
  fcOps('moves',obj,from,to).forEach(function(o0){
    var o=fcMvSlice(o0,from,to),cons=(Number(o.open)||0)+(Number(o['in'])||0)-(Number(o.tout)||0)-(Number(o.close)||0),pr=priceOf(o);
    if(o.sliced)mv.sliced++;
    mv.pos++;mv.byKey[fcNmKey(o)]={o:o,cons:cons,pr:pr};
    if(pr){mv.posRub++;mv.rub+=cons*pr.v;if(o.doc)['w','i','p','s'].forEach(function(k){mv.doc[k]+=(o.doc[k]||0)*pr.v;});}
    else if(Math.abs(cons)>1e-9)mv.noPrice.push(o.nm);
    if(o.doc){mv.docQ.w+=o.doc.w>0?1:0;mv.docQ.i+=o.doc.i>0?1:0;}
  });
  var mvB=Object.keys(S.fc.batches).map(function(k){return S.fc.batches[k];}).filter(function(b){return b.type==='moves'&&b.obj===obj&&fcOverlap(b.from,b.to,from,to);});
  mv.cover=mvB.length?[mvB.reduce(function(a,b){return a<b.from?a:b.from;},'9999'),mvB.reduce(function(a,b){return a>b.to?a:b.to;},'0000')]:null;
  mv.exact=!!(mv.cover&&(mv.sliced===mv.pos||(mv.cover[0]===from&&mv.cover[1]===to)));
  R.mv=mv;
  /* 2. ревизия: акт недостач и излишков (самостоятельный результат) */
  var revAll=fcOps('revision',obj,ALL[0],ALL[1]),dates={};
  revAll.forEach(function(o){if(o.d)dates[o.d]=(dates[o.d]||0)+1;});
  var ds=Object.keys(dates).sort(),inP=ds.filter(function(d){return d>=fcDay(from,-tol)&&d<=fcDay(to,tol);}),rd=inP.length?inP[inP.length-1]:(ds.length?ds[ds.length-1]:'');
  if(revAll.length){
    var inv={d:rd,items:[],short:0,over:0,nShort:0,nOver:0,priced:0,n:0,noPrice:[],dates:ds,undated:revAll.filter(function(o){return!o.d;}).length};
    revAll.forEach(function(o){
      if((o.d||'')!==rd)return;
      inv.n++;
      if(o.book==null||o.fact==null)return;
      var df=o.fact-o.book;if(Math.abs(df)<1e-9)return;
      var pr=priceOf(o),it={nm:o.nm,u:o.u||'',book:o.book,fact:o.fact,diff:df,price:pr?pr.v:null,psrc:pr?pr.src:'',rub:pr?df*pr.v:null};
      inv.items.push(it);
      if(df<0)inv.nShort++;else inv.nOver++;
      if(pr){inv.priced++;if(df<0)inv.short+=-it.rub;else inv.over+=it.rub;}else inv.noPrice.push(o.nm);
    });
    inv.items.sort(function(a,b){return(a.rub===null?0:a.rub)-(b.rub===null?0:b.rub)||(a.nm<b.nm?-1:1);});
    inv.side=rd&&rd>=fcDay(to,-tol)?'end':(rd&&rd<=fcDay(from,tol)?'start':'');
    inv.shareRec=recRub>0?inv.short/recRub*100:null;inv.shareBook=mv.rub>0?inv.short/mv.rub*100:null;
    R.inv=inv;
  }
  /* 3. фактический расход при одной ревизии: фактическая граница + учётная другая */
  if(R.inv&&R.inv.side&&mv.pos){
    var oa={rub:0,pos:0,sens:{},side:R.inv.side,d:R.inv.d,noMv:0};FC_SENS.forEach(function(x){oa.sens[x]=0;});
    revAll.forEach(function(o){
      if(o.d!==R.inv.d||o.fact==null)return;
      var m=mv.byKey[fcNmKey(o)];if(!m){oa.noMv++;return;}
      var mo=m.o,inQ=(Number(mo['in'])||0)-(Number(mo.tout)||0),act,bookB;
      if(oa.side==='end'){act=(Number(mo.open)||0)+inQ-o.fact;bookB=Number(mo.open)||0;}else{act=o.fact+inQ-(Number(mo.close)||0);bookB=Number(mo.close)||0;}
      if(!m.pr)return;
      oa.pos++;oa.rub+=act*m.pr.v;FC_SENS.forEach(function(x){oa.sens[x]+=Math.abs(bookB)*x/100*m.pr.v;});
    });
    R.oneAct=oa;
  }
  /* 4. закупки: строки дороже медианы своей позиции */
  var thr=cfg.thr.priceUp||7,over=[];
  Object.keys(P).forEach(function(k){
    var p=P[k],pr=p.rows.filter(function(o){return o.q>0&&o.s!=null;}).map(function(o){return o.s/o.q;}).sort(function(a,b){return a-b;});
    if(pr.length<2)return;
    var med=pr[Math.floor((pr.length-1)/2)],ov=0,mx=0,n=0;
    p.rows.forEach(function(o){var pk=o.s/o.q;if(pk>med*(1+thr/100)){ov+=(pk-med)*o.q;n++;if(pk>mx)mx=pk;}});
    if(ov>0)over.push({nm:p.nm,u:p.u,med:med,max:mx,n:n,rub:ov});
  });
  over.sort(function(a,b){return b.rub-a.rub;});R.over=over;R.overRub=over.reduce(function(a,x){return a+x.rub;},0);
  /* 5. отчёт о прибыли: финансовые итоги — факт; порции — оценка по выручке и ценам меню */
  var gr=fcOps('gross',obj,from,to);
  if(gr.length){
    var gB=Object.keys(S.fc.batches).map(function(k){return S.fc.batches[k];}).filter(function(b){return b.type==='gross'&&b.obj===obj&&fcOverlap(b.from,b.to,from,to);});
    var G={rev:0,cost:0,gp:0,n:gr.length,loss:[],est:{rev:0,raw:0,rawRev:0,n:0,items:[]},un:[],noPrice:[],numMis:[],outMis:[],period:gB.length?[gB[0].from,gB[gB.length-1].to]:null,files:gB.map(function(b){return b.file;})};
    gr.forEach(function(o){
      G.rev+=o.s||0;G.cost+=o.cost||0;G.gp+=o.gp!=null?o.gp:((o.s||0)-(o.cost||0));
      var gp=o.gp!=null?o.gp:(o.s||0)-(o.cost||0);
      if(gp<0)G.loss.push({nm:o.nm,rev:o.s||0,cost:o.cost||0,gp:gp,pct:o.s?gp/o.s*100:null});
      var m=fcGrossMatch(o),rid=m.id,rec=rid&&S.recipes[rid];
      if(m.numMis){G.numMis.push({nm:o.nm,rev:o.s||0,cand:m.numMis});return;}
      if(m.amb){G.un.push({nm:o.nm,rev:o.s||0,why:'неоднозначно: '+m.amb.join(', ')+(m.why?' — '+m.why:'')});return;}
      if(!rec){G.un.push({nm:o.nm,rev:o.s||0});return;}
      var sp=sellEff(rec,region);
      if(!(sp>0)){G.noPrice.push({nm:o.nm,rec:rec.name,rev:o.s||0});return;}
      var port=(o.s||0)/sp,k=fcRecipeKg(rid,region),raw=k&&k.cost!==null?port*k.cost:null;
      G.est.n++;G.est.rev+=o.s||0;if(raw!==null){G.est.raw+=raw;G.est.rawRev+=o.s||0;}
      G.est.items.push({nm:o.nm,rec:rec.name,how:m.how==='num'?'по номеру ТТК и названию':(m.how==='alias'?'по синониму':(m.how==='name'?'по названию без пометок 1С':'подтверждено')),note:m.note||'',price:sp,port:port,raw:raw,rawOk:!!(k&&k.ok),rev:o.s||0});
      if(m.note)G.outMis.push({nm:o.nm,rec:rec.name,rw:m.rw,cw:m.cw,rev:o.s||0});
    });
    G.loss.sort(function(a,b){return a.gp-b.gp;});
    G.fc=G.rev>0?G.cost/G.rev*100:null;
    G.tot=gB.length&&gB[0].ctrl&&gB[0].ctrl.tot?gB[0].ctrl.tot.s:null;
    G.samePer=!!(G.period&&G.period[0]===from&&G.period[1]===to);
    R.gross=G;
  }
  /* 6. продажи с количеством (если есть) — для полноты: признак */
  R.hasSales=fcOps('sales',obj,from,to).length>0;R.hasWo=fcOps('writeoff',obj,from,to).length>0;
  /* 7. действия с наибольшим эффектом в ₽ */
  var act=[];
  if(R.inv&&R.inv.short>0){var t5=R.inv.items.filter(function(x){return x.rub!==null&&x.rub<0;}).slice(0,5);act.push({rub:-t5.reduce(function(a,x){return a+x.rub;},0),t:'Разобрать недостачи по ревизии '+fcIsoRu(R.inv.d)+': '+t5.map(function(x){return x.nm;}).slice(0,3).join(', ')+(t5.length>3?' и ещё '+(t5.length-3):''),src:'факт (ревизия)'});}
  if(over.length){var o3=over.slice(0,3);act.push({rub:o3.reduce(function(a,x){return a+x.rub;},0),t:'Закупать не дороже медианной цены: '+o3.map(function(x){return x.nm;}).join(', '),src:'факт (закупки)'});}
  if(R.gross)R.gross.loss.slice(0,3).forEach(function(x){act.push({rub:-x.gp,t:'Пересмотреть цену или рецептуру «'+x.nm+'»: убыток '+money(-x.gp)+' ₽ ('+dnum(x.pct,2)+' %)',src:'факт (отчёт о прибыли)'});});
  /* недостачи ревизии в 1С проводятся «Списанием недостач»: в действии — только списания сверх ревизии, чтобы не считать дважды */
  var wX=mv.doc.w-(R.inv&&R.inv.side?R.inv.short:0);
  if(wX>0)act.push({rub:wX,t:'Разобрать «Списание недостач товаров» по документам ведомости'+(R.inv&&R.inv.side?' сверх недостач ревизии':''),src:'учёт (ведомость)'});
  if(mv.doc.i>0)act.push({rub:mv.doc.i,t:'Проверить внутреннее потребление по документам ведомости',src:'учёт (ведомость)'});
  act.sort(function(a,b){return b.rub-a.rub;});R.actions=act.slice(0,5);
  /* 8. что повысит точность — рекомендации, не условия */
  if(R.inv&&R.inv.side){var other=R.inv.side==='end'?from:to;R.acc.push({t:'Вторая ревизия на '+fcIsoRu(other),e:'заменит учётную границу фактом'+(R.oneAct?': сейчас ошибка учётного остатка ±5 % даёт ±'+money(R.oneAct.sens[5])+' ₽ расхода':'')});}
  else if(!R.inv)R.acc.push({t:'Ревизия на границе периода',e:'даст акт недостач и фактический расход'});
  if(!R.hasSales)R.acc.push({t:'Продажи с количеством («Отчет о розничных продажах» по дням)',e:R.gross?'заменят оценку порций по выручке ('+money(R.gross.est.rev)+' ₽ выручки оценено, '+money(R.gross.rev-R.gross.est.rev)+' ₽ без оценки)':'дадут теоретический расход по ТТК'});
  if(!R.hasWo&&(mv.doc.w>0||mv.doc.i>0))R.acc.push({t:'Табличная часть документов списания',e:'покажет причины по '+money(mv.doc.w+mv.doc.i)+' ₽ списаний и внутреннего потребления (сейчас — итоги по документам ведомости)'});
  if(!recRub)R.acc.push({t:'Отчёт «Закупки» за период',e:'даст цены периода вместо цен базы'});
  return R;
}
/* позиция отчёта о прибыли → ТТК (этап 2.5.1).
   1) подтверждённое сопоставление или синоним, равный названию из отчёта целиком;
   2) номер ТТК из названия («ТТК №771/2», «№26/1», «ТТК 3», «№ 459»: базовый номер + суффикс варианта) — только если совпадают значимые слова
      названия; номер совпал, а название другое — не сопоставляется, идёт в список «номер совпал, название другое»;
   3) без номера (или номера нет среди ТТК) — точное совпадение названия без пометок 1С («СМ», «СП», «Ж», кавычки, вес, «ТТК №…»).
   Несколько кандидатов — выбор по названию, затем по выходу (140г → 1/140 г). Выход отчёта и карты расходятся больше чем на 10 % —
   молча не подставляется: при точном названии и единственной карте — с пометкой, иначе «неоднозначно». */
var FC_GSTOP={'см':1,'сп':1,'ж':1,'тк':1,'ттк':1,'с':1,'и':1,'в':1,'во':1,'на':1,'по':1,'из':1,'со':1,'для':1,'без':1,'к':1,'г':1,'гр':1,'мл':1,'кг':1,'л':1,'шт':1,'порц':1,'вес':1};
function fcGrossNum(s){var m=/(?:ттк\s*№?|№)\s*(\d+)(?:\s*[\/.\-]\s*(\d+))?/i.exec(String(s||''));return m?{b:m[1].replace(/^0+(?=\d)/,''),v:m[2]||''}:null;}
function fcGrossW(s){ /* выход из названия; составной через «/» — как в outFromName: «250/10 г» → 260, «1/100 г» → 100; номер ТТК не захватывается */
  var m=/(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)*)\s*(кг|гр|г|мл|л)(?![а-яёa-z])/i.exec(String(s||'').replace(/ттк.*$/i,'').replace(/№\s*\d+(?:\s*[\/.\-]\s*\d+)?/g,' '));if(!m)return null;
  var p=m[1].split('/').map(function(t){return parseFloat(t.replace(',','.').replace(/\s/g,''));}).filter(function(v){return isFinite(v)&&v>0;});
  if(p.length>1&&p[0]===1)p.shift();
  var v=p.reduce(function(a,b){return a+b;},0);if(!(v>0))return null;
  return/^(кг|л)$/i.test(m[2])?v*1000:v;}
function fcGrossClean(n){return String(n||'').replace(/(?:ттк\s*№?|№)\s*\d+(?:\s*[\/.\-]\s*\d+)?/gi,' ').replace(/\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)*\s*(?:кг|гр|г|мл|л)(?![а-яё])\.?/gi,' ').replace(/[«»"'“”„()]/g,' ').replace(/^\s*см\s+/i,'').replace(/\s+/g,' ').trim();}
function fcGrossTok(n){return fcGrossClean(n).toLowerCase().replace(/ё/g,'е').split(/[^a-zа-я0-9]+/).filter(function(w){return w&&!FC_GSTOP[w]&&!/^\d+$/.test(w);});}
function fcWEq(a,b){if(a===b)return true;var n=Math.min(a.length,b.length),i=0;if(n<3)return false;while(i<n&&a[i]===b[i])i++;return i>=Math.max(3,n-2);}
function fcTokShared(a,b){return a.filter(function(w){return b.some(function(x){return fcWEq(w,x);});}).length;}
function fcTokExact(a,b){return a.length>0&&b.length>0&&fcTokShared(a,b)===a.length&&fcTokShared(b,a)===b.length;}
function fcTokFit(a,b){var s=fcTokShared(a,b);return s>=1&&s>=Math.ceil(Math.min(a.length,b.length)/2);}
function fcGrossIx(){
  var sig=fcRecSig()+'\u0004'+Object.keys(S.recipes).map(function(id){var r=S.recipes[id];return r?ttkVal(r,'num')+'\u0001'+r.output:'';}).join('\u0003');if(fcGrossIx.v&&fcGrossIx.sig===sig)return fcGrossIx.v;
  var L=[];fcRecIds().forEach(function(id){var r=S.recipes[id];
    var nm=[r.name,ttkVal(r,'dish')].concat(r.aliases||[],fcRecBase(r)).filter(Boolean);
    L.push({id:id,num:fcGrossNum('№'+String(ttkVal(r,'num')||'').replace(/^\s*№\s*/,'')),out:r.output>0?r.output:null,toks:nm.map(fcGrossTok).filter(function(t){return t.length;}),full:(r.aliases||[]).map(normKey)});});
  fcGrossIx.v=L;fcGrossIx.sig=sig;return L;
}
function fcOutOk(w,c){return!(w>0)||!(c.out>0)||Math.abs(c.out-w)/w<=0.1;}
function fcGrossMatch(o){
  var m=fcMatch('r',o.nm,o.code);if(m.how==='map'||m.how==='ignore')return m;
  var L=fcGrossIx(),key=normKey(o.nm),i,tk=fcGrossTok(o.nm),num=fcGrossNum(o.nm),w=fcGrossW(o.nm),nmOf=function(c){return S.recipes[c.id].name;},pool,exact,hit,ok;
  for(i=0;i<L.length;i++)if(L[i].full.indexOf(key)>=0)return{id:L[i].id,how:'alias'};
  exact=function(c){return c.toks.some(function(t){return fcTokExact(tk,t);});};
  if(num){
    hit=L.filter(function(c){return c.num&&c.num.b===num.b;});
    if(hit.length){
      pool=hit.filter(exact);
      if(!pool.length)pool=hit.filter(function(c){return c.toks.some(function(t){return fcTokFit(tk,t);});});
      if(!pool.length)return{id:'',how:'none',numMis:hit.map(nmOf).slice(0,4)};
      return fcGrossPick(pool,pool.every(exact),w,'num',nmOf);
    }
  }
  pool=L.filter(exact);
  if(!pool.length)return{id:'',how:'none'};
  return fcGrossPick(pool,true,w,'name',nmOf);
}
function fcGrossPick(pool,isExact,w,how,nmOf){
  var ok=pool.filter(function(c){return fcOutOk(w,c);});
  if(ok.length===1)return{id:ok[0].id,how:how};
  if(ok.length>1)return{id:'',how:'none',amb:ok.map(nmOf).slice(0,4)};
  if(pool.length===1&&isExact)return{id:pool[0].id,how:how,note:'выход отчёта '+dnum(w,0)+' г ≠ карты '+dnum(pool[0].out,0)+' г, расход по карте',rw:w,cw:pool[0].out};
  return{id:'',how:'none',amb:pool.map(nmOf).slice(0,4),why:w>0?'выход отчёта '+dnum(w,0)+' г не совпадает с картами':''};
}
/* ---------- экран ---------- */
function fcBadge(k){var m={fact:['ok','факт'],book:['neutral','учёт'],est:['warn','оценка']}[k[0]];return'<span class="tstat '+m[0]+' fcsrcb">'+esc(m[1]+' ('+k[1]+')')+'</span>';}
function fcResHtml(){
  var s=S.fc.sel;
  if(!fcSelOk())return'<section class="card"><p class="w-warn">Выберите объект и период.</p></section>';
  if(!fcResAny())return'<section class="card fcres"><h3 class="h3">Результат по имеющимся данным</h3><p>По объекту «'+esc(s.objName)+'» ещё нет загруженных отчётов. Достаточно любого одного: ревизии (будет акт недостач), ведомости по товарам (учётный расход), закупок или отчёта о валовой прибыли.</p><div class="btns"><button class="btn primary" data-act="fcView" data-v="data">Загрузить отчёты</button></div></section>';
  var R=fcResult(s.obj,s.from,s.to),h='',t=[];
  S.fc.lastRes=R;
  h+='<section class="card fcres" id="fcRes"><h3 class="h3">Результат по имеющимся данным: '+esc(s.objName)+', '+fcIsoRu(s.from)+' – '+fcIsoRu(s.to)+'</h3>'
    +(S.fc.revPerNote?'<p class="hint">'+esc(S.fc.revPerNote)+'</p>':'')
    +'<p class="hint">Считается всё, что можно получить из загруженного. У каждой цифры — источник: <b>факт</b> (ревизия, отчёт о прибыли, закупки), <b>учёт</b> (ведомость 1С), <b>оценка</b> (по выручке и ценам меню). Недостающие отчёты только снижают точность — что их добавит, перечислено внизу.</p>';
  if(R.gross){var G=R.gross;t.push(['Фудкост по отчёту о прибыли',G.fc!==null?dnum(G.fc,2)+' %':'—',['fact','отчёт о прибыли'],'себестоимость '+money(G.cost)+' ₽ ÷ выручка '+money(G.rev)+' ₽'+(G.period?' · период отчёта '+fcIsoRu(G.period[0])+' – '+fcIsoRu(G.period[1]):'')]);t.push(['Выручка и прибыль',money(G.rev)+' ₽',['fact','отчёт о прибыли'],'валовая прибыль '+money(G.gp)+' ₽']);}
  if(R.inv)t.push(['Недостачи по ревизии',money(R.inv.short)+' ₽',['fact','ревизия '+fcIsoRu(R.inv.d)],'излишки '+money(R.inv.over)+' ₽ · в ₽ оценено '+R.inv.priced+' из '+(R.inv.nShort+R.inv.nOver)+' позиций с расхождением']);
  if(R.mv.pos)t.push(['Учётный расход сырья',money(R.mv.rub)+' ₽',['book','ведомость'],'в ₽ — '+R.mv.posRub+' из '+R.mv.pos+' позиций'+(R.mv.exact?'':' · остатки на начало и конец отчёта, не периода')]);
  if(R.oneAct)t.push(['Фактический расход',money(R.oneAct.rub)+' ₽',['fact','ревизия + учётная граница'],(R.oneAct.side==='end'?'начало учётное, конец фактическое':'начало фактическое, конец учётное')+' · ±5 % остатка = ±'+money(R.oneAct.sens[5])+' ₽']);
  if(R.rec.rub)t.push(['Закупки за период',money(R.rec.rub)+' ₽',['fact','закупки'],R.rec.n+' строк, '+R.rec.pos+' позиций, поставщиков: '+R.rec.sup+' · источник: '+R.rec.src]);
  if(R.recOut.n||R.quar.nRej)t.push(['Закупки, не вошедшие в цену',money(R.recOut.rub)+' ₽',['est','карантин цен'],(R.recOut.n?R.recOut.n+' '+plural(R.recOut.n,['строка','строки','строк'])+': входят в сумму закупок, но не в цену сырья'+(R.recOut.q?' · ждут решения: '+R.recOut.q+' на '+money(R.recOut.qRub)+' ₽':''):'')+(R.quar.nRej?(R.recOut.n?' · ':'')+'загрузка отменена, в сумму не входит: '+R.quar.nRej+' на '+money(R.quar.rej)+' ₽':'')]);
  h+='<div class="fcrt">'+t.map(function(x){return'<div class="fcrti"><span class="fcrtl">'+esc(x[0])+'</span><b class="fcrtv">'+esc(x[1])+'</b>'+fcBadge(x[2])+'<small>'+esc(x[3])+'</small></div>';}).join('')+'</div>';
  if(R.actions.length)h+='<h4 class="h4">Что сделать в первую очередь</h4><ol class="fcact">'+R.actions.map(function(a){return'<li><b>'+esc(money(a.rub))+' ₽</b> — '+esc(a.t)+' <small class="muted">('+esc(a.src)+')</small></li>';}).join('')+'</ol>';
  h+='</section>';
  /* инвентаризация */
  if(R.inv){
    var I=R.inv,top=I.items.filter(function(x){return x.rub!==null;}),sh=top.filter(function(x){return x.rub<0;}).slice(0,10),ov=top.filter(function(x){return x.rub>0;}).reverse().slice(0,5);
    h+='<section class="card fcres" id="fcInv"><h3 class="h3">Инвентаризация '+fcIsoRu(I.d)+': недостачи и излишки '+fcBadge(['fact','ревизия'])+'</h3>'
      +'<dl class="kv fckv"><div><dt>Позиций в ревизии</dt><dd>'+I.n+'</dd></div><div><dt>Недостачи</dt><dd>'+I.nShort+' поз. · '+money(I.short)+' ₽</dd></div><div><dt>Излишки</dt><dd>'+I.nOver+' поз. · '+money(I.over)+' ₽</dd></div>'
      +(I.shareRec!==null?'<div><dt>Недостачи к закупкам периода</dt><dd>'+dnum(I.shareRec,1)+' %</dd></div>':'')+(I.shareBook!==null?'<div><dt>…к учётному расходу</dt><dd>'+dnum(I.shareBook,1)+' %</dd></div>':'')+'</dl>'
      +'<p class="hint">Недостачи ревизии в 1С обычно проводятся документом «Списание недостач товаров» — в ведомости они входят в списания по документам; эти суммы не складываются. Цена: закупка периода, иначе закупка другого периода, иначе история цен 1С, иначе цена базы. '+(I.noPrice.length?'Без цены (в ₽ не оценены): '+I.noPrice.length+' — '+esc(I.noPrice.slice(0,6).join(', '))+(I.noPrice.length>6?'…':'')+'.':'Все позиции с расхождением оценены в ₽.')+(I.dates.length>1?' Дат ревизий: '+I.dates.map(fcIsoRu).join(', ')+'; показана '+fcIsoRu(I.d)+'.':'')+'</p>'
      +'<div class="scroll"><table class="fctab"><thead><tr><th>Топ недостач</th><th class="n">Учёт</th><th class="n">Факт</th><th class="n">Разница</th><th class="n">Цена</th><th class="n">₽</th></tr></thead><tbody>'
      +sh.map(function(x){return'<tr><td>'+esc(x.nm)+'</td><td class="n">'+dnum(x.book,3)+'</td><td class="n">'+dnum(x.fact,3)+'</td><td class="n">'+dnum(x.diff,3)+' '+esc(x.u)+'</td><td class="n">'+money(x.price)+'</td><td class="n"><b>'+money(x.rub)+'</b></td></tr>';}).join('')+'</tbody></table></div>'
      +(ov.length?'<div class="scroll"><table class="fctab"><thead><tr><th>Топ излишков</th><th class="n">Разница</th><th class="n">₽</th></tr></thead><tbody>'+ov.map(function(x){return'<tr><td>'+esc(x.nm)+'</td><td class="n">+'+dnum(x.diff,3)+' '+esc(x.u)+'</td><td class="n">'+money(x.rub)+'</td></tr>';}).join('')+'</tbody></table></div>':'')
      +'<div class="btns"><button class="btn" data-act="fcInvXls">'+IC.dl+'Акт в Excel</button><button class="btn" data-act="fcInvPrint">Печать акта</button></div></section>';
  }
  /* расход */
  if(R.mv.pos||R.oneAct){
    var M=R.mv;
    h+='<section class="card fcres" id="fcCons"><h3 class="h3">Расход сырья</h3><ul class="fcrl">'
      +(M.pos?'<li>'+fcBadge(['book','ведомость'])+' Учётный расход: <b>'+money(M.rub)+' ₽</b> по '+M.posRub+' из '+M.pos+' позиций'+(M.noPrice.length?' · без цены: '+M.noPrice.length+' ('+esc(M.noPrice.slice(0,4).join(', '))+(M.noPrice.length>4?'…':'')+')':'')+'. '+(M.exact?'Остатки — на границы периода (по документам ведомости).':'Остатки — на начало и конец отчёта ('+fcIsoRu(M.cover[0])+' – '+fcIsoRu(M.cover[1])+'): загрузите ведомость с регистраторами, чтобы остатки считались на даты периода.')+'</li>':'')
      +(M.doc.p||M.doc.s||M.doc.w||M.doc.i?'<li>'+fcBadge(['book','по документам ведомости'])+' Из него: производство '+money(M.doc.p)+' ₽ · розничные продажи товаров '+money(M.doc.s)+' ₽ · списание недостач '+money(M.doc.w)+' ₽ · внутреннее потребление '+money(M.doc.i)+' ₽. Отдельные выгрузки списаний и выпуска не нужны — они только уточнят причины.</li>':'')
      +(R.oneAct?'<li>'+fcBadge(['fact','ревизия + учётная граница'])+' Фактический расход: <b>'+money(R.oneAct.rub)+' ₽</b> по '+R.oneAct.pos+' позициям. <b>'+(R.oneAct.side==='end'?'Начало учётное':'Конец учётный')+'</b> (остаток по ведомости на '+fcIsoRu(R.oneAct.side==='end'?s.from:s.to)+'), '+(R.oneAct.side==='end'?'конец фактическое':'начало фактическое')+' (ревизия '+fcIsoRu(R.oneAct.d)+'). Чувствительность: ошибка учётного остатка ±5 % → ±'+money(R.oneAct.sens[5])+' ₽ расхода, ±10 % → ±'+money(R.oneAct.sens[10])+' ₽.'+(R.oneAct.noMv?' Позиций ревизии без строк в ведомости: '+R.oneAct.noMv+'.':'')+'</li>':(R.inv&&!R.inv.side?'<li class="muted">Дата ревизии '+fcIsoRu(R.inv.d)+' не совпадает с границей периода: фактический расход за этот период не считается, акт ревизии — выше.</li>':''))
      +(R.gross&&R.gross.est.rawRev?'<li>'+fcBadge(['est','по выручке и ценам меню'])+' Расход сырья по ТТК для оценённых порций: <b>'+money(R.gross.est.raw)+' ₽</b> (покрытие: '+money(R.gross.est.rawRev)+' ₽ из '+money(R.gross.rev)+' ₽ выручки'+(R.gross.period?', период отчёта о прибыли '+fcIsoRu(R.gross.period[0])+' – '+fcIsoRu(R.gross.period[1]):'')+'). Оценка по выручке: скидки, возвраты и смена цен не учтены.</li>':'')
      +'</ul></section>';
  }
  /* продажи и прибыль */
  if(R.gross){
    var G2=R.gross;
    h+='<section class="card fcres" id="fcGross"><h3 class="h3">Продажи и прибыль</h3>'
      +'<p>'+fcBadge(['fact','отчёт о прибыли'])+' Выручка <b>'+money(G2.rev)+' ₽</b>, себестоимость <b>'+money(G2.cost)+' ₽</b>, валовая прибыль <b>'+money(G2.gp)+' ₽</b>, фудкост <b>'+(G2.fc!==null?dnum(G2.fc,2):'—')+' %</b>'+(G2.period?' за '+fcIsoRu(G2.period[0])+' – '+fcIsoRu(G2.period[1]):'')+'.'+(G2.tot!==null&&Math.abs(G2.tot-G2.rev)>1?' Итог отчёта по выручке: '+money(G2.tot)+' ₽.':'')+'</p>'
      +(G2.loss.length?'<h4 class="h4">Убыточные позиции ('+G2.loss.length+')</h4><div class="scroll"><table class="fctab"><thead><tr><th>Позиция</th><th class="n">Выручка</th><th class="n">Себестоимость</th><th class="n">Прибыль</th><th class="n">Рентабельность</th></tr></thead><tbody>'+G2.loss.slice(0,10).map(function(x){return'<tr><td>'+esc(x.nm)+'</td><td class="n">'+money(x.rev)+'</td><td class="n">'+money(x.cost)+'</td><td class="n bad"><b>'+money(x.gp)+'</b></td><td class="n">'+(x.pct!==null?dnum(x.pct,2)+' %':'—')+'</td></tr>';}).join('')+'</tbody></table></div>':'<p class="hint">Убыточных позиций нет.</p>')
      +'<h4 class="h4">Порции по выручке '+fcBadge(['est','по выручке и ценам меню'])+'</h4><p class="w-warn">Оценка: порции = выручка позиции ÷ цена меню региона. Скидки, возвраты и смена цен за период не учтены. Это не продажи с количеством и в факт не смешивается.</p>'
      +'<dl class="kv fckv"><div><dt>Оценено позиций</dt><dd>'+G2.est.n+' из '+G2.n+'</dd></div><div><dt>Выручка с оценкой</dt><dd>'+money(G2.est.rev)+' ₽ ('+(G2.rev>0?dnum(G2.est.rev/G2.rev*100,1):'0')+' %)</dd></div><div><dt>Без цены меню</dt><dd>'+G2.noPrice.length+'</dd></div><div><dt>Не сопоставлено</dt><dd>'+G2.un.length+'</dd></div>'+(G2.numMis.length?'<div><dt>Номер совпал, название другое</dt><dd>'+G2.numMis.length+'</dd></div>':'')+(G2.outMis.length?'<div><dt>Выход отчёта ≠ карты</dt><dd>'+G2.outMis.length+'</dd></div>':'')+'</dl>'
      +(G2.outMis.length?'<p class="w-warn" id="fcOutMis">Выход в отчёте отличается от карты больше чем на 10 % ('+G2.outMis.length+' поз., '+money(G2.outMis.reduce(function(a,x){return a+x.rev;},0))+' ₽ выручки): расход сырья взят по карте. '+G2.outMis.slice(0,8).map(function(x){return'«'+esc(x.nm)+'» → «'+esc(x.rec)+'»: '+dnum(x.rw,0)+' г ≠ '+dnum(x.cw,0)+' г';}).join('; ')+(G2.outMis.length>8?' и ещё '+(G2.outMis.length-8):'')+'.</p>':'')
      +(G2.est.items.length?'<details class="fcsk"><summary>Оценённые позиции ('+G2.est.items.length+')</summary><div class="scroll"><table class="fctab"><thead><tr><th>Позиция отчёта</th><th>ТТК</th><th>Сопоставление</th><th class="n">Цена меню</th><th class="n">Порций (оценка)</th><th class="n">Сырьё по ТТК</th></tr></thead><tbody>'+G2.est.items.sort(function(a,b){return b.rev-a.rev;}).slice(0,60).map(function(x){return'<tr><td>'+esc(x.nm)+'</td><td>'+esc(x.rec)+'</td><td>'+esc(x.how)+(x.note?'<br><small class="bad">'+esc(x.note)+'</small>':'')+'</td><td class="n">'+money(x.price)+'</td><td class="n">'+dnum(x.port,0)+'</td><td class="n">'+(x.raw!==null?money(x.raw)+(x.rawOk?'':' *'):'—')+'</td></tr>';}).join('')+'</tbody></table></div><p class="hint">* ТТК рассчитана не полностью (нет цены у части сырья).</p></details>':'')
      +(G2.noPrice.length?'<details class="fcsk"><summary>Сопоставлено, но нет цены меню в регионе ('+G2.noPrice.length+')</summary><ul>'+G2.noPrice.slice(0,60).map(function(x){return'<li>'+esc(x.nm)+' → '+esc(x.rec)+'</li>';}).join('')+'</ul></details>':'')
      +(G2.numMis.length?'<details class="fcsk" id="fcNumMis" open><summary>Номер совпал, название другое ('+G2.numMis.length+', '+money(G2.numMis.reduce(function(a,x){return a+x.rev;},0))+' ₽ выручки)</summary><p class="hint">Номер ТТК в отчёте совпал с картой, но название другое — не сопоставлено. Проверьте номер в 1С или в карте; если это то же блюдо — добавьте название из отчёта синонимом к ТТК.</p><ul>'+G2.numMis.sort(function(a,b){return b.rev-a.rev;}).map(function(x){return'<li>'+esc(x.nm)+' · '+money(x.rev)+' ₽ — карта с этим номером: '+x.cand.map(function(c){return'«'+esc(c)+'»';}).join(', ')+'</li>';}).join('')+'</ul></details>':'')
      +(G2.un.length?'<details class="fcsk"><summary>Не сопоставлено с ТТК ('+G2.un.length+', '+money(G2.un.reduce(function(a,x){return a+x.rev;},0))+' ₽ выручки)</summary><p class="hint">Товары перепродажи и блюда, которых нет среди ТТК. Добавьте название из отчёта синонимом к ТТК — блюдо войдёт в оценку.</p><ul>'+G2.un.sort(function(a,b){return b.rev-a.rev;}).slice(0,80).map(function(x){return'<li>'+esc(x.nm)+' · '+money(x.rev)+' ₽'+(x.why?' <small class="muted">('+esc(x.why)+')</small>':'')+'</li>';}).join('')+'</ul></details>':'')
      +'</section>';
  }
  if(R.anom.length)h+='<section class="card fcres" id="fcAnom"><h3 class="h3">Аномалии цен — не вошли в суммы</h3><p class="hint">Цена за единицу неправдоподобна для единицы измерения: похоже, в 1С у позиции указана не та единица (например, «г» вместо «кг» или упаковки). Эти позиции не оценены в ₽, чтобы не исказить итоги; исправьте единицу в 1С.</p><ul>'+R.anom.map(function(x){return'<li><b>'+esc(x.nm)+'</b>: '+money(x.v)+' ₽ за 1 '+esc(x.u)+' ('+esc(x.src)+')</li>';}).join('')+'</ul></section>';
  /* закупки */
  if(R.over.length){
    h+='<section class="card fcres" id="fcOver"><h3 class="h3">Завышенные закупочные цены '+fcBadge(['fact','закупки'])+'</h3><p class="hint">Строки дороже медианы своей позиции за период больше чем на '+(fcCfg().thr.priceUp||7)+' %. Переплата к медиане: <b>'+money(R.overRub)+' ₽</b>.</p><div class="scroll"><table class="fctab"><thead><tr><th>Позиция</th><th class="n">Медиана</th><th class="n">Максимум</th><th class="n">Строк дороже</th><th class="n">Переплата</th></tr></thead><tbody>'
      +R.over.slice(0,10).map(function(x){return'<tr><td>'+esc(x.nm)+'</td><td class="n">'+money(x.med)+'</td><td class="n">'+money(x.max)+'</td><td class="n">'+x.n+'</td><td class="n"><b>'+money(x.rub)+'</b></td></tr>';}).join('')+'</tbody></table></div></section>';
  }
  if(R.acc.length)h+='<section class="card fcres" id="fcAcc"><h3 class="h3">Что повысит точность</h3><p class="hint">Не обязательно: результат выше уже посчитан. Эти отчёты уточнят его.</p><ul class="fcrl">'+R.acc.map(function(a){return'<li><b>'+esc(a.t)+'</b> — '+esc(a.e)+'.</li>';}).join('')+'</ul></section>';
  return h;
}
/* акт ревизии: Excel и печать */
function fcInvModel(){
  var R=S.fc.lastRes,I=R&&R.inv;if(!I)return null;
  return{title:'Акт результатов инвентаризации',obj:S.fc.sel.objName,d:I.d,items:I.items,short:I.short,over:I.over,nShort:I.nShort,nOver:I.nOver,noPrice:I.noPrice};
}
function fcInvXlsx(m){
  var rows=m.items.map(function(x){return[x.nm,x.u,x.book,x.fact,x.diff,x.price,x.rub,x.psrc||'нет цены'];});
  return xlsxPack([{name:'Акт',title:m.title+': '+m.obj+', '+fcIsoRu(m.d),note:'Недостачи: '+m.nShort+' поз., '+money(m.short)+' ₽; излишки: '+m.nOver+' поз., '+money(m.over)+' ₽. Цена: закупка периода, иначе закупка другого периода, иначе цена базы.',
    head:['Позиция','Ед.','Учёт','Факт','Разница','Цена, ₽','Сумма, ₽','Источник цены'],fmt:['wrap','text','g','g','g','money','money','text'],widths:[320,50,80,80,80,90,100,160],rows:rows}]);
}
function fcInvPrint(m){
  var root=document.getElementById('rvPrintRoot'),done;
  if(!root){root=document.createElement('div');root.id='rvPrintRoot';document.body.appendChild(root);}
  root.innerHTML='<div class="rvp"><h1>'+esc(m.title)+'</h1><table class="rvp-meta"><tr><th>Объект</th><td>'+esc(m.obj)+'</td></tr><tr><th>Дата</th><td>'+fcIsoRu(m.d)+'</td></tr><tr><th>Недостачи</th><td>'+m.nShort+' поз., '+money(m.short)+' ₽</td></tr><tr><th>Излишки</th><td>'+m.nOver+' поз., '+money(m.over)+' ₽</td></tr></table>'
    +'<table class="rvp-t"><thead><tr><th>Позиция</th><th>Ед.</th><th>Учёт</th><th>Факт</th><th>Разница</th><th>Цена</th><th>Сумма</th></tr></thead><tbody>'+m.items.map(function(x){return'<tr><td>'+esc(x.nm)+'</td><td>'+esc(x.u)+'</td><td>'+dnum(x.book,3)+'</td><td>'+dnum(x.fact,3)+'</td><td>'+dnum(x.diff,3)+'</td><td>'+(x.price!==null?money(x.price):'—')+'</td><td>'+(x.rub!==null?money(x.rub):'—')+'</td></tr>';}).join('')+'</tbody></table>'
    +'<p>Подписи членов комиссии: ______________________ ______________________ ______________________</p></div>';
  document.body.classList.add('rv-printing');
  done=function(){document.body.classList.remove('rv-printing');window.removeEventListener('afterprint',done);};
  window.addEventListener('afterprint',done);
  try{window.print();}catch(e){done();flash('Печать здесь недоступна. Скачайте Excel.');}
}
function fcResClick(act){
  var m;
  if(act==='fcInvXls'){m=fcInvModel();if(m)exportFile(fcInvXlsx(m),'Акт инвентаризации '+m.obj.slice(0,40)+' '+fcIsoRu(m.d)+'.xlsx');return true;}
  if(act==='fcInvPrint'){m=fcInvModel();if(m)fcInvPrint(m);return true;}
  if(act==='fcResGo'){S.fc.view='res';S.fc.resHint=false;renderAll();window.scrollTo(0,0);return true;}
  return false;
}
try{window.kbzhuFc=Object.assign(window.kbzhuFc||{},{result:fcResult,mvSlice:fcMvSlice,invXlsx:fcInvXlsx,gNum:fcGrossNum,gW:fcGrossW,gTok:fcGrossTok,gMatch:fcGrossMatch});}catch(e){}
