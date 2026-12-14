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
   v111.3: ставка по фактическим дням. Период — месяц: семь статей несырьевых и дни (дата, вес, своя сумма — необязательно).
   Ставка периода = все несырьевые периода ÷ весь вес его дней (сумма на сумму, не среднее дневных ставок).
   День без своей суммы несёт равную долю статей периода: несырьевые = Σ своих сумм + (статьи ÷ дней) × дней без своей суммы;
   без своих сумм это ровно статьи периода. Действующую ставку ставит человек («Поставить ставку по периоду»); отчёт считает по ней.
   v111.4: список на экране — плотные строки как в меню (.mrow, шапка-полка .mhead.mcols, .num, .mfld, тона .t-g/.t-r);
   печать — прежняя (dlvDishesHtml с pr=true), не менялась.
   v111.5: дни можно загрузить документами — заказы на цех «Сборка для изготовления» (.xls/.xlsx): дата, кухня, рейс, «Итого» по «Кол-во в кг».
   Рейсы одного дня складываются (day.src = {рейс: кг}, вес дня = сумма); тот же рейс, загруженный ещё раз, заменяется, а не удваивается.
   v111.6: при подключении к общей базе (скрипт версии 34+) доставка хранится там, а не на устройстве: строка на кухню и раздел —
   cfg (ставка, наценка, режим ДС), pr (буфеты, блюда, установленная и розница), per:ГГГГ-ММ (период). Правка уходит только по
   изменённым разделам, с версией строки; чужая правка поверх не затирается — показывается свежая. Данные этого устройства
   технолог переносит в общую базу одной кнопкой. Без подключения (или со старым скриптом) — как раньше, на устройстве.
   «Загрузить цены»: файл с названиями и ценами (прейскурант буфета или цены отгрузки из 1С) → «Розница» или «Установленная».
   Сопоставление: по № ТТК в строке (если есть), иначе по названию без веса и «СО»; при нескольких одинаковых — по выходу.
   Перед записью предпросмотр: что совпало, что нет (можно выбрать блюдо вручную), было → станет.
   111.6: статьи периода по умолчанию — расходы В ДЕНЬ (как в листе «Доставка»: 14 300 ₽ ÷ 128,6 кг среднего дня);
   ставка = статьи в день ÷ средний вес дня = (статьи × дней) ÷ весь вес. Для статей за весь месяц — переключатель per.basis='month'.
   Хранение на устройстве: S.cfg.dlv — на этом устройстве и в резервной копии; в общую базу не уходит, Code.gs не менялся. */
