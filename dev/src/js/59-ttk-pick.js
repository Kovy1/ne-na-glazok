/* ---------- v105: ручные решения по ТТК из облака.
   1) «Привязать»: технолог сам выбирает файл ТТК для блюда (из карточки) или блюдо для файла (из «ТТК без блюда»). Перед записью — сравнение
      состава карты и файла; ничего не пишется до кнопки «Привязать». После привязки: состав и документ — из файла, название, номер из 1С (ttk.num),
      цены, папка, регион и объект — прежние. Хранится в карте строками: ttk.file — id файла в облаке, ttk.docnum — номер в документе.
      Строковые поля ttk проходят normTtk и синхронизацию сами, правка скрипта не нужна.
   2) «Это разные блюда»: номер ТТК совпал у разных блюд случайно. Ничего не привязывается и не переименовывается; в ttk.dupsame карты
      записываются названия двойников (ключ normKey, через «|», до 10). Пара сверена, если запись есть хотя бы на одной из двух карт.
   Оба решения — только у технолога (syAdmin), публикуются в общую базу сразу и попадают в журнал с пояснением. ---------- */
var TP={id:'',q:'',f:'',fq:''};
function tpOn(){return S.mode==='local'&&syLinked()&&!uiRO()&&syAdmin()&&typeof ttkCloudOn==='function'&&ttkCloudOn();}
function tpFid(r){return r&&r.ttk&&r.ttk.file?String(r.ttk.file):'';}
function tpFiles(){return syFiles().filter(function(f){return f.kind==='main'&&/\.docx$/i.test(f.name);});}
/* похожесть карты и файла: совпал номер — главное, дальше доля слов названия */
function tpScore(r,f){
  var n=lyFullNum(r),fn=lyFileNum(f.name),a=syMatchKey(r.name).split(' ').filter(function(w){return w.length>2&&!/^\d/.test(w);}),b=' '+syMatchKey(f.name)+' ',c=0;
  a.forEach(function(w){if(b.indexOf(' '+w+' ')>-1)c++;});
  return(n&&fn&&n===fn?1:0)+(a.length?c/a.length:0)*1.5;
}
/* какие файлы облака привязаны: id файла → id первой карты. v105.1: без кэша — таблица строится заново при каждом вызове, результат не зависит от времени
   (для меток «ТТК в облаке» список привязок строится вместе с индексом меню SY_MX, см. syMenuIndex) */
