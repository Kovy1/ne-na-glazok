/* v111.1: доставка в объект — отчёт «откуда цена» (по листу «Доставка» таблицы «Матрица,сс»).
   Несырьевые на порцию = ставка ₽/кг × выход ТТК, кг. Полная с/с = себестоимость порции (сырьё) + несырьевые.
   Предлагаемая = полная × (1 + наценка кухни). Установленная — ставит человек (или из предлагаемой кнопкой), сама не пересчитывается.
   Запас предприятия = установленная − полная: отрицательный — отдаём ниже полной себестоимости.
   Наценка буфета = (розница − установленная) ÷ установленная; маржа буфета = розница − установленная. Две маржи не смешиваются.
   Ставка задаётся напрямую, с датой; через 45 дней — напоминание. «Проверить ставку» — статьи и вес, необязательно.
   Объект — кухня (точка изготовления) из справочника, например столовая при ВОКБ. Буфеты (точки реализации) в приложении не заведены:
   их названия — просто текст в отчёте; установленная и розничная цены у всех буфетов одни.
   Себестоимость — по карте, которая действует для кухни: карта объекта → карта региона → общая (как в меню при выбранном объекте).
   Розница хранится здесь же (не цена продажи объекта в меню: столовая продаёт по своим ценам).
   v111.2: режим ДС — свойство кухни (p.ds): «Только с ДС» (по умолчанию) — блюда без действующей ДС на дату отчёта
   исключаются из списка, итогов и печати при каждом открытии; «Все блюда» — видны все, без действующей ДС — с пометкой.
   Хранение: S.cfg.dlv — на этом устройстве и в резервной копии; в общую базу не уходит, Code.gs не менялся. */