var DLV_COSTS=['Труд (ФОТ поваров, фасовщиков + взносы)','Логистика/доставка (топливо, транспорт)','Аренда и коммунальные платежи','Амортизация оборудования','Расходники сверх техкарты (перчатки, плёнка, стикеры)','Административные накладные (доля)','Прочее'];
var DLV_STALE=45;      /* дней без изменения ставки — напоминание */
function dlvMap(o){var r={};Object.keys(o||{}).forEach(function(k){var v=num(o[k]);if(v>0)r[String(k).slice(0,80)]=v;});return r;}
function normDlv(d){
  var o={pts:{}};d=d&&typeof d==='object'?d:{};
  Object.keys(d.pts||{}).slice(0,40).forEach(function(k){
    var p=d.pts[k]||{};      /* 111: k/fact → mk/setp; 111.1: проверка chk (статьи + один вес) → один день текущего периода */
    var q={name:String(p.name||'').slice(0,120),rate:num(p.rate),rateAt:num(p.rateAt),rateBy:String(p.rateBy||'').slice(0,80),ratePer:/^\d{4}-\d{2}$/.test(p.ratePer||'')?p.ratePer:'',
      mk:p.mk!==undefined&&p.mk!==null&&isFinite(+p.mk)?Math.max(0,+p.mk):(num(p.k)>0?Math.round((num(p.k)-1)*10000)/100:15),
      per:{},
      items:(Array.isArray(p.items)?p.items:[]).map(String).filter(function(x,i,a){return x&&a.indexOf(x)===i;}).slice(0,600),
      sp:String(p.sp||'').slice(0,300),ds:p.ds==='all'?'all':'ds',setp:dlvMap(p.setp||p.fact),pp:dlvMap(p.pp),nm:{}};
    Object.keys(p.nm||{}).forEach(function(r){q.nm[String(r).slice(0,80)]=String(p.nm[r]||'').slice(0,200);});
    Object.keys(p.per||{}).slice(0,120).forEach(function(pid){if(/^\d{4}-\d{2}$/.test(pid))q.per[pid]=dlvNormPer(p.per[pid]);});
    if(!p.per)dlvMigrate(q,p.chk||{costs:p.costs,kg:p.kg});
    o.pts[String(k).slice(0,80)]=q;
  });
  return o;
}
/* ---------- периоды ---------- */
var DLV_MON=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
var DLV_MONG=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
function dlvIsoOk(d){if(!/^\d{4}-\d{2}-\d{2}$/.test(d||''))return false;var t=new Date(d+'T00:00:00Z');return!isNaN(t)&&t.toISOString().slice(0,10)===d;}
function dlvPerName(pid,gen){return(gen?DLV_MONG:DLV_MON)[+pid.slice(5,7)-1]+' '+pid.slice(0,4);}
function dlvPlanDef(pid){var y=+pid.slice(0,4),m=+pid.slice(5,7)-1,n=0,t=new Date(Date.UTC(y,m,1));while(t.getUTCMonth()===m){var w=t.getUTCDay();if(w>0&&w<6)n++;t.setUTCDate(t.getUTCDate()+1);}return n;}      /* будни пн–пт; праздников приложение не знает — число правится */
function dlvNewPer(){return{costs:DLV_COSTS.map(function(n){return{n:n,v:0};}),days:[],plan:0,setAt:0,setBy:'',basis:'day'};}
function dlvNormPer(x){
  x=x||{};var by={};
  (Array.isArray(x.days)?x.days:[]).slice(0,62).forEach(function(y){y=y||{};if(!dlvIsoOk(y.d)||!(num(y.w)>0))return;var o={d:y.d,w:num(y.w),c:num(y.c)>0?num(y.c):0},src={},ks=Object.keys(y.src||{}).slice(0,9);
    ks.forEach(function(t){var v=num(y.src[t]);if(v>0)src[String(t).slice(0,10)]=v;});
    if(Object.keys(src).length){o.src=src;o.w=dlvSrcSum(src);}
    by[y.d]=o;});
  var costs=(Array.isArray(x.costs)?x.costs:[]).slice(0,30).map(function(c){c=c||{};return{n:String(c.n||'').slice(0,120),v:num(c.v)};});
  return{costs:costs.length?costs:dlvNewPer().costs,days:Object.keys(by).sort().map(function(k){return by[k];}),plan:Math.max(0,Math.round(num(x.plan))),setAt:num(x.setAt),setBy:String(x.setBy||'').slice(0,80),basis:x.basis==='month'?'month':'day'};
}
function dlvMigrate(q,ch){      /* проверка из 111.1 (семь статей + один вес) → один день текущего периода; ставка сохраняется */
  ch=ch||{};
  var costs=(Array.isArray(ch.costs)?ch.costs:[]).slice(0,30).map(function(c){c=c||{};return{n:String(c.n||'').slice(0,120),v:num(c.v)};}),kg=num(ch.kg);
  var A=costs.reduce(function(a,c){return a+c.v;},0);
  if(!(kg>0)&&!(A>0))return;
  var day=new Date().toISOString().slice(0,10),pid=day.slice(0,7),per=dlvNewPer();
  if(costs.length)per.costs=costs;
  if(kg>0)per.days=[{d:day,w:kg,c:0}];
  q.per[pid]=per;
  if(!q.rate&&kg>0&&A>0){q.rate=r2(A/kg);q.rateAt=Date.now();}
  if(q.rate&&kg>0&&A>0&&money(A/kg)===money(q.rate)){q.ratePer=pid;per.setAt=q.rateAt||Date.now();per.setBy=q.rateBy;}
}
function dlvPerCalc(per,pid){
  var A=per.costs.reduce(function(a,c){return a+(c.v||0);},0),N=per.days.length,W=0,C=0,ov=0,mn=null,mx=null;
  per.days.forEach(function(x){W+=x.w;if(x.c>0){C+=x.c;ov++;}if(mn===null||x.w<mn)mn=x.w;if(mx===null||x.w>mx)mx=x.w;});
  var mon=per.basis==='month',cost=N?C+(N-ov)*(mon?A/N:A):0;      /* день без своей суммы: статьи в день — или равная доля статей месяца */
  return{A:A,N:N,W:W,cost:cost,mon:mon,ov:ov,rate:N&&W>0&&cost>0?cost/W:null,min:mn,max:mx,avg:N?W/N:null,plan:per.plan||dlvPlanDef(pid)};
}
function dlvPids(p){return Object.keys(p.per||{}).sort().reverse();}
function dlvSelPer(p){var s=(S.dlvPer||{})[dlvKey()],ids=dlvPids(p);if(s&&p.per[s])return s;if(p.ratePer&&p.per[p.ratePer])return p.ratePer;return ids[0]||'';}
function dlvPNum(x){x=String(x||'').replace(/[\s\u00a0]/g,'').replace(',','.');return/^\d+(\.\d+)?$/.test(x)?+x:null;}
function dlvPDate(x){var m=/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(x);if(m)x=m[3]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[1]).slice(-2);return dlvIsoOk(x)?x:null;}
/* вставка «дата; вес[; несырьевые за день]»: разделитель ; , или табуляция; дата ДД.ММ.ГГГГ или ГГГГ-ММ-ДД */
function dlvParseDays(text){
  var ok=[],bad=[];
  String(text||'').split(/\r?\n/).forEach(function(line){
    var L=line.trim();if(!L)return;
    var m=/^(\d{1,2}\.\d{1,2}\.\d{4}|\d{4}-\d{2}-\d{2})\s*[;,\t]\s*(.+)$/.exec(L);
    if(!m){bad.push(L);return;}
    var d=dlvPDate(m[1]),rest=m[2].split(/\s*[;\t]\s*/),w=dlvPNum(rest[0]),c=rest.length>1&&rest[1]!==''?dlvPNum(rest[1]):0;
    if(!d||!(w>0)||rest.length>2||c===null){bad.push(L);return;}
    ok.push({d:d,w:w,c:c||0});
  });
  var by={};ok.forEach(function(x){by[x.d]=x;});
  var u=Object.keys(by).sort().map(function(k){return by[k];});
  return{ok:u,bad:bad,dup:ok.length-u.length,w:u.reduce(function(a,x){return a+x.w;},0)};
}
function dlvSrcSum(src){return Math.round(Object.keys(src).reduce(function(a,t){return a+src[t];},0)*1000)/1000;}
function dlvAddDays(p,list){      /* день уже есть — вес заменяется, не дублируется */
  var n=0,rep=0;
  list.forEach(function(x){
    var pid=x.d.slice(0,7),per=p.per[pid]||(p.per[pid]=dlvNewPer()),i=-1;
    per.days.forEach(function(y,j){if(y.d===x.d)i=j;});
    if(i>=0){per.days[i].w=x.w;delete per.days[i].src;if(x.c>0)per.days[i].c=x.c;rep++;}      /* вес вписан руками или вставкой — рейсы документов уже не про этот вес */
    else{if(per.days.length>=62)return;per.days.push({d:x.d,w:x.w,c:x.c||0});n++;}
    per.days.sort(function(a,b){return a.d<b.d?-1:a.d>b.d?1:0;});
  });
  return{n:n,rep:rep};
}
/* ---------- документы: заказ на цех «Сборка для изготовления» ---------- */
function dlvDocNum(v){if(typeof v==='number')return isFinite(v)?v:null;var x=String(v==null?'':v).replace(/[\s ]/g,'').replace(',','.');return/^-?\d+(\.\d+)?$/.test(x)?+x:null;}
function dlvDocKey(s){return String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9]+/g,'');}
function dlvDocParse(rows,fname){
  var r={file:fname,kitchen:'',d:'',trip:'',kg:null,items:0,sum:0,err:'',warn:[]},kgCol=-1,done=false;
  function tx(v){return String(v==null?'':v).replace(/[\s ]+/g,' ').trim();}
  (rows||[]).forEach(function(row){
    if(done)return;
    var c=(row||[]).map(tx),j,m;
    if(!r.d)for(j=0;j<c.length;j++){m=/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(c[j]);if(m){var iso=m[3]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[1]).slice(-2);if(dlvIsoOk(iso)){r.d=iso;r.kitchen=c.filter(function(x,k){return x&&k!==j&&/[А-Яа-яЁё]/.test(x);})[0]||'';break;}}}
    if(!r.trip){var lo=c.map(function(x){return x.toLowerCase();}),k=lo.indexOf('рейс');
      if(k>-1){var pv=c.slice(0,k).filter(Boolean).pop()||'',mt=/(\d+)/.exec(pv);if(mt)r.trip=mt[1];}
      else{var mt2=/(\d+)\s*-?\s*[а-яё]{0,3}\s*рейс/i.exec(lo.join(' '));if(mt2)r.trip=mt2[1];}}
    if(kgCol<0){for(j=0;j<c.length;j++)if(/^кол-?\s*во\s*в\s*кг/i.test(c[j])){kgCol=j;break;}return;}
    var first=c.filter(Boolean)[0]||'';
    if(/^итого/i.test(first)){
      r.kg=dlvDocNum(row[kgCol]);
      if(r.kg===null){var nums=(row||[]).map(dlvDocNum).filter(function(x){return x!==null;});if(nums.length)r.kg=nums[nums.length-1];}
      done=true;return;
    }
    var v=dlvDocNum(row[kgCol]);
    if(v!==null&&v>0&&c.some(function(x){return/[А-Яа-яЁё]/.test(x);})){r.items++;r.sum+=v;}
  });
  r.sum=Math.round(r.sum*1000)/1000;
  if(!r.d)r.err='не найдена дата документа';
  else if(kgCol<0)r.err='не найдена колонка «Кол-во в кг»';
  else if(!(r.kg>0)){if(r.sum>0){r.kg=r.sum;r.warn.push('нет строки «Итого» — взята сумма строк');}else r.err='нет веса: «Итого» в кг пустое';}
  if(!r.err&&r.items&&Math.abs(r.kg-r.sum)>0.0005)r.warn.push('«Итого» '+dnum(r.kg,3)+' кг, а сумма строк '+dnum(r.sum,3)+' кг');
  if(!r.err&&!r.trip){r.trip='1';r.warn.push('рейс не указан — считаю 1-м');}
  return r;
}
function dlvDocsGroup(list){      /* по дням: рейсы складываются, повтор того же рейса в пачке — берётся последний файл */
  var by={},dup=0;
  list.forEach(function(r){var d=by[r.d]||(by[r.d]={d:r.d,src:{},files:{}});if(d.src[r.trip]!==undefined)dup++;d.src[r.trip]=r.kg;d.files[r.trip]=r.file;});
  var days=Object.keys(by).sort().map(function(k){var d=by[k];d.w=dlvSrcSum(d.src);return d;});
  return{days:days,dup:dup,w:days.reduce(function(a,d){return a+d.w;},0)};
}
function dlvAddDocs(p,days){      /* рейсы дня из документов: тот же рейс заменяется, другие рейсы дня остаются; вес дня = сумма рейсов */
  var n=0,rep=0;
  days.forEach(function(x){
    var pid=x.d.slice(0,7),per=p.per[pid]||(p.per[pid]=dlvNewPer()),y=null;
    per.days.forEach(function(z){if(z.d===x.d)y=z;});
    if(y){if(!y.src)y.src={};Object.keys(x.src).forEach(function(t){y.src[t]=x.src[t];});y.w=dlvSrcSum(y.src);rep++;}
    else{if(per.days.length>=62)return;var src={};Object.keys(x.src).forEach(function(t){src[t]=x.src[t];});per.days.push({d:x.d,w:dlvSrcSum(src),c:0,src:src});n++;}
    per.days.sort(function(a,b){return a.d<b.d?-1:a.d>b.d?1:0;});
  });
  return{n:n,rep:rep};
}
function dlvTripTxt(src){return Object.keys(src).sort(function(a,b){return+a-+b;}).map(function(t){return t+'-й рейс '+dnum(src[t],3);}).join(' + ');}
function dlvDocsHtml(){
  var D=S.dlvDocs,h='<div class="dlvdocs"><div class="btns"><button type="button" class="btn mini" data-act="dlvDocPick" data-rate>Загрузить документы</button><span class="hint">заказы на цех «Сборка для изготовления» (.xls, .xlsx): дата, рейс и «Итого» по «Кол-во в кг»; рейсы одного дня складываются</span></div>';
  if(!D)return h+'</div>';
  if(D.busy)return h+'<p class="muted">Читаю документы: '+D.done+' из '+D.total+'…</p></div>';
  var ok=D.list.filter(function(r){return!r.err;}),bad=D.list.filter(function(r){return!!r.err;}),G=dlvDocsGroup(ok),pm={};
  G.days.forEach(function(d){var k=d.d.slice(0,7);pm[k]=(pm[k]||0)+1;});
  var kit={};ok.forEach(function(r){if(r.kitchen)kit[r.kitchen]=1;});
  var cur=dlvObjName(),kn=Object.keys(kit),other=kn.filter(function(k){return!cur||dlvDocKey(k)!==dlvDocKey(cur);});
  h+='<div class="dlvprev"><p>Документов '+D.list.length+', распознано '+ok.length+' · дней '+G.days.length+' · вес '+dnum(Math.round(G.w*1000)/1000,3)+' кг'+(Object.keys(pm).length?': '+Object.keys(pm).sort().map(function(k){return dlvPerName(k)+' — '+pm[k];}).join(', '):'')+(G.dup?' · повторов рейса в пачке: '+G.dup+' (взят последний файл)':'')+'.</p>';
  if(kn.length)h+='<p class="hint">Кухня в документах: «'+kn.map(esc).join('», «')+'»'+(other.length&&cur?'; выбрана «'+esc(cur)+'» — проверьте, что это документы этой кухни':'')+'.</p>';
  if(G.days.length)h+='<table class="fctab dlvdoctab"><thead><tr><th>Дата</th><th>Рейсы</th><th class="r">Вес дня, кг</th></tr></thead><tbody>'+G.days.map(function(d){return'<tr><td>'+dsIsoRu(d.d)+'</td><td>'+dlvTripTxt(d.src)+'</td><td class="r">'+dnum(d.w,3)+'</td></tr>';}).join('')+'</tbody></table>';
  var warn=ok.filter(function(r){return r.warn.length;});
  if(warn.length)h+='<ul class="dlvbad">'+warn.map(function(r){return'<li>'+esc(r.file)+': '+esc(r.warn.join('; '))+'</li>';}).join('')+'</ul>';
  if(bad.length)h+='<p>Не распознано: '+bad.length+'</p><ul class="dlvbad">'+bad.map(function(r){return'<li>'+esc(r.file)+' — '+esc(r.err)+'</li>';}).join('')+'</ul>';
  h+='<div class="btns">'+(G.days.length?'<button type="button" class="btn mini primary" data-act="dlvDocGo" data-rate>Добавить '+G.days.length+' '+plural(G.days.length,['день','дня','дней'])+'</button>':'')+'<button type="button" class="btn mini" data-act="dlvDocX">Отмена</button></div></div>';
  return h+'</div>';
}
function dlvDocFiles(files){
  files=Array.prototype.slice.call(files||[],0,400);if(!files.length)return;
  var D=S.dlvDocs={busy:true,total:files.length,done:0,list:[]},i=0;S.dlvSetOpen=true;dlvPaint();
  (function next(){
    if(i>=files.length){D.busy=false;dlvPaint();return;}
    var f=files[i++];
    fcReadFile(f,function(rows,msg){
      if(S.dlvDocs!==D)return;
      D.list.push(rows?dlvDocParse(rows,f.name):{file:f.name,err:msg||'не удалось прочитать файл',warn:[]});
      D.done++;if(D.done%10===0)dlvPaint();setTimeout(next,0);
    });
  })();
}
/* ---------- загрузка цен из файла ---------- */
function dlvPrcNum(s){var m=/(?:^|\s|\()Т?ТК\s*№?\s*([0-9][0-9\/.\-]*)/i.exec(String(s||''));return m?m[1].replace(/[.\-]+$/,''):'';}
function dlvPrcW(s){var t=String(s||'').replace(/\(?\s*Т?ТК\s*№?\s*[0-9][0-9\/.\-]*\s*\)?/gi,' '),m=/(\d+)(?:\s*\/\s*\d+)*\s*(?:гр|г|мл)(?![а-яё])/i.exec(t)||/(\d{2,4})\s*$/.exec(t.trim());return m?+m[1]:0;}
function dlvPrcParse(rows){
  function tx(v){return String(v==null?'':v).replace(/[\s ]+/g,' ').trim();}
  var nc=-1,pc=-1,hdr=-1,out=[];
  (rows||[]).forEach(function(row,i){
    var c=(row||[]).map(tx),j;
    if(hdr<0){var a=-1,b=-1;for(j=0;j<c.length;j++){var t=c[j].toLowerCase();if(a<0&&/наименован|блюд|номенклатур|товар/.test(t))a=j;else if(b<0&&/цена|стоимост/.test(t))b=j;}
      if(a>-1&&b>-1){nc=a;pc=b;hdr=i;}return;}
    var nm=c[nc]||'',v=dlvDocNum(row[pc]);
    if(nm&&/[А-Яа-яЁё]/.test(nm)&&v!==null&&v>0)out.push({ln:i+1,name:nm,price:Math.round(v*100)/100});
  });
  if(hdr<0)(rows||[]).forEach(function(row,i){      /* без шапки: название — самая длинная ячейка с буквами, цена — последнее число */
    var c=(row||[]).map(tx),nm='',v=null;
    c.forEach(function(x){if(/[А-Яа-яЁё]/.test(x)&&x.length>nm.length)nm=x;});
    (row||[]).forEach(function(x){var n=dlvDocNum(x);if(n!==null&&n>0)v=n;});
    if(nm&&v!==null)out.push({ln:i+1,name:nm,price:Math.round(v*100)/100});
  });
  return{rows:out,head:hdr>-1};
}
function dlvPrcIndex(){
  return dlvCand().map(function(id){
    var r=S.recipes[id],keys={},st=[];
    [recBase(r),ttkVal(r,'dish')].concat(r.aliases||[]).forEach(function(n){var k=dsKey(n);if(k&&!keys[k]){keys[k]=1;st.push(dsStems(n));}});
    return{id:id,keys:keys,stems:st,num:dsNumOf(r),out:+r.output||0};
  });
}
function dlvPrcMatch(it,ix){      /* → {id, how: num|exact|close|none|ask, cands} */
  var num=dlvPrcNum(it.name),k=dsKey(it.name),st=dsStems(it.name),w=dlvPrcW(it.name),hits=[];
  ix.forEach(function(e){
    var sc=0;
    if(e.keys[k])sc=1;else e.stems.forEach(function(x){var d=dsSameSet(st,x)?0.99:dsDice(st,x);if(d>sc)sc=d;});
    var byNum=!!(num&&e.num&&e.num===num);
    if(byNum||sc>=0.5)hits.push({id:e.id,sc:sc+(byNum?1:0),num:byNum,name:sc,w:e.out===w});
  });
  hits.sort(function(a,b){return b.sc-a.sc||(b.w?1:0)-(a.w?1:0);});
  if(!hits.length)return{id:'',how:'none',cands:[]};
  var top=hits.filter(function(h){return h.sc>=hits[0].sc-0.001;}),best=hits[0];
  if(top.length>1){var ww=top.filter(function(h){return h.w;});if(ww.length===1)best=ww[0];else return{id:'',how:'ask',cands:hits.slice(0,5),why:'несколько блюд подходят одинаково'};}
  if(best.num)return best.name>=0.3?{id:best.id,how:'num',cands:hits.slice(0,5)}:{id:'',how:'ask',cands:hits.slice(0,5),why:'№ ТТК совпал, а название — нет'};
  if(num&&best.sc<2)return{id:'',how:'ask',cands:hits.slice(0,5),why:'карты с № '+num+' нет'+(best.name>=0.99?', но название совпало':'')};
  if(best.sc>=0.99)return{id:best.id,how:best.sc>=1?'exact':'close',cands:hits.slice(0,5)};
  return{id:'',how:'ask',cands:hits.slice(0,5),why:'название похоже не полностью'};
}
function dlvPrcFile(file){
  S.dlvPrc={busy:true,file:file.name};dlvPaint();
  fcReadFile(file,function(rows,msg){
    if(!rows){S.dlvPrc={file:file.name,err:msg||'не удалось прочитать файл'};dlvPaint();return;}
    var P=dlvPrcParse(rows),ix=dlvPrcIndex(),tk=0;
    var L=P.rows.map(function(r){var m=dlvPrcMatch(r,ix);if(dlvPrcNum(r.name)||/^СО\s/.test(r.name))tk++;return{ln:r.ln,name:r.name,price:r.price,m:m,pick:m.id,on:!!m.id};});
    S.dlvPrc={file:file.name,rows:L,head:P.head,to:tk*2>=L.length&&L.length?'setp':'pp',add:true};
    dlvPaint();
  });
}
function dlvPrcHtml(p){
  var D=S.dlvPrc;if(!D)return'';
  var h='<div class="dlvprev dlvprc"><p><b>Цены из файла «'+esc(D.file)+'»</b></p>';
  if(D.busy)return h+'<p class="muted">Читаю файл…</p></div>';
  if(D.err)return h+'<p class="warnt">'+esc(D.err)+'</p><div class="btns"><button type="button" class="btn mini" data-act="dlvPrcX">Закрыть</button></div></div>';
  if(!D.rows.length)return h+'<p class="warnt">В файле не нашлось строк «название — цена»'+(D.head?'':' (не найдена шапка с колонками «Наименование» и «Цена»/«Стоимость»)')+'.</p><div class="btns"><button type="button" class="btn mini" data-act="dlvPrcX">Закрыть</button></div></div>';
  var on=D.rows.filter(function(r){return r.on&&r.pick;}),miss=D.rows.filter(function(r){return!r.pick;}),cnt={},dup=0,have={};
  p.items.forEach(function(id){have[id]=1;});
  on.forEach(function(r){cnt[r.pick]=(cnt[r.pick]||0)+1;});Object.keys(cnt).forEach(function(k){if(cnt[k]>1)dup++;});
  var add=on.filter(function(r){return!have[r.pick];}).length,byNum=on.filter(function(r){return r.m.how==='num'&&r.pick===r.m.id;}).length;
  h+='<div class="fgrid"><label class="field"><span class="lbl">Куда записать цены</span><select data-act="dlvPrcTo" data-price><option value="pp"'+(D.to==='pp'?' selected':'')+'>Розница (цена в буфете)</option><option value="setp"'+(D.to==='setp'?' selected':'')+'>Установленная (цена отгрузки с кухни)</option></select></label></div>';
  h+='<p>Строк с ценой '+D.rows.length+': сопоставлено '+on.length+' (по № ТТК '+byNum+', по названию '+(on.length-byNum)+'), не найдено '+miss.length+(dup?' · на одно блюдо приходится несколько строк: '+dup+' (возьмётся последняя)':'')+'.</p>';
  function row(r,i){
    var x=r.pick&&S.recipes[r.pick],cur=r.pick?(D.to==='pp'?p.pp[r.pick]:p.setp[r.pick]):0;
    return'<tr data-i="'+i+'"'+(r.pick?'':' class="dlvmiss"')+'><td><input type="checkbox" data-act="dlvPrcOn" data-price'+(r.on&&r.pick?' checked':'')+(r.pick?'':' disabled')+' aria-label="Записать цену"></td><td>'+esc(r.name)+'</td><td class="r">'+money(r.price)+'</td>'
      +'<td><input type="text" list="dlvDl2" data-act="dlvPrcSel" data-price data-fk="dlvps:'+i+'" value="'+esc(x?dlvOptName(r.pick):'')+'" placeholder="выберите блюдо">'+(r.m.why&&!r.pick?'<small class="c1sub">'+esc(r.m.why)+'</small>':'')+(x&&!have[r.pick]?'<small class="c1sub">добавится в список</small>':'')+'</td>'
      +'<td class="r">'+(cur?money(cur):'—')+'</td></tr>';
  }
  var head='<thead><tr><th></th><th>Строка файла</th><th class="r">Цена</th><th>Блюдо в приложении</th><th class="r">Сейчас</th></tr></thead>';
  var mi=[],ok=[];D.rows.forEach(function(r,i){(r.pick?ok:mi).push(row(r,i));});
  h+='<datalist id="dlvDl2">'+dlvCand().slice(0,900).map(function(id){return'<option value="'+esc(dlvOptName(id))+'">';}).join('')+'</datalist>';
  if(mi.length)h+='<p>Не найдено — выберите блюдо или оставьте пустым:</p><table class="fctab dlvprctab">'+head+'<tbody>'+mi.join('')+'</tbody></table>';
  if(ok.length)h+='<details class="dlvprcok"'+(mi.length?'':' open')+'><summary>Сопоставлено: '+ok.length+'</summary><table class="fctab dlvprctab">'+head+'<tbody>'+ok.join('')+'</tbody></table></details>';
  h+='<label class="chk"><input type="checkbox" data-act="dlvPrcAdd" data-price'+(D.add?' checked':'')+'> Добавить в список доставки блюда, которых в нём нет ('+add+')</label>';
  h+='<div class="btns">'+(on.length?'<button type="button" class="btn mini primary" data-act="dlvPrcGo" data-price>Проставить цены ('+on.length+')</button>':'')+'<button type="button" class="btn mini" data-act="dlvPrcX">Отмена</button></div>';
  return h+'</div>';
}
function dlvPrcApply(p){
  var D=S.dlvPrc,n=0,nw=0,have={};p.items.forEach(function(id){have[id]=1;});
  D.rows.forEach(function(r){
    if(!r.on||!r.pick||!S.recipes[r.pick])return;
    if(!have[r.pick]){if(!D.add)return;p.items.push(r.pick);p.nm[r.pick]=S.recipes[r.pick].name||'';have[r.pick]=1;nw++;}
    p[D.to][r.pick]=r.price;n++;
  });
  return{n:n,nw:nw};
}
function dlvRub(v){return money(v).replace(/,00$/,'');}
function dlvKg(v){var s=(Math.round(v*10)/10).toFixed(1).split('.');return s[0].replace(/\B(?=(\d{3})+(?!\d))/g,' ')+','+s[1];}
function dlvLocalDb(){if(!S.cfg.dlv)S.cfg.dlv={pts:{}};return S.cfg.dlv;}
/* ---------- общая база (скрипт версии 34+) ---------- */
var DLV_SRV=34;
S.dlvSrv={ld:false,busy:false,err:'',werr:'',old:false,at:0,db:{pts:{}},ver:{},snap:{},push:false,again:false};
function dlvSrvV(){var i=S.sy&&S.sy.info;return i?Number(i.v)||0:0;}
function dlvShared(){return S.mode==='local'&&syLinked()&&!NOPRICE&&!S.dlvSrv.old&&dlvSrvV()>=DLV_SRV;}
function dlvOldSrv(){return S.mode==='local'&&syLinked()&&!NOPRICE&&(S.dlvSrv.old||(dlvSrvV()>0&&dlvSrvV()<DLV_SRV));}
function dlvDb(){return dlvShared()?S.dlvSrv.db:dlvLocalDb();}
function dlvSecs(p){      /* разделы в том же виде и порядке полей, что хранит скрипт: так сравнение со снимком не ловит лишних отличий */
  var o={cfg:{name:p.name||'',rate:p.rate||0,rateAt:p.rateAt||0,rateBy:p.rateBy||'',ratePer:p.ratePer||'',mk:p.mk,ds:p.ds==='all'?'all':'ds'},
    pr:{sp:p.sp||'',items:p.items.slice(),setp:p.setp,pp:p.pp,nm:p.nm}};
  Object.keys(p.per||{}).forEach(function(pid){var x=p.per[pid];o['per:'+pid]={costs:x.costs.map(function(c){return{n:c.n,v:c.v||0};}),days:x.days.map(function(y){var z={d:y.d,w:y.w,c:y.c||0};if(y.src)z.src=y.src;return z;}),plan:x.plan||0,setAt:x.setAt||0,setBy:x.setBy||'',basis:x.basis==='month'?'month':'day'};});
  return o;
}
function dlvApplyRow(row){      /* строка общей базы → кухня в S.dlvSrv.db (объекты кухни меняются на месте) */
  var d=S.dlvSrv,k=row.k,s=row.s,j=row.j||{},key=k+'\t'+s,p=d.db.pts[k];
  d.ver[key]=row.ver;
  if(!p)p=d.db.pts[k]=normDlv({pts:{x:{per:{}}}}).pts.x;
  if(s==='cfg'){var c=normDlv({pts:{x:{name:j.name,rate:j.rate,rateAt:j.rateAt,rateBy:j.rateBy,ratePer:j.ratePer,mk:j.mk,ds:j.ds,per:{}}}}).pts.x;['name','rate','rateAt','rateBy','ratePer','mk','ds'].forEach(function(f){p[f]=c[f];});}
  else if(s==='pr'){var q=normDlv({pts:{x:{sp:j.sp,items:j.items,setp:j.setp,pp:j.pp,nm:j.nm,per:{}}}}).pts.x;['sp','items','setp','pp','nm'].forEach(function(f){p[f]=q[f];});}
  else{var pid=s.slice(4);if(j.gone)delete p.per[pid];else p.per[pid]=dlvNormPer(j);}
  var sec=dlvSecs(p)[s];d.snap[key]=sec?JSON.stringify(sec):'';
}
function dlvSrvLoad(){
  var d=S.dlvSrv;
  if(!dlvShared()||d.busy)return Promise.resolve();
  d.busy=true;
  return syGet({a:'dlv'}).then(function(r){
    d.db={pts:{}};d.ver={};d.snap={};
    (r.rows||[]).forEach(dlvApplyRow);
    d.ld=true;d.err='';d.at=Date.now();
  },function(e){if(e&&e.code==='gas'&&(e.err==='a'||e.err==='op'))d.old=true;else d.err=syErrText(e);}).then(function(){d.busy=false;if(S.tab==='dlv')dlvPaint();});
}
function dlvDirty(){      /* разделы, отличающиеся от снимка общей базы */
  var d=S.dlvSrv,out=[];
  Object.keys(d.db.pts).forEach(function(k){
    var secs=dlvSecs(d.db.pts[k]);
    Object.keys(secs).forEach(function(s){var t=JSON.stringify(secs[s]);if(d.snap[k+'\t'+s]!==t)out.push({k:k,s:s,j:secs[s]});});
    Object.keys(d.snap).forEach(function(key){var a=key.split('\t');if(a[0]===k&&/^per:/.test(a[1])&&!secs[a[1]]&&d.snap[key])out.push({k:k,s:a[1],j:{gone:true}});});
  });
  return out;
}
function dlvPush(){
  var d=S.dlvSrv;
  if(d.push){d.again=true;return;}
  var list=dlvDirty();if(!list.length)return;
  d.push=true;d.werr='';
  var chain=Promise.resolve(),conf='';
  list.forEach(function(x){
    chain=chain.then(function(){
      var key=x.k+'\t'+x.s,p=d.db.pts[x.k],nm=(p&&p.name)||dlvPtName(x.k);
      return syPost('dlvput',{k:x.k,s:x.s,base:d.ver[key]||0,j:x.j,name:nm}).then(function(r){
        if(r&&r.ok){dlvApplyRow(r.row);if(x.j.gone)d.snap[key]='';}
      },function(e){
        var res=e&&e.res;
        if(res&&res.err==='conflict'){conf=res.msg;if(res.cur)dlvApplyRow(res.cur);else{delete d.ver[key];d.snap[key]='';}return;}
        throw e;
      });
    });
  });
  chain.then(function(){if(conf)flash(conf);},function(e){d.werr=syErrText(e);}).then(function(){
    d.push=false;
    if(d.again&&!d.werr){d.again=false;dlvPush();}
    if(S.tab==='dlv')dlvPaint();
  });
}
var DLV_PT=0;
function dlvSave(){
  if(!dlvShared()){queueSave('settings','dlv');return;}
  clearTimeout(DLV_PT);DLV_PT=setTimeout(dlvPush,250);
}
function dlvPtName(k){var id=k.slice(k.indexOf('|')+1),o=(S.dr&&S.dr.pts||[]).filter(function(x){return x.id===id;})[0];return o?o.name:id;}
function dlvSrvHtml(){      /* состояние общей базы над расчётом */
  var d=S.dlvSrv,h='';
  if(dlvOldSrv())return'<p class="warnt">Общая «Доставка» включится после обновления скрипта общей базы до версии '+DLV_SRV+' (сейчас '+(dlvSrvV()||'старее')+'). Пока расчёт хранится на этом устройстве.</p>';
  if(!dlvShared())return'';
  if(d.werr)h+='<p class="warnt" role="alert">Не сохранилось в общую базу: '+esc(d.werr)+' <button type="button" class="btn mini" data-act="dlvRetry">Повторить</button></p>';
  else if(d.push)h+='<p class="hint" role="status">Сохраняю в общую базу…</p>';
  return h;
}
function dlvMigHtml(k){      /* на этом устройстве есть доставка этой кухни, а в общей базе её нет */
  if(!dlvShared()||!S.dlvSrv.ld||S.dlvSrv.db.pts[k])return'';
  var L=S.cfg.dlv&&S.cfg.dlv.pts||{},src=L[k]?k:(L[k.split('|')[0]+'|own']?k.split('|')[0]+'|own':''),moved=(S.cfg.dlv&&S.cfg.dlv.moved)||{};
  if(!src||moved[src])return'';
  var x=L[src],np=Object.keys(x.per||{}).length;
  if(!x.items.length&&!np&&!x.rate)return'';
  var t='На этом устройстве есть «Доставка» для этой кухни: '+x.items.length+' '+plural(x.items.length,['блюдо','блюда','блюд'])+', '+np+' '+plural(np,['период','периода','периодов'])+(x.rate?', ставка '+money(x.rate)+' ₽/кг':'')+'. В общей базе её пока нет.';
  return'<div class="dlvprev dlvmig"><p>'+t+'</p>'+(syAdmin()&&!uiRO()?'<div class="btns"><button type="button" class="btn mini primary" data-act="dlvMig" data-src="'+esc(src)+'" data-rate>Перенести в общую базу</button></div>':'<p class="hint">Перенести её в общую базу может технолог.</p>')+'</div>';
}
function dlvMigrateLocal(src){
  var k=dlvKey(),L=S.cfg.dlv&&S.cfg.dlv.pts||{},x=L[src];if(!x)return;
  var c=normDlv({pts:{x:JSON.parse(JSON.stringify(x))}}).pts.x;
  if(dlvObjId()!=='own')c.name=dlvObjName()||c.name;
  S.dlvSrv.db.pts[k]=c;
  if(!S.cfg.dlv.moved)S.cfg.dlv.moved={};S.cfg.dlv.moved[src]=Date.now();queueSave('settings','dlv');      /* копия на устройстве остаётся, кнопка больше не показывается */
  dlvPush();flash('Переношу доставку в общую базу…');
}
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
    db.pts[k]={name:'',rate:0,rateAt:0,rateBy:'',ratePer:'',mk:15,per:{},sp:'',ds:'ds',items:[],setp:{},pp:{},nm:{}};
    if(dlvObjId()!=='own')db.pts[k].name=dlvObjName();
  }
  return db.pts[k]||null;
}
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
function dlvCanPrice(){return!uiRO()&&!NOPRICE&&(!syLinked()||['admin','editor','finance'].indexOf(S.sy.cfg.role)>-1);}                                  /* установленная и розница — технолог и редактор */
function dlvAge(p){return p.rateAt?Math.floor((Date.now()-p.rateAt)/864e5):null;}
function dlvRuDate(ts){return ts?fcIsoRu(new Date(ts).toISOString().slice(0,10)):'';}