function tpBound(){
  var m={},k,f;for(k in S.recipes){f=tpFid(S.recipes[k]);if(f&&!S.recipes[k].arch&&!m[f])m[f]=k;}
  return m;
}
function tpBoundTo(fid){return tpBound()[fid]||'';}
function tpReset(){SY_MX=null;}
/* одна карта на файл в пределах региона и объекта: карты разных регионов — можно, двух карт одного региона и объекта — нельзя */
function tpConflict(fid,rid){
  var r=S.recipes[rid],k,q;if(!r||!fid)return'';
  for(k in S.recipes){q=S.recipes[k];if(k!==rid&&!q.arch&&tpFid(q)===fid&&(q.reg||'')===(r.reg||'')&&(q.pt||'')===(r.pt||''))return k;}
  return'';
}
function tpConflictText(k){return'Этот файл уже привязан к «'+recLabel(S.recipes[k])+'» того же региона и объекта. Два блюда одного региона к одному файлу не привязываются.';}
function tpLoading(){
  if(S.sy.files&&S.sy.files.ready)return'';
  if(!TP.ld){TP.ld=1;syFilesLoad(false,true).then(function(){TP.ld=0;scheduleRender();},function(){TP.ld=0;scheduleRender();});}
  return'<p class="hint">Загружаю список файлов из облака…</p>';
}
/* в карточке блюда: состояние привязки и кнопки */
function tpCardHtml(id,r){
  if(!r||r.arch)return'';
  var fid=tpFid(r),on=tpOn();
  if(!on&&!fid)return'';
  var st=ttkState(id,r);
  if(st==='pend')return'';
  var ready=!!(S.sy.files&&S.sy.files.ready),f=fid&&ready?syFileById(fid):null,head;
  if(fid)head=(ready&&!f?'<span class="grow cmsg warn" id="tpLost">ТТК была привязана вручную, но файл привязки не найден в облаке (удалён или перенесён в архив). Расчёт не изменился.</span>'
    :'<span class="grow" id="tpHead">ТТК привязана вручную'+(f?': «'+esc(f.name)+'»':'')+(r.ttk.docnum&&r.ttk.docnum!==String(lyFullNum(r)||'')?' · в документе ТТК №'+esc(r.ttk.docnum):'')+'.</span>');
  else head=st==='no'?'<span class="grow">Если ТТК не нашлась сама (другой номер или написание), выберите файл из облака: перед записью покажу, чем состав файла отличается от карты.</span>':'';
  if(!head)return'';
  var btn=!on||TP.id===id?'':'<button class="btn" data-act="tpOpen" data-edit>'+(fid?'Заменить ТТК из облака':'Выбрать ТТК из облака')+'</button>'+(fid?'<button class="btn" data-act="tpUnbind" data-edit>Снять привязку</button>':'');
  return'<section class="card sendstrip tpstrip" id="tpCard"><div class="ssl">'+head+btn+'</div>'+(on&&TP.id===id?tpListHtml(r):'')+syMsgHtml('tpb')+'</section>';
}
function tpListHtml(r){
  var ld=tpLoading();if(ld)return ld;
  SY_MX=null;
  var q=normKey(TP.q||''),L=tpFiles().map(function(f){return{f:f,s:tpScore(r,f),o:syFMenuState(f)==='none'?1:0};}).filter(function(x){return!q||normKey(x.f.name).indexOf(q)>-1;});
  L.sort(function(a,b){return b.o-a.o||b.s-a.s||a.f.name.localeCompare(b.f.name,'ru');});      /* сверху — «ТТК без блюда», внутри — самые похожие */
  var rows=L.slice(0,30).map(function(x){
    var f=x.f,on=tpBoundTo(f.id),fo=lyFileTitle(f),tag=on&&on!==TP.id?'<span class="sysub"> · привязана к «'+esc(recLabel(S.recipes[on]))+'»</span>':(x.o?'<span class="sysub"> · без блюда</span>':'');
    return'<div class="trow"><span class="tn">'+esc(f.name)+tag+(f.reg?'<span class="sysub"> · '+esc(regionName(f.reg))+'</span>':'')+(fo&&fo!==f.name?'<span class="sysub"> · папка «'+esc(fo)+'»</span>':'')+'</span><button class="btn mini" data-act="tpUse" data-edit data-id="'+esc(f.id)+'">Сравнить</button></div>';
  }).join('');
  return'<div class="tplist"><label class="field grow"><span class="lbl">Поиск по названию или номеру ТТК</span><input id="tpQ" data-act="tpQ" data-fk="tpq" autocomplete="off" value="'+esc(TP.q)+'" placeholder="Название или № ТТК"></label>'
    +'<p class="hint">Сверху — файлы из «ТТК без блюда» и самые похожие. Файл откроется со сравнением состава; запись — только по кнопке «Привязать».</p>'
    +'<div class="trows" id="tpRows">'+(rows||'<p class="hint">Ничего не найдено</p>')+'</div>'+(L.length>30?'<p class="hint">Показано 30 из '+L.length+': уточните поиск.</p>':'')
    +'<div class="btns"><button class="btn" data-act="tpClose">Закрыть</button></div></div>';
}
/* в списке «ТТК без блюда»: выбрать блюдо без ТТК для файла */
function tpOrphBtn(f){return tpOn()?' <button class="btn mini" data-act="tpBind" data-edit data-id="'+esc(f.id)+'">Привязать к блюду…</button>':'';}
function tpOrphPick(f){
  if(TP.f!==f.id)return'';
  var q=normKey(TP.fq||''),ids=visIds().filter(function(id){var r=S.recipes[id];return!r.arch&&ttkState(id,r)==='no'&&(!q||normKey(recLabel(r)).indexOf(q)>-1);});
  ids.sort(function(a,b){return tpScore(S.recipes[b],f)-tpScore(S.recipes[a],f)||recLabel(S.recipes[a]).localeCompare(recLabel(S.recipes[b]),'ru');});
  var o=ids.slice(0,40).map(function(id){var n=lyFullNum(S.recipes[id]);return'<option value="'+esc(id)+'">'+esc(recLabel(S.recipes[id])+(n?' · №'+n:''))+'</option>';}).join('');
  return'<div class="tplist tporph"><label class="field grow"><span class="lbl">Поиск блюда без ТТК</span><input id="tpFq" data-act="tpFq" data-fk="tpfq" autocomplete="off" value="'+esc(TP.fq)+'"></label>'
    +(o?'<label class="field grow"><span class="lbl">Блюдо (сверху — самые похожие)</span><select id="tpDish">'+o+'</select></label><div class="btns"><button class="btn primary" data-act="tpBindGo" data-edit data-id="'+esc(f.id)+'">Сравнить состав</button><button class="btn" data-act="tpClose">Отмена</button></div>'
      :'<p class="hint">Блюд без ТТК не найдено.</p><div class="btns"><button class="btn" data-act="tpClose">Отмена</button></div>')+'</div>';
}
function tpUse(fid,rid){
  if(!S.recipes[rid])return;
  var c=tpConflict(fid,rid);
  if(c){flash(tpConflictText(c));return;}
  tpReset();
  S.ttkFor=rid;TP.id='';TP.f='';
  syFileOpen(fid);
}