var DLV_COSTS=['Труд (ФОТ поваров, фасовщиков + взносы)','Логистика/доставка (топливо, транспорт)','Аренда и коммунальные платежи','Амортизация оборудования','Расходники сверх техкарты (перчатки, плёнка, стикеры)','Административные накладные (доля)','Прочее'];
var DLV_STALE=45;      /* дней без изменения ставки — напоминание */
function dlvMap(o){var r={};Object.keys(o||{}).forEach(function(k){var v=num(o[k]);if(v>0)r[String(k).slice(0,80)]=v;});return r;}
function normDlv(d){
  var o={pts:{}};d=d&&typeof d==='object'?d:{};
  Object.keys(d.pts||{}).slice(0,40).forEach(function(k){
    var p=d.pts[k]||{},ch=p.chk||{costs:p.costs,kg:p.kg};      /* 111: costs/kg/k/fact — переносятся в chk/mk/setp */
    var q={name:String(p.name||'').slice(0,120),rate:num(p.rate),rateAt:num(p.rateAt),rateBy:String(p.rateBy||'').slice(0,80),
      mk:p.mk!==undefined&&p.mk!==null&&isFinite(+p.mk)?Math.max(0,+p.mk):(num(p.k)>0?Math.round((num(p.k)-1)*10000)/100:15),
      chk:{costs:(Array.isArray(ch.costs)?ch.costs:[]).slice(0,30).map(function(c){c=c||{};return{n:String(c.n||'').slice(0,120),v:num(c.v)};}),kg:num(ch.kg)},
      items:(Array.isArray(p.items)?p.items:[]).map(String).filter(function(x,i,a){return x&&a.indexOf(x)===i;}).slice(0,600),
      sp:String(p.sp||'').slice(0,300),ds:p.ds==='all'?'all':'ds',setp:dlvMap(p.setp||p.fact),pp:dlvMap(p.pp),nm:{}};
    Object.keys(p.nm||{}).forEach(function(r){q.nm[String(r).slice(0,80)]=String(p.nm[r]||'').slice(0,200);});
    if(!q.chk.costs.length)q.chk.costs=DLV_COSTS.map(function(n){return{n:n,v:0};});
    if(!q.rate&&q.chk.kg>0){var s=q.chk.costs.reduce(function(a,c){return a+c.v;},0);if(s>0){q.rate=r2(s/q.chk.kg);q.rateAt=Date.now();}}
    o.pts[String(k).slice(0,80)]=q;
  });
  return o;
}
function dlvDb(){if(!S.cfg.dlv)S.cfg.dlv={pts:{}};return S.cfg.dlv;}
function dlvSave(){queueSave('settings','dlv');}
function dlvWho(){return(S.sy&&S.sy.cfg&&S.sy.cfg.name)||'это устройство';}
function dlvLinked(){return typeof drOk==='function'&&drOk();}
function dlvObjs(){      /* объекты региона из справочника + объекты с настройкой, которых в справочнике уже нет */
  var g=curRegion(),db=dlvDb(),out=[];
  if(!dlvLinked()||!S.dr||!S.dr.ld)return out;
  S.dr.pts.forEach(function(p){if(p.region===g&&p.active!==false)out.push({id:p.id,name:p.name});});
  Object.keys(db.pts).forEach(function(k){var i=k.indexOf('|');if(k.slice(0,i)!==g)return;var id=k.slice(i+1);
    if(id!=='own'&&!out.some(function(o){return o.id===id;}))out.push({id:id,name:(db.pts[k].name||'объект')+' (нет в справочнике)',lost:true});});
  return out;
}
function dlvKey(){
  var g=curRegion(),objs=dlvObjs(),db=dlvDb(),sel=(S.dlvSel||{})[g];
  if(!objs.length)return g+'|own';
  if(sel&&objs.some(function(o){return o.id===sel;}))return g+'|'+sel;
  var cur=typeof drCurPtId==='function'?drCurPtId():'';if(cur)return g+'|'+cur;
  var had=objs.filter(function(o){return db.pts[g+'|'+o.id];})[0];
  return g+'|'+(had||objs[0]).id;
}
function dlvObjId(){var k=dlvKey();return k.slice(k.indexOf('|')+1);}
function dlvObjName(){var id=dlvObjId(),p=dlvDb().pts[dlvKey()];if(id==='own')return(p&&p.name)||'';var o=dlvObjs().filter(function(x){return x.id===id;})[0];return o?o.name.replace(/ \(нет в справочнике\)$/,''):'';}
function dlvPt(create){
  var k=dlvKey(),db=dlvDb();
  if(!db.pts[k]&&create){
    db.pts[k]={name:'',rate:0,rateAt:0,rateBy:'',mk:15,chk:{costs:DLV_COSTS.map(function(n){return{n:n,v:0};}),kg:0},sp:'',ds:'ds',items:[],setp:{},pp:{},nm:{}};
    if(dlvObjId()!=='own')db.pts[k].name=dlvObjName();
  }
  return db.pts[k]||null;
}
function dlvChk(p){var s=p.chk.costs.reduce(function(a,c){return a+(c.v||0);},0);return{sum:s,rate:p.chk.kg>0&&s>0?s/p.chk.kg:null};}
function dlvRetail(rid){var p=dlvPt(false);return p&&p.pp[rid]>0?p.pp[rid]:null;}
function dlvSetRetail(rid,v){var p=dlvPt(true);if(v>0)p.pp[rid]=r2(v);else delete p.pp[rid];dlvSave();}
/* карты, которые действуют для кухни: карта объекта → региона → общая */
function dlvPtId(){var id=dlvObjId();return id==='own'?'':id;}
function dlvCand(){return visIds(curRegion(),dlvPtId()).filter(function(id){var r=S.recipes[id];return r&&!r.arch;});}
function dlvEff(rid,cand){      /* в списке хранится карта; если у кухни появилась своя карта этого блюда — считаем по ней */
  var r=S.recipes[rid];if(!r)return rid;
  cand=cand||visIds(curRegion(),dlvPtId());if(cand.indexOf(rid)>=0)return rid;
  var k=recKey(r),alt=cand.filter(function(id){return S.recipes[id]&&!S.recipes[id].arch&&recKey(S.recipes[id])===k;})[0];
  return alt||rid;
}
/* расчёт по блюду: цепочка целиком */
function dlvRow(p,rid,cand){
  if(!S.recipes[rid])return{id:rid,lost:true,name:p.nm[rid]||''};
  var eid=dlvEff(rid,cand),r=S.recipes[eid];
  var f=finOf(r),cost=f.cost,mass=r.output>0?r.output/1000:null,rate=p.rate>0?p.rate:null;
  var nr=(rate!==null&&mass!==null)?r2(rate*mass):null,full=(cost!==null&&nr!==null)?r2(cost+nr):null;
  var offer=full!==null?r2(full*(1+p.mk/100)):null,set=p.setp[rid]||null,ret=dlvRetail(rid);
  return{id:rid,eid:eid,r:r,cost:cost,complete:f.complete,mass:mass,rate:rate,nr:nr,full:full,offer:offer,set:set,ret:ret,
    res:(set!==null&&full!==null)?r2(set-full):null,
    bmk:(ret&&set)?ret/set-1:null,bmg:(ret&&set)?r2(ret-set):null,bmgp:(ret&&set)?(ret-set)/ret:null};
}
function dlvRows(p){var cand=visIds(curRegion(),dlvPtId()),a=p.items.map(function(id){return dlvRow(p,id,cand);});return a.filter(function(x){return!x.lost;}).concat(a.filter(function(x){return x.lost;}));}
function dlvDsAll(p){return p.ds==='all';}
function dlvDsState(r){var x=dsOf(r,curRegion());return!x?{ok:false,t:'без ДС'}:dsExpired(x)?{ok:false,t:'ДС истекла '+dsIsoRu(x.v),v:x.v}:{ok:true};}
function dlvView(p){      /* «Только с ДС» — проверка при каждом открытии; блюдо без карты («не найдена») не исключаем — его ДС не проверить */
  var all=dlvRows(p),rows=[],excl=[],noDs=0;
  all.forEach(function(x){
    if(x.lost){rows.push(x);return;}
    var st=dlvDsState(x.r);x.dss=st;
    if(st.ok)rows.push(x);else if(dlvDsAll(p)){rows.push(x);noDs++;}else excl.push(x);
  });
  return{rows:rows,excl:excl,noDs:noDs,n:all.length};
}
function dlvTotals(rows){
  var t={n:0,full:0,fullN:0,rev:0,revN:0,neg:[],negSum:0,noSet:0,bN:0,bSum:0,bPct:0,lost:0};
  rows.forEach(function(x){
    if(x.lost){t.lost++;return;}
    t.n++;
    if(x.full!==null){t.full+=x.full;t.fullN++;}
    if(x.set!==null){t.rev+=x.set;t.revN++;}else t.noSet++;
    if(x.res!==null&&x.res<0){t.neg.push(x);t.negSum+=x.res;}
    if(x.bmg!==null){t.bN++;t.bSum+=x.bmg;t.bPct+=x.bmgp;}
  });
  t.full=r2(t.full);t.rev=r2(t.rev);t.negSum=r2(t.negSum);t.bSum=r2(t.bSum);
  return t;
}
function dlvSign(v){return(v>0?'+':v<0?'−':'')+money(Math.abs(v));}
function dlvPct(v,d){return(v<0?'−':'')+(Math.abs(v)*100).toFixed(d===undefined?1:d).replace('.',',')+' %';}
function dlvCanRate(){return!uiRO()&&!NOPRICE&&(!syLinked()||syAdmin());}      /* ставка, статьи, наценка — технолог */
function dlvCanPrice(){return!uiRO()&&!NOPRICE;}                                  /* установленная и розница — технолог и редактор */
function dlvAge(p){return p.rateAt?Math.floor((Date.now()-p.rateAt)/864e5):null;}
function dlvRuDate(ts){return ts?fcIsoRu(new Date(ts).toISOString().slice(0,10)):'';}

