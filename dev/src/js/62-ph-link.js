/* ---------- связь истории цен 1С с сырьём базы (v96) ----------
   Строка истории (запись ph_*, поле it[]) раньше хранила только id сырья этого браузера (ing). На другом устройстве,
   после «Начать заново» или переноса базы такие id не совпадают — загрузки 1С молча переставали влиять на себестоимость.
   Теперь у строки есть ещё sid — постоянный id позиции в общей базе (из S.sy.map.ing). Порядок поиска сырья для строки:
   1) sid → сырьё этого браузера (по карте синхронизации) — автоматически, это точное совпадение;
   2) прежний ing, если такое сырьё есть;
   3) иначе строка «без связи»: видна в «Качестве данных» и в «Ценах и динамике»; связь по названию из 1С
      восстанавливается только после подтверждения (однозначное совпадение предлагается, неоднозначное — выбирается вручную).
   Миграция: sid дописывается в строки, у которых сырьё есть и название из 1С с ним сходится; запись получает новое время
   и уходит в общую историю обычным путём (у технолога), чтобы другие устройства нашли сырьё по sid. Старые версии поле sid игнорируют. */
function phSidOf(id){var e=S.sy&&S.sy.map&&S.sy.map.ing&&S.sy.map.ing[id];return e&&e.sid?String(e.sid):'';}
function phBySid(){
  var m=(S.sy&&S.sy.map&&S.sy.map.ing)||{},by={};
  Object.keys(m).forEach(function(id){if(m[id]&&m[id].sid&&S.ings[id])by[m[id].sid]=id;});
  return by;
}
/* название из 1С правдоподобно относится к этому сырью (защита от совпадения локальных id разных браузеров) */
function phNameFits(nm,id){
  var o={};o[id]=S.ings[id];
  if(!nm)return true;
  return c1Match(nm,o).how!=='none';
}
var PH_SIG='';
function phLinkSig(){
  var s=Object.keys(S.ings).length+'|'+Object.keys((S.sy&&S.sy.map&&S.sy.map.ing)||{}).length;
  Object.keys(S.cfg).forEach(function(k){if(isPhId(k)&&S.cfg[k])s+='|'+k+':'+(S.cfg[k].at||0);});
  return s;
}
/* автоматическая часть: по sid и дописывание sid; вызывается перед отрисовкой, работает только когда что-то изменилось */
function phRelinkAuto(){
  if(NOPRICE||!S.cfg)return 0;
  var sig=phLinkSig();if(sig===PH_SIG)return 0;
  var n=phRelink();PH_SIG=phLinkSig();return n;
}
function phRelink(){
  var by=phBySid(),ch=0;
  Object.keys(S.cfg).filter(isPhId).forEach(function(bid){
    var b=S.cfg[bid],mod=false,stamp=false,have={};
    if(!b||!b.it)return;
    b.it.forEach(function(x){if(S.ings[x.ing])have[x.ing]=(have[x.ing]||0)+1;});
    b.it.forEach(function(x){
      var to=x.sid&&by[x.sid];
      if(to&&to!==x.ing&&!have[to]){if(S.ings[x.ing]&&have[x.ing])have[x.ing]--;x.ing=to;have[to]=1;mod=true;return;}
      if(!x.sid&&S.ings[x.ing]){var sid=phSidOf(x.ing);if(sid&&phNameFits(x.nm,x.ing)){x.sid=sid;mod=true;stamp=true;}}
    });
    if(!mod)return;
    if(stamp)b.at=Math.max(Date.now(),(Number(b.at)||0)+1);      /* запись с sid уйдёт в общую историю при следующем обмене */
    S.cfg[bid]=normPh(b);queueSave('settings',bid);ch++;
  });
  return ch;
}
/* строки без связи: сгруппированы по позиции 1С (sid или прежний id) */
function phOrphans(){
  var g={},order=[];
  Object.keys(S.cfg).filter(isPhId).forEach(function(bid){
    var b=S.cfg[bid];if(!b||!b.it)return;
    b.it.forEach(function(x){
      if(S.ings[x.ing])return;
      var k=x.sid?'s:'+x.sid:'i:'+x.ing,e=g[k];
      if(!e){e=g[k]={key:k,ing:x.ing,sid:x.sid||'',nm:x.nm||'',rows:0,recs:{},last:'',lastPr:0,reg:{}};order.push(k);}
      e.rows++;e.recs[bid]=1;e.reg[b.region]=1;
      if(!e.nm&&x.nm)e.nm=x.nm;
      if((b.to||'')>e.last){e.last=b.to||'';e.lastPr=x.pr;e.lastB=b;}
    });
  });
  return order.map(function(k){var e=g[k];e.cand=phCands(e.nm);return e;}).sort(function(a,b){return String(a.nm).localeCompare(String(b.nm),'ru');});
}
/* кандидаты по названию из 1С: точные (название или запомненный вариант 1С) — список; похожее — одно, только как подсказка */
function phCands(nm){
  var k1=normKey(nm),k2=normKey(c1Clean(nm)),ex=[];
  if(!k1)return{ex:[],fz:''};
  Object.keys(S.ings).forEach(function(id){
    var i=S.ings[id],n=normKey(i.name),al=i.aliases||[];
    if(n===k1||n===k2||al.indexOf(k1)>-1||al.indexOf(k2)>-1)ex.push(id);
  });
  var fz='';
  if(!ex.length){var m=c1Match(nm,S.ings);if(m.id&&m.how!=='none')fz=m.id;}
  return{ex:ex,fz:fz};
}
function phOrphStat(){
  var l=phOrphans(),rows=0;l.forEach(function(e){rows+=e.rows;});
  return{list:l,rows:rows,pos:l.length};
}
/* панель «Восстановить связь»: шаг 1 — выбор, шаг 2 — предпросмотр «позиция из 1С → позиция базы», применение по кнопке */
function phl(){return S.phl||(S.phl={open:false,sel:{},step:0,show:80});}
function phLinkPick(e){
  var P=phl();
  if(Object.prototype.hasOwnProperty.call(P.sel,e.key))return P.sel[e.key];
  return e.cand.ex.length===1?e.cand.ex[0]:'';      /* однозначное совпадение предлагается; неоднозначное и похожее — нет */
}
function phLinkHtml(){
  if(NOPRICE)return'';
  var st=phOrphStat(),P=phl();
  if(!st.pos)return'';
  if(!P.open)return'<div class="incbar warn" role="status" id="phlBar"><b>Есть загрузки 1С без связи с сырьём базы: '+st.pos+' '+plural(st.pos,['позиция','позиции','позиций'])+', строк истории '+st.rows+'.</b> Их цены не попадают в себестоимость. '
    +(uiRO()?'':'<button type="button" class="btn mini" data-act="phlOpen">Восстановить связь</button>')+'</div>';
  var l=st.list,picked=l.filter(function(e){var v=phLinkPick(e);return v&&S.ings[v];});
  if(P.step===1){
    return'<section class="card" id="phl"><h3 class="h3">Восстановить связь: проверьте</h3><p class="hint">Строки истории этих позиций 1С будут привязаны к сырью базы. Цены сырья сейчас не меняются: после связи станут видны изменения, и цены можно привести к последней загрузке отдельной командой.</p>'
      +'<div class="c1chg"><div class="c1cr c1ch"><span>Позиция из 1С</span><span>→ Сырьё базы</span><span class="r">Строк</span><span class="r">Последняя цена</span></div>'
      +picked.map(function(e){var v=phLinkPick(e);return'<div class="c1cr"><span>'+esc(e.nm||'без названия')+'</span><span>→ '+esc(S.ings[v].name)+'</span><span class="r">'+e.rows+'</span><span class="r">'+money(e.lastPr)+'</span></div>';}).join('')+'</div>'
      +'<div class="btns" style="margin-top:10px"><button class="btn primary" data-act="phlGo" data-edit>Связать '+picked.length+' '+plural(picked.length,['позицию','позиции','позиций'])+'</button><button class="btn" data-act="phlBack">Назад</button><button class="btn" data-act="phlClose">Отмена</button></div></section>';
  }
  var dl='<datalist id="phlDl">'+Object.keys(S.ings).map(function(id){return'<option value="'+esc(S.ings[id].name)+'">';}).join('')+'</datalist>';
  return'<section class="card" id="phl"><h3 class="h3">Загрузки 1С без связи с сырьём</h3><p class="hint">Позиций: '+st.pos+', строк истории: '+st.rows+'. Однозначное совпадение названия уже подставлено; если подходящих позиций несколько или похожа только часть названия — выберите сырьё сами. Пустое поле — позиция остаётся без связи.</p>'
    +dl+'<div class="phll">'+l.slice(0,P.show).map(function(e){
      var v=phLinkPick(e),f;
      if(e.cand.ex.length>1)f='<select data-act="phlSel" data-k="'+esc(e.key)+'" aria-label="Сырьё базы для «'+esc(e.nm)+'»"><option value="">— выберите: подходят '+e.cand.ex.length+' —</option>'+e.cand.ex.map(function(id){return'<option value="'+esc(id)+'"'+(v===id?' selected':'')+'>'+esc(S.ings[id].name)+' · '+esc(S.ings[id].source||S.ings[id].kind||'')+'</option>';}).join('')+'</select>';
      else f='<input list="phlDl" data-act="phlIn" data-k="'+esc(e.key)+'" value="'+esc(v&&S.ings[v]?S.ings[v].name:'')+'" placeholder="'+(e.cand.fz?'похоже: '+esc(S.ings[e.cand.fz].name):'сырьё из базы')+'" aria-label="Сырьё базы для «'+esc(e.nm)+'»">';
      return'<div class="phlr"><span><b>'+esc(e.nm||'без названия')+'</b><small>строк: '+e.rows+' · последняя цена '+money(e.lastPr)+' ₽/кг'+(e.lastB?' за '+esc(phLabel(e.lastB)):'')+(e.cand.ex.length>1?' · неоднозначно':'')+'</small></span>'+f+'</div>';
    }).join('')+(l.length>P.show?'<button class="btn mini" data-act="phlMore">Показать ещё '+Math.min(80,l.length-P.show)+'</button>':'')+'</div>'
    +'<div class="btns" style="margin-top:10px"><button class="btn primary" data-act="phlNext"'+(picked.length?'':' disabled')+'>Проверить связь: '+picked.length+'</button><button class="btn" data-act="phlClose">Закрыть</button></div></section>';
}
/* применить: строки истории выбранных позиций → сырьё базы (ing и его sid), записи получают новое время */
function phLinkApply(){
  var P=phl(),map={},n=0,recs={};
  phOrphans().forEach(function(e){var v=phLinkPick(e);if(v&&S.ings[v])map[e.key]=v;});
  Object.keys(S.cfg).filter(isPhId).forEach(function(bid){
    var b=S.cfg[bid],mod=false;if(!b||!b.it)return;
    b.it.slice().forEach(function(x){
      if(S.ings[x.ing])return;
      var k=x.sid?'s:'+x.sid:'i:'+x.ing,to=map[k];if(!to)return;
      var t=b.it.filter(function(y){return y!==x&&y.ing===to;})[0];
      if(t){       /* у сырья уже есть строка в этой записи: закупки складываются, цена пересчитывается по правилу записи */
        t.ln=(t.ln||[]).concat(x.ln||[]);
        var lines=t.ln.map(function(l){return{d:l[0],pk:l[2],kg:l[3]};}),pr=lines.length?c1Pick(lines,b.rule||'avg'):null;
        if(pr>0)t.pr=round4(pr);
        b.it=b.it.filter(function(y){return y!==x;});
      }else{x.ing=to;var sid=phSidOf(to);if(sid)x.sid=sid;else delete x.sid;}
      mod=true;n++;
    });
    if(!mod)return;
    b.at=Math.max(Date.now(),(Number(b.at)||0)+1);
    S.cfg[bid]=normPh(b);queueSave('settings',bid);recs[bid]=1;
  });
  var ids=Object.keys(recs);
  if(ids.length&&syPhOn()&&syCanSend())ids.reduce(function(p,id){return p.then(function(){return syPhPush(id);});},Promise.resolve());
  S.phl={open:false,sel:{},step:0,show:80};PH_SIG='';
  renderAll();flash('Связь восстановлена: строк истории '+n+', записей '+ids.length);
  return n;
}
function phlClick(act,b){
  var P=phl();
  switch(act){
    case'phlOpen':S.tab='base';S.bsub='price';P.open=true;P.step=0;renderAll();var el=$('#phl');if(el)el.scrollIntoView({block:'start'});return true;
    case'phlClose':S.phl=null;renderAll();return true;
    case'phlMore':P.show+=80;renderAll();return true;
    case'phlNext':P.step=1;renderAll();return true;
    case'phlBack':P.step=0;renderAll();return true;
    case'phlGo':phLinkApply();return true;
  }
  return false;
}
function phlInput(act,t){
  var P=phl(),k=t.getAttribute('data-k');
  if(act==='phlSel'){P.sel[k]=t.value;}
  else if(act==='phlIn'){var v=t.value.trim();P.sel[k]=v?(mgFindId(v,'')||'?'):'';if(P.sel[k]==='?')P.sel[k]='';}
  else return false;
  var bt=$('#phl [data-act="phlNext"]');
  if(bt){var c=phOrphans().filter(function(e){var v=phLinkPick(e);return v&&S.ings[v];}).length;bt.disabled=!c;bt.textContent='Проверить связь: '+c;}
  return true;
}
/* позиция базы, к которой, судя по названию, относятся загрузки без связи: для пометки в таблице цен */
function phOrphHint(){
  var m={};
  phOrphans().forEach(function(e){e.cand.ex.concat(e.cand.fz?[e.cand.fz]:[]).forEach(function(id){m[id]=(m[id]||0)+e.rows;});});
  return m;
}
try{window.kbzhuPhl={orph:phOrphStat,relink:phRelink,apply:phLinkApply,pick:function(k,v){phl().sel[k]=v;}};}catch(e){}      /* для проверок */