/* ---------- сравнение состава перед привязкой ---------- */
/* строки сопоставляются по сырью из базы, а если сырьё не выбрано — по названию (normKey); масса нетто совпадает с допуском 0,05 г, как в specSame */
function tpCmp(r,t){
  var A=(r.rows||[]).filter(function(x){return!x.skip&&(x.ing||x.tname);}),B=(t.rows||[]).filter(function(x){return!x.skip&&(x.ing||x.name);});
  function nm(x,tn){var g=x.ing&&S.ings[x.ing];return g?g.name:(tn||'—');}
  var used={},o={same:[],diff:[],add:[],gone:[]};
  B.forEach(function(b){
    var bi=b.ing&&b.ing!=='__new__'?b.ing:'',bk=normKey(b.name),j=-1;
    A.forEach(function(a,i){if(j<0&&!used[i]&&((bi&&a.ing===bi)||normKey(a.tname||'')===bk))j=i;});
    if(j<0){o.add.push(nm(b,b.name)+' '+fmt(Number(b.net)||0,1)+' г');return;}
    used[j]=1;var a=A[j],an=Number(a.net)||0,bn=Number(b.net)||0;
    if(Math.abs(an-bn)<=0.05)o.same.push(nm(a,a.tname));else o.diff.push(nm(a,a.tname)+': '+fmt(an,1)+' → '+fmt(bn,1)+' г');
  });
  A.forEach(function(a,i){if(!used[i])o.gone.push(nm(a,a.tname)+' '+fmt(Number(a.net)||0,1)+' г');});
  o.outA=r.output||0;o.outB=t.output||0;o.nA=A.length;o.nB=B.length;
  return o;
}
function tpCmpHtml(t){
  var r=t&&t.forId?S.recipes[t.forId]:null;if(!r||!t.cloudId||t.review)return'';
  var o=tpCmp(r,t),c=tpConflict(t.cloudId,t.forId);
  function li(L){return L.length?'<ul class="miglist">'+L.map(function(s){return'<li>'+esc(s)+'</li>';}).join('')+'</ul>':'—';}
  return'<div class="tpcmp" id="tpCmp"><h3 class="h3">Сравнение перед привязкой к «'+esc(recLabel(r))+'»</h3>'
    +'<table class="migtab"><thead><tr><th></th><th>Карта (из 1С)</th><th>Файл ТТК</th></tr></thead><tbody>'
    +'<tr><td>Выход</td><td class="num">'+fmtOut(o.outA)+'</td><td class="num">'+fmtOut(o.outB)+'</td></tr>'
    +'<tr><td>Строк</td><td class="num">'+o.nA+'</td><td class="num">'+o.nB+'</td></tr>'
    +'<tr><td>Номер ТТК</td><td class="num">'+esc(String(lyFullNum(r)||'—'))+'</td><td class="num">'+esc(String(t.number||'—'))+'</td></tr>'
    +'<tr id="tpSame"><td>Совпадает сырьё ('+o.same.length+')</td><td colspan="2">'+li(o.same)+'</td></tr>'
    +'<tr id="tpDiff"><td>Другая масса нетто ('+o.diff.length+')</td><td colspan="2">'+li(o.diff)+'</td></tr>'
    +'<tr id="tpAdd"><td>Добавится из ТТК ('+o.add.length+')</td><td>—</td><td>'+li(o.add)+'</td></tr>'
    +'<tr id="tpGone"><td>Уйдёт из карты ('+o.gone.length+')</td><td>'+li(o.gone)+'</td><td>—</td></tr>'
    +'</tbody></table>'
    +'<p class="hint">После привязки: состав и документ — из файла; название, номер из 1С, цены, папка, регион и объект — прежние. Номер документа будет показан рядом и напечатан в бланке ТТК.</p>'
    +(c?'<p class="hint cmsg err" id="tpConf">'+esc(tpConflictText(c))+'</p>':'')+'</div>';
}