/* ---------- экран ---------- */
function dlvHtml(){
  if(NOPRICE)return'';
  var g=curRegion(),objs=dlvObjs(),p=dlvPt(false),k=dlvKey(),E='</div>';
  var h='<div class="card dlvbox" id="dlvBox"><h2>Доставка в буфеты</h2>';
  var who=dlvShared()?String(S.sy.cfg.url)+'|'+String(S.sy.cfg.code)+'|'+String(S.sy.cfg.name||''):'';
  if(S.dlvSrv.who!==who){S.dlvSrv={ld:false,busy:false,err:'',werr:'',old:false,at:0,db:{pts:{}},ver:{},snap:{},push:false,again:false,who:who};}      /* другой адрес или код — данные прежнего подключения не показываем */
  if(dlvShared()&&!S.dlvSrv.ld){
    if(S.dlvSrv.err)return h+'<p class="warnt">Доставка из общей базы не загрузилась: '+esc(S.dlvSrv.err)+' <button type="button" class="btn mini" data-act="dlvReload">Повторить</button></p>'+E;
    dlvSrvLoad();
    return h+'<p class="muted">Загружаю доставку из общей базы…</p>'+E;
  }
  if(dlvShared()&&!S.dlvSrv.busy&&!S.dlvSrv.push&&Date.now()-S.dlvSrv.at>60000&&!dlvDirty().length)dlvSrvLoad();      /* свежие данные других пользователей при открытии раздела */
  if(dlvLinked()&&S.dr&&!S.dr.ld){
    if(S.dr.err)return h+'<p class="warnt">Справочник объектов не загрузился: '+esc(S.dr.err)+'</p>'+E;
    drLoad().then(function(){if(S.dr.ld||S.dr.err)dlvPaint();});
    return h+'<p class="muted">Загружаю справочник объектов…</p>'+E;
  }
  h+='<p class="hint" style="margin:8px 0">Кухня готовит, буфеты продают. Себестоимость в меню — только сырьё; здесь к ней добавляются несырьевые затраты (труд, логистика, расходники), чтобы видеть, покрывает ли установленная цена полную себестоимость. Себестоимость — по картам выбранной кухни; установленная и розничная цены — одни для всех её буфетов. '+(dlvShared()?'Расчёт хранится в общей базе: его видят все, у кого открыты цены; ставку и периоды меняет технолог, цены — технолог, редактор и тер. управляющий.':'Расчёт хранится на этом устройстве и в резервной копии'+(syLinked()?'':' (без подключения к общей базе)')+'.')+'</p>';
  h+='<div class="fgrid">';
  if(objs.length)h+='<label class="field grow"><span class="lbl">Кухня (точка изготовления)</span><select data-act="dlvObj" data-fk="dlvobj">'+objs.map(function(o){return'<option value="'+esc(o.id)+'"'+(k===g+'|'+o.id?' selected':'')+'>'+esc(o.name)+'</option>';}).join('')+'</select></label>';
  else h+='<label class="field grow"><span class="lbl">Кухня (точка изготовления)</span><input type="text" data-act="dlvF" data-k="name" data-fk="dlvname" data-rate maxlength="120" value="'+esc(p?p.name:'')+'" placeholder="Например, столовая при ВОКБ"></label>';
  h+='</div>';
  h+=dlvSrvHtml()+dlvMigHtml(k);
  if(p)h+='<div class="fgrid"><label class="field"><span class="lbl">Блюда в отчёте</span><select data-act="dlvMode" data-fk="dlvmode" data-rate><option value="ds"'+(dlvDsAll(p)?'':' selected')+'>Только с ДС</option><option value="all"'+(dlvDsAll(p)?' selected':'')+'>Все блюда</option></select></label><label class="field grow"><span class="lbl">Буфеты (точки реализации) — для шапки отчёта</span><input type="text" data-act="dlvF" data-k="sp" data-fk="dlvsp" data-price maxlength="300" value="'+esc(p.sp)+'" placeholder="Например, буфет главного корпуса, буфет поликлиники"></label></div>';
  if(!p)return h+'<p class="muted">Для этой кухни доставка ещё не настроена.</p><div class="btns"><button class="btn primary" data-act="dlvNew" data-rate>Настроить доставку</button></div>'+E;
  h+=dlvRateHtml(p)+dlvAddHtml(p)+dlvPrcHtml(p);
  var V=dlvView(p),rows=V.rows;
  if(!V.n)return h+'<p class="muted">В отчёте пока нет блюд. Добавьте их по одному или кнопкой «'+(dlvDsAll(p)?'Добавить все':'Добавить по ДС')+'».</p>'+E;
  return h+'<h3 class="dlvh">Блюда — откуда цена</h3>'+(rows.length?dlvListHtml(p,rows):'<p class="muted">Все блюда списка исключены: нет действующей ДС.</p>')+dlvExclHtml(V)
    +'<h3 class="dlvh">Итоги</h3>'+dlvTotHtml(dlvTotals(rows),dlvDsAll(p)?V:null)+E;
}
/* блок 1: ставка — действующая (по ней считается отчёт) и откуда она: периоды по дням */
function dlvRateText(p,html){      /* подпись действующей ставки: за какой период и из каких сумм */
  var age=dlvAge(p),L=[];
  if(!p.rate)return[html?'<p class="warnt dlvnorate">Ставка не задана: несырьевые и полная себестоимость не считаются.</p>':'Ставка не задана: несырьевые и полная себестоимость не считаются.'];
  var who=p.rateAt?' Поставлена '+dlvRuDate(p.rateAt)+(p.rateBy?' ('+esc(p.rateBy)+')':'')+'.':'';
  var per=p.ratePer&&p.per[p.ratePer];
  if(per){
    var c=dlvPerCalc(per,p.ratePer);
    L.push('Ставка '+money(p.rate)+' ₽/кг — по факту '+c.N+' '+plural(c.N,['дня','дней','дней'])+' '+dlvPerName(p.ratePer,true)+': '+dlvRub(c.cost)+' ₽ ÷ '+dlvKg(c.W)+' кг'+(c.mon?'':' (статьи '+dlvRub(c.A)+' ₽ в день ÷ средний день '+dlvKg(c.avg)+' кг)')+'.'+who);
    if(c.rate!==null&&money(c.rate)!==money(p.rate))L.push('По текущим данным периода выходит '+money(c.rate)+' ₽/кг — если дни и статьи верны, поставьте ставку по периоду заново.');
    if(c.N<c.plan/2)L.push('период неполный: '+c.N+' '+plural(c.N,['день','дня','дней'])+' из '+c.plan+' рабочих');
  }else if(p.ratePer)L.push('Ставка '+money(p.rate)+' ₽/кг — поставлена по периоду «'+dlvPerName(p.ratePer)+'», период удалён.'+who);
  else L.push('Ставка '+money(p.rate)+' ₽/кг — введена вручную.'+who);
  if(age!==null&&age>=DLV_STALE)L.push((html?'<b class="warnt dlvstale">':'')+'Ставка не менялась с '+dlvRuDate(p.rateAt)+' — '+age+' '+plural(age,['день','дня','дней'])+': проверьте, не изменились ли зарплата, логистика и объём.'+(html?'</b>':''));
  return L;
}
function dlvRateHtml(p){
  var h='<section class="dlvrate"><h3 class="dlvh">Ставка несырьевых затрат</h3>';
  h+='<div class="fgrid"><label class="field"><span class="lbl">Действующая ставка, ₽/кг</span><input type="text" inputmode="decimal" data-act="dlvF" data-k="rate" data-fk="dlvrate" data-rate value="'+(p.rate?dnum(p.rate,2):'')+'" placeholder="например, 111,20"></label>'
    +'<label class="field"><span class="lbl">Наценка кухни, %</span><input type="text" inputmode="decimal" data-act="dlvF" data-k="mk" data-fk="dlvmk" data-rate value="'+dnum(p.mk,2)+'"></label></div>';
  h+=p.rate?'<div class="hint dlvrateinfo">'+dlvRateText(p,true).map(function(x){return'<div>'+x+'</div>';}).join('')+'</div>':dlvRateText(p,true)[0];
  h+='<details class="dlvset" id="dlvSet"'+(S.dlvSetOpen?' open':'')+'><summary>Периоды и дни — откуда ставка</summary>'
    +'<p class="hint">Период — месяц: статьи несырьевых и фактический вес продукции по дням. Ставка периода = все несырьевые ÷ весь вес дней периода (не среднее дневных ставок). Вес — вся продукция кухни, на которую идут эти расходы.</p>'
    +dlvDocsHtml()+dlvPasteHtml()+dlvPerTabHtml(p);
  var pid=dlvSelPer(p);
  if(pid)h+=dlvPerHtml(p,pid);
  h+='<div class="fgrid dlvnewper"><label class="field"><span class="lbl">Новый период (месяц)</span><input type="month" data-act="dlvPerNewM" data-fk="dlvpernew" data-rate value="'+esc((S.dlvNewM||new Date().toISOString().slice(0,7)))+'"></label><div class="btns"><button class="btn mini" data-act="dlvPerNew" data-rate>Создать период</button></div></div>';
  return h+'</details></section>';
}
function dlvPasteHtml(){
  var P=S.dlvPaste||{},h='<div class="dlvpaste"><label class="field grow"><span class="lbl">Вставить дни из таблицы: строки «дата; вес» (можно третьей колонкой несырьевые за день)</span><textarea rows="4" data-act="dlvPasteT" data-fk="dlvpaste" data-rate placeholder="03.11.2026;128,6&#10;2026-11-04;130,0">'+esc(P.text||'')+'</textarea></label>'
    +'<div class="btns"><button class="btn mini" data-act="dlvParse" data-rate>Разобрать</button></div>';
  if(P.res){
    var r=P.res,pm={};r.ok.forEach(function(x){var k=x.d.slice(0,7);pm[k]=(pm[k]||0)+1;});
    h+='<div class="dlvprev"><p>Распознано '+r.ok.length+' '+plural(r.ok.length,['день','дня','дней'])+' · вес '+dlvKg(r.w)+' кг'+(Object.keys(pm).length?': '+Object.keys(pm).sort().map(function(k){return dlvPerName(k)+' — '+pm[k];}).join(', '):'')+(r.dup?' · повторов даты во вставке: '+r.dup+' (взята последняя строка)':'')+'.</p>'
      +(r.bad.length?'<p>Не распознано: '+r.bad.length+'</p><ul class="dlvbad">'+r.bad.slice(0,30).map(function(x){return'<li><code>'+esc(x.slice(0,120))+'</code></li>';}).join('')+(r.bad.length>30?'<li>…и ещё '+(r.bad.length-30)+'</li>':'')+'</ul>':'')
      +'<div class="btns">'+(r.ok.length?'<button class="btn mini primary" data-act="dlvPasteGo" data-rate>Добавить '+r.ok.length+' '+plural(r.ok.length,['день','дня','дней'])+'</button>':'')+'<button class="btn mini" data-act="dlvPasteX">Отмена</button></div></div>';
  }
  return h+'</div>';
}
function dlvPerTabHtml(p){
  var ids=dlvPids(p),sel=dlvSelPer(p);
  if(!ids.length)return'<p class="muted">Периодов пока нет: вставьте дни или создайте период.</p>';
  return'<table class="fctab dlvper"><thead><tr><th>Период</th><th class="r">Дней</th><th class="r">Вес, кг</th><th class="r">Несырьевые, ₽</th><th class="r">Ставка, ₽/кг</th><th>Поставлена</th></tr></thead><tbody>'
    +ids.map(function(pid){var per=p.per[pid],c=dlvPerCalc(per,pid);
      return'<tr data-pid="'+pid+'"'+(pid===sel?' class="sel"':'')+'><td><button class="btn mini dlvperopen" data-act="dlvPerOpen"'+(pid===sel?' aria-current="true"':'')+'>'+dlvPerName(pid)+'</button>'+(p.ratePer===pid?' <small class="c1sub">действует</small>':'')+'</td><td class="r">'+c.N+'</td><td class="r">'+(c.N?dlvKg(c.W):'—')+'</td><td class="r">'+(c.cost?dlvRub(c.cost):'—')+'</td><td class="r">'+(c.rate!==null?money(c.rate):'—')+'</td><td>'+(per.setAt?dlvRuDate(per.setAt):'—')+'</td></tr>';}).join('')
    +'</tbody></table>';
}
function dlvPerHtml(p,pid){
  var per=p.per[pid],c=dlvPerCalc(per,pid);
  var h='<div class="dlvperbox" data-pid="'+pid+'"><h4 class="dlvgrp">'+dlvPerName(pid)+'</h4>'
    +'<table class="fctab dlvcost"><thead><tr><th>Статья несырьевых расходов, '+(per.basis==='month'?'за весь месяц':'в день')+'</th><th class="r">₽</th><th></th></tr></thead><tbody>'
    +per.costs.map(function(x,i){return'<tr><td><input type="text" data-act="dlvC" data-i="'+i+'" data-k="n" data-fk="dlvc:'+pid+':'+i+':n" data-rate maxlength="120" value="'+esc(x.n)+'"></td><td class="r"><input type="text" inputmode="decimal" class="num" data-act="dlvC" data-i="'+i+'" data-k="v" data-fk="dlvc:'+pid+':'+i+':v" data-rate value="'+(x.v?dnum(x.v,2):'')+'"></td><td><button class="btn mini" data-act="dlvCDel" data-i="'+i+'" data-rate title="Убрать статью">×</button></td></tr>';}).join('')
    +'<tr class="dlvsum"><td><b>Итого'+(per.basis==='month'?' за месяц':' в день')+'</b></td><td class="r"><b>'+dlvRub(c.A)+' ₽</b></td><td></td></tr></tbody></table>'
    +'<div class="btns"><button class="btn mini" data-act="dlvCAdd" data-rate>+ статья</button></div>'
    +'<div class="fgrid"><label class="field"><span class="lbl">Статьи указаны</span><select data-act="dlvBasis" data-fk="dlvbasis:'+pid+'" data-rate><option value="day"'+(per.basis==='month'?'':' selected')+'>в день (на средний день)</option><option value="month"'+(per.basis==='month'?' selected':'')+'>за весь месяц</option></select></label>'
    +'<label class="field"><span class="lbl">Рабочих дней в месяце</span><input type="text" inputmode="numeric" data-act="dlvPlan" data-fk="dlvplan:'+pid+'" data-rate value="'+c.plan+'"></label></div>';
  h+='<table class="fctab dlvdays"><thead><tr><th>Дата</th><th class="r">Вес, кг</th><th class="r">Несырьевые за день, ₽</th><th></th></tr></thead><tbody>'
    +(per.days.length?per.days.map(function(x){return'<tr data-day="'+x.d+'"><td>'+dsIsoRu(x.d)+(x.src?'<small class="c1sub dlvsrc">по документам: '+dlvTripTxt(x.src)+'</small>':'')+'</td><td class="r"><input type="text" inputmode="decimal" class="num dlvin" data-act="dlvDayW" data-fk="dlvdw:'+x.d+'" data-rate value="'+dnum(x.w,3)+'"></td><td class="r"><input type="text" inputmode="decimal" class="num dlvin" data-act="dlvDayC" data-fk="dlvdc:'+x.d+'" data-rate value="'+(x.c?dnum(x.c,2):'')+'" placeholder="как в статьях"></td><td><button class="btn mini" data-act="dlvDayDel" data-rate title="Удалить день">×</button></td></tr>';}).join(''):'<tr><td colspan="4" class="muted">Дней пока нет.</td></tr>')
    +'</tbody></table>';
  if(c.N)h+='<p class="hint dlvdaysum">дней '+c.N+' · вес от '+dlvKg(c.min)+' до '+dlvKg(c.max)+' кг · средний '+dlvKg(c.avg)+' кг</p>';      /* справка для поиска опечаток, без порогов */
  h+='<div class="fgrid dlvdayadd"><label class="field"><span class="lbl">Дата</span><input type="date" data-act="dlvDayD" data-fk="dlvnd" data-rate value="'+esc((S.dlvNd||{}).d||'')+'"></label>'
    +'<label class="field"><span class="lbl">Вес, кг</span><input type="text" inputmode="decimal" data-act="dlvDayNw" data-fk="dlvnw" data-rate value="'+esc((S.dlvNd||{}).w||'')+'"></label>'
    +'<label class="field"><span class="lbl">Несырьевые за день, ₽ (необязательно)</span><input type="text" inputmode="decimal" data-act="dlvDayNc" data-fk="dlvnc" data-rate value="'+esc((S.dlvNd||{}).c||'')+'"></label>'
    +'<div class="btns"><button class="btn mini" data-act="dlvDayAdd" data-rate>Добавить день</button></div></div>';
  h+='<p class="dlvperres">'+(c.rate!==null?(c.mon||c.ov?'Ставка периода: '+dlvRub(c.cost)+' ₽ ÷ '+dlvKg(c.W)+' кг = <b>'+money(c.rate)+' ₽/кг</b>'+(c.ov?' (своя сумма у '+c.ov+' '+plural(c.ov,['дня','дней','дней'])+', остальные — '+(c.mon?'равная доля статей':'статьи в день')+')':''):'Ставка периода: '+dlvRub(c.A)+' ₽ в день ÷ средний вес дня '+dlvKg(c.avg)+' кг = <b>'+money(c.rate)+' ₽/кг</b> <span class="hint">(за '+c.N+' '+plural(c.N,['день','дня','дней'])+': '+dlvRub(c.cost)+' ₽ ÷ '+dlvKg(c.W)+' кг)</span>'):'<span class="hint">Ставка периода не считается: '+(!c.N?'нет дней':c.cost>0?'нет веса':'нет несырьевых')+'.</span>')+'</p>'
    +'<div class="btns">'+(c.rate!==null?'<button class="btn mini primary" data-act="dlvPerSet" data-rate>Поставить ставку по периоду ('+money(c.rate)+' ₽/кг)</button>':'')+'<button class="btn mini" data-act="dlvPerDel" data-rate>Удалить период</button></div>';
  return h+'</div>';
}
function dlvAddHtml(p){
  var g=curRegion(),have={};p.items.forEach(function(id){have[id]=1;if(S.recipes[id])have['k:'+recKey(S.recipes[id])]=1;});
  var cand=dlvCand().filter(function(id){return!have[id]&&!have['k:'+recKey(S.recipes[id])];});
  var all=dlvDsAll(p),dsN=all?cand.length:cand.filter(function(id){return dsValid(dsOf(S.recipes[id],g));}).length;
  return'<div class="fgrid dlvadd"><label class="field grow"><span class="lbl">Добавить блюдо</span><input type="text" list="dlvDl" data-act="dlvAddQ" data-fk="dlvaddq" data-price autocomplete="off" placeholder="Начните вводить название блюда"></label>'
    +'<datalist id="dlvDl">'+cand.slice(0,800).map(function(id){return'<option value="'+esc(dlvOptName(id))+'">';}).join('')+'</datalist></div>'
    +'<div class="btns"><button class="btn mini" data-act="dlvPrcPick" data-price>Загрузить цены</button><button class="btn mini" data-act="dlvAddDs" data-price'+(dsN?'':' disabled')+'>'+(all?'Добавить все':'Добавить по ДС')+' ('+dsN+')</button>'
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
/* ---------- список на экране: строка-таблица как в меню ---------- */
function dlvTtkTxt(r){      /* номер не повторяем, если в названии уже есть «№N» (проверка именно по «№», не по цифрам) */
  var num=ttkVal(r,'num');if(!num)return'';
  var re=new RegExp('№\\s*'+String(num).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?!\\d)');
  return re.test(r.name||'')?'':'ТТК '+num;
}
function dlvColsHtml(p){
  return'<div class="mrow mhead mcols dlvrow" aria-hidden="true"><span>Блюдо</span><span class="r">Сс, ₽</span><span class="r">Несырь&shy;евые</span><span class="r">Полная</span><span class="r">Предла&shy;гаемая +'+dnum(p.mk,2)+' %</span><span class="r">Установ&shy;ленная</span><span class="r">Запас</span><span class="r">Розница</span><span class="r">Маржа буфета</span><span></span></div>';
}
function dlvListHtml(p,rows){      /* папки — как на странице меню: папки верхнего уровня по порядку, внутри блюда папки, за ними подпапки; «Без папки» — в конце */
  var by={},none=[],lost=[],h='',cats=menuCats();
  function nmSort(a,b){return String(a.r.name).localeCompare(String(b.r.name),'ru');}
  rows.forEach(function(x){if(x.lost){lost.push(x);return;}var c=catOf(x.r);if(c&&cats.length)(by[c.id]||(by[c.id]=[])).push(x);else none.push(x);});
  function rowsOf(a){return a.slice().sort(nmSort).map(function(x){return dlvRowHtml(p,x);}).join('');}
  function fold(key,title,own,subs){
    var n=own.length+(subs||[]).reduce(function(s,x){return s+x.arr.length;},0);
    return'<details class="mfold dlvfold" id="dlvf-'+esc(key)+'"'+((S.dlvClosed||{})[key]?'':' open')+'><summary><span class="mfh"><span class="mft">'+esc(title)+'</span><span class="sysub">'+n+' '+plural(n,['блюдо','блюда','блюд'])+'</span></span></summary>'
      +rowsOf(own)+(subs||[]).map(function(x){return fold(x.c.id,catShort(x.c),x.arr);}).join('')+'</details>';
  }
  if(!cats.length)h=rowsOf(none);
  else{
    catTops().forEach(function(c){
      var own=by[c.id]||[],subs=catKids(c.id).map(function(k){return{c:k,arr:by[k.id]||[]};}).filter(function(x){return x.arr.length;});
      if(own.length||subs.length)h+=fold(c.id,c.name,own,subs);
    });
    if(none.length)h+=fold('_none','Без папки',none);
  }
  lost.forEach(function(x){h+='<div class="mrow dlvrow dlvr dlvlost" data-rid="'+esc(x.id)+'"><span class="mn"><b>'+esc(x.name||'Блюдо')+'</b><small><span class="dlvneg">карта не найдена</span> — удалена или недоступна; оставлена в списке, чтобы не пропасть молча</small></span><span class="dlvx"><button class="btn mini ico" data-act="dlvDel" data-price title="Убрать из отчёта" aria-label="Убрать из отчёта">×</button></span></div>';});
  return'<div class="dlvtable"><div class="dlvrows">'+dlvColsHtml(p)+h+'</div></div>';
}
function dlvRowHtml(p,x){
  var r=x.r,nm=String(r.name||'Без названия'),neg=x.res!==null&&x.res<0,fk=esc(x.id),sub=[];
  var tt=dlvTtkTxt(r);if(tt)sub.push(esc(tt));
  if(x.dss&&!x.dss.ok)sub.push('<span class="dlvneg dlvnods">'+x.dss.t+'</span>');else if(dsValid(dsOf(r,curRegion())))sub.push('ДС');
  if(x.eid!==x.id)sub.push('считается по карте кухни');
  if(r.arch)sub.push('<span class="warnt">в архиве</span>');
  var open=!!(S.dlvCost||{})[x.id];
  var mn='<span class="mn"><b>'+esc(nm)+'</b><small>'+sub.join(' · ')+(sub.length?' · ':'')+'<button type="button" class="btn mini dlvwhy" data-act="dlvWhy" aria-expanded="'+open+'">'+(open?'Скрыть состав':'Из чего сс')+'</button></small></span>';
  var inc=x.cost!==null&&!x.complete;
  var c='<span class="num" data-c="сс" data-out="cost" data-label="Сс, ₽">'+(x.cost!==null?money(x.cost)+(inc?'<span class="inc-mark" title="Не у всего сырья есть цена: себестоимость неполная, занижена">⚠</span>':''):'<small class="warnt">нет цен сырья</small>')+'</span>';
  var nr='<span class="num" data-c="несырьевые" data-label="Несырьевые, ₽">'+(x.nr!==null?money(x.nr)+'<small class="dlvsub">'+money(x.rate)+' × '+dnum(x.mass,3)+'</small>':'<small class="warnt">не считаются: не задана ставка</small>')+'</span>';
  var full='<span class="num" data-c="полная" data-label="Полная, ₽">'+(x.full!==null?'<b>'+money(x.full)+'</b>':'—')+'</span>';
  var offer='<span class="num dlvoffer" data-c="предлагаемая" data-label="Предлагаемая, ₽">'+(x.offer!==null?money(x.offer)+' <button type="button" class="btn mini ico" data-act="dlvSetOffer" data-price title="Взять в установленную: '+money(x.offer)+'" aria-label="Взять предлагаемую в установленную">←</button>':'—')+'</span>';
  var set='<label class="cell" data-c="установленная" data-label="Установленная, ₽"><span class="mfld"><input class="num" inputmode="decimal" autocomplete="off" aria-label="Установленная цена, ₽: '+esc(nm)+'" data-act="dlvSet" data-fk="dlvs:'+fk+'" data-price value="'+(x.set!==null?dnum(x.set,2):'')+'" placeholder="—"></span></label>';
  var res='<span class="num'+(x.res===null?'':neg?' t-r':' t-g')+'" data-c="запас" data-label="Запас, ₽"'+(x.res===null?'':' title="'+(neg?'Отдаём ниже полной себестоимости на '+money(-x.res)+' ₽':'Установленная выше полной себестоимости на '+money(x.res)+' ₽')+'"')+'>'+(x.res!==null?dlvSign(x.res):'—')+'</span>';
  var ret='<label class="cell" data-c="розница" data-label="Розница, ₽"><span class="mfld"><input class="num" inputmode="decimal" autocomplete="off" aria-label="Розница, ₽: '+esc(nm)+'" data-act="dlvRet" data-fk="dlvr:'+fk+'" data-price value="'+(x.ret?dnum(x.ret,2):'')+'" placeholder="—"></span></label>';
  var bmt=x.bmk!==null?'наценка буфета '+dlvPct(x.bmk,2):'';
  var bm='<span class="num'+(x.bmg!==null&&x.bmg<0?' dlvneg':'')+'" data-c="маржа буфета" data-label="Маржа буфета"'+(bmt?' data-t="'+bmt+'" title="Маржа буфета '+dlvSign(x.bmg)+' ₽ ('+dlvPct(x.bmgp)+' от розницы), '+bmt+'"':'')+'>'+(x.bmg!==null?dlvSign(x.bmg)+'<small class="dlvsub">'+dlvPct(x.bmgp)+'</small>':'—')+'</span>';
  var del='<span class="dlvx"><button type="button" class="btn mini ico" data-act="dlvDel" data-price title="Убрать из отчёта" aria-label="Убрать из отчёта: '+esc(nm)+'">×</button></span>';
  return'<div class="mrow dlvrow dlvr'+(inc?' inc':'')+(neg?' neg':'')+'" data-rid="'+fk+'">'+mn+c+nr+full+offer+set+res+ret+bm+del+(open?'<div class="dlvcompw">'+dlvCostRows(r)+'</div>':'')+'</div>';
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
  var V=dlvView(p),rows=V.rows,obj=dlvObjName()||'кухня',d=fcIsoRu(new Date().toISOString().slice(0,10));
  var per=p.ratePer&&p.per[p.ratePer];
  var rate='<h2>1. Ставка несырьевых затрат</h2>'+dlvRateText(p,false).map(function(x){return'<p>'+x+'</p>';}).join('')+(p.rate?'<p>Наценка кухни '+dnum(p.mk,2)+' %.</p>':'')
    +(per?'<p>Статьи периода: '+per.costs.filter(function(c){return c.v;}).map(function(c){return esc(c.n)+' — '+dlvRub(c.v)+' ₽';}).join('; ')+'.</p>':'');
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
    b.outerHTML=dlvHtml();dlvPerm();
    if(fk){var n=$$('#dlvBox [data-fk]').filter(function(x){return x.getAttribute('data-fk')===fk;})[0];if(n){n.focus();try{if(n.setSelectionRange&&n.type==='text')n.setSelectionRange(n.value.length,n.value.length);}catch(e){}}}
  },0);
}
function dlvPerm(){
  try{document.documentElement.style.setProperty('--dlvTop',(typeof mStickTop==='function'?mStickTop():0)+'px');}catch(e){}      /* шапка-полка липнет под верхней панелью, как в меню */
  if(!dlvCanRate())$$('#dlvBox [data-rate]').forEach(function(x){x.disabled=true;});
  if(!dlvCanPrice())$$('#dlvBox [data-price]').forEach(function(x){x.disabled=true;});
}
function viewDlv(){return dlvHtml();}
function dlvToggle(d){
  if(d.id==='dlvSet')S.dlvSetOpen=d.open;
  else if(d.id==='dlvExcl')S.dlvExclOpen=d.open;
  else if(d.id.indexOf('dlvf-')===0){(S.dlvClosed||(S.dlvClosed={}))[d.id.slice(5)]=!d.open;}
}
function dlvClick(act,b){
  if(act.slice(0,3)!=='dlv')return false;
  var row=b.closest('[data-rid]'),rid=row?row.getAttribute('data-rid'):'',p,i=+b.getAttribute('data-i');
  if(act==='dlvWhy'){(S.dlvCost||(S.dlvCost={}))[rid]=!S.dlvCost[rid];dlvPaint();return true;}
  if(act==='dlvPrint'){dlvPrint();return true;}
  if(act==='dlvPasteX'){S.dlvPaste=null;dlvPaint();return true;}
  if(act==='dlvDocX'){S.dlvDocs=null;dlvPaint();return true;}
  if(act==='dlvPrcX'){S.dlvPrc=null;dlvPaint();return true;}
  if(act==='dlvRetry'){S.dlvSrv.werr='';dlvPush();dlvPaint();return true;}
  if(act==='dlvReload'){S.dlvSrv.err='';S.dlvSrv.ld=false;dlvSrvLoad();dlvPaint();return true;}
  if(act==='dlvPerOpen'){var tr=b.closest('[data-pid]');(S.dlvPer||(S.dlvPer={}))[dlvKey()]=tr.getAttribute('data-pid');S.dlvSetOpen=true;dlvPaint();return true;}
  if(b.hasAttribute('data-rate')&&!dlvCanRate()){flash(uiRO()?'Только просмотр':'Ставку, статьи и наценку меняет технолог');return true;}
  if(b.hasAttribute('data-price')&&!dlvCanPrice()){roFlash();return true;}
  p=dlvPt(true);
  switch(act){
    case'dlvNew':dlvSave();dlvPaint();return true;
    case'dlvCAdd':var pa=dlvSelPer(p);if(pa){p.per[pa].costs.push({n:'',v:0});dlvSave();}S.dlvSetOpen=true;dlvPaint();return true;
    case'dlvCDel':var pb=dlvSelPer(p);if(pb){p.per[pb].costs.splice(i,1);dlvSave();}S.dlvSetOpen=true;dlvPaint();return true;
    case'dlvParse':var ta=$('#dlvBox textarea[data-act="dlvPasteT"]'),tx=ta?ta.value:'';S.dlvPaste={text:tx,res:dlvParseDays(tx)};S.dlvSetOpen=true;dlvPaint();return true;
    case'dlvPrcPick':
      var fi=document.createElement('input');fi.type='file';fi.accept='.xlsx,.xls,.xlsm,.ods,.csv';
      fi.addEventListener('change',function(){if(fi.files&&fi.files[0])dlvPrcFile(fi.files[0]);});fi.click();return true;
    case'dlvPrcGo':
      if(S.dlvPrc&&S.dlvPrc.rows){var to=S.dlvPrc.to,ra=dlvPrcApply(p);S.dlvPrc=null;dlvSave();flash((to==='pp'?'Розница':'Установленная цена')+' проставлена: '+ra.n+(ra.nw?', добавлено в список: '+ra.nw:''));}
      dlvPaint();return true;
    case'dlvMig':dlvMigrateLocal(b.getAttribute('data-src'));dlvPaint();return true;
    case'dlvDocPick':
      var inp=document.createElement('input');inp.type='file';inp.multiple=true;inp.accept='.xls,.xlsx,.xlsm,.ods,.csv';
      inp.addEventListener('change',function(){dlvDocFiles(inp.files);});inp.click();return true;
    case'dlvDocGo':
      var DD=S.dlvDocs;
      if(DD&&!DD.busy){var GG=dlvDocsGroup(DD.list.filter(function(r){return!r.err;})),ad=dlvAddDocs(p,GG.days);
        if(GG.days.length)(S.dlvPer||(S.dlvPer={}))[dlvKey()]=GG.days[GG.days.length-1].d.slice(0,7);
        S.dlvDocs=null;dlvSave();flash('Дней из документов: новых '+ad.n+(ad.rep?', обновлено '+ad.rep:''));}
      S.dlvSetOpen=true;dlvPaint();return true;
    case'dlvPasteGo':
      if(S.dlvPaste&&S.dlvPaste.res){var ar=dlvAddDays(p,S.dlvPaste.res.ok),last=S.dlvPaste.res.ok.length?S.dlvPaste.res.ok[S.dlvPaste.res.ok.length-1].d.slice(0,7):'';
        if(last)(S.dlvPer||(S.dlvPer={}))[dlvKey()]=last;
        S.dlvPaste=null;dlvSave();flash('Дней добавлено: '+ar.n+(ar.rep?', вес заменён у '+ar.rep:''));}
      S.dlvSetOpen=true;dlvPaint();return true;
    case'dlvPerNew':var nm=S.dlvNewM||new Date().toISOString().slice(0,7);if(/^\d{4}-\d{2}$/.test(nm)){if(!p.per[nm])p.per[nm]=dlvNewPer();(S.dlvPer||(S.dlvPer={}))[dlvKey()]=nm;dlvSave();}S.dlvSetOpen=true;dlvPaint();return true;
    case'dlvPerDel':var pd=dlvSelPer(p);if(pd)arm(b,'Удалить период «'+dlvPerName(pd)+'» со всеми днями?',function(){delete p.per[pd];if(S.dlvPer)delete S.dlvPer[dlvKey()];dlvSave();dlvPaint();});return true;
    case'dlvPerSet':
      var ps=dlvSelPer(p),cs=ps&&dlvPerCalc(p.per[ps],ps);
      if(cs&&cs.rate!==null){p.rate=r2(cs.rate);p.rateAt=Date.now();p.rateBy=dlvWho();p.ratePer=ps;p.per[ps].setAt=p.rateAt;p.per[ps].setBy=p.rateBy;dlvSave();flash('Действует ставка '+money(p.rate)+' ₽/кг — по периоду «'+dlvPerName(ps)+'»');}
      dlvPaint();return true;
    case'dlvDayDel':var pdd=dlvSelPer(p),dd=b.closest('[data-day]').getAttribute('data-day');if(pdd){p.per[pdd].days=p.per[pdd].days.filter(function(x){return x.d!==dd;});dlvSave();}dlvPaint();return true;
    case'dlvDayAdd':
      var nd=S.dlvNd||{},ndd=dlvPDate(String(nd.d||'')),nw=dlvPNum(nd.w),nc=nd.c?dlvPNum(nd.c):0;
      if(!ndd||!(nw>0)||nc===null){flash('Нужны дата и вес'+(nc===null?'; несырьевые за день — число':''));return true;}
      var ra=dlvAddDays(p,[{d:ndd,w:nw,c:nc||0}]);(S.dlvPer||(S.dlvPer={}))[dlvKey()]=ndd.slice(0,7);S.dlvNd=null;dlvSave();flash(ra.rep?'День '+dsIsoRu(ndd)+' уже был — вес заменён':'День '+dsIsoRu(ndd)+' добавлен');dlvPaint();return true;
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
  if(act==='dlvPrcTo'||act==='dlvPrcAdd'||act==='dlvPrcOn'||act==='dlvPrcSel'){
    var D=S.dlvPrc;if(!D||!D.rows)return true;
    if(!dlvCanPrice()){roFlash();return true;}
    if(act==='dlvPrcTo')D.to=t.value==='setp'?'setp':'pp';
    else if(act==='dlvPrcAdd')D.add=!!t.checked;
    else{var ri=D.rows[+t.closest('[data-i]').getAttribute('data-i')];if(!ri)return true;
      if(act==='dlvPrcOn')ri.on=!!t.checked;
      else{var q=String(t.value).trim(),c=dlvCand(),id=c.filter(function(x){return dlvOptName(x)===q;})[0]||c.filter(function(x){return String(S.recipes[x].name).toLowerCase()===q.toLowerCase();})[0]||'';
        if(q&&!id){flash('Блюдо не найдено: выберите его из подсказки');return true;}
        ri.pick=id;ri.on=!!id;}}
    dlvPaint();return true;
  }
  if(act==='dlvPasteT'){(S.dlvPaste||(S.dlvPaste={})).text=t.value;return true;}
  if(act==='dlvPerNewM'){S.dlvNewM=t.value;return true;}
  if(act==='dlvDayD'||act==='dlvDayNw'||act==='dlvDayNc'){var nd=S.dlvNd||(S.dlvNd={});nd[act==='dlvDayD'?'d':act==='dlvDayNw'?'w':'c']=t.value;return true;}
  var rateAct=(act==='dlvF'&&t.getAttribute('data-k')!=='sp')||act==='dlvC'||act==='dlvPlan'||act==='dlvDayW'||act==='dlvDayC'||act==='dlvBasis';
  if(rateAct&&!dlvCanRate()){flash(uiRO()?'Только просмотр':'Ставку, статьи и наценку меняет технолог');dlvPaint();return true;}
  if(!rateAct&&!dlvCanPrice()){roFlash();dlvPaint();return true;}
  var p=dlvPt(true),k=t.getAttribute('data-k'),v;
  if(act==='dlvF'){
    if(k==='name'){p.name=String(t.value).trim().slice(0,120);dlvSave();dlvPaint();return true;}
    if(k==='sp'){p.sp=String(t.value).trim().slice(0,300);dlvSave();dlvPaint();return true;}
    v=parseNum(t.value);if(!v.ok){t.classList.add('invalid');flash('Нужно число');return true;}
    if(k==='rate'){var nv=v.empty?0:r2(v.v);if(nv!==p.rate){p.rate=nv;p.rateAt=nv?Date.now():0;p.rateBy=nv?dlvWho():'';p.ratePer='';}}      /* вписана руками — уже не ставка периода */
    else if(k==='mk')p.mk=v.empty?15:v.v;
    dlvSave();dlvPaint();return true;
  }
  if(act==='dlvBasis'){var pb2=dlvSelPer(p);if(pb2){p.per[pb2].basis=t.value==='month'?'month':'day';dlvSave();}S.dlvSetOpen=true;dlvPaint();return true;}
  if(act==='dlvPlan'||act==='dlvDayW'||act==='dlvDayC'){
    var pp=dlvSelPer(p);if(!pp)return true;var per=p.per[pp];v=parseNum(t.value);if(!v.ok){t.classList.add('invalid');flash('Нужно число');return true;}
    if(act==='dlvPlan')per.plan=v.empty?0:Math.max(0,Math.round(v.v));
    else{var dk=t.closest('[data-day]').getAttribute('data-day');per.days.forEach(function(x){if(x.d!==dk)return;if(act==='dlvDayW'){if(v.v>0&&v.v!==x.w){x.w=v.v;delete x.src;}}else x.c=v.empty||!(v.v>0)?0:v.v;});}
    dlvSave();S.dlvSetOpen=true;dlvPaint();return true;
  }
  if(act==='dlvC'){var pc=dlvSelPer(p);if(!pc)return true;var c=p.per[pc].costs[+t.getAttribute('data-i')];if(!c)return true;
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
try{window.kbzhuDlv={srv:function(){return S.dlvSrv;},shared:dlvShared,load:dlvSrvLoad,dirty:dlvDirty,docParse:dlvDocParse,docFiles:dlvDocFiles,db:dlvDb,row:dlvRow,rows:dlvRows,view:dlvView,tot:dlvTotals,pt:dlvPt,key:dlvKey,norm:normDlv,perCalc:dlvPerCalc,parse:dlvParseDays,paint:dlvPaint,printHtml:function(){var p=dlvPt(false);return p?dlvPrintHtml(p):'';}};}catch(e){}      /* для проверок */