/* ---------- экран ---------- */
function dlvHtml(){
  if(NOPRICE)return'';
  var g=curRegion(),objs=dlvObjs(),p=dlvPt(false),k=dlvKey(),open=!!S.dlvOpen;
  var h='<details class="pgroup dlvbox" id="dlvBox"'+(open?' open':'')+'><summary>Доставка в буфеты: полная себестоимость и цена в точках'+(p&&p.items.length?' · '+p.items.length+' '+plural(p.items.length,['блюдо','блюда','блюд']):'')+'</summary>';
  if(!open)return h+'</details>';
  h+='<i class="dlvbody" hidden></i>';
  if(dlvLinked()&&S.dr&&!S.dr.ld){
    if(S.dr.err)return h+'<p class="warnt">Справочник объектов не загрузился: '+esc(S.dr.err)+'</p></details>';
    drLoad().then(function(){if(S.dr.ld||S.dr.err)dlvPaint();});
    return h+'<p class="muted">Загружаю справочник объектов…</p></details>';
  }
  h+='<p class="hint" style="margin:8px 0">Кухня готовит, буфеты продают. Себестоимость в меню — только сырьё; здесь к ней добавляются несырьевые затраты (труд, логистика, расходники), чтобы видеть, покрывает ли установленная цена полную себестоимость. Себестоимость — по картам выбранной кухни; установленная и розничная цены — одни для всех её буфетов. Расчёт хранится на этом устройстве и в резервной копии; в общую базу не уходит.</p>';
  h+='<div class="fgrid">';
  if(objs.length)h+='<label class="field grow"><span class="lbl">Кухня (точка изготовления)</span><select data-act="dlvObj" data-fk="dlvobj">'+objs.map(function(o){return'<option value="'+esc(o.id)+'"'+(k===g+'|'+o.id?' selected':'')+'>'+esc(o.name)+'</option>';}).join('')+'</select></label>';
  else h+='<label class="field grow"><span class="lbl">Кухня (точка изготовления)</span><input type="text" data-act="dlvF" data-k="name" data-fk="dlvname" data-rate maxlength="120" value="'+esc(p?p.name:'')+'" placeholder="Например, столовая при ВОКБ"></label>';
  h+='</div>';
  if(p)h+='<div class="fgrid"><label class="field"><span class="lbl">Блюда в отчёте</span><select data-act="dlvMode" data-fk="dlvmode" data-rate><option value="ds"'+(dlvDsAll(p)?'':' selected')+'>Только с ДС</option><option value="all"'+(dlvDsAll(p)?' selected':'')+'>Все блюда</option></select></label><label class="field grow"><span class="lbl">Буфеты (точки реализации) — для шапки отчёта</span><input type="text" data-act="dlvF" data-k="sp" data-fk="dlvsp" data-price maxlength="300" value="'+esc(p.sp)+'" placeholder="Например, буфет главного корпуса, буфет поликлиники"></label></div>';
  if(!p)return h+'<p class="muted">Для этой кухни доставка ещё не настроена.</p><div class="btns"><button class="btn primary" data-act="dlvNew" data-rate>Настроить доставку</button></div></details>';
  h+=dlvRateHtml(p)+dlvAddHtml(p);
  var V=dlvView(p),rows=V.rows;
  if(!V.n)return h+'<p class="muted">В отчёте пока нет блюд. Добавьте их по одному или кнопкой «'+(dlvDsAll(p)?'Добавить все':'Добавить по ДС')+'».</p></details>';
  return h+'<h3 class="dlvh">Блюда — откуда цена</h3>'+(rows.length?dlvDishesHtml(p,rows,false):'<p class="muted">Все блюда списка исключены: нет действующей ДС.</p>')+dlvExclHtml(V)
    +'<h3 class="dlvh">Итоги</h3>'+dlvTotHtml(dlvTotals(rows),dlvDsAll(p)?V:null)+'</details>';
}
/* блок 1: ставка */
function dlvRateHtml(p){
  var age=dlvAge(p),C=dlvChk(p),h='<section class="dlvrate"><h3 class="dlvh">Ставка несырьевых затрат</h3>';
  h+='<div class="fgrid"><label class="field"><span class="lbl">Ставка, ₽/кг</span><input type="text" inputmode="decimal" data-act="dlvF" data-k="rate" data-fk="dlvrate" data-rate value="'+(p.rate?dnum(p.rate,2):'')+'" placeholder="например, 111,20"></label>'
    +'<label class="field"><span class="lbl">Наценка кухни, %</span><input type="text" inputmode="decimal" data-act="dlvF" data-k="mk" data-fk="dlvmk" data-rate value="'+dnum(p.mk,2)+'"></label></div>';
  if(!p.rate)h+='<p class="warnt dlvnorate">Ставка не задана: несырьевые и полная себестоимость не считаются.</p>';
  else h+='<p class="hint dlvrateinfo">Ставка '+money(p.rate)+' ₽/кг'+(p.rateAt?' поставлена '+dlvRuDate(p.rateAt)+(p.rateBy?' ('+esc(p.rateBy)+')':''):'')+'.'+(age!==null&&age>=DLV_STALE?' <b class="warnt dlvstale">Ставка не менялась с '+dlvRuDate(p.rateAt)+' — '+age+' '+plural(age,['день','дня','дней'])+': проверьте, не изменились ли зарплата, логистика и объём.</b>':'')+'</p>';
  h+='<details class="dlvset" id="dlvSet"'+(S.dlvSetOpen?' open':'')+'><summary>Проверить ставку по статьям расходов</summary>'
    +'<p class="hint">Необязательно: впишите расходы и отгруженный вес за один и тот же период — приложение разделит и сравнит с вашей ставкой. Вес — вся продукция, на которую идут эти расходы, а не только блюда отчёта.</p>'
    +'<table class="fctab dlvcost"><thead><tr><th>Статья несырьевых расходов</th><th class="r">За период, ₽</th><th></th></tr></thead><tbody>'
    +p.chk.costs.map(function(c,i){return'<tr><td><input type="text" data-act="dlvC" data-i="'+i+'" data-k="n" data-fk="dlvc:'+i+':n" data-rate maxlength="120" value="'+esc(c.n)+'"></td><td class="r"><input type="text" inputmode="decimal" class="num" data-act="dlvC" data-i="'+i+'" data-k="v" data-fk="dlvc:'+i+':v" data-rate value="'+(c.v?dnum(c.v,2):'')+'"></td><td><button class="btn mini" data-act="dlvCDel" data-i="'+i+'" data-rate title="Убрать статью">×</button></td></tr>';}).join('')
    +'<tr class="dlvsum"><td><b>Итого за период</b></td><td class="r"><b>'+money(C.sum)+' ₽</b></td><td></td></tr></tbody></table>'
    +'<div class="btns"><button class="btn mini" data-act="dlvCAdd" data-rate>+ статья</button></div>'
    +'<div class="fgrid"><label class="field"><span class="lbl">Отгруженный вес за тот же период, кг</span><input type="text" inputmode="decimal" data-act="dlvF" data-k="kg" data-fk="dlvkg" data-rate value="'+(p.chk.kg?dnum(p.chk.kg,3):'')+'"></label></div>'
    +'<p class="dlvchk">'+dlvChkText(p,C,true)+'</p></details>';
  return h+'</section>';
}
function dlvChkText(p,C,btn){
  if(C.rate===null)return'<span class="hint">'+(C.sum>0?'Укажите вес за тот же период — тогда приложение посчитает ставку по статьям.':'Статьи не заполнены.')+'</span>';
  var f=money(C.sum)+' ₽ ÷ '+dnum(p.chk.kg,3)+' кг = '+money(C.rate)+' ₽/кг',use=btn?' <button class="btn mini" data-act="dlvUseChk" data-rate>Поставить '+money(C.rate)+' ₽/кг</button>':'';
  if(p.rate&&money(C.rate)===money(p.rate))return'По статьям: '+f+' — <b>совпадает</b> с вашей ставкой '+money(p.rate)+'.';
  if(!p.rate)return'По статьям: '+f+'.'+use;
  return'<b class="warnt">По статьям вышло бы '+money(C.rate)+' ₽/кг, ваша ставка '+money(p.rate)+' — расходится ('+(C.rate>p.rate?'+':'')+dlvPct(C.rate/p.rate-1)+').</b> '+f+'.'+use;
}
function dlvAddHtml(p){
  var g=curRegion(),have={};p.items.forEach(function(id){have[id]=1;if(S.recipes[id])have['k:'+recKey(S.recipes[id])]=1;});
  var cand=dlvCand().filter(function(id){return!have[id]&&!have['k:'+recKey(S.recipes[id])];});
  var all=dlvDsAll(p),dsN=all?cand.length:cand.filter(function(id){return dsValid(dsOf(S.recipes[id],g));}).length;
  return'<div class="fgrid dlvadd"><label class="field grow"><span class="lbl">Добавить блюдо</span><input type="text" list="dlvDl" data-act="dlvAddQ" data-fk="dlvaddq" data-price autocomplete="off" placeholder="Начните вводить название блюда"></label>'
    +'<datalist id="dlvDl">'+cand.slice(0,800).map(function(id){return'<option value="'+esc(dlvOptName(id))+'">';}).join('')+'</datalist></div>'
    +'<div class="btns"><button class="btn mini" data-act="dlvAddDs" data-price'+(dsN?'':' disabled')+'>'+(all?'Добавить все':'Добавить по ДС')+' ('+dsN+')</button>'
    +(p.items.length?'<button class="btn mini" data-act="dlvFillSet" data-price>Заполнить пустые установленные из предлагаемых</button><button class="btn mini" data-act="dlvPrint">Печать отчёта</button><button class="btn mini" data-act="dlvClr" data-price>Очистить список</button>':'')+'</div>';
}
function dlvOptName(id){var r=S.recipes[id],num=ttkVal(r,'num');return(r.name||'Без названия')+(num?' · ТТК №'+num:'');}
/* блок 2: блюда — строка в две линии (и третья — при недоборе); pr — для печати, без полей ввода */
function dlvDishesHtml(p,rows,pr){
  var by={},order=[],lost=[],h='';
  rows.forEach(function(x){if(x.lost){lost.push(x);return;}var c=catOf(x.r),key=c?c.id:'_';if(!by[key]){by[key]={t:c?catShort(c):'Без папки',a:[]};order.push(key);}by[key].a.push(x);});
  order.forEach(function(key){
    var G=by[key];G.a.sort(function(a,b){return String(a.r.name).localeCompare(String(b.r.name),'ru');});
    if(order.length>1||key!=='_')h+='<h4 class="dlvgrp">'+esc(G.t)+'</h4>';
    G.a.forEach(function(x){h+=dlvDishHtml(p,x,pr);});
  });
  lost.forEach(function(x){h+='<div class="dlvr dlvlost" data-rid="'+esc(x.id)+'"><div class="dlvl1"><b>'+esc(x.name||'Блюдо')+'</b> · <span class="warnt">карта не найдена</span>'+(pr?'':'<button class="btn mini dlvx" data-act="dlvDel" data-price title="Убрать из отчёта">×</button>')+'</div><div class="dlvl2 hint">Карта удалена или недоступна: блюдо оставлено в списке, чтобы не пропасть молча.</div></div>';});
  return'<div class="dlvrows">'+h+'</div>';
}
function dlvDishHtml(p,x,pr){
  var num=ttkVal(x.r,'num'),neg=x.res!==null&&x.res<0;
  var l1='<b>'+esc(x.r.name||'Без названия')+'</b>'+(num?' · ТТК '+esc(num):'')+(x.dss&&!x.dss.ok?' · <span class="dlvneg dlvnods">'+x.dss.t+'</span>':(dsValid(dsOf(x.r,curRegion()))?' · ДС':''))+(x.eid!==x.id?' · <span class="hint">считается по карте кухни</span>':'')+(x.r.arch?' · <span class="warnt">в архиве</span>':'')
    +(pr?'':'<button class="btn mini dlvx" data-act="dlvDel" data-price title="Убрать из отчёта">×</button>');
  var c=x.cost!==null?'сс '+money(x.cost)+(x.complete?'':' <span class="warnt">(не у всего сырья есть цена)</span>'):'<span class="warnt">сс не считается: нет цен сырья</span>';
  var l2=c+(x.nr!==null?' + несырьевые '+money(x.nr)+' ('+money(x.rate)+' × '+dnum(x.mass,3)+')':' · <span class="warnt">несырьевые не считаются: не задана ставка</span>')
    +(x.full!==null?' = <b>полная '+money(x.full)+'</b> → предлагаемая '+money(x.offer)+' (+'+dnum(p.mk,2)+' %)':'');
  var setH=pr?(x.set!==null?money(x.set):'<span class="warnt">цена не задана</span>')
    :'<input type="text" inputmode="decimal" class="num dlvin" data-act="dlvSet" data-fk="dlvs:'+esc(x.id)+'" data-price value="'+(x.set!==null?dnum(x.set,2):'')+'" placeholder="не задана">'+(x.offer!==null?' <button class="btn mini" data-act="dlvSetOffer" data-price title="Взять предлагаемую">← '+money(x.offer)+'</button>':'');
  var retH=pr?(x.ret?money(x.ret):'не задана'):'<input type="text" inputmode="decimal" class="num dlvin" data-act="dlvRet" data-fk="dlvr:'+esc(x.id)+'" data-price value="'+(x.ret?dnum(x.ret,2):'')+'" placeholder="не задана">';
  var l3='установленная '+setH+' · запас '+(x.res!==null?'<b class="'+(neg?'dlvneg':'dlvpos')+'">'+dlvSign(x.res)+'</b>':'—')+' · розница '+retH
    +' · маржа буфета '+(x.bmg!==null?'<b class="'+(x.bmg<0?'dlvneg':'')+'">'+dlvSign(x.bmg)+'</b> ('+dlvPct(x.bmgp)+'), наценка буфета '+dlvPct(x.bmk,2):'—');
  var l4=neg?'<div class="dlvwarn">Отдаём ниже полной себестоимости на '+money(-x.res)+' ₽</div>':'';
  var open=!!(S.dlvCost||{})[x.id],det='';
  if(!pr)det='<button class="btn mini dlvwhy" data-act="dlvWhy" aria-expanded="'+open+'">'+(open?'Скрыть состав':'Из чего сс')+'</button>'+(open?dlvCostRows(x.r):'');
  return'<div class="dlvr'+(neg?' neg':'')+'" data-rid="'+esc(x.id)+'"><div class="dlvl1">'+l1+'</div><div class="dlvl2">'+l2+'</div><div class="dlvl2">'+l3+'</div>'+l4+det+'</div>';
}
function dlvExclHtml(V){
  if(!V.excl.length)return'';
  return'<details class="dlvexcl" id="dlvExcl"'+(S.dlvExclOpen?' open':'')+'><summary>Исключены по ДС: '+V.excl.length+'</summary><ul>'
    +V.excl.map(function(x){return'<li data-rid="'+esc(x.id)+'">'+esc(x.r.name||'Без названия')+' — '+(x.dss.v?'ДС действовала до '+dsIsoRu(x.dss.v):'нет отметки ДС')+' <button class="btn mini" data-act="dlvDel" data-price title="Убрать из списка">×</button></li>';}).join('')+'</ul></details>';
}
function dlvCostRows(r){
  var c=costOf(r,S.ings,100,curRegion());
  if(!c.rows.length)return'<p class="hint">В карте нет строк сырья.</p>';
  return'<table class="fctab dlvcomp"><thead><tr><th>Сырьё</th><th class="r">Брутто, г</th><th class="r">Цена, ₽/кг</th><th class="r">На порцию, ₽</th></tr></thead><tbody>'
    +c.rows.map(function(x){return'<tr><td>'+esc(x.name||'')+(x.pf&&S.recipes[x.pf]?' <small class="c1sub">через ПФ «'+esc(S.recipes[x.pf].name)+'»</small>':'')+'</td><td class="r">'+dnum(x.gross,1)+'</td><td class="r">'+(x.price!==null?money(x.price):'нет цены')+'</td><td class="r">'+(x.price!==null?money(x.gross/1000*x.price):'—')+'</td></tr>';}).join('')
    +'<tr><td><b>Итого сырьё</b></td><td></td><td></td><td class="r"><b>'+money(c.portion)+'</b></td></tr></tbody></table>';
}
/* блок 3: итоги */
function dlvTotHtml(t,V){
  var L=[];
  L.push(['Блюд в отчёте',t.n+(t.lost?' (и '+t.lost+' без карты)':'')]);
  L.push(['Полная себестоимость, сумма по порции',t.fullN?money(t.full)+' ₽ ('+t.fullN+' '+plural(t.fullN,['блюдо','блюда','блюд'])+')':'не считается: не задана ставка']);
  L.push(['Выручка по установленным ценам, сумма по порции',t.revN?money(t.rev)+' ₽ ('+t.revN+' '+plural(t.revN,['блюдо','блюда','блюд'])+')':'установленных цен нет']);
  L.push(['Ниже полной себестоимости',t.neg.length?'<b class="dlvneg">'+t.neg.length+' '+plural(t.neg.length,['блюдо','блюда','блюд'])+', недобор '+dlvSign(t.negSum)+' ₽</b>: '+t.neg.map(function(x){return esc(x.r.name)+' '+dlvSign(x.res);}).join('; '):'нет']);
  L.push(['Без установленной цены',t.noSet?t.noSet+' '+plural(t.noSet,['блюдо','блюда','блюд']):'нет']);
  if(V)L.push(['Без действующей ДС',V.noDs?'<b class="dlvneg">'+V.noDs+' из '+t.n+'</b>':'нет (0 из '+t.n+')']);
  L.push(['Маржа буфета (где заданы розница и установленная)',t.bN?'в среднем '+dlvPct(t.bPct/t.bN)+', сумма по порции '+dlvSign(t.bSum)+' ₽ ('+t.bN+' '+plural(t.bN,['блюдо','блюда','блюд'])+')':'розница не задана']);
  return'<table class="fctab dlvtot"><tbody>'+L.map(function(x){return'<tr><th>'+x[0]+'</th><td>'+x[1]+'</td></tr>';}).join('')+'</tbody></table>';
}
/* ---------- печать: А4, книжная, шапка с объектом и датой на каждой странице (thead повторяется) ---------- */
function dlvPrintHtml(p){
  var V=dlvView(p),rows=V.rows,C=dlvChk(p),obj=dlvObjName()||'кухня',d=fcIsoRu(new Date().toISOString().slice(0,10));
  var rate='<h2>1. Ставка несырьевых затрат</h2>'+(p.rate?'<p>Ставка <b>'+money(p.rate)+' ₽/кг</b>'+(p.rateAt?', поставлена '+dlvRuDate(p.rateAt)+(p.rateBy?' ('+esc(p.rateBy)+')':''):'')+'. Наценка кухни '+dnum(p.mk,2)+' %.</p>':'<p>Ставка не задана: несырьевые и полная себестоимость не считаются.</p>')
    +(C.rate!==null?'<p>Проверка по статьям: '+p.chk.costs.filter(function(c){return c.v;}).map(function(c){return esc(c.n)+' — '+money(c.v)+' ₽';}).join('; ')+'. '+dlvChkText(p,C,false).replace(/<[^>]+>/g,'')+'</p>':'');
  var body=rate+'<h2>2. Блюда — откуда цена</h2>'+dlvDishesHtml(p,rows,true)+'<h2>3. Итоги</h2>'+dlvTotHtml(dlvTotals(rows),dlvDsAll(p)?V:null)
    +'<p class="dlvp-note">Полная с/с = сырьё + несырьевые (ставка × выход). Предлагаемая = полная × (1 + наценка кухни). Запас = установленная − полная. Маржа буфета = розница − установленная; наценка буфета = маржа ÷ установленная.</p>';
  return'<table class="dlvp-wrap"><thead><tr><td><div class="dlvp-head">Доставка из кухни «'+esc(obj)+'» в буфеты'+(p.sp?': '+esc(p.sp):'')+' · '+esc(regionName(curRegion()))+' · '+d+' · Режим: '+(dlvDsAll(p)?'все блюда':'только с ДС')+'</div></td></tr></thead><tbody><tr><td><h1>Отчёт: полная себестоимость и цена в буфетах</h1>'+body+'</td></tr></tbody></table>';
}
function dlvPrint(){
  var p=dlvPt(false);if(!p)return;
  var root=document.getElementById('dlvPrintRoot');
  if(!root){root=document.createElement('div');root.id='dlvPrintRoot';document.body.appendChild(root);}
  root.innerHTML=dlvPrintHtml(p);
  document.body.classList.add('dlv-printing');
  var done=function(){document.body.classList.remove('dlv-printing');window.removeEventListener('afterprint',done);};
  window.addEventListener('afterprint',done);
  try{window.print();}catch(e){done();flash('Печать здесь недоступна.');}
}
/* ---------- события ---------- */
var DLV_T=0;
function dlvPaint(){      /* перерисовка после текущего события; фокус возвращается в поле, куда перешли */
  clearTimeout(DLV_T);
  DLV_T=setTimeout(function(){
    var b=$('#dlvBox');if(!b)return;
    var a=document.activeElement,fk=a&&b.contains(a)?a.getAttribute('data-fk'):'';
    b.outerHTML=dlvHtml();
    if(!dlvCanRate())$$('#dlvBox [data-rate]').forEach(function(x){x.disabled=true;});
    if(!dlvCanPrice())$$('#dlvBox [data-price]').forEach(function(x){x.disabled=true;});
    if(fk){var n=$$('#dlvBox [data-fk]').filter(function(x){return x.getAttribute('data-fk')===fk;})[0];if(n){n.focus();try{if(n.setSelectionRange&&n.type==='text')n.setSelectionRange(n.value.length,n.value.length);}catch(e){}}}
  },0);
}
function dlvToggle(d){      /* при раскрытии — свежий расчёт; новый блок вставляется уже раскрытым и тоже шлёт toggle — его пропускаем */
  if(d.id==='dlvBox'){var was=!!S.dlvOpen;S.dlvOpen=d.open;if(d.open&&!was)dlvPaint();}
  else if(d.id==='dlvSet')S.dlvSetOpen=d.open;
  else if(d.id==='dlvExcl')S.dlvExclOpen=d.open;
}
function dlvClick(act,b){
  if(act.slice(0,3)!=='dlv')return false;
  var row=b.closest('[data-rid]'),rid=row?row.getAttribute('data-rid'):'',p,i=+b.getAttribute('data-i');
  if(act==='dlvWhy'){(S.dlvCost||(S.dlvCost={}))[rid]=!S.dlvCost[rid];dlvPaint();return true;}
  if(act==='dlvPrint'){dlvPrint();return true;}
  if(b.hasAttribute('data-rate')&&!dlvCanRate()){flash(uiRO()?'Только просмотр':'Ставку, статьи и наценку меняет технолог');return true;}
  if(b.hasAttribute('data-price')&&!dlvCanPrice()){roFlash();return true;}
  p=dlvPt(true);
  switch(act){
    case'dlvNew':dlvSave();dlvPaint();return true;
    case'dlvCAdd':p.chk.costs.push({n:'',v:0});dlvSave();S.dlvSetOpen=true;dlvPaint();return true;
    case'dlvCDel':p.chk.costs.splice(i,1);dlvSave();S.dlvSetOpen=true;dlvPaint();return true;
    case'dlvUseChk':var C=dlvChk(p);if(C.rate!==null){p.rate=r2(C.rate);p.rateAt=Date.now();p.rateBy=dlvWho();dlvSave();flash('Ставка '+money(p.rate)+' ₽/кг поставлена');}dlvPaint();return true;
    case'dlvDel':p.items=p.items.filter(function(x){return x!==rid;});delete p.setp[rid];delete p.pp[rid];delete p.nm[rid];dlvSave();dlvPaint();return true;
    case'dlvSetOffer':var x=dlvRow(p,rid);if(!x.lost&&x.offer!==null){p.setp[rid]=x.offer;dlvSave();}dlvPaint();return true;
    case'dlvFillSet':var n=0;p.items.forEach(function(id){if(p.setp[id])return;var y=dlvRow(p,id);if(!y.lost&&y.offer!==null){p.setp[id]=y.offer;n++;}});dlvSave();flash(n?'Установленная цена заполнена из предлагаемой: '+n+' '+plural(n,['блюдо','блюда','блюд']):'Пустых установленных цен с предлагаемой нет');dlvPaint();return true;
    case'dlvAddDs':
      var g=curRegion(),have={};p.items.forEach(function(q){have[q]=1;if(S.recipes[q])have['k:'+recKey(S.recipes[q])]=1;});
      var allM=dlvDsAll(p),add=dlvCand().filter(function(id){var r=S.recipes[id];return!have[id]&&!have['k:'+recKey(r)]&&(allM||dsValid(dsOf(r,g)));});
      var doAdd=function(){add.forEach(function(id){p.nm[id]=S.recipes[id].name||'';});
        p.items=p.items.concat(add).slice(0,600);dlvSave();flash((allM?'Добавлено блюд: ':'Добавлено блюд с действующей декларацией: ')+add.length);dlvPaint();};
      if(allM&&add.length>1)arm(b,'Добавить '+add.length+' '+plural(add.length,['блюдо','блюда','блюд'])+'?',doAdd);else doAdd();
      return true;
    case'dlvClr':arm(b,'Убрать все блюда из отчёта?',function(){p.items=[];p.setp={};p.nm={};dlvSave();dlvPaint();});return true;
  }
  return false;
}
function dlvChange(act,t){
  if(act.slice(0,3)!=='dlv')return false;
  if(act==='dlvObj'){(S.dlvSel||(S.dlvSel={}))[curRegion()]=t.value;dlvPaint();return true;}
  if(act==='dlvMode'){if(!dlvCanRate()){flash(uiRO()?'Только просмотр':'Режим ДС меняет технолог');dlvPaint();return true;}var pm=dlvPt(true);pm.ds=t.value==='all'?'all':'ds';dlvSave();dlvPaint();return true;}
  var rateAct=(act==='dlvF'&&t.getAttribute('data-k')!=='sp')||act==='dlvC';
  if(rateAct&&!dlvCanRate()){flash(uiRO()?'Только просмотр':'Ставку, статьи и наценку меняет технолог');dlvPaint();return true;}
  if(!rateAct&&!dlvCanPrice()){roFlash();dlvPaint();return true;}
  var p=dlvPt(true),k=t.getAttribute('data-k'),v;
  if(act==='dlvF'){
    if(k==='name'){p.name=String(t.value).trim().slice(0,120);dlvSave();dlvPaint();return true;}
    if(k==='sp'){p.sp=String(t.value).trim().slice(0,300);dlvSave();dlvPaint();return true;}
    v=parseNum(t.value);if(!v.ok){t.classList.add('invalid');flash('Нужно число');return true;}
    if(k==='rate'){var nv=v.empty?0:r2(v.v);if(nv!==p.rate){p.rate=nv;p.rateAt=nv?Date.now():0;p.rateBy=nv?dlvWho():'';}}
    else if(k==='mk')p.mk=v.empty?15:v.v;
    else if(k==='kg'){p.chk.kg=v.empty?0:v.v;S.dlvSetOpen=true;}
    dlvSave();dlvPaint();return true;
  }
  if(act==='dlvC'){var c=p.chk.costs[+t.getAttribute('data-i')];if(!c)return true;
    if(k==='n')c.n=String(t.value).trim().slice(0,120);else{v=parseNum(t.value);if(!v.ok){t.classList.add('invalid');flash('Сумма — число, ₽');return true;}c.v=v.empty?0:v.v;}
    dlvSave();S.dlvSetOpen=true;dlvPaint();return true;}
  if(act==='dlvSet'||act==='dlvRet'){
    var rid=t.getAttribute('data-fk').slice(5);v=parseNum(t.value);if(!v.ok){t.classList.add('invalid');return true;}
    if(act==='dlvSet'){if(v.empty||!(v.v>0))delete p.setp[rid];else p.setp[rid]=r2(v.v);dlvSave();}
    else dlvSetRetail(rid,v.empty?null:v.v);
    dlvPaint();return true;
  }
  if(act==='dlvAddQ'){
    var q=String(t.value).trim();if(!q)return true;
    var have={};p.items.forEach(function(x){have[x]=1;});
    var cand=dlvCand().filter(function(x){return!have[x];});
    var id=cand.filter(function(x){return dlvOptName(x)===q;})[0]||cand.filter(function(x){return String(S.recipes[x].name).toLowerCase()===q.toLowerCase();})[0];
    if(!id){flash('Блюдо не найдено: выберите его из подсказки');return true;}
    p.items.push(id);p.nm[id]=S.recipes[id].name||'';dlvSave();
    flash('Добавлено: '+S.recipes[id].name+(!dlvDsAll(p)&&!dlvDsState(S.recipes[dlvEff(id)]).ok?'. В режиме «Только с ДС» в отчёт не попадёт: нет действующей ДС':''));t.value='';t.focus();dlvPaint();return true;
  }
  return false;
}
try{window.kbzhuDlv={db:dlvDb,row:dlvRow,rows:dlvRows,view:dlvView,tot:dlvTotals,pt:dlvPt,key:dlvKey,norm:normDlv,chk:dlvChk,printHtml:function(){var p=dlvPt(false);return p?dlvPrintHtml(p):'';}};}catch(e){}      /* для проверок */