/* ---------- запись в общую базу с пояснением для журнала ---------- */
/* пока идёт публикация или сверка, карту не трогаем: ответ общей базы на прежнюю отправку иначе перекрыл бы новую правку */
function tpBusy(){var b=S.sy.busy||{};return!!(b.send||b.pull||b.refresh);}
function tpIdle(fn,n){
  n=n||0;
  if(tpBusy()&&n<150){setTimeout(function(){tpIdle(fn,n+1);},200);return;}
  fn();
}
function tpPublish(ids,note){
  if(!(syLinked()&&syAdmin()))return;
  tpIdle(function(){savesDone(4000).then(function(){
    if(tpBusy())return tpPublish(ids,note);
    var sel=ids.map(function(id){return syDirtyFor('rec',id);}).filter(function(d){return d&&!syIsSent(d);});
    if(sel.length)sySend(true,sel,'tpb',{guard:1,noDoc:1,light:1,note:note});
  });});
}
/* после записи карты из файла (doTtkCreate) */
function tpAfterBind(rid,fid,fname,num){
  tpReset();
  var M=migDb().res.docx;
  if(M&&M.orph&&fname){M.orph=M.orph.filter(function(n){return n!==fname;});migSave();}
  var r=S.recipes[rid];
  tpPublish([rid],'ТТК привязана вручную: файл «'+(fname||fid)+'»'+(num?' (в документе №'+num+')':'')+' → «'+recLabel(r)+'»'+(lyFullNum(r)?' №'+lyFullNum(r):''));
}
/* «Снять привязку»: состав остаётся, файл возвращается в «ТТК без блюда», отметка — «ТТК нет» */
function tpUnbind(rid){
  var r=S.recipes[rid];if(!r||!tpFid(r))return;
  if(tpBusy())flash('Дождусь окончания публикации и сниму привязку');
  tpIdle(function(){
    if(!tpFid(r))return;
    var fid=tpFid(r),f=syFileById(fid),fname=f?f.name:fid;
    delete r.ttk.file;delete r.ttk.docnum;
    if(!r.spec)r.spec={f:'',d:'',sh:'',at:Date.now()};
    queueSave('recipes',rid);tpReset();TP.id='';
    var M=migDb().res.docx;
    if(M&&M.orph&&f&&M.orph.indexOf(f.name)<0){M.orph.push(f.name);migSave();}
    renderAll();
    flash('Привязка снята: файл снова в «ТТК без блюда», состав карты не изменился');
    tpPublish([rid],'Привязка ТТК снята: файл «'+fname+'» ← «'+recLabel(r)+'»');
  });
}

