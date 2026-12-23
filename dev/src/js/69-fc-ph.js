/* ---------- Фудкост: закупки из «Цен и динамики» (этап 3) ----------
   Загрузка отчёта закупок в «Цены и динамику» (история цен 1С, settings/ph_*) даёт фудкосту строки прихода без повторной загрузки файла.
   Строки строятся при чтении сохранённой истории и нигде не записываются: ни общая база, ни сохранённые загрузки не меняются.
   В сохранённой загрузке цен есть дата, поставщик, название позиции 1С, количество в кг и цена за кг; документа и исходной единицы
   в ней нет — такие поля показываются как «нет в файле», а не подставляются.
   Повтор не удваивает суммы: одинаковые строки пересекающихся загрузок цен берутся один раз (ключ: дата, поставщик, позиция, сырьё, кг,
   цена и номер повтора внутри загрузки), строка, которая есть и в отчёте «Поступления», берётся из отчёта.
   Решения сверки (подтверждено, отклонено, похоже на другую номенклатуру) и их журнал лежат в S.fc.rc — только на этом устройстве. */
var FC_ANOM_K=2,FC_ANOM_UNIT=20,FC_ROWS_PAGE=100;
var FC_RC_ST={'':'не сверено',ok:'подтверждено',rej:'отклонено',other:'похоже на другую номенклатуру'};
var FC_NOFILE='нет в файле';
function fcRc(){var r=S.fc.rc;if(!r||typeof r!=='object')r=S.fc.rc={};if(!r.st||typeof r.st!=='object')r.st={};if(!Array.isArray(r.log))r.log=[];return r;}
function fcWhoRc(){return fcWho()||'пользователь этого устройства';}
function fcSupK(s){return normKey(s||'без поставщика');}
function fcMedian(a){if(!a.length)return null;var b=a.slice().sort(function(x,y){return x-y;}),m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2;}
/* название позиции 1С строки закупки: при нескольких позициях на одно сырьё — та, что дала строку */
function fcPhNm(it,l){
  var pn=it.pn||[];
  if(pn.length&&l[4]!==undefined&&pn[l[4]]!==undefined)return pn[l[4]];
  if(pn.length===1)return pn[0];
  return String(it.nm||'').replace(/\s\(\+\d+\)$/,'');
}
function fcPhBatches(obj){return phList(S.cfg,curRegion()).filter(function(b){return phSlug(phObjOf(b))===obj;});}
/* все строки прихода объекта из загрузок цен (без учёта периода и решений); кэш по составу загрузок */
var FC_PH_BYID={};
function fcPhAll(obj){
  var bs=fcPhBatches(obj),sig=obj+'|'+curRegion()+'|'+q5CfgSig()+'|'+(q5Db(),q5Db.ver)+'|'+bs.map(function(b){return phId(b.region,b.from,b.to,b.obj)+':'+b.at+':'+b.it.length+':'+(b.rule||'');}).join(',');
  if(fcPhAll.c&&fcPhAll.c[obj]&&fcPhAll.c[obj].sig===sig)return fcPhAll.c[obj].v;
  var keep={},order=[],dup=[];
  bs.forEach(function(b){
    var bid=phId(b.region,b.from,b.to,b.obj),cnt={};
    b.it.forEach(function(it){
      var mk={};(it.pn||[]).forEach(function(n){mk[normKey(n)]=1;});
      var mix=Object.keys(mk).length>1;
      it.ln.forEach(function(l){
        var sup=(l[1]>=0&&b.sup[l[1]])||'без поставщика',nm=fcPhNm(it,l),base=[l[0],fcSupK(sup),normKey(nm),it.ing,l[3],l[2]].join('|');
        cnt[base]=(cnt[base]||0)+1;
        var k=base+'|'+(cnt[base]-1),v={ph:1,id:'p'+fcH('ph|'+obj+'|'+k),t:'receipts',obj:obj,d:l[0],sup:sup,doc:'',nm:nm,u:'кг',q:l[3],s:l[2]*l[3],pk:l[2],ing:it.ing,mix:mix,
          pn:mix?(it.pn||[]).slice():null,pu:mix&&it.pu?it.pu.slice():null,pv:it.pv||0,bid:bid,bat:b.at||0,bfile:b.file||'',blabel:phLabel(b),bfrom:b.from,bto:b.to,rule:b.rule};
        if(keep[k]){dup.push({d:l[0],nm:nm,sup:sup,s:v.s,a:keep[k].blabel,b:v.blabel});(keep[k].also||(keep[k].also=[])).push(bid);return;}      /* строка берётся один раз, из первой по порядку периодов загрузки */
        keep[k]=v;order.push(k);
      });
    });
  });
  var rows=order.map(function(k){return keep[k];}),grp={};
  rows.forEach(function(v){(grp[normKey(v.nm)]||(grp[normKey(v.nm)]=[])).push(v);FC_PH_BYID[v.id]=v;});
  q5Alias(rows,obj);      /* 111.13: решения, записанные до того, как сырьё завели заново или объединили */
  q5PhReasons(rows,bs);      /* v102: единая модель аномалии (69-fc-q5.js); v.an — отметка для «Строк прихода» */
  fcPhAll.c=fcPhAll.c||{};fcPhAll.c[obj]={sig:sig,v:{rows:rows,dup:dup,batches:bs}};
  return fcPhAll.c[obj].v;
}
/* связь строки с сырьём с учётом решений: '' — без связи */
function fcRowLink(v,st){
  st=st||fcRc().st[v.id]||{};
  if(st.s==='other'||st.s==='rej')return'';
  if(st.s==='ok')return S.ings[st.ing||v.ing]?(st.ing||v.ing):'';
  var rz=nmResolve(v.nm,'');      /* этап 4: решение по позиции 1С («одно и то же», отдельное сырьё, отвязано) */
  if(rz)return rz.ing&&S.ings[rz.ing]?rz.ing:'';
  var L=fcRowAutoL(v);
  if(L&&fcCfOf(v.nm,L).length)return'';      /* v101.1: синоним или похожесть с другим сортом, состоянием, жирностью… — не в расчёте до подтверждения */
  return L;
}
/* связь без решений человека: отчёт — точное название или синоним; загрузка цен — синоним фудкоста или сырьё из загрузки */
function fcRowAutoL(v){
  if(!v.ph){var m=fcMatch('i',v.nm,v.code);return m.id||'';}
  var mp=S.fc.map[fcMapKey('i',v.nm,'')];
  if(mp==='-')return'';
  if(mp&&S.ings[mp])return mp;
  if(v.mix)return'';      /* к сырью при загрузке цен отнесено несколько разных позиций 1С: без явного решения не склеиваются */
  return S.ings[v.ing]?v.ing:'';
}
function fcCfOf(nm,id){var ing=S.ings[id];if(!ing||normKey(nm)===normKey(ing.name))return[];return nmConflict(nm,ing.name);}
/* различия признаков у связи строки, которая не подтверждена человеком: [] — различий нет или связь подтверждена */
function fcRowCf(v,st){
  st=st||fcRc().st[v.id]||{};
  if(st.s)return[];
  if(nmResolve(v.nm,''))return[];
  var L=fcRowAutoL(v);return L?fcCfOf(v.nm,L):[];
}
function fcRowSt(v){return(fcRc().st[v.id]||{}).s||'';}
/* поступления периода для расчёта: строки отчёта «Поступления» + строки загрузок цен, которых в отчёте нет; отклонённые не входят */
function fcRecOps(obj,from,to){
  var real=fcOps('receipts',obj,from,to),P=fcPhAll(obj),rc=fcRc(),idx={},used={},merged=[],ops=[],ph=[],rej=[],quar=[],RR=q5RepReasons(obj);
  real.forEach(function(o){
    var st=rc.st[o.id];
    if(st&&st.s==='rej'){rej.push(o);return;}
    var k=o.d+'|'+fcSupK(o.sup)+'|'+normKey(o.nm);(idx[k]||(idx[k]=[])).push(o);
    var qs=q5St(o,RR.r[o.id]||[]);      /* v102: карантин, отклонение — не в расчёте; исправление — исправленные значения */
    if(q5Out(qs.s)||qs.old){quar.push({o:o,s:qs.old?'old':qs.s});return;}
    if(qs.s==='fix'){o=q5Fix(o,qs.e);}
    var cf=(st&&st.s)?[]:fcRowCf(o,st||{});
    if((st&&st.s)||cf.length||nmResolve(o.nm,'')){var c=JSON.parse(JSON.stringify(o));c.ingL=fcRowLink(o,st);if(cf.length)c.cf=1;ops.push(c);}else ops.push(o);      /* v101.1: решение по позиции 1С и различие признаков — и для строк отчёта */
  });
  P.rows.forEach(function(v){
    if(v.d<from||v.d>to)return;
    var L=idx[v.d+'|'+fcSupK(v.sup)+'|'+normKey(v.nm)]||[],m=null;
    L.some(function(r){
      if(used[r.id])return false;
      var ok=r.s!=null?Math.abs(r.s-v.s)<=Math.max(1,v.s*0.001):((r.u==='кг'&&Math.abs(r.q-v.q)<0.001)||(r.u==='г'&&Math.abs(r.q/1000-v.q)<0.001));
      if(ok){m=r;used[r.id]=1;}return ok;
    });
    if(m){merged.push({ph:v,op:m});return;}
    var st=rc.st[v.id];
    if(st&&st.s==='rej'){rej.push(v);return;}
    var qs=q5St(v);
    if(q5Out(qs.s)||qs.old){quar.push({o:v,s:qs.old?'old':qs.s});return;}
    var o={};Object.keys(v).forEach(function(k){o[k]=v[k];});if(qs.s==='fix')o=q5Fix(o,qs.e);o.ingL=fcRowLink(v,st);if(fcRowCf(v,st).length)o.cf=1;
    ph.push(o);ops.push(o);
  });
  /* 111.13: карантин решает только вопрос цены. Деньги потрачены: строка остаётся в сумме закупок (spend), но не в цене (ops).
     Не входит только отменённая загрузка; убрать строку совсем — «Отклонить» в «Строках прихода» */
  return{spend:quar.filter(function(x){return x.s!=='cancel';}).map(function(x){return x.o;}),ops:ops,ph:ph,merged:merged,rej:rej,quar:quar,real:real.length,dup:P.dup,batches:P.batches};
}
/* сводка строк: строк, позиций (сырьё для строк загрузки цен — как в «Ценах», название 1С для строк отчёта), поставщиков, ₽ */
function fcRowsSum(list){
  var pos={},sup={},nm={},rub=0;
  list.forEach(function(o){var l=o.ph?o.ing:(o.ingL!==undefined?o.ingL:fcRowLink(o));pos[l?'i:'+l:'n:'+normKey(o.nm)+'|'+(o.u||'')]=1;sup[fcSupK(o.sup)]=1;nm[normKey(o.nm)]=1;if(o.s!=null)rub+=o.s;});
  return{n:list.length,pos:Object.keys(pos).length,sup:Object.keys(sup).length,nm:Object.keys(nm).length,rub:rub};
}
/* процент совпадения названия с сырьём: точное и псевдоним — 100, иначе доля общих основ слов */
function fcSimPct(nm,id){
  var ing=S.ings[id];if(!ing)return 0;
  var k=normKey(nm);if(k===normKey(ing.name)||(ing.aliases||[]).indexOf(k)>-1)return 100;
  var A=stemList(nm),B=stemList(ing.name);if(!A.length||!B.length)return 0;
  var c=A.filter(function(s){return B.indexOf(s)>-1;}).length;
  return Math.round(200*c/(A.length+B.length));
}
function fcRowCand(v){var l=fcRowLink(v);if(l)return l;var a=fcRowAutoL(v);if(a&&fcRowCf(v).length)return a;if(v.ph&&S.ings[v.ing])return v.ing;var m=matchIng(v.nm,S.ings);return m.id||'';}
function fcRowExact(v){var l=fcRowLink(v);return!!l&&fcSimPct(v.nm,l)===100;}
/* решение по строке: s — '', ok, rej, other; журнал хранит прежнее и новое состояние */
function fcRcSet(v,s,ing){
  var rc=fcRc(),prev=rc.st[v.id]||{},now={s:s,by:fcWhoRc(),at:Date.now(),nm:v.nm,d:v.d,bid:v.bid||v.b||'',ing:s==='ok'?(ing||fcRowLink(v,{})||v.ing||''):''};
  if(!s)delete rc.st[v.id];else rc.st[v.id]=now;
  rc.log.unshift({at:now.at,by:now.by,id:v.id,bid:now.bid,nm:v.nm,d:v.d,sup:v.sup||'',from:prev.s||'',to:s,ing:now.ing});
  if(rc.log.length>3000)rc.log.length=3000;
  fcPut('rc');
}
/* ---------- источник цены сырья (карточка, себестоимость, ОП-1) ---------- */
function prSrc(id,g){
  var ing=S.ings[id];if(!ing||NOPRICE)return null;
  g=g||curRegion();
  var rec=regRec(ing,g)||{},pk=pricePerKgRaw(ing,g),src=String(rec.priceSrc||''),o={pk:pk,txt:src,pin:!!rec.pin,kind:'man'};
  if(pk===null)return null;
  var bs;try{bs=phMerge(phList(S.cfg,g));}catch(e){bs=[];}
  for(var i=bs.length-1;i>=0;i--){
    var it=bs[i].it.filter(function(x){return x.ing===id;})[0];
    if(it&&Math.abs(it.pr-pk)<=Math.max(0.02,it.pr*0.002)){o.kind='1c';o.b=bs[i];o.it=it;break;}
  }
  if(o.kind!=='1c'&&/^1С /.test(src))o.kind='1c?';
  if(o.kind==='1c'){
    var b=o.b,sups={},last=null;
    o.it.ln.forEach(function(l){var sn=(l[1]>=0&&b.sup[l[1]])||'без поставщика';sups[sn]=1;if(!last||l[0]>last[0])last=l;});
    o.sups=Object.keys(sups);o.last=last?{d:last[0],sup:(last[1]>=0&&b.sup[last[1]])||'без поставщика',pk:last[2],kg:last[3]}:null;o.n=o.it.ln.length;
    o.objs=b.objs?b.objs.map(function(x){return x.obj||'без объекта';}):[phObjOf(b)||'без объекта'];
    var conf=null,nOk=0;
    Object.keys(fcRc().st).forEach(function(k){var st=fcRc().st[k];if(st.s==='ok'&&st.ing===id&&st.d>=b.from&&st.d<=b.to){nOk++;if(!conf||st.at>conf.at)conf=st;}});
    o.conf=conf;o.nOk=nOk;
  }
  return o;
}
/* какие позиции 1С дали цену: при нескольких — отмечено, решено ли «Это одно и то же» (этап 4) */
function prSrcPos(o){
  var it=o.it,nm=(it.pn&&it.pn.length)?it.pn:[String(it.nm||'').replace(/\s\(\+\d+\)$/,'')],u=it.pu||[];
  var t=nm.map(function(n,i){return n+(u[i]?' ('+nmUnit(u[i])+')':'');}).join('; ');
  if(nm.length<2){var e=nmGet(nm[0]),cf=e?[]:fcCfOf(nm[0],it.ing);return t+(e?' · '+(NM_ST[e.s]||e.s)+': '+e.by+', '+pfDate(e.at):'')+(cf.length?' · признаки различаются ('+cf.join('; ')+'): связь не подтверждена, цена в базе — от этой позиции; подтвердите или отвяжите в «Цены → Смешанные номенклатуры»':'');}
  var es=nm.map(function(n){return nmGet(n);}),ok=es.every(function(e){return e&&e.s==='same'&&e.ing===it.ing;});
  return t+(ok?' · подтверждено «Это одно и то же»: '+es[0].by+', '+pfDate(es[0].at)+(es[0].why?' (причина: '+es[0].why+')':''):' · несколько разных позиций 1С: цена посчитана по ним вместе при прежней загрузке; нужно решение в «Цены → Смешанные номенклатуры»');
}
function q5SrcLine(id){var o=q5Info(id);if(!o)return'';return'<div class="q5src warnt"><b>'+(o.nq?'Цена в карантине':(o.ncan?'Загрузка отменена':(o.nrej?'Строки отклонены':(o.nfix?'Цена исправлена':'Цена по новому правилу'))))+':</b> в базе '+money(o.base)+' ₽/кг, в расчёте '+(o.eff!==null?money(o.eff)+' ₽/кг':'нет цены')+' — '+esc(o.how)+(o.nq?'; в карантине строк: '+o.nq:'')+(o.nrej?'; отклонено: '+o.nrej:'')+(o.ncan?'; загрузка отменена: '+o.ncan:'')+' <button class="btn mini" data-act="q5Open" data-g="'+esc(id)+'">Карантин цен</button></div>';}
function prSrcHtml(id,g){
  var o=prSrc(id,g);if(!o)return'';
  var b1=o.kind==='1c'?'<span class="psb psb1c" title="Цена из загрузки 1С">1С</span>':'<span class="psb psbman" title="Цена введена вручную или не из загрузки 1С">'+(o.pin?'закреплена':'вручную')+'</span>';
  var L=[];
  if(o.kind==='1c'){
    var b=o.b;
    L.push(['Загрузка','«Цены и динамика»: закупки 1С'+(b.file?' (файл «'+b.file+'»)':'')+(b.at?', загружено '+pfDate(b.at):'')]);
    L.push(['Период',fcIsoRu(b.from)+' – '+fcIsoRu(b.to)+' · '+(PH_RULES[b.rule]||'')]);
    L.push(['Объект',o.objs.join(', ')]);
    L.push(['Поставщик',o.sups.join(', ')||'без поставщика']);
    L.push(['Позиция 1С',prSrcPos(o)]);
    L.push(['Документ','документ не указан в отчёте (в загрузке цен '+FC_NOFILE+')']);
    if(o.last)L.push(['Дата строки','последняя закупка '+fcIsoRu(o.last.d)+': '+o.last.sup+', '+fmt(o.last.kg,3)+' кг × '+money(o.last.pk)+' ₽/кг (строк закупки: '+o.n+')']);
    L.push(['Подтверждение',o.conf?o.conf.by+', '+pfDate(o.conf.at)+' (подтверждено строк: '+o.nOk+')':'строки прихода не подтверждены (Фудкост → «Строки прихода»)']);
  }else{
    L.push(['Источник',o.pin?'цена закреплена вручную: загрузки 1С её не меняют':(o.kind==='1c?'?'из 1С, но такой загрузки в истории цен нет: '+o.txt:(o.txt?o.txt:'введена вручную'))]);
    L.push(['Документ','—']);
  }
  var qi=q5Info(id);
  L.push(['В расчёте',qi?(qi.eff!==null?money(qi.eff)+' ₽/кг':'нет цены')+' — '+qi.how+' (в базе '+money(o.pk)+' ₽/кг'+(qi.nq?': цена в карантине':'')+')':money(o.pk)+' ₽/кг — '+(o.kind==='1c'?'цена 1С':'ручная цена')]);
  return'<details class="psrc"><summary>'+b1+(qi?'<span class="psb q5b" title="В расчёте другая цена, чем в базе">'+(qi.nq?'карантин':(qi.nrej||qi.nfix||qi.ncan?'карантин: решено':'последняя закупка'))+'</span>':'')+'<span class="sr">Откуда цена</span></summary><div class="psrcb">'+L.map(function(x){return'<p><b>'+esc(x[0])+':</b> '+esc(x[1])+'</p>';}).join('')+q5SrcLine(id)+'</div></details>';
}
/* ---------- экран «Строки прихода» ---------- */
function fcRf(){return S.fc.rf||(S.fc.rf={q:'',sup:'',an:false,nr:false,nl:false,all:false,n:FC_ROWS_PAGE,ed:'',bulk:false});}
/* все строки для экрана: из загрузок цен и из отчёта «Поступления»; совпавшие с отчётом строки загрузки цен — объединены (показаны отдельно) */
function fcRowsData(){
  var s=S.fc.sel,f=fcRf(),from=f.all?'0000-01-01':s.from,to=f.all?'9999-12-31':s.to,R=fcRecOps(s.obj,from,to),real={},list=[];
  fcOps('receipts',s.obj,from,to).forEach(function(o){real[o.id]=o;});
  Object.keys(real).forEach(function(k){var o=real[k],b=S.fc.batches[o.b];list.push({ph:0,id:o.id,d:o.d,sup:o.sup||'',doc:o.doc||'',nm:o.nm,u:o.u||'',q:o.q,s:o.s,code:o.code,b:o.b,src:'отчёт «Поступления»'+(b?': «'+b.file+'»':''),o:o});});
  R.ph.forEach(function(v){list.push(v.q5fix?(FC_PH_BYID[v.id]||v):v);});      /* v102: в списке — исходная строка; исправление показано рядом */
  R.quar.forEach(function(x){if(x.o.ph&&!(x.o.d<from||x.o.d>to))list.push(FC_PH_BYID[x.o.id]||x.o);});      /* v102: строки в карантине видны, в расчёт не входят */
  R.rej.forEach(function(v){if(v.ph)list.push(FC_PH_BYID[v.id]||v);});
  list.forEach(function(v){
    if(v.ph){v.src='загрузка цен 1С: '+v.blabel+(v.bfile?' («'+v.bfile+'»)':'');v.pkS=v.pk;}
    else{var l=fcRowLink(v),k=l?fcKg(l,v.u,v.q,curRegion()).kg:(v.u==='кг'?v.q:(v.u==='г'?v.q/1000:null));v.kgS=k;v.pkS=(k>0&&v.s!=null)?v.s/k:null;
      v.an=(v.u==='г'||v.u==='мл')&&v.q>0&&v.s!=null&&v.s/v.q>FC_ANOM_UNIT?{unit:true,txt:'цена '+money(v.s/v.q)+' ₽ за 1 '+v.u+': похоже на неверную единицу'}:null;}
    v.st=fcRowSt(v);v.link=v.st==='rej'?'':fcRowLink(v);
    v.cf=v.st==='rej'?[]:fcRowCf(v);      /* v101.1: признаки различаются — требует решения */
    v.q5=q5St(v).s;
  });
  list.sort(function(a,b){return a.d<b.d?-1:(a.d>b.d?1:(a.nm<b.nm?-1:(a.nm>b.nm?1:(a.id<b.id?-1:1))));});
  return{R:R,list:list,from:from,to:to};
}
function fcRowsFilter(list){
  var f=fcRf(),q=normKey(f.q);
  return list.filter(function(v){
    if(f.sup&&fcSupK(v.sup)!==f.sup)return false;
    if(q&&normKey(v.nm).indexOf(q)<0&&normKey(S.ings[v.link]?S.ings[v.link].name:'').indexOf(q)<0)return false;
    if(f.an&&!v.an)return false;
    if(f.nr&&v.st)return false;
    if(f.nl&&(v.link||v.st==='rej'))return false;
    return true;
  });
}
function fcRowsHtml(){
  var s=S.fc.sel,f=fcRf(),D=fcRowsData(),edit=fcCanEdit(),dis=edit?'':' disabled';
  var act=D.list.filter(function(v){return v.st!=='rej';}),SM=fcRowsSum(act),noL=act.filter(function(v){return!v.link&&!v.cf.length;}),cfL=act.filter(function(v){return v.cf.length;}),noLR=0,cfR=0,cfN={},anN=0,mixN={};
  noL.forEach(function(v){if(v.s!=null)noLR+=v.s;});
  cfL.forEach(function(v){if(v.s!=null)cfR+=v.s;cfN[normKey(v.nm)]=1;});
  D.list.forEach(function(v){if(v.an&&!v.st)anN++;if(v.mix&&v.ph&&!v.st&&!v.link)mixN[v.ing]=v;});      /* требуют решения — пока по строке нет решения */
  var h='<section class="card fcrows" id="fcRows"><h3 class="h3">Строки прихода · '+esc(s.objName||'')+'</h3>'
    +'<p class="hint">Источник у каждой строки: загрузка цен 1С («Цены и динамика») или отчёт «Поступления». Файл повторно загружать не нужно. Цены и суммы в строках не подменяются: аномалии только помечены. Документа и исходной единицы в сохранённой загрузке цен нет — «'+FC_NOFILE+'».</p>';
  /* сводка и сверка с итогами загрузок */
  h+='<div class="ptiles fcrt">'+pTileHtml('Закупки',fmt(SM.rub,0)+' ₽',SM.n+' '+plural(SM.n,['строка','строки','строк'])+' · '+SM.pos+' '+plural(SM.pos,['позиция','позиции','позиций'])+' · поставщиков: '+SM.sup)
    +pTileHtml('Без связи с сырьём',fmt(noLR,0)+' ₽',noL.length+' '+plural(noL.length,['строка','строки','строк'])+(SM.rub>0?' · '+dnum(noLR/SM.rub*100,1)+' % суммы':''),noL.length?'warnt':'')
    +pTileHtml('Признаки различаются',fmt(cfR,0)+' ₽',cfL.length+' '+plural(cfL.length,['строка','строки','строк'])+' · '+Object.keys(cfN).length+' поз. · не в расчёте до подтверждения',cfL.length?'warnt':'')
    +pTileHtml('Требуют решения',String(anN+Object.keys(mixN).length+Object.keys(cfN).length),'аномалий цены: '+anN+' · смешанных номенклатур: '+Object.keys(mixN).length+' · признаки различаются: '+Object.keys(cfN).length,(anN||Object.keys(mixN).length||cfL.length)?'warnt':'')+'</div>';
  var qL=D.list.filter(function(v){return v.q5==='q';}),qR=0;qL.forEach(function(v){if(v.s!=null)qR+=v.s;});
  if(qL.length)h+='<p class="hint fcq5"><b>Цена в карантине:</b> '+qL.length+' '+plural(qL.length,['строка','строки','строк'])+' на '+money(qR)+' ₽ — не в цене сырья, пока не подтверждены; в сумме закупок они есть. <button class="btn mini" data-act="q5Open">Карантин цен</button></p>';
  if(noL.length)h+='<p class="hint fcnolink">Строки без связи с сырьём не дают цену закупки в анализе: покрытие расчёта по ценам периода ниже на '+dnum(SM.rub>0?noLR/SM.rub*100:0,1)+' % суммы закупок. В «Результате по имеющимся данным» они учитываются по названию позиции 1С.</p>';
  h+=fcRowsCheckHtml(D);
  /* фильтры */
  var sups={};D.list.forEach(function(v){sups[fcSupK(v.sup)]=v.sup||'без поставщика';});
  h+='<div class="fgrid fcrf"><label class="field w220"><span class="lbl">Позиция</span><input type="search" data-act="fcRfQ" value="'+esc(f.q)+'" placeholder="название 1С или сырья"></label>'
    +'<label class="field w220"><span class="lbl">Поставщик</span><select data-act="fcRfSup"><option value="">все</option>'+Object.keys(sups).sort().map(function(k){return'<option value="'+esc(k)+'"'+(f.sup===k?' selected':'')+'>'+esc(sups[k])+'</option>';}).join('')+'</select></label>'
    +'<div class="field fcrfc"><span class="lbl">Период: '+(f.all?'все загрузки':fcIsoRu(s.from)+' – '+fcIsoRu(s.to))+'</span>'
    +[['all','все даты загрузок'],['an','только аномалии'],['nr','только не сверено'],['nl','только без связи']].map(function(x){return'<label class="chk"><input type="checkbox" data-act="fcRfF" data-k="'+x[0]+'"'+(f[x[0]]?' checked':'')+'> '+x[1]+'</label>';}).join('')+'</div></div>';
  h+=fcRowsMixHtml(D,edit)+fcRowsUncHtml(D,edit)+fcRowsBulkHtml(D,edit);
  var L=fcRowsFilter(D.list),FS=fcRowsSum(L.filter(function(v){return v.st!=='rej';}));
  h+='<p class="rgnote">Показано строк: <b>'+L.length+'</b> · '+fmt(FS.rub,2)+' ₽ (без отклонённых) · позиций: '+FS.pos+' · поставщиков: '+FS.sup+'</p>';
  h+='<div class="scroll"><table class="fctab fcwrap fcrowt"><thead><tr><th>Дата</th><th>Поставщик</th><th>Документ</th><th>Номенклатура 1С</th><th>Ед.</th><th class="r">Кол-во</th><th class="r">Цена</th><th class="r">Сумма, ₽</th><th>Сырьё (совпадение)</th><th>Статус</th><th>Источник</th><th></th></tr></thead><tbody>';
  L.slice(0,f.n).forEach(function(v){h+=fcRowHtml(v,edit);});
  h+='</tbody></table></div>'+(L.length>f.n?'<div class="btns"><button class="btn mini" data-act="fcRfMore">Показать ещё ('+(L.length-f.n)+')</button></div>':'');
  h+=fcRowsLogHtml(D);
  if(!edit)h+='<p class="hint">Решения по строкам доступны технологу, редактору и финансам.</p>';
  return h+'</section>';
}
function fcRowHtml(v,edit){
  var cand=fcRowCand(v),pct=cand?fcSimPct(v.nm,cand):0,dis=edit?'':' disabled',stc=v.st==='ok'?'ok':(v.st==='rej'?'bad':(v.st==='other'?'warn':'muted'));
  var unit=v.ph?'кг<small class="c1sub">пересчитано при загрузке цен</small>':(v.u||'<small>'+FC_NOFILE+'</small>');
  var price=v.pkS!=null?money(v.pkS)+' ₽/кг':'—';
  if(!v.ph&&v.q>0&&v.s!=null&&v.u&&v.u!=='кг')price+='<small class="c1sub">'+money(v.s/v.q)+' ₽/'+esc(v.u)+'</small>';
  var ingTxt=v.link?esc(S.ings[v.link].name)+' <small>'+fcSimPct(v.nm,v.link)+' %</small>':(cand?'<span class="muted">без связи</span><small class="c1sub">кандидат: '+esc(S.ings[cand].name)+' · '+pct+' %</small>':'<span class="muted">без связи, кандидата нет</span>');
  if(v.mix&&!v.link&&v.st!=='other'&&v.st!=='rej')ingTxt+='<small class="c1sub warnt">смешанная номенклатура: нужно решение</small>';
  if(v.cf&&v.cf.length)ingTxt+='<small class="c1sub warnt">требует решения: признаки различаются — '+esc(v.cf.join('; '))+'; не в расчёте до подтверждения</small>';
  if(v.q5&&v.q5!=='act')ingTxt+='<small class="c1sub'+(q5Out(v.q5)?' warnt':'')+'">'+(v.q5==='q'?'цена в карантине: не в цене сырья, в сумме закупок есть':'карантин: '+esc(Q5_ST[v.q5])+(v.q5==='fix'?(function(){var e=q5Db().st[v.id]||{};return(e.p>0?', в расчёте '+money(e.p)+(v.ph?' ₽/кг':' ₽ за ед.'):'')+(e.u?', единица '+esc(e.u):'');})():''))+' <button class="btn mini" data-act="q5Open" data-q5="'+esc(v.id)+'">Карантин цен</button></small>';
  var st=FC_RC_ST[v.st||''],rs=fcRc().st[v.id];
  var h='<tr class="fcrrow'+(v.an?' fcan':'')+(v.st==='rej'?' fcrej':'')+'" data-rid="'+esc(v.id)+'"><td>'+fcIsoRu(v.d)+'</td><td>'+esc(v.sup||'без поставщика')+'</td><td>'+(v.doc?esc(v.doc):(v.ph?'<small class="muted">'+FC_NOFILE+'</small>':'<small class="muted">документ не указан в отчёте</small>'))+'</td>'
    +'<td>'+esc(v.nm)+(v.an?'<small class="c1sub warnt fcant">аномалия: '+esc(v.an.txt)+'</small>':'')+'</td><td>'+unit+'</td><td class="r">'+(v.q!=null?fmt(v.q,3):'—')+'</td><td class="r">'+price+'</td><td class="r">'+(v.s!=null?money(v.s):'—')+'</td>'
    +'<td>'+ingTxt+'</td><td><span class="tstat '+stc+'">'+esc(st)+'</span> '+cmIcoHtml(cmObjRow(v.id,v.nm,S.fc.sel.objName||'',v.d?fcIsoRu(v.d):'',v.ph?'загрузка цен':'отчёт «Поступления»'),'ico')+(rs?'<small class="c1sub">'+esc(rs.by)+', '+esc(pfDate(rs.at))+'</small>':'')+'</td><td><small>'+esc(v.src)+'</small></td>'
    +'<td class="fcra">'+(edit?'<button class="btn mini" data-act="fcRcOk"'+(cand?'':' disabled')+' title="Подтвердить связь и строку: войдёт в расчёт">Подтвердить</button><button class="btn mini" data-act="fcRcRej" title="Строка не войдёт в расчёт">Отклонить</button><button class="btn mini" data-act="fcRcEd">Другое…</button>'+(v.st?'<button class="btn mini" data-act="fcRcClr" title="Вернуть «не сверено»">Сбросить</button>':''):'')+'</td></tr>';
  if(edit&&fcRf().ed===v.id)h+='<tr class="fcred" data-rid="'+esc(v.id)+'"><td colspan="12">'+fcRowEdHtml(v,cand)+'</td></tr>';
  return h;
}
/* выбор другого сырья: сначала похожие по названию */
function fcRowEdHtml(v,cand){
  var ids=Object.keys(S.ings),sc=ids.map(function(id){return[id,fcSimPct(v.nm,id)];}).filter(function(x){return x[1]>0;}).sort(function(a,b){return b[1]-a[1];}).slice(0,15),seen={};
  var opt='<option value="">— выберите сырьё —</option><optgroup label="Похожие">'+sc.map(function(x){seen[x[0]]=1;return'<option value="'+esc(x[0])+'"'+(x[0]===cand?' selected':'')+'>'+esc(S.ings[x[0]].name)+' — '+x[1]+' %</option>';}).join('')+'</optgroup><optgroup label="Всё сырьё">'
    +ids.filter(function(id){return!seen[id];}).sort(function(a,b){return String(S.ings[a].name).localeCompare(String(S.ings[b].name),'ru');}).map(function(id){return'<option value="'+esc(id)+'">'+esc(S.ings[id].name)+'</option>';}).join('')+'</optgroup>';
  return'<div class="fgrid"><label class="field w280"><span class="lbl">Сырьё для «'+esc(v.nm)+'»</span><select id="fcRcIng">'+opt+'</select></label>'
    +'<label class="chk"><input type="checkbox" id="fcRcSyn"> запомнить «'+esc(v.nm)+'» как синоним (действует на все строки и загрузки с этим названием)</label></div>'
    +'<div class="btns"><button class="btn mini primary" data-act="fcRcPick">Связать и подтвердить</button><button class="btn mini" data-act="fcRcOther">Похоже на другую номенклатуру</button><button class="btn mini" data-act="fcRcNone">Оставить без связи</button><button class="btn mini" data-act="fcRcEdX">Отмена</button></div>';
}
/* сверка с итогами загрузок цен: строки и суммы по каждой загрузке объекта (все даты) */
function fcRowsCheckHtml(D){
  var P=fcPhAll(S.fc.sel.obj),by={};
  P.rows.forEach(function(v){[v.bid].concat(v.also||[]).forEach(function(bid){var e=by[bid]||(by[bid]={n:0,s:0});e.n++;e.s+=v.s;});});
  var h='';
  if(P.batches.length){
    h+='<details class="pgroup fcchk" open><summary>Сверка с итогами загрузок цен</summary><table class="fctab"><thead><tr><th>Загрузка</th><th>Файл</th><th class="r">Строк в загрузке</th><th class="r">Позиций</th><th class="r">Поставщиков</th><th class="r">Сумма загрузки, ₽</th><th class="r">Строк в списке</th><th class="r">Сумма строк, ₽</th><th>Итог</th></tr></thead><tbody>';
    P.batches.forEach(function(b){
      var bid=phId(b.region,b.from,b.to,b.obj),n=0,su=phSuppliers(b),e=by[bid]||{n:0,s:0};b.it.forEach(function(x){n+=x.ln.length;});
      var same=e.n===n&&Math.abs(e.s-su.total)<0.01;
      h+='<tr><td>'+esc(phLabel(b))+'</td><td>'+esc(b.file||'—')+'</td><td class="r">'+n+'</td><td class="r">'+b.it.length+'</td><td class="r">'+su.list.length+'</td><td class="r">'+money(su.total)+'</td><td class="r">'+e.n+'</td><td class="r">'+money(e.s)+'</td><td>'+(same?'<span class="tstat ok">сходится</span>':'<span class="tstat warn">не сходится</span>')+'</td></tr>';
    });
    h+='</tbody></table>';
    if(P.dup.length)h+='<p class="hint">Пересекающиеся загрузки цен: одинаковых строк объединено '+P.dup.length+' на '+money(P.dup.reduce(function(a,x){return a+x.s;},0))+' ₽ — каждая взята один раз.</p>';
    h+='</details>';
  }
  if(D.R.merged.length){
    var ms=0;D.R.merged.forEach(function(m){ms+=m.ph.s;});
    h+='<details class="pgroup fcmerged"><summary>Объединено с отчётом «Поступления»: '+D.R.merged.length+' '+plural(D.R.merged.length,['строка','строки','строк'])+' на '+money(ms)+' ₽</summary><p class="hint">Эти строки есть и в загрузке цен, и в отчёте «Поступления»: в расчёт взяты один раз, из отчёта (в нём есть документ).</p><table class="fctab"><thead><tr><th>Дата</th><th>Поставщик</th><th>Номенклатура</th><th class="r">Сумма, ₽</th><th>Документ в отчёте</th><th>Загрузка цен</th></tr></thead><tbody>'
      +D.R.merged.slice(0,200).map(function(m){return'<tr><td>'+fcIsoRu(m.ph.d)+'</td><td>'+esc(m.ph.sup)+'</td><td>'+esc(m.ph.nm)+'</td><td class="r">'+money(m.ph.s)+'</td><td>'+esc(m.op.doc||'документ не указан в отчёте')+'</td><td>'+esc(m.ph.blabel)+'</td></tr>';}).join('')+'</tbody></table></details>';
  }
  return h;
}
/* смешанные номенклатуры: несколько позиций 1С отнесены к одному сырью — показываются раздельно, без усреднения */
function fcRowsMixHtml(D,edit){
  var g={};
  D.list.forEach(function(v){
    if(!v.ph||!v.mix||v.st==='rej')return;
    var e=g[v.ing]||(g[v.ing]={ing:v.ing,names:{}}),k=normKey(v.nm),n=e.names[k]||(e.names[k]={nm:v.nm,n:0,kg:0,s:0,open:0,link:{}});
    n.n++;n.kg+=v.q;n.s+=v.s;if(!v.st)n.open++;if(v.link)n.link[v.link]=1;
  });
  var ks=Object.keys(g);if(!ks.length)return'';
  var h='<details class="pgroup fcmix" open><summary>Смешанные номенклатуры: '+ks.length+'</summary><p class="hint">При загрузке цен к одному сырью отнесены разные позиции 1С. Они не усредняются и не склеиваются: у каждой своя цена, связь — только явным решением по строке или синонимом.</p><table class="fctab"><thead><tr><th>Сырьё при загрузке цен</th><th>Позиция 1С</th><th class="r">Строк</th><th class="r">Кг</th><th class="r">Сумма, ₽</th><th class="r">Цена, ₽/кг</th><th>Связь сейчас</th><th class="r">Не сверено</th></tr></thead><tbody>';
  ks.forEach(function(id){
    var e=g[id];
    Object.keys(e.names).forEach(function(k){
      var n=e.names[k],ln=Object.keys(n.link);
      h+='<tr><td>'+esc(S.ings[id]?S.ings[id].name:id)+'</td><td><b>'+esc(n.nm)+'</b></td><td class="r">'+n.n+'</td><td class="r">'+fmt(n.kg,3)+'</td><td class="r">'+money(n.s)+'</td><td class="r">'+money(n.kg>0?n.s/n.kg:0)+'</td><td>'+(ln.length?esc(ln.map(function(x){return S.ings[x]?S.ings[x].name:x;}).join(', ')):'<span class="warnt">без связи</span>')+'</td><td class="r">'+n.open+'</td></tr>';
    });
  });
  return h+'</tbody></table></details>';
}
/* v101.1: ранее созданные связи без подтверждения по строкам объекта — синоним (сырья или фудкоста) или сырьё из загрузки цен,
   название 1С не совпадает с названием сырья. С различием признаков — не в расчёте; без различий — действуют до решения */
