/* v111: доставка в объект — отпускная цена кухни и цена в точке реализации (по листу «Доставка» таблицы «Матрица,сс»).
   Ставка несырьевых затрат, ₽/кг = сумма статей за период / вес блюд по точке за тот же период.
   Несырьевые на порцию = масса порции (выход ТТК, кг) × ставка. Отпускная (текущая) = (себестоимость порции + несырьевые) × коэффициент кухни.
   «Факт» — снимок отпускной на дату (кнопка «Зафиксировать»). Наценка и маржа точки считаются к факту, пока его нет — к текущей.
   Цена в точке — цена продажи блюда для этого объекта (та же, что на странице меню при выбранном объекте);
   без справочника объектов (нет подключения к общей базе) — своя цена в настройке доставки.
   Хранение: S.cfg.dlv — на этом устройстве и в резервной копии (как настройки ABC); в общую базу не уходит, Code.gs не менялся. */
var DLV_COSTS=['Труд (ФОТ поваров, фасовщиков + взносы)','Логистика/доставка (топливо, транспорт)','Аренда и коммунальные платежи','Амортизация оборудования','Расходники сверх техкарты (перчатки, плёнка, стикеры)','Административные накладные (доля)','Прочее'];
function normDlv(d){
  var o={pts:{}};d=d&&typeof d==='object'?d:{};
  Object.keys(d.pts||{}).slice(0,40).forEach(function(k){
    var p=d.pts[k]||{},q={name:String(p.name||'').slice(0,120),per:String(p.per||'1 день').slice(0,40),kg:num(p.kg),k:num(p.k)>0?num(p.k):1.15,
      costs:(Array.isArray(p.costs)?p.costs:[]).slice(0,30).map(function(c){c=c||{};return{n:String(c.n||'').slice(0,120),v:num(c.v)};}),
      items:(Array.isArray(p.items)?p.items:[]).map(String).filter(function(x,i,a){return x&&a.indexOf(x)===i;}).slice(0,600),fact:{},factAt:num(p.factAt),pp:{}};
    Object.keys(p.fact||{}).forEach(function(r){var v=num(p.fact[r]);if(v>0)q.fact[r]=v;});
    Object.keys(p.pp||{}).forEach(function(r){var v=num(p.pp[r]);if(v>0)q.pp[r]=v;});
    o.pts[String(k).slice(0,80)]=q;
  });
  return o;
}
function dlvDb(){if(!S.cfg.dlv)S.cfg.dlv={pts:{}};return S.cfg.dlv;}
function dlvSave(){queueSave('settings','dlv');}
function dlvObjs(){      /* объекты региона из справочника; без подключения — свой объект */
  var g=curRegion();
  if(typeof drOk==='function'&&drOk()&&S.dr&&S.dr.ld)return S.dr.pts.filter(function(p){return p.region===g&&p.active!==false;}).map(function(p){return{id:p.id,name:p.name};});
  return[];
}
function dlvKey(){
  var g=curRegion(),objs=dlvObjs(),db=dlvDb(),sel=(S.dlvSel||{})[g];
  if(!objs.length)return g+'|own';
  if(sel&&objs.some(function(o){return o.id===sel;}))return g+'|'+sel;
  var cur=typeof drCurPtId==='function'?drCurPtId():'';if(cur)return g+'|'+cur;
  var had=objs.filter(function(o){return db.pts[g+'|'+o.id];})[0];
  return g+'|'+(had||objs[0]).id;
}
function dlvPt(create){
  var k=dlvKey(),db=dlvDb();
  if(!db.pts[k]&&create)db.pts[k]={name:'',per:'1 день',kg:0,k:1.15,costs:DLV_COSTS.map(function(n){return{n:n,v:0};}),items:[],fact:{},factAt:0,pp:{}};
  return db.pts[k]||null;
}
function dlvObjId(){var k=dlvKey();return k.slice(k.indexOf('|')+1);}
function dlvObjName(){var id=dlvObjId(),p=dlvPt(false);if(id==='own')return(p&&p.name)||'';var o=dlvObjs().filter(function(x){return x.id===id;})[0];return o?o.name:'';}
function dlvRate(p){var s=(p.costs||[]).reduce(function(a,c){return a+(c.v||0);},0);return{sum:s,rate:p.kg>0?s/p.kg:null};}
function dlvPrice(rid){var g=curRegion(),id=dlvObjId(),p=dlvPt(false),r=S.recipes[rid];if(id==='own')return p&&p.pp[rid]>0?p.pp[rid]:null;return sellOf(r,g+':'+id);}
function dlvSetPrice(rid,v){
  var g=curRegion(),id=dlvObjId(),p=dlvPt(true),r=S.recipes[rid];if(!r)return;
  if(id==='own'){if(v>0)p.pp[rid]=v;else delete p.pp[rid];dlvSave();return;}
  setSell(r,g+':'+id,v>0?v:null);queueSave('recipes',rid);
}
/* строка расчёта по блюду */
function dlvRow(p,rate,rid){
  var r=S.recipes[rid];if(!r)return null;
  var f=finOf(r),cost=f.cost,mass=r.output>0?r.output/1000:null,nr=(rate!==null&&mass!==null)?mass*rate:null;
  var cur=(cost!==null&&nr!==null)?r2((cost+nr)*p.k):null,fact=p.fact[rid]||null,base=fact||cur,price=dlvPrice(rid);
  return{id:rid,r:r,cost:cost,complete:f.complete,mass:mass,nr:nr,cur:cur,fact:fact,base:base,price:price,
    mk:(price&&base)?price/base-1:null,mg:(price&&base)?price-base:null,mgp:(price&&base)?(price-base)/price:null,
    drift:(fact&&cur)?cur/fact-1:null};
}
function dlvCanEdit(){return!uiRO()&&!NOPRICE;}
function dlvHtml(){
  if(NOPRICE)return'';
  var g=curRegion(),objs=dlvObjs(),p=dlvPt(false),k=dlvKey(),open=!!S.dlvOpen;
  var h='<details class="pgroup dlvbox" id="dlvBox"'+(open?' open':'')+'><summary>Доставка в объект: отпускная цена и цена в точке'+(p&&p.items.length?' · '+p.items.length+' '+plural(p.items.length,['блюдо','блюда','блюд']):'')+'</summary>';
  if(!open)return h+'</details>';
  h+='<i class="dlvbody" hidden></i>';
  /* подключены к общей базе — объекты берём из справочника; пока он не загружен, «своим» объектом не подменяем */
  if(typeof drOk==='function'&&drOk()&&S.dr&&!S.dr.ld){
    if(S.dr.err)return h+'<p class="warnt">Справочник объектов не загрузился: '+esc(S.dr.err)+'</p></details>';
    drLoad().then(function(){if(S.dr.ld||S.dr.err)dlvPaint();});
    return h+'<p class="muted">Загружаю справочник объектов…</p></details>';
  }
  h+='<p class="hint" style="margin:8px 0">Отпускная цена кухни = (себестоимость порции + несырьевые затраты) × коэффициент. Несырьевые на порцию = выход ТТК, кг × ставка ₽/кг. «Факт» — отпускная, зафиксированная на дату: наценка и маржа точки считаются к нему, пока его нет — к текущей. Цена в точке — '+(objs.length?'цена продажи блюда для выбранного объекта (та же, что в меню при этом объекте).':'своя цена для этого объекта.')+' Настройки хранятся на этом устройстве и в резервной копии.</p>';
  h+='<div class="fgrid">';
  if(objs.length)h+='<label class="field grow"><span class="lbl">Объект</span><select data-act="dlvObj" data-fk="dlvobj">'+objs.map(function(o){return'<option value="'+esc(o.id)+'"'+(k===g+'|'+o.id?' selected':'')+'>'+esc(o.name)+'</option>';}).join('')+'</select></label>';
  else h+='<label class="field grow"><span class="lbl">Объект (точка реализации)</span><input type="text" data-act="dlvF" data-k="name" data-fk="dlvname" data-edit maxlength="120" value="'+esc(p?p.name:'')+'" placeholder="Например, ВОКБ"></label>';
  h+='</div>';
  if(!p){
    return h+'<p class="muted">Для этого объекта доставка ещё не настроена.</p><div class="btns"><button class="btn primary" data-act="dlvNew" data-edit>Настроить доставку</button></div></details>';
  }
  var R=dlvRate(p);
  /* настройки: статьи, вес, ставка, коэффициент */
  h+='<details class="dlvset" id="dlvSet"'+(S.dlvSetOpen||!(p.kg>0)?' open':'')+'><summary>Несырьевые затраты и коэффициент'+(R.rate!==null?' · ставка '+money(R.rate)+' ₽/кг':' · ставка не посчитана')+' · коэффициент '+dnum(p.k,3)+'</summary>'
    +'<table class="fctab dlvcost"><thead><tr><th>Статья несырьевых расходов</th><th class="r">За период, ₽</th><th></th></tr></thead><tbody>'
    +p.costs.map(function(c,i){return'<tr><td><input type="text" data-act="dlvC" data-i="'+i+'" data-k="n" data-fk="dlvc:'+i+':n" data-edit maxlength="120" value="'+esc(c.n)+'"></td><td class="r"><input type="text" inputmode="decimal" class="num" data-act="dlvC" data-i="'+i+'" data-k="v" data-fk="dlvc:'+i+':v" data-edit value="'+(c.v?dnum(c.v,2):'')+'"></td><td><button class="btn mini" data-act="dlvCDel" data-i="'+i+'" data-edit title="Убрать статью">×</button></td></tr>';}).join('')
    +'<tr class="dlvsum"><td><b>Итого несырьевые расходы за период</b></td><td class="r"><b>'+money(R.sum)+' ₽</b></td><td></td></tr></tbody></table>'
    +'<div class="btns"><button class="btn mini" data-act="dlvCAdd" data-edit>+ статья</button></div>'
    +'<div class="fgrid"><label class="field"><span class="lbl">Период</span><input type="text" data-act="dlvF" data-k="per" data-fk="dlvper" data-edit maxlength="40" value="'+esc(p.per)+'"></label>'
    +'<label class="field"><span class="lbl">Общий вес блюд по точке за этот период, кг</span><input type="text" inputmode="decimal" data-act="dlvF" data-k="kg" data-fk="dlvkg" data-edit value="'+(p.kg?dnum(p.kg,3):'')+'"></label>'
    +'<label class="field"><span class="lbl">Коэффициент кухни (отпускная)</span><input type="text" inputmode="decimal" data-act="dlvF" data-k="k" data-fk="dlvk" data-edit value="'+dnum(p.k,3)+'"></label></div>'
    +'<p class="hint">Ставка «несырьевые затраты», ₽/кг: '+(R.rate!==null?'<b>'+money(R.rate)+'</b> = '+money(R.sum)+' ₽ / '+dnum(p.kg,3)+' кг':'укажите вес блюд за период')+'.</p></details>';
  /* добавление блюд */
  var have={};p.items.forEach(function(id){have[id]=1;});
  var cand=visIds().filter(function(id){var r=S.recipes[id];return r&&!r.arch&&!have[id];});
  var dsN=cand.filter(function(id){return dsValid(dsOf(S.recipes[id],g));}).length;
  h+='<div class="fgrid dlvadd"><label class="field grow"><span class="lbl">Добавить блюдо</span><input type="text" list="dlvDl" data-act="dlvAddQ" data-fk="dlvaddq" data-edit autocomplete="off" placeholder="Начните вводить название блюда"></label>'
    +'<datalist id="dlvDl">'+cand.slice(0,800).map(function(id){return'<option value="'+esc(dlvOptName(id))+'">';}).join('')+'</datalist></div>'
    +'<div class="btns"><button class="btn mini" data-act="dlvAddDs" data-edit'+(dsN?'':' disabled')+'>Добавить задекларированные ('+dsN+')</button>'
    +(p.items.length?'<button class="btn mini" data-act="dlvFact" data-edit>Зафиксировать отпускные как факт</button><button class="btn mini" data-act="dlvClr" data-edit>Очистить список</button>':'')+'</div>';
  if(!p.items.length)return h+'<p class="muted">В списке доставки пока нет блюд. Добавьте их по одному или кнопкой «Добавить задекларированные» — блюда с действующей декларацией.</p></details>';
  /* таблица */
  var rows=p.items.map(function(id){return dlvRow(p,R.rate,id);}).filter(Boolean);
  var by={},order=[];rows.forEach(function(x){var c=catOf(x.r),key=c?c.id:'_';if(!by[key]){by[key]={t:c?catShort(c):'Без папки',a:[]};order.push(key);}by[key].a.push(x);});
  var mkA=rows.filter(function(x){return x.mk!==null;}),avg=mkA.length?mkA.reduce(function(a,x){return a+x.mk;},0)/mkA.length:null;
  h+='<p class="hint">'+(p.factAt?'Факт зафиксирован '+fcIsoRu(new Date(p.factAt).toISOString().slice(0,10))+'. ':'Факт ещё не зафиксирован: наценка и маржа считаются к текущей отпускной. ')+(avg!==null?'Средняя наценка точки: <b>'+pctStr(avg*100)+' %</b>.':'')+'</p>';
  h+='<div class="scroll"><table class="fctab dlvtab"><thead><tr><th>Блюдо</th><th class="r">Себестоимость, ₽</th><th class="r">Масса, кг</th><th class="r">Несырьевые, ₽</th><th class="r">Отпускная (текущая), ₽</th><th class="r">Факт, ₽</th><th class="r">Цена в точке, ₽</th><th class="r">Наценка</th><th class="r">Маржа</th><th></th></tr></thead><tbody>';
  order.forEach(function(key){
    var G=by[key];G.a.sort(function(a,b){return String(a.r.name).localeCompare(String(b.r.name),'ru');});
    if(order.length>1)h+='<tr class="dlvgrp"><td colspan="10"><b>'+esc(G.t)+'</b></td></tr>';
    G.a.forEach(function(x){
      var num=ttkVal(x.r,'num');
      h+='<tr data-rid="'+esc(x.id)+'"><td><b>'+esc(x.r.name||'Без названия')+'</b>'+(num?'<small class="c1sub">ТТК №'+esc(num)+'</small>':'')+(x.r.arch?'<small class="c1sub warnt">блюдо в архиве</small>':'')+(x.cost!==null&&!x.complete?'<small class="c1sub warnt">не у всего сырья есть цена</small>':'')+'</td>'
        +'<td class="r">'+(x.cost!==null?money(x.cost):'—')+'</td><td class="r">'+(x.mass!==null?dnum(x.mass,3):'—')+'</td><td class="r">'+(x.nr!==null?money(x.nr):'—')+'</td>'
        +'<td class="r">'+(x.cur!==null?money(x.cur):'—')+(x.drift!==null&&Math.abs(x.drift)>=0.005?'<small class="c1sub '+(x.drift>0?'warnt':'')+'">к факту '+(x.drift>0?'+':'')+pctStr(x.drift*100)+' %</small>':'')+'</td>'
        +'<td class="r">'+(x.fact?money(x.fact):'—')+'</td>'
        +'<td class="r"><input type="text" inputmode="decimal" class="num dlvprice" data-act="dlvP" data-fk="dlvp:'+esc(x.id)+'" data-edit value="'+(x.price?dnum(x.price,2):'')+'" placeholder="—"></td>'
        +'<td class="r">'+(x.mk!==null?pctStr(x.mk*100)+' %':'—')+'</td>'
        +'<td class="r">'+(x.mg!==null?money(x.mg)+' ₽<small class="c1sub">'+pctStr(x.mgp*100)+' %</small>':'—')+'</td>'
        +'<td><button class="btn mini" data-act="dlvDel" data-edit title="Убрать из доставки">×</button></td></tr>';
    });
  });
  return h+'</tbody></table></div></details>';
}
function dlvOptName(id){var r=S.recipes[id],num=ttkVal(r,'num');return(r.name||'Без названия')+(num?' · ТТК №'+num:'');}
/* перерисовка блока — после текущего события (change срабатывает до перехода фокуса), фокус возвращается в поле, куда перешли */
var DLV_T=0;
function dlvPaint(){
  clearTimeout(DLV_T);
  DLV_T=setTimeout(function(){
    var b=$('#dlvBox');if(!b)return;
    var a=document.activeElement,fk=a&&b.contains(a)?a.getAttribute('data-fk'):'';
    b.outerHTML=dlvHtml();
    if(uiRO())$$('#dlvBox [data-edit]').forEach(function(x){x.disabled=true;});
    if(fk){var n=$$('#dlvBox [data-fk]').filter(function(x){return x.getAttribute('data-fk')===fk;})[0];if(n){n.focus();try{if(n.setSelectionRange&&n.type==='text')n.setSelectionRange(n.value.length,n.value.length);}catch(e){}}}
  },0);
}
function dlvClick(act,b){
  if(act.slice(0,3)!=='dlv')return false;
  if(!dlvCanEdit()){roFlash();return true;}
  var p=dlvPt(true),tr=b.closest('tr'),rid=tr?tr.getAttribute('data-rid'):'',i=+b.getAttribute('data-i');
  switch(act){
    case'dlvNew':dlvSave();S.dlvSetOpen=true;dlvPaint();return true;
    case'dlvCAdd':p.costs.push({n:'',v:0});dlvSave();S.dlvSetOpen=true;dlvPaint();return true;
    case'dlvCDel':p.costs.splice(i,1);dlvSave();S.dlvSetOpen=true;dlvPaint();return true;
    case'dlvDel':p.items=p.items.filter(function(x){return x!==rid;});delete p.fact[rid];delete p.pp[rid];dlvSave();dlvPaint();return true;
    case'dlvAddDs':
      var g=curRegion(),have={};p.items.forEach(function(x){have[x]=1;});
      var add=visIds().filter(function(id){var r=S.recipes[id];return r&&!r.arch&&!have[id]&&dsValid(dsOf(r,g));});
      p.items=p.items.concat(add);dlvSave();flash('Добавлено блюд с действующей декларацией: '+add.length);dlvPaint();return true;
    case'dlvFact':
      arm(b,p.factAt?'Перезаписать факт от '+fcIsoRu(new Date(p.factAt).toISOString().slice(0,10))+'?':'Зафиксировать?',function(){
        var R=dlvRate(p),n=0;p.items.forEach(function(id){var x=dlvRow(p,R.rate,id);if(x&&x.cur!==null){p.fact[id]=x.cur;n++;}});
        p.factAt=Date.now();dlvSave();flash('Факт зафиксирован по '+n+' '+plural(n,['блюду','блюдам','блюдам']));dlvPaint();
      });return true;
    case'dlvClr':arm(b,'Убрать все блюда из доставки?',function(){p.items=[];p.fact={};p.factAt=0;dlvSave();dlvPaint();});return true;
  }
  return false;
}
function dlvToggle(d){      /* при раскрытии — свежий расчёт; новый блок вставляется уже раскрытым и тоже шлёт toggle — его пропускаем */
  if(d.id==='dlvBox'){var was=!!S.dlvOpen;S.dlvOpen=d.open;if(d.open&&!was)dlvPaint();}
  else if(d.id==='dlvSet')S.dlvSetOpen=d.open;
}
function dlvChange(act,t){
  if(act.slice(0,3)!=='dlv')return false;
  if(act==='dlvObj'){(S.dlvSel||(S.dlvSel={}))[curRegion()]=t.value;dlvPaint();return true;}
  if(!dlvCanEdit()){roFlash();return true;}
  var p=dlvPt(true),k=t.getAttribute('data-k'),v;
  if(act==='dlvF'){
    if(k==='name'||k==='per'){p[k]=String(t.value).trim().slice(0,k==='name'?120:40);dlvSave();dlvPaint();return true;}
    v=parseNum(t.value);if(!v.ok||(k==='k'&&!(v.v>0))){t.classList.add('invalid');flash(k==='k'?'Коэффициент — число больше 0':'Вес — число, кг');return true;}
    p[k]=v.empty?(k==='k'?1.15:0):v.v;dlvSave();S.dlvSetOpen=true;dlvPaint();return true;
  }
  if(act==='dlvC'){var c=p.costs[+t.getAttribute('data-i')];if(!c)return true;
    if(k==='n'){c.n=String(t.value).trim().slice(0,120);}else{v=parseNum(t.value);if(!v.ok){t.classList.add('invalid');flash('Сумма — число, ₽');return true;}c.v=v.empty?0:v.v;}
    dlvSave();S.dlvSetOpen=true;dlvPaint();return true;}
  if(act==='dlvP'){var rid=t.getAttribute('data-fk').slice(5);v=parseNum(t.value);if(!v.ok){t.classList.add('invalid');return true;}
    dlvSetPrice(rid,v.empty?null:v.v);dlvPaint();return true;}
  if(act==='dlvAddQ'){
    var q=String(t.value).trim();if(!q)return true;
    var have={};p.items.forEach(function(x){have[x]=1;});
    var id=visIds().filter(function(x){var r=S.recipes[x];return r&&!r.arch&&!have[x]&&dlvOptName(x)===q;})[0]
      ||visIds().filter(function(x){var r=S.recipes[x];return r&&!r.arch&&!have[x]&&String(r.name).toLowerCase()===q.toLowerCase();})[0];
    if(!id){flash('Блюдо не найдено: выберите его из подсказки');return true;}
    p.items.push(id);dlvSave();flash('Добавлено: '+S.recipes[id].name);t.value='';t.focus();dlvPaint();return true;
  }
  return false;
}
try{window.kbzhuDlv={db:dlvDb,row:dlvRow,rate:dlvRate,pt:dlvPt,key:dlvKey,norm:normDlv};}catch(e){}      /* для проверок */