/* ---------- «Это разные блюда» ---------- */
function dupKey(r){return normKey(ttkCore(recBase(r)));}
function dupList(r){var s=r&&r.ttk&&r.ttk.dupsame;return s?String(s).split('|').filter(Boolean):[];}
function dupPair(a,b){return dupList(a).indexOf(dupKey(b))>-1||dupList(b).indexOf(dupKey(a))>-1;}
/* группа сверена, если сверены все пары карт с разными названиями */
function dupDone(ids){
  var R=ids.map(function(id){return S.recipes[id];}),i,j,n=0;
  for(i=0;i<R.length;i++)for(j=i+1;j<R.length;j++)if(dupKey(R[i])!==dupKey(R[j])){n++;if(!dupPair(R[i],R[j]))return false;}
  return n>0;      /* карты с одинаковым названием — не «разные блюда»: такой повтор остаётся в списке */
}
function dupSet(ids,on){
  ids=ids.filter(function(id){return S.recipes[id];});
  if(ids.length<2)return;
  if(tpBusy())flash('Дождусь окончания публикации и запишу решение');
  tpIdle(function(){
    ids.forEach(function(id){
      var r=S.recipes[id],L=dupList(r),mine=dupKey(r);
      ids.forEach(function(o){
        var k=dupKey(S.recipes[o]);if(o===id||k===mine)return;
        var p=L.indexOf(k);
        if(on&&p<0)L.push(k);else if(!on&&p>-1)L.splice(p,1);
      });
      if(!r.ttk)r.ttk={};
      L=L.slice(-10);
      if(L.length)r.ttk.dupsame=L.join('|').slice(0,1500);else delete r.ttk.dupsame;
      queueSave('recipes',id);
    });
    S.dupOpen=1;
    var nm=ids.map(function(id){return'«'+recLabel(S.recipes[id])+'»';}).join(', '),n=lyFullNum(S.recipes[ids[0]]);
    renderAll();
    flash(on?'Отмечено: это разные блюда. Пара больше не считается повтором номера':'Пара возвращена в список повторов номера');
    tpPublish(ids,(on?'Сверено вручную: разные блюда с одним номером ТТК':'Снята отметка «разные блюда»')+(n?' №'+n:'')+': '+nm);
  });
}
function dupListHtml(id,title,L,on){
  if(!L||!L.length)return'';
  var can=tpOn();
  return'<details class="pgroup" id="'+id+'"'+(S.dupOpen?' open':'')+'><summary>'+esc(title)+' · '+L.length+'</summary><ul class="miglist">'
    +L.slice(0,60).map(function(g){return'<li class="dsrow">'+esc(migNames(g).join(' / '))+(can?' <button class="btn mini" data-act="'+(on?'dupBack':'dupSet')+'" data-edit data-ids="'+esc(g.join(','))+'">'+(on?'Вернуть в список':'Это разные блюда')+'</button>':'')+'</li>';}).join('')
    +(L.length>60?'<li>… ещё '+(L.length-60)+' (полный список — в отчёте)</li>':'')+'</ul></details>';
}

function tpClick(act,b){
  switch(act){
    case'tpOpen':TP.id=S.active;TP.q='';renderAll();return true;
    case'tpClose':TP.id='';TP.f='';renderAll();return true;
    case'tpUse':tpUse(b.getAttribute('data-id'),TP.id||S.active);return true;
    case'tpBind':TP.f=b.getAttribute('data-id');TP.fq='';S.sy.noDish=true;renderAll();return true;
    case'tpBindGo':var s=$('#tpDish');if(s&&s.value)tpUse(b.getAttribute('data-id'),s.value);return true;
    case'tpUnbind':if(tpOn())tpUnbind(S.active);return true;
    case'dupSet':case'dupBack':if(tpOn())dupSet(String(b.getAttribute('data-ids')||'').split(',').filter(Boolean),act==='dupSet');return true;
  }
  return false;
}
function tpInput(act,t){
  if(act==='tpQ'){TP.q=t.value;renderAll();return true;}
  if(act==='tpFq'){TP.fq=t.value;renderAll();return true;}
  return false;
}
