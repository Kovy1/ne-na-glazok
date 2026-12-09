/* ---------- v104.1: ТТК из облака — выбор вручную.
   Для блюда без ТТК (или с ТТК, которую нужно заменить) технолог сам выбирает файл в «ТТК в облаке»; и наоборот — у файла из «ТТК без блюда»
   выбирает блюдо. Файл открывается в обычной карточке загрузки ТТК, нацеленной на выбранную карту: состав и документ — из файла,
   название, номер из 1С, цены, папка и объект — прежние. Привязка запоминается в карте (r.ttkf: файл и номер в документе),
   поэтому «Загрузить все карты из облака» считает файл уже привязанным и не кладёт его в «ТТК без блюда». ---------- */
var TP={id:'',q:'',f:'',fq:''};
function tpOn(){return S.mode==='local'&&syLinked()&&!uiRO()&&(syAdmin()||S.sy.cfg.role==='editor')&&typeof ttkCloudOn==='function'&&ttkCloudOn();}
function tpFiles(){return syFiles().filter(function(f){return f.kind==='main'&&/\.docx$/i.test(f.name);});}
/* похожесть карты и файла: совпал номер — главное, дальше доля слов названия */
function tpScore(r,f){
  var n=lyFullNum(r),fn=lyFileNum(f.name),a=syMatchKey(r.name).split(' ').filter(function(w){return w.length>2&&!/^\d/.test(w);}),b=' '+syMatchKey(f.name)+' ',c=0;
  a.forEach(function(w){if(b.indexOf(' '+w+' ')>-1)c++;});
  return(n&&fn&&n===fn?1:0)+(a.length?c/a.length:0)*1.5;
}
/* какой карте отдан файл облака: карта хранит r.ttkf.id; таблица пересобирается не чаще раза в 300 мс */
function tpBound(){
  var n=Date.now();
  if(TP.bm&&n-TP.bmAt<300)return TP.bm;
  var m={},k;for(k in S.recipes)if(S.recipes[k].ttkf&&S.recipes[k].ttkf.id&&!S.recipes[k].arch)m[S.recipes[k].ttkf.id]=k;
  TP.bm=m;TP.bmAt=n;return m;
}
function tpBoundTo(fid){return tpBound()[fid]||'';}
function tpLoading(){
  if(S.sy.files&&S.sy.files.ready)return'';
  if(!TP.ld){TP.ld=1;syFilesLoad(false,true).then(function(){TP.ld=0;scheduleRender();},function(){TP.ld=0;scheduleRender();});}
  return'<p class="hint">Загружаю список файлов из облака…</p>';
}
/* в карточке блюда: кнопка и список файлов */
function tpCardHtml(id,r){
  if(!tpOn()||!r||r.arch)return'';
  var st=ttkState(id,r),bf=r.ttkf;
  if(st==='pend')return'';
  var head=bf?'<span class="grow">ТТК выбрана из облака: «'+esc(bf.n)+'»'+(bf.num&&bf.num!==String(lyFullNum(r)||'')?' · в документе ТТК №'+esc(bf.num):'')+'.</span>'
    :(st==='no'?'<span class="grow">Если ТТК не нашлась сама (другой номер или написание), выберите файл из облака: состав возьмётся из него, название и номер из 1С останутся.</span>':'');
  if(!head)return'';
  var btn=TP.id===id?'':'<button class="btn" data-act="tpOpen" data-edit>'+(bf?'Заменить ТТК из облака':'Выбрать ТТК из облака')+'</button>';
  return'<section class="card sendstrip tpstrip" id="tpCard"><div class="ssl">'+head+btn+'</div>'+(TP.id===id?tpListHtml(r):'')+'</section>';
}
function tpListHtml(r){
  var ld=tpLoading();if(ld)return ld;
  var q=normKey(TP.q||''),L=tpFiles().map(function(f){return{f:f,s:tpScore(r,f)};}).filter(function(x){return!q||normKey(x.f.name).indexOf(q)>-1;});
  L.sort(function(a,b){return b.s-a.s||a.f.name.localeCompare(b.f.name,'ru');});
  var rows=L.slice(0,30).map(function(x){
    var f=x.f,on=tpBoundTo(f.id),tag=on&&on!==TP.id?'<span class="sysub"> · привязана к «'+esc(recLabel(S.recipes[on]))+'»</span>':(syFMenuState(f)==='none'?'<span class="sysub"> · без блюда</span>':'');
    return'<div class="trow"><span class="tn">'+esc(f.name)+tag+(f.reg?'<span class="sysub"> · '+esc(regionName(f.reg))+'</span>':'')+'</span><button class="btn mini" data-act="tpUse" data-edit data-id="'+esc(f.id)+'">Выбрать</button></div>';
  }).join('');
  return'<div class="tplist"><label class="field grow"><span class="lbl">Поиск по названию или номеру ТТК</span><input id="tpQ" data-act="tpQ" data-fk="tpq" autocomplete="off" value="'+esc(TP.q)+'" placeholder="Название или № ТТК"></label>'
    +'<p class="hint">Сверху — самые похожие. Файл откроется в карточке загрузки: сравните состав и нажмите «Обновить расчёт».</p>'
    +'<div class="trows" id="tpRows">'+(rows||'<p class="hint">Ничего не найдено</p>')+'</div>'+(L.length>30?'<p class="hint">Показано 30 из '+L.length+': уточните поиск.</p>':'')
    +'<div class="btns"><button class="btn" data-act="tpClose">Закрыть</button></div></div>';
}
/* в списке «ТТК без блюда»: выбрать блюдо для файла */
function tpOrphBtn(f){return tpOn()?' <button class="btn mini" data-act="tpBind" data-edit data-id="'+esc(f.id)+'">Привязать к блюду…</button>':'';}
function tpOrphPick(f){
  if(TP.f!==f.id)return'';
  var q=normKey(TP.fq||''),ids=visIds().filter(function(id){var r=S.recipes[id];return!r.arch&&ttkState(id,r)==='no'&&(!q||normKey(recLabel(r)).indexOf(q)>-1);});
  ids.sort(function(a,b){return tpScore(S.recipes[b],f)-tpScore(S.recipes[a],f)||recLabel(S.recipes[a]).localeCompare(recLabel(S.recipes[b]),'ru');});
  var o=ids.slice(0,40).map(function(id){return'<option value="'+esc(id)+'">'+esc(recLabel(S.recipes[id]))+'</option>';}).join('');
  return'<div class="tplist tporph"><label class="field grow"><span class="lbl">Поиск блюда без ТТК</span><input id="tpFq" data-act="tpFq" data-fk="tpfq" autocomplete="off" value="'+esc(TP.fq)+'"></label>'
    +(o?'<label class="field grow"><span class="lbl">Блюдо (сверху — самые похожие)</span><select id="tpDish">'+o+'</select></label><div class="btns"><button class="btn primary" data-act="tpBindGo" data-edit data-id="'+esc(f.id)+'">Открыть файл и привязать</button><button class="btn" data-act="tpClose">Отмена</button></div>'
      :'<p class="hint">Блюд без ТТК не найдено.</p><div class="btns"><button class="btn" data-act="tpClose">Отмена</button></div>')+'</div>';
}
function tpUse(fid,rid){
  if(!S.recipes[rid])return;
  TP.bm=null;
  S.ttkFor=rid;TP.id='';TP.f='';
  syFileOpen(fid);
}
function tpClick(act,b){
  switch(act){
    case'tpOpen':TP.id=S.active;TP.q='';renderAll();return true;
    case'tpClose':TP.id='';TP.f='';renderAll();return true;
    case'tpUse':tpUse(b.getAttribute('data-id'),TP.id||S.active);return true;
    case'tpBind':TP.f=b.getAttribute('data-id');TP.fq='';S.sy.noDish=true;renderAll();return true;
    case'tpBindGo':var s=$('#tpDish');if(s&&s.value)tpUse(b.getAttribute('data-id'),s.value);return true;
  }
  return false;
}
function tpInput(act,t){
  if(act==='tpQ'){TP.q=t.value;renderAll();return true;}
  if(act==='tpFq'){TP.fq=t.value;renderAll();return true;}
  return false;
}