function fcRowsUncHtml(D,edit){
  var g={},ord=[];
  D.list.forEach(function(v){
    if(v.st||v.ph&&v.mix)return;
    if(nmResolve(v.nm,''))return;
    var L=fcRowAutoL(v);if(!L||!S.ings[L]||normKey(v.nm)===normKey(S.ings[L].name))return;
    var k=normKey(v.nm)+'|'+L,e=g[k];
    if(!e){var b=v.ph?S.cfg[v.bid]:S.fc.batches[v.b];e=g[k]={nm:v.nm,ing:L,n:0,s:0,cf:fcCfOf(v.nm,L),at:(b&&b.at)||0,src:v.ph?'загрузка цен':'отчёт «Поступления»'};ord.push(k);}
    else{var b2=v.ph?S.cfg[v.bid]:S.fc.batches[v.b];if(b2&&b2.at&&(!e.at||b2.at<e.at))e.at=b2.at;}
    e.n++;if(v.s!=null)e.s+=v.s;
  });
  if(!ord.length)return'';
  ord.sort(function(a,b){return(g[b].cf.length?1:0)-(g[a].cf.length?1:0)||g[b].s-g[a].s;});
  var ncf=ord.filter(function(k){return g[k].cf.length;}).length;
  return'<details class="pgroup fcunc" id="fcUnc"'+(ncf?' open':'')+'><summary>Ранее созданные связи без подтверждения: '+ord.length+(ncf?' · признаки различаются, не в расчёте: '+ncf:'')+'</summary>'
    +'<p class="hint">Название 1С не совпадает с названием сырья: связь создана синонимом или прежней загрузкой цен. Если различаются сорт, состояние, жирность, обработка, вес/фасовка или упаковка — строки не входят в расчёт, пока вы не подтвердите связь. Ничего не удаляется само.</p>'
    +ord.map(function(k){
      var e=g[k],df=nmDiff(nmAttrs(e.nm,''),nmAttrs(S.ings[e.ing].name,''));
      return'<div class="nmpos" data-nm="'+esc(e.nm)+'"><div class="nmpn"><b>'+esc(e.nm)+'</b> → <b>'+esc(S.ings[e.ing].name)+'</b><small>'+esc(e.src)+(e.at?', создана '+esc(pfDate(e.at)):'')+' · строк: '+e.n+' · '+money(e.s)+' ₽ · '+(e.cf.length?'<b class="warnt">не в расчёте до подтверждения</b>':'действует до решения')+'</small></div>'
        +'<div class="nmdf"><small><b>Совпадает:</b> '+esc(df.same.join('; ')||'—')+'</small><small><b>Различается:</b> '+esc(e.cf.length?e.cf.join('; '):(df.diff.join('; ')||'по признакам различий нет'))+'</small></div>'
        +(edit?nmCfBtns(e.nm,e.ing,'nmf:'):'')+'</div>';
    }).join('')+'</details>';
}
/* массовое подтверждение — только точные совпадения названия, не смешанные, без аномалий, с предпросмотром */
function fcRowsBulkList(D){return D.list.filter(function(v){return!v.st&&!v.mix&&!v.an&&!(v.cf&&v.cf.length)&&fcRowExact(v)&&!fcCfOf(v.nm,fcRowLink(v)).length;});}      /* этап 4, v101.1: связь с различием признаков — не массово */
function fcRowsBulkHtml(D,edit){
  if(!edit)return'';
  var L=fcRowsBulkList(D),f=fcRf();if(!L.length)return'';
  var h='<div class="btns"><button class="btn mini" data-act="fcRcBulk">Подтвердить точные совпадения: '+L.length+'…</button></div>';
  if(f.bulk){
    var by={};L.forEach(function(v){var k=normKey(v.nm)+'|'+v.link,e=by[k]||(by[k]={nm:v.nm,ing:v.link,n:0,s:0});e.n++;e.s+=v.s||0;});
    h+='<div class="card fcbulk"><p><b>Предпросмотр.</b> Будут подтверждены строки, у которых название 1С точно совпадает с названием или синонимом сырья; смешанные номенклатуры и аномалии не входят.</p><table class="fctab"><thead><tr><th>Позиция 1С</th><th>Сырьё</th><th class="r">Строк</th><th class="r">Сумма, ₽</th></tr></thead><tbody>'
      +Object.keys(by).map(function(k){var e=by[k];return'<tr><td>'+esc(e.nm)+'</td><td>'+esc(S.ings[e.ing].name)+'</td><td class="r">'+e.n+'</td><td class="r">'+money(e.s)+'</td></tr>';}).join('')
      +'</tbody></table><div class="btns"><button class="btn mini primary" data-act="fcRcBulkGo">Подтвердить '+L.length+'</button><button class="btn mini" data-act="fcRcBulkX">Отмена</button></div></div>';
  }
  return h;
}
function fcRowsLogHtml(D){
  var bids={};D.list.forEach(function(v){bids[v.bid||v.b||'']=1;});
  var L=fcRc().log.filter(function(x){return bids[x.bid||'']||!x.bid;}).slice(0,200);
  if(!L.length)return'';
  return'<details class="pgroup fclog"><summary>Журнал решений по строкам: '+L.length+'</summary><table class="fctab"><thead><tr><th>Когда</th><th>Кто</th><th>Строка</th><th>Было</th><th>Стало</th><th>Сырьё</th></tr></thead><tbody>'
    +L.map(function(x){return'<tr><td>'+esc(pfDate(x.at))+'</td><td>'+esc(x.by)+'</td><td>'+esc(fcIsoRu(x.d)+' · '+x.nm+(x.sup?' · '+x.sup:''))+'</td><td>'+esc(FC_RC_ST[x.from||''])+'</td><td>'+esc(FC_RC_ST[x.to||''])+'</td><td>'+esc(x.ing&&S.ings[x.ing]?S.ings[x.ing].name:'')+'</td></tr>';}).join('')+'</tbody></table></details>';
}
/* слот «Поступления»: что взято из загрузки цен */
function fcPhSlotHtml(){
  var s=S.fc.sel,R=fcRecOps(s.obj,s.from,s.to);
  var qp=R.quar.filter(function(x){return x.o.ph&&x.s!=='old';}).map(function(x){return x.o;}),qS=fcRowsSum(qp);
  if(!R.ph.length&&!R.merged.length&&!R.quar.some(function(x){return x.o.ph;}))return'';
  var SM=fcRowsSum(R.ph.concat(R.quar.filter(function(x){return x.o.ph;}).map(function(x){return x.o;})));
  return'<small class="c1sub fcphslot"><span class="tstat ok">из загрузки цен 1С</span> строк: <b>'+SM.n+'</b> · позиций: <b>'+SM.pos+'</b> · поставщиков: <b>'+SM.sup+'</b> · <b>'+money(SM.rub)+' ₽</b>'
    +(qp.length?' · <span class="warnt">в карантине: '+qS.n+' на '+money(qS.rub)+' ₽ — не в цене, в сумме закупок</span>':'')
    +(R.merged.length?' · объединено с отчётом: '+R.merged.length:'')+(R.rej.length?' · отклонено: '+R.rej.length:'')
    +' <button class="btn mini" data-act="fcView" data-v="rows">Строки прихода</button></small>';
}
/* ---------- события ---------- */
function fcPhRowOf(b){
  var tr=b.closest('[data-rid]'),id=tr&&tr.getAttribute('data-rid');if(!id)return null;
  var D=fcRowsData(),v=null;D.list.forEach(function(x){if(x.id===id)v=x;});return v;
}
function fcPhClick(act,b){
  var f=fcRf(),v;
  if(/^nm/.test(act)&&nmClick(act,b))return true;      /* v101.1: решения по связям 1С в «Строках прихода» */
  if(/^q5/.test(act)&&q5Click(act,b))return true;      /* v102: переход к карантину */
  switch(act){
    case'fcRfMore':f.n+=FC_ROWS_PAGE;renderAll();return true;
    case'fcRcOk':case'fcRcRej':case'fcRcClr':case'fcRcEd':case'fcRcEdX':case'fcRcPick':case'fcRcOther':case'fcRcNone':
      if(!fcCanEdit()){roFlash();return true;}
      v=fcPhRowOf(b);if(!v)return true;
      var cf0=fcRowCf(v);
      if(act==='fcRcOk'){var c=fcRowCand(v);if(!c){flash('Нет кандидата: выберите сырьё кнопкой «Другое…»');return true;}fcRcSet(v,'ok',c);
        if(cf0.length)nmSet([{nm:v.nm,u:''}],'link',c,'подтверждено в «Строках прихода»','link');}      /* связь с различием признаков подтверждена человеком: действует для всех строк этой позиции */
      else if(act==='fcRcRej')fcRcSet(v,'rej');
      else if(act==='fcRcClr')fcRcSet(v,'');
      else if(act==='fcRcEd'){f.ed=v.id;}
      else if(act==='fcRcEdX'){f.ed='';}
      else if(act==='fcRcOther'){fcRcSet(v,'other');f.ed='';}
      else if(act==='fcRcNone'){fcRcSet(v,'other');if($('#fcRcSyn')&&$('#fcRcSyn').checked)fcSetMap('i',v.nm,'','-');f.ed='';}
      else if(act==='fcRcPick'){
        var sel=$('#fcRcIng'),id=sel&&sel.value;if(!id||!S.ings[id]){flash('Выберите сырьё');return true;}
        fcRcSet(v,'ok',id);if($('#fcRcSyn')&&$('#fcRcSyn').checked){fcSetMap('i',v.nm,'',id);if(fcCfOf(v.nm,id).length)nmSet([{nm:v.nm,u:''}],'link',id,'выбрано в «Строках прихода», запомнено','link');}f.ed='';
      }
      renderAll();return true;
    case'fcRcBulk':f.bulk=true;renderAll();return true;
    case'fcRcBulkX':f.bulk=false;renderAll();return true;
    case'fcRcBulkGo':
      if(!fcCanEdit()){roFlash();return true;}
      var L=fcRowsBulkList(fcRowsData());L.forEach(function(x){fcRcSet(x,'ok',x.link);});
      f.bulk=false;flash('Подтверждено строк: '+L.length);renderAll();return true;
  }
  return false;
}
function fcPhChange(act,t){
  var f=fcRf();
  switch(act){
    case'fcRfSup':f.sup=t.value;f.n=FC_ROWS_PAGE;renderAll();return true;
    case'fcRfF':f[t.getAttribute('data-k')]=t.checked;f.n=FC_ROWS_PAGE;renderAll();return true;
    case'fcRfQ':f.q=t.value;f.n=FC_ROWS_PAGE;renderAll();return true;
  }
  return false;
}
try{window.kbzhuFcPh={all:fcPhAll,ops:fcRecOps,rows:fcRowsData,sum:fcRowsSum,src:prSrc,rc:fcRc,link:fcRowLink};}catch(e){}      /* для проверок */
