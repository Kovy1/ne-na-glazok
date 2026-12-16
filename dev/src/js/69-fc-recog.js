/* ---------- Фудкост: распознавание форм отчётов 1С и правила приёма (этап 2) ----------
   Файл сначала узнаётся по шапке и структуре (fcAnalyze), и только потом разбирается построчно (fcParse).
   Принцип: отчёт либо разбирается целиком, либо отклоняется с причиной и инструкцией — тихой неполной загрузки нет.
   Формы: «Карточка счета NN» и «Валовая прибыль» — отклоняются с целевым сообщением; «Закупки» с группировкой по номенклатуре —
   разворачиваются в строки прихода; «Ведомость по товарам на складах» с регистраторами — сворачивается до итогов по позициям
   со сверкой; отчёт другого вида в чужом слоте — отклоняется с предложением загрузить в нужный слот.
   Формат хранения операций не меняется: всё сводится к таблице, которую разбирает fcParse. */
var FC_NEED={
  receipts:{rep:'«Закупки» (тот же отчёт, по которому загружаются цены: позиция, под ней строки с датой, складом, поставщиком, ценой и количеством) или список документов «Приобретение товаров и услуг» с табличной частью',cols:'Дата (Период), Склад, Партнер (поставщик), Номенклатура, Ед. изм., Количество, Цена или Сумма'},
  moves:{rep:'«Ведомость по товарам на складах» с отбором по складу объекта за период расчёта',cols:'Номенклатура, Ед. изм., Начальный остаток, Приход, Расход, Конечный остаток'},
  revision:{rep:'«Результаты пересчета товаров» (инвентаризация) — на дату начала и на дату конца периода',cols:'Товар, Ед. изм., Количество (по учету), Количество (факт)'},
  sales:{rep:'«Отчет о розничных продажах» (или продажи по номенклатуре) с разбивкой по дням',cols:'Дата, Блюдо (номенклатура), Количество, Выручка'},
  writeoff:{rep:'табличная часть документов «Списание недостач товаров» и «Внутреннее потребление товаров» — по номенклатуре',cols:'Дата, Товар, Ед. изм., Количество, Причина'},
  output:{rep:'«Производство без заказа» — выпуск по блюдам',cols:'Дата, Блюдо, Количество порций'},
  gross:{rep:'«Валовая прибыль розницы» по подразделению объекта за период',cols:'Номенклатура, Выручка, Себестоимость, Валовая прибыль'}
};
var FC_SKIP_MAX=0.3;          /* доля пропущенных строк, при которой загрузка не применяется */
var FC_MON={'январ':1,'феврал':2,'март':3,'апрел':4,'ма':5,'июн':6,'июл':7,'август':8,'сентябр':9,'октябр':10,'ноябр':11,'декабр':12};
function fcCells(r){return(r||[]).map(function(c){return String(c==null?'':c).replace(/\s+/g,' ').trim();}).filter(function(x){return x!=='';});}
/* шапка: заголовок, период, объект (склад/подразделение из отбора), дата документа в заголовке, дата из имени файла */
function fcHeadInfo(rows,name){
  var h={title:'',from:'',to:'',obj:'',objKind:'',docDate:'',fileDate:'',per:''},i,c,line,m;
  for(i=0;i<Math.min(rows.length,14);i++){
    c=fcCells(rows[i]);if(!c.length)continue;line=c.join(' ');
    if(!h.title&&i<4&&!/^(параметры|отбор|выводимые|ооо|оао|зао|ао|ип)\b/i.test(c[0])&&c.length<=2&&/[а-яё]{4}/i.test(c[0]))h.title=c.join(' ');
    if(/^(карточка сч[её]та|валовая прибыль)/i.test(line)&&(!h.title||/^ооо/i.test(h.title)))h.title=line;
    m=/период\s*:?\s*(\d{1,2}\.\d{1,2}\.\d{4})\s*[-–—]\s*(\d{1,2}\.\d{1,2}\.\d{4})/i.exec(line);
    if(m&&!h.from){h.from=fcDate(m[1]);h.to=fcDate(m[2]);}
    m=/(склад|подразделение)\s+(равно|в группе из списка)\s+["«]([^"»]+)["»]/i.exec(line);
    if(m&&!h.obj){h.obj=m[3].split(';')[0].replace(/\.{2,}\s*$/,'').replace(/…\s*$/,'').trim();h.objKind=m[1].toLowerCase();if(/группе/i.test(m[2])&&m[3].indexOf(';')>-1)h.objMany=true;}
    if(/^склад:?$/i.test(c[0])&&c[1]&&!h.obj){h.obj=c[1];h.objKind='склад';}
    m=/периодичность\s*:\s*([а-яё]+)/i.exec(line);if(m)h.per=m[1].toLowerCase();
  }
  m=/(?:^|\s)от\s+(\d{1,2})\s+([а-яё]+)\s+(\d{4})/i.exec(h.title);
  if(m){var mo=0;Object.keys(FC_MON).forEach(function(k){if(!mo&&m[2].toLowerCase().indexOf(k)===0)mo=FC_MON[k];});if(mo)h.docDate=fcDate(m[1]+'.'+mo+'.'+m[3]);}
  if(!h.docDate){m=/(?:^|\s)от\s+(\d{1,2}\.\d{1,2}\.\d{4})/i.exec(h.title);if(m)h.docDate=fcDate(m[1]);}
  var base=String(name||'').replace(/\.[a-z0-9]+$/i,''),ds=base.match(/\d{1,2}[.\-_]\d{1,2}(?:[.\-_]\d{2,4})?/g)||[];
  if(ds.length===1){
    var p=ds[0].split(/[.\-_]/),y=p[2]?(p[2].length===2?'20'+p[2]:p[2]):String(new Date().getFullYear());
    h.fileDate=fcDate(p[0]+'.'+p[1]+'.'+y);
  }
  return h;
}
/* вид отчёта по заголовку и структуре */
var FC_FORMS={card:'Карточка счета',gross:'Валовая прибыль розницы',revision:'Результаты пересчета товаров',moves:'Ведомость по товарам на складах',grouped:'Закупки (группировка по номенклатуре)',retail:'Отчет о розничных продажах (документы подряд)'};
var FC_FORM_SLOT={revision:'revision',moves:'moves',grouped:'receipts',gross:'gross',retail:'sales'};
/* v111.8: печатная форма 1С — документы «Отчет о розничных продажах № … от …» подряд на одном листе; дата только в заголовке документа */
var FC_RETAIL_RE=/отч[её]т о розничных продажах\s*№\s*(\S+)\s+от\s+(?:(\d{1,2})\s+([а-яё]+)\s+(\d{4})|(\d{1,2}\.\d{1,2}\.\d{2,4}))/i;
function fcFormOf(rows,h){
  var top=rows.slice(0,10).map(function(r){return fcCells(r).join(' ');}).join('\n'),m,i,c,c2;
  m=/карточка сч[её]та\s+(\d+(?:\.\d+)*)/i.exec(top);
  if(m){
    var docs={},dc=-1;
    for(i=0;i<Math.min(rows.length,12)&&dc<0;i++)(rows[i]||[]).forEach(function(x,j){if(dc<0&&/^документ$/i.test(String(x).trim()))dc=j;});
    rows.forEach(function(r){var d=String((r||[])[dc<0?1:dc]||'').replace(/\s+[А-ЯA-Z]{2,}[-\d]+[\s\S]*$/,'').replace(/\s+\d[\d-]*\s+от[\s\S]*$/,'').trim();if(d&&!/^документ$/i.test(d)&&/[а-яё]{4}/i.test(d))docs[d]=(docs[d]||0)+1;});
    return{id:'card',acc:m[1],docs:docs,name:'Карточка счета '+m[1]};
  }
  if(/валовая прибыль/i.test(top))return{id:'gross',name:FC_FORMS.gross};
  if(FC_RETAIL_RE.test(top))return{id:'retail',name:FC_FORMS.retail};
  if(/результаты пересч[её]та|инвентаризаци/i.test(top))return{id:'revision',name:FC_FORMS.revision};
  if(/ведомость по товарам/i.test(top)||/начальн[а-я]* остат/i.test(top)&&/конечн[а-я]* остат/i.test(top)){
    var reg=rows.slice(0,12).some(function(r){return/^регистратор$/i.test(fcCells(r)[0]||'');});
    return{id:'moves',reg:reg,name:FC_FORMS.moves};
  }
  for(i=0;i<Math.min(rows.length,14);i++){
    c=fcCells(rows[i]);
    if(c[0]&&/^номенклатура$/i.test(c[0])){
      for(var j=i+1;j<Math.min(rows.length,i+3);j++){c2=fcCells(rows[j]);if(c2.length){if(/^период$/i.test(c2[0]))return{id:'grouped',name:FC_FORMS.grouped};break;}}
    }
  }
  return{id:'table',name:''};
}
function fcNeedHtml(type){
  var n=FC_NEED[type];
  return'<p class="fcneed"><b>Какой отчёт нужен для слота «'+esc(FC_TYPES[type])+'»:</b> '+esc(n.rep)+'. Колонки: '+esc(n.cols)+'.</p>';
}
/* целевые сообщения для бухгалтерских карточек счетов */
function fcCardRej(type,f){
  var kinds=Object.keys(f.docs).sort(function(a,b){return f.docs[b]-f.docs[a];}),why,need;
  var has=function(re){return kinds.some(function(k){return re.test(k);});};
  why='Это бухгалтерская «Карточка счета '+f.acc+'»: в ней только суммы по документам'+(kinds.length?' ('+kinds.slice(0,3).join(', ')+')':'')+', а вместо товаров — аналитика «<...>». Товаров, единиц и количеств нет, поэтому по ней нельзя посчитать расход сырья.';
  var parts=[];
  if(has(/списание недостач/i)||/^91/.test(f.acc))parts.push('для списаний — табличная часть документа «Списание недостач товаров»: Товар, Ед. изм., Количество, Причина (и дата документа)');
  if(has(/внутреннее потребление/i)||/^(26|44|20)\b/.test(f.acc))parts.push('для внутреннего потребления — документ «Внутреннее потребление товаров» по номенклатуре: Дата, Номенклатура, Ед. изм., Количество');
  if(has(/производство/i)||type==='output')parts.push('для выпуска — «Производство без заказа» по блюдам с количеством порций');
  if(!parts.length)parts.push(FC_NEED[type].rep+' ('+FC_NEED[type].cols+')');
  need='Нужен складской отчёт, а не бухгалтерский: '+parts.join('; ')+'.';
  return{why:why,need:need,code:'card'};
}
/* «Валовая прибыль»: итоги для сверки выручки за период (не продажи блюд) */
function fcGrossTotals(rows){
  var hdr=-1,cols={},i,j,c,tot=null;
  for(i=0;i<Math.min(rows.length,14)&&hdr<0;i++){
    c=(rows[i]||[]).map(function(x){return fcHdrKey(x);});
    if(c.some(function(x){return/^выручка/.test(x);})){hdr=i;c.forEach(function(x,k){if(/^выручка/.test(x))cols.rev=k;else if(/^себестоимость/.test(x))cols.cost=k;else if(/^валовая прибыль/.test(x))cols.gp=k;else if(/^рентабельн/.test(x))cols.mg=k;});}
  }
  if(hdr<0)return null;
  for(i=rows.length-1;i>hdr;i--){c=fcCells(rows[i]);if(c[0]&&/^итого/i.test(c[0])){tot=rows[i];break;}}
  if(!tot)return null;
  var g=function(k){return cols[k]>-1?fcNum(tot[cols[k]]):null;};
  var items=0;for(j=hdr+1;j<rows.length;j++)if(rows[j]&&String(rows[j][3]||'').trim())items++;
  return{rev:g('rev'),cost:g('cost'),gp:g('gp'),mg:g('mg'),items:items};
}
/* «Закупки» с группировкой: шапка группы — позиция и единица, строки детализации — дата, склад, партнер, цена, количество */
function fcFromGrouped(A,name){
  var P=c1Parse(A.rows),h=A.head,src=[0],out=[['Дата','Документ','Поставщик','Склад','Номенклатура','Ед. изм.','Количество','Цена','Сумма']],grp=[],noLines=0;
  var doc=('сводный отчёт «'+String(name||'').slice(0,60)+'»'+(P.from?' '+fcIsoRu(P.from)+'–'+fcIsoRu(P.to):'')).slice(0,60);
  P.items.forEach(function(it){
    var sq=0;
    if(!it.lines.length)noLines++;
    it.lines.forEach(function(l){
      sq+=l.q;
      out.push([l.d,doc,l.sup,l.wh,it.name,it.uraw||it.unit||'',l.q,l.p,Math.round(l.p*l.q*100)/100]);src.push(l.ri!=null?l.ri:-1);
    });
    if(it.qty!==null&&it.qty!==undefined&&Math.abs(sq-it.qty)>Math.max(0.001,Math.abs(it.qty)*0.0005))grp.push({nm:it.name,head:it.qty,sum:fcR(sq,3)});
  });
  /* строки, похожие на детализацию (начинаются с даты), но не ставшие закупкой: цена или количество не распознаны */
  var dateRows=0;A.rows.forEach(function(r){var c=fcCells(r);if(c[0]&&C1_DATE_RE.test(c[0])&&c1Date(c[0]))dateRows++;});
  A.grouped={items:P.items.length,lines:P.lines,noLines:noLines,lost:Math.max(0,dateRows-P.lines),lostWhy:P.issues.slice(0,20),grp:grp,total:P.total};
  if(!P.lines){A.rej={why:'Отчёт «Закупки» сгруппирован по номенклатуре, но строк детализации с датой, складом, поставщиком, ценой и количеством в нём нет: '+P.items.length+' итоговых строк позиций без цен и дат. Такие строки как поступления не загружаются.',need:'Сформируйте отчёт с детализацией до записей: под каждой позицией — строки «Период | Склад | Партнер | Цена | Количество».',code:'nodetail'};return;}
  if(P.total!==null&&P.total!==undefined){out.push(['Итого','','','','','',P.total,'','']);src.push(-1);}      /* итог отчёта — для сверки с суммой строк */
  A.rows=out;A.src=src;
  if(!h.from&&P.from){h.from=P.from;h.to=P.to;}
  if(!h.obj&&P.wh){h.obj=P.wh;h.objKind='склад';}
}
/* «Отчет о розничных продажах» — документы подряд: строки товаров получают дату и номер своего документа.
   Сверка по каждому документу: сумма строк = «Итого», число строк = «Всего наименований N, на сумму X». */
function fcRetailDate(m){
  if(m[5])return fcDate(m[5]);
  var mo=0;Object.keys(FC_MON).forEach(function(k){if(!mo&&m[3].toLowerCase().indexOf(k)===0)mo=FC_MON[k];});
  return mo?fcDate(m[2]+'.'+mo+'.'+m[4]):'';
}
function fcFromRetail(A){
  var rows=A.rows,out=[['Дата','Документ','Товар','Количество','Цена','Сумма']],src=[0],docs=[],cur=null,hc=null,lost=[],noDate=[],i,j,r,c,t,m,keys;
  function col(re){for(var k=0;k<keys.length;k++)if(re.test(keys[k]))return k;return-1;}
  for(i=0;i<rows.length;i++){
    r=rows[i]||[];c=fcCells(r);if(!c.length)continue;t=c.join(' ');
    m=FC_RETAIL_RE.exec(t);
    if(m){cur={no:m[1],d:fcRetailDate(m),n:0,s:0,q:0,tot:null,cnt:null,sum2:null,ln:i+1};docs.push(cur);hc=null;if(!cur.d)noDate.push(cur.no);continue;}
    if(!cur)continue;
    keys=r.map(fcHdrKey);
    if(col(/^товар$/)>-1&&col(/^колич/)>-1){hc={no:col(/^№$/),nm:col(/^товар$/),q:col(/^колич/),p:col(/^цена/),s:col(/^сумма/)};continue;}
    m=/^итого\s*:?\s*(.*)$/i.exec(t);
    if(m){cur.tot=fcNum(m[1]);if(cur.tot!==cur.tot)cur.tot=null;hc=null;continue;}
    m=/всего наименований\s*(\d+)\s*,?\s*на сумму\s*([\d\s\u00a0\u202f]+(?:[.,]\d+)?)/i.exec(t);
    if(m){cur.cnt=Number(m[1]);cur.sum2=fcNum(m[2]);continue;}
    if(!hc||hc.no<0||hc.s<0)continue;
    if(!/^\d+$/.test(String(r[hc.no]==null?'':r[hc.no]).trim()))continue;
    var nm=String(r[hc.nm]==null?'':r[hc.nm]).replace(/\s+/g,' ').trim(),q=fcNum(r[hc.q]),sm=fcNum(r[hc.s]),pr=hc.p>-1?fcNum(r[hc.p]):null;
    if(!cur.d||!nm||q===null||q!==q||sm===null||sm!==sm){lost.push({no:cur.no,ln:i+1,nm:nm||'(без названия)'});continue;}
    out.push([fcIsoRu(cur.d),cur.no,nm,q,(pr===null||pr!==pr)?'':pr,sm]);src.push(i);
    cur.n++;cur.s=Math.round((cur.s+sm)*100)/100;cur.q+=q;
  }
  var bad=[],tot=0,days={},from='',to='';
  docs.forEach(function(d){
    var why=[],ref=d.tot!==null?d.tot:d.sum2;
    if(d.tot!==null&&Math.abs(d.s-d.tot)>0.5)why.push('сумма строк '+money(d.s)+', а «Итого» '+money(d.tot));
    if(d.sum2!==null&&d.tot!==null&&Math.abs(d.sum2-d.tot)>0.5)why.push('«Итого» '+money(d.tot)+', а «на сумму» '+money(d.sum2));
    if(d.cnt!==null&&d.cnt!==d.n)why.push('строк '+d.n+', а «Всего наименований» '+d.cnt);
    if(ref===null)why.push('нет строки «Итого»: сверить не с чем');
    if(why.length)bad.push({no:d.no,d:d.d,why:why.join('; ')});
    tot+=ref!==null?ref:d.s;
    if(d.d){(days[d.d]=days[d.d]||[]).push(d.no);if(!from||d.d<from)from=d.d;if(d.d>to)to=d.d;}
  });
  A.retail={docs:docs.length,lines:out.length-1,bad:bad,lost:lost,noDate:noDate,days:days,from:from,to:to,ok:docs.length-bad.length};
  if(!docs.length||out.length<2){A.rej={why:'Найдены заголовки «Отчет о розничных продажах», но строк товаров с количеством и суммой под ними нет'+(lost.length?' (не распознано строк: '+lost.length+')':'')+'.',need:FC_NEED.sales.rep+' ('+FC_NEED.sales.cols+').',code:'retail'};return;}
  out.push(['Итого','','','','',Math.round(tot*100)/100]);src.push(-1);      /* итог всех документов — общая сверка с суммой строк */
  A.rows=out;A.src=src;
}
/* будни выбранного периода, за которые нет ни одного документа (выходные не считаются: в буфетах их обычно нет) */
function fcRetailGaps(R,from,to){
  if(!from||!to||from>to)return[];
  var d=new Date(from+'T00:00:00Z'),end=new Date(to+'T00:00:00Z'),miss=[],n=0;
  while(d<=end&&n++<800){var iso=d.toISOString().slice(0,10),wd=d.getUTCDay();if(wd>0&&wd<6&&!R.days[iso])miss.push(iso);d.setUTCDate(d.getUTCDate()+1);}
  return miss;
}
function fcIsoRanges(list){      /* ['2026-09-08','2026-09-09',…] → «08.09–12.09, 15.09» (подряд идущие будни склеиваются) */
  var out=[],a=null,b=null;
  function nextWd(iso){var d=new Date(iso+'T00:00:00Z');do{d.setUTCDate(d.getUTCDate()+1);}while(d.getUTCDay()===0||d.getUTCDay()===6);return d.toISOString().slice(0,10);}
  function put(){if(a)out.push(a===b?fcIsoRu(a).slice(0,5):fcIsoRu(a).slice(0,5)+'–'+fcIsoRu(b).slice(0,5));}
  list.forEach(function(x){if(a&&nextWd(b)===x)b=x;else{put();a=b=x;}});put();
  return out;
}
/* «Ведомость по товарам на складах»: строки позиций остаются, строки регистраторов — детализация, сворачиваются со сверкой */
function fcMovesFold(A){
  var rows=A.rows,d=fcDetect('moves',rows),m=d.map,hdr=d.hdr;
  if(hdr<0||!(m.nm>-1))return;
  var keep=rows.slice(0,hdr+1),src=[];for(var k=0;k<=hdr;k++)src.push(k);
  var cur=null,det=0,items=0,bad=[],okN=0,whs={},stop=-1,rgs={},noDate=0,num=function(r,key){var x=m[key]>-1?fcNum(r[m[key]]):null;return x===x&&x!==null?x:0;};
  function close(){
    if(!cur)return;
    var o=cur.o,e=[];
    if(cur.n){if(Math.abs(cur.inS-num(o,'in'))>0.001)e.push('приход по документам '+dnum(cur.inS,3)+' ≠ '+dnum(num(o,'in'),3));if(Math.abs(cur.outS-num(o,'out'))>0.001)e.push('расход по документам '+dnum(cur.outS,3)+' ≠ '+dnum(num(o,'out'),3));}
    var bal=num(o,'open')+num(o,'in')-num(o,'out')-num(o,'close');if(Math.abs(bal)>0.001)e.push('начало + приход − расход ≠ конец на '+dnum(bal,3));
    if(e.length)bad.push({nm:String(o[m.nm]).trim(),why:e.join('; ')});else okN++;
  }
  for(var i=hdr+1;i<rows.length;i++){
    var r=rows[i]||[],c=fcCells(r),nm=String(r[m.nm]==null?'':r[m.nm]).trim();
    if(!c.length)continue;
    if(!nm&&/^итого/i.test(c[0])){stop=i;break;}
    if(nm){close();cur={o:r,n:0,inS:0,outS:0,rg:{}};rgs[i]=cur.rg;keep.push(r);src.push(i);items++;continue;}
    if(/^регистратор$/i.test(c[0]))continue;
    var isDet=['open','in','out','close'].some(function(key){return m[key]>-1&&String(r[m[key]]==null?'':r[m[key]]).trim()!=='';});
    if(isDet&&cur){
      det++;cur.n++;var vi=num(r,'in'),vo=num(r,'out');cur.inS+=vi;cur.outS+=vo;
      var dd=/(?:^|\s)от\s+(\d{1,2}\.\d{1,2}\.\d{4})/i.exec(c[0]),dk=dd?fcDate(dd[1]):'';
      if(!dk)noDate++;
      else{var a=cur.rg[dk]||(cur.rg[dk]=[0,0,0,0,0,0,0,0]),kx=fcRgKind(c[0]);a[0]+=vi;if(vo)a[kx]+=vo;if(vi&&/производств/i.test(c[0]))a[7]+=vi;}
      continue;
    }
    if(c.length===1){whs[c[0]]=1;continue;}      /* строка группы: склад */
    keep.push(r);src.push(i);       /* непонятная строка: пусть её разберёт fcParse и покажет причину пропуска */
  }
  close();
  Object.keys(rgs).forEach(function(k){var g=rgs[k];Object.keys(g).forEach(function(d){g[d]=g[d].map(function(x){return fcR(x,4);});while(g[d].length>1&&!g[d][g[d].length-1])g[d].pop();});});
  A.rows=keep;A.src=src;
  A.moves={items:items,det:det,ok:okN,bad:bad,whs:Object.keys(whs),cut:stop>-1?rows.length-stop:0,rg:noDate?null:rgs,noDate:noDate};
}
/* вид документа-регистратора → индекс в дневной сводке: [0 приход, 1 списание недостач, 2 внутреннее потребление, 3 производство (расход сырья),
   4 розничные продажи, 5 перемещение, 6 прочий расход, 7 приход от производства (выпуск)] */
function fcRgKind(t){
  t=String(t||'').toLowerCase();
  if(/списание недостач/.test(t))return 1;
  if(/внутреннее потребление/.test(t))return 2;
  if(/производств/.test(t))return 3;
  if(/розничн[а-я]* продаж|отч[её]т о продаж/.test(t))return 4;
  if(/перемещени/.test(t))return 5;
  return 6;
}
/* «Валовая прибыль»: строки позиций → таблица «Позиция | Ед. | Выручка | Себестоимость | Валовая прибыль» */
function fcGrossTable(A){
  var rows=A.rows,hdr=-1,c1={},c2={},i,c,out=[['Код','Номенклатура','Ед. изм.','Выручка','Себестоимость','Валовая прибыль']],src=[0];
  for(i=0;i<Math.min(rows.length,14)&&hdr<0;i++){
    c=(rows[i]||[]).map(fcHdrKey);
    if(c.some(function(x){return/^выручка/.test(x);})){hdr=i;c.forEach(function(x,k){if(/^выручка/.test(x))c1.s=k;else if(/^себестоимость/.test(x))c1.cost=k;else if(/^валовая прибыль/.test(x))c1.gp=k;});}
  }
  if(hdr<0)return false;
  c=(rows[hdr+1]||[]).map(fcHdrKey);c.forEach(function(x,k){if(/номенклатур/.test(x))c2.nm=k;else if(/^ед/.test(x))c2.u=k;else if(/артикул|^код/.test(x))c2.code=k;});
  if(!(c2.nm>-1)||!(c1.s>-1))return false;
  for(i=hdr+2;i<rows.length;i++){
    var r=rows[i]||[],nm=String(r[c2.nm]==null?'':r[c2.nm]).trim(),f=fcCells(r);
    if(!f.length)continue;
    if(/^итого/i.test(f[0])){out.push(['Итого','','',r[c1.s],c1.cost>-1?r[c1.cost]:'',c1.gp>-1?r[c1.gp]:'']);src.push(i);break;}
    if(!nm||/^(руб|rub|usd|eur)\.?$/i.test(nm))continue;      /* строки иерархии подразделений (в колонке позиции — валюта): итоги групп, не позиции */
    if(c2.u>-1&&!String(r[c2.u]==null?'':r[c2.u]).trim()&&String(r[0]==null?'':r[0]).trim())continue;
    out.push([c2.code>-1?r[c2.code]:'',nm,c2.u>-1?r[c2.u]:'',r[c1.s],c1.cost>-1?r[c1.cost]:'',c1.gp>-1?r[c1.gp]:'']);src.push(i);
  }
  A.rows=out;A.src=src;
  return true;
}
function fcAnalyze(type,rows,name){
  var h=fcHeadInfo(rows,name),f=fcFormOf(rows,h),A={type:type,form:f,head:h,rows:rows,src:null,rej:null};
  if(f.id==='card')A.rej=fcCardRej(type,f);
  else if(f.id==='gross'){
    A.gross=fcGrossTotals(rows);
    if(type==='gross'){if(!fcGrossTable(A))A.rej={why:'В отчёте «Валовая прибыль» не найдены колонки «Номенклатура» и «Выручка».',need:FC_NEED.gross.rep+' ('+FC_NEED.gross.cols+').',code:'gross'};}
    else A.rej=type==='sales'?{why:'Это «Валовая прибыль розницы» ('+(h.per?'периодичность: '+h.per:'итоги за период')+'): в ней нет дат продаж и количества порций — только выручка, себестоимость и прибыль по позициям. Продажи блюд с количеством по ней посчитать нельзя.',need:'Его можно загрузить в слот «'+FC_TYPES.gross+'»: выручка и себестоимость войдут как факт, порции — как оценка по ценам меню. Для точного расхода по ТТК нужен отчёт по продажам с количеством: '+FC_NEED.sales.rep+' ('+FC_NEED.sales.cols+').',code:'gross',check:!!A.gross,to:'gross'}
      :{why:'Это «Валовая прибыль розницы» — итоги выручки и себестоимости, а не отчёт для слота «'+FC_TYPES[type]+'».',need:'Нужен отчёт: '+FC_NEED[type].rep+' ('+FC_NEED[type].cols+').',code:'gross',check:!!A.gross};
  }
  else if(FC_FORM_SLOT[f.id]&&FC_FORM_SLOT[f.id]!==type)A.rej={why:'Это отчёт «'+f.name+'» — он для слота «'+FC_TYPES[FC_FORM_SLOT[f.id]]+'», а выбран слот «'+FC_TYPES[type]+'».',need:'Для слота «'+FC_TYPES[type]+'» нужен отчёт: '+FC_NEED[type].rep+' ('+FC_NEED[type].cols+').',code:'slot',to:FC_FORM_SLOT[f.id]};
  else if(f.id==='grouped')fcFromGrouped(A,name);
  else if(f.id==='retail')fcFromRetail(A);
  else if(f.id==='moves')fcMovesFold(A);
  if(!A.rej){var d=fcDetect(type,A.rows);A.hdr=d.hdr;A.map=d.map;}
  return A;
}
/* причины, по которым загрузка не применяется (пусто — можно загружать) */
function fcSelSkip(s){return!!s.sel;}
function fcBlockers(im){
  var A=im.A,P=im.parsed,b=[];
  if(A.rej)return[A.rej.why];
  if(im.hdr<0)return['Не найдена строка заголовков с названиями колонок.'];
  var miss=fcMapMissing(im.type,im.map);
  if(miss.length)b.push('Не найдены обязательные колонки: '+miss.join(', ')+'.');
  if(!P)return b;
  var err=P.skipped.filter(function(s){return!fcSelSkip(s);}).length,all=P.ops.length+err;
  if(!P.ops.length)b.push('Не получено ни одной операции'+(P.skipped.length?': все '+P.skipped.length+' строк пропущены':'')+'.');
  else if(all&&err/all>FC_SKIP_MAX)b.push('Пропущено '+err+' из '+all+' строк ('+Math.round(err/all*100)+' %) — больше '+Math.round(FC_SKIP_MAX*100)+' %: загрузка была бы неполной.');
  if(A.retail&&A.retail.lost.length)b.push('Строк товаров без даты, количества или суммы: '+A.retail.lost.length+'. Они не вошли бы в загрузку.');
  if(A.grouped&&A.grouped.lost)b.push('Строк детализации без цены или количества: '+A.grouped.lost+'. Они не вошли бы в загрузку.');
  return b;
}
/* ---------- статусы слотов: на этом устройстве, по учётной записи ---------- */
function fcSlotKey(){return'kbzhu:fcslot:'+(typeof fcScopeKey==='function'?fcScopeKey():'');}
function fcSlots(){try{return JSON.parse(lsGet(fcSlotKey())||'{}')||{};}catch(e){return{};}}
function fcSlotSet(type,st){var o=fcSlots();o[type]=Object.assign({at:Date.now()},st);lsSet(fcSlotKey(),JSON.stringify(o));}
/* пропущенные строки — CSV целиком */
function fcSkipCsv(){
  var im=S.fc.imp;if(!im||!im.parsed)return;
  var q=function(v){v=String(v==null?'':v);return/[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};
  var L=[['Строка файла','Позиция','Причина','Учитывается в доле пропусков'].join(';')];
  im.parsed.skipped.forEach(function(s){L.push([s.r,s.n,s.why,fcSelSkip(s)?'нет (выбор периода/склада)':'да'].map(q).join(';'));});
  exportFile('﻿'+L.join('\r\n'),'Пропущенные строки — '+String(im.name).replace(/\.[a-z0-9]+$/i,'')+'.csv');
}
/* причины пропуска сгруппированы: первые 20 */
function fcSkipGroups(sk){
  var g={},order=[];
  sk.forEach(function(s){var k=s.why.replace(/«[^»]*»/g,'«…»').replace(/\d{2}\.\d{2}\.\d{4}/g,'…');if(!g[k]){g[k]={why:k,n:0,ex:s};order.push(k);}g[k].n++;});
  return order.map(function(k){return g[k];}).sort(function(a,b){return b.n-a.n;}).slice(0,20);
}
try{window.kbzhuFc=Object.assign(window.kbzhuFc||{},{analyze:fcAnalyze,head:fcHeadInfo,form:fcFormOf,blockers:fcBlockers,open:function(t,r,n){fcImpOpen(t,r,n);},slots:fcSlots});}catch(e){}
/* ---------- экран загрузки: шапка, отказ, сведения о форме, дата ревизии ---------- */
function fcImpHeadHtml(im){
  var A=im.A,h=A.head,s=S.fc.sel,o='';
  if(A.form.name)o+='<p class="fcform">Распознан отчёт 1С: <b>«'+esc(A.form.name)+'»</b>'+(h.from?' · период в шапке '+fcIsoRu(h.from)+' – '+fcIsoRu(h.to):'')+(h.obj?' · '+esc(h.objKind||'объект')+' «'+esc(h.obj)+'»':'')+'</p>';
  if(A.rej)return o;
  if(im.prevSel)o+='<p class="hint fcauto">Период и объект подставлены из шапки отчёта. <button type="button" class="btn mini" data-act="fcSelBack">Вернуть прежние: «'+esc(im.prevSel.objName||'—')+'», '+fcIsoRu(im.prevSel.from)+' – '+fcIsoRu(im.prevSel.to)+'</button></p>';
  if(h.from&&h.to&&(h.from!==s.from||h.to!==s.to))o+='<p class="w-warn fcmis">В шапке отчёта период '+fcIsoRu(h.from)+' – '+fcIsoRu(h.to)+', а выбран '+fcIsoRu(s.from)+' – '+fcIsoRu(s.to)+': строки вне выбранного периода не войдут. <button type="button" class="btn mini" data-act="fcSelHead">Взять период из файла</button></p>';
  if(h.obj){
    var f=fcObjFind(h.obj);
    if(f&&f.id!==s.obj)o+='<p class="w-warn fcmis">В шапке отчёта '+esc(h.objKind||'объект')+' «'+esc(h.obj)+'», а выбран объект «'+esc(s.objName)+'». <button type="button" class="btn mini" data-act="fcObjHead" data-id="'+esc(f.id)+'">Выбрать «'+esc(f.name)+'»</button></p>';
    else if(!f)o+='<p class="w-warn fcmis">В шапке отчёта '+esc(h.objKind||'объект')+' «'+esc(h.obj)+'» — такого объекта в списке нет, выбран «'+esc(s.objName)+'». <button type="button" class="btn mini" data-act="fcObjNew">Добавить объект «'+esc(phObjName(h.obj).slice(0,60))+'» и выбрать</button></p>';
  }
  return o;
}
function fcImpRejHtml(im){
  var r=im.A.rej,g=im.A.gross,o='<div class="fcblk" role="alert"><p class="w-err"><b>Файл не загружен.</b> '+esc(r.why)+'</p><p class="fcneed"><b>Что нужно:</b> '+esc(r.need)+'</p></div>';
  if(r.check&&g){
    if(!im.showGross)o+='<p class="hint">Из этого отчёта можно взять контрольные итоги выручки за период — для сверки, не как продажи блюд. <button type="button" class="btn mini" data-act="fcGross">Показать сверку выручки</button></p>';
    else o+='<div class="fcgross"><h4 class="h4">Сверка выручки за период'+(im.A.head.from?' '+fcIsoRu(im.A.head.from)+' – '+fcIsoRu(im.A.head.to):'')+'</h4><dl class="kv fckv">'
      +(g.rev!==null?'<div><dt>Выручка</dt><dd>'+money(g.rev)+' ₽</dd></div>':'')+(g.cost!==null?'<div><dt>Себестоимость</dt><dd>'+money(g.cost)+' ₽</dd></div>':'')
      +(g.gp!==null?'<div><dt>Валовая прибыль</dt><dd>'+money(g.gp)+' ₽</dd></div>':'')+(g.mg!==null?'<div><dt>Рентабельность</dt><dd>'+dnum(g.mg,2)+' %</dd></div>':'')
      +(g.rev>0&&g.cost!==null?'<div><dt>Себестоимость к выручке</dt><dd>'+dnum(g.cost/g.rev*100,1)+' %</dd></div>':'')+'</dl><p class="hint">Это контрольные итоги из отчёта: они не загружаются как продажи и не входят в расчёт фудкоста по блюдам. Сравните их с выручкой из отчёта о продажах за тот же период.</p></div>';
  }
  o+='<div class="btns">'+(r.to?'<button class="btn primary" data-act="fcImpAs" data-t="'+r.to+'">Загрузить в слот «'+esc(FC_TYPES[r.to])+'»</button>':'')+'<button class="btn" data-act="fcImpCancel">Закрыть</button></div></section>';
  return o;
}
function fcImpFormHtml(im){
  var A=im.A,o='';
  if(A.grouped){
    var G=A.grouped,okG=G.items-G.grp.length;
    o+='<div class="fcform2"><h4 class="h4">Сводный отчёт «Закупки»: строки прихода из детализации</h4><dl class="kv fckv"><div><dt>Позиций (групп)</dt><dd>'+G.items+'</dd></div><div><dt>Строк детализации</dt><dd>'+G.lines+'</dd></div><div><dt>Итоговых строк групп</dt><dd>'+G.items+' — не загружаются</dd></div><div><dt>Количество по строкам = итогу группы</dt><dd>'+okG+' из '+G.items+'</dd></div></dl>'
      +'<p class="hint">Номенклатура и единица — из шапки группы; дата, склад, поставщик (Партнер), цена и количество — из строк детализации; сумма = цена × количество. Документ помечается как «сводный отчёт» с именем файла и периодом.</p>'
      +(G.grp.length?'<details class="fcsk" open><summary class="w-warn">Расхождения количества по группам ('+G.grp.length+')</summary><ul class="warns">'+G.grp.slice(0,20).map(function(x){return'<li class="w-warn"><b>'+esc(x.nm)+'</b>: в шапке группы '+dnum(x.head,3)+', сумма строк '+dnum(x.sum,3)+'</li>';}).join('')+'</ul></details>':'')+'</div>';
  }
  if(A.retail){
    var RT=A.retail,sl=S.fc.sel,two=Object.keys(RT.days).filter(function(k){return RT.days[k].length>1;}).sort(),gaps=fcRetailGaps(RT,sl.from||RT.from,sl.to||RT.to),gr=fcIsoRanges(gaps);
    o+='<div class="fcform2" id="fcRetail"><h4 class="h4">Отчеты о розничных продажах: строки товаров из документов</h4><dl class="kv fckv"><div><dt>Документов</dt><dd>'+RT.docs+'</dd></div><div><dt>Строк товаров</dt><dd>'+RT.lines+'</dd></div>'
      +'<div><dt>Дней с продажами</dt><dd>'+Object.keys(RT.days).length+'</dd></div>'+(RT.from?'<div><dt>Даты документов</dt><dd>'+fcIsoRu(RT.from)+' – '+fcIsoRu(RT.to)+'</dd></div>':'')
      +'<div><dt>Итоги документов сходятся</dt><dd>'+RT.ok+' из '+RT.docs+'</dd></div></dl>'
      +'<p class="hint">Дата и номер — из заголовка каждого документа; товар, количество и сумма — из его строк. По каждому документу сумма строк сверена с «Итого», число строк — с «Всего наименований».</p>'
      +(two.length?'<p class="hint">Несколько документов за день — продажи складываются: '+esc(two.slice(0,8).map(function(k){return fcIsoRu(k)+' ('+RT.days[k].join(', ')+')';}).join('; '))+(two.length>8?' и ещё '+(two.length-8):'')+'.</p>':'')
      +(gaps.length?'<p class="w-warn" id="fcRetailGaps">В выбранном периоде нет документов за будни: '+gaps.length+' дн. — '+esc(gr.slice(0,12).join(', '))+(gr.length>12?' и ещё '+(gr.length-12):'')+'. Если в эти дни буфет работал, догрузите их отчёты, иначе продажи будут занижены.</p>':'')
      +(RT.bad.length?'<details class="fcsk" open><summary class="w-warn">Итоги не сходятся ('+RT.bad.length+')</summary><ul class="warns">'+RT.bad.slice(0,20).map(function(x){return'<li class="w-warn"><b>'+esc(x.no)+(x.d?' от '+fcIsoRu(x.d):'')+'</b>: '+esc(x.why)+'</li>';}).join('')+'</ul></details>':'')
      +(RT.lost.length?'<details class="fcsk" open><summary class="w-warn">Не распознаны строки товаров ('+RT.lost.length+')</summary><ul class="warns">'+RT.lost.slice(0,20).map(function(x){return'<li class="w-warn">строка '+x.ln+' (документ '+esc(x.no)+'): '+esc(x.nm)+'</li>';}).join('')+'</ul></details>':'')
      +(RT.noDate.length?'<p class="w-warn">Не распознана дата в заголовке документов: '+esc(RT.noDate.join(', '))+'.</p>':'')+'</div>';
  }
  if(A.moves){
    var M=A.moves;
    o+='<div class="fcform2"><h4 class="h4">Ведомость с детализацией по документам</h4><dl class="kv fckv"><div><dt>Позиций</dt><dd>'+M.items+'</dd></div><div><dt>Строк регистраторов</dt><dd>'+M.det+' — свёрнуты до итогов по позициям</dd></div><div><dt>Итоги сходятся</dt><dd>'+M.ok+' из '+M.items+'</dd></div></dl>'
      +'<p class="hint">Строки регистраторов (приобретение, производство, списание…) — детализация итогов позиции: загружаются итоги по номенклатуре, а детализация проверяется на сходимость — сумма прихода и расхода по документам равна итогу позиции, начало + приход − расход = конец.'+(M.cut?' Итоговый блок по единицам измерения в конце файла не загружается.':'')+'</p>'
      +(M.whs.length>1?'<p class="w-warn">В файле несколько складов: '+esc(M.whs.join('; '))+'. Сформируйте ведомость с отбором по складу объекта.</p>':'')
      +(M.bad.length?'<details class="fcsk"><summary class="w-warn">Итоги не сходятся ('+M.bad.length+')</summary><ul class="warns">'+M.bad.slice(0,20).map(function(x){return'<li class="w-warn"><b>'+esc(x.nm)+'</b>: '+esc(x.why)+'</li>';}).join('')+'</ul></details>':'')+'</div>';
  }
  return o;
}
function fcRevDateHtml(im){
  if(im.revOk)return'<p class="hint fcrevd">Дата ревизии: <b>'+fcIsoRu(im.revD)+'</b> (подтверждена). <button type="button" class="btn mini" data-act="fcRevEdit">Изменить</button></p>';
  return'<div class="fcrevd w-warn" role="group" aria-label="Дата ревизии"><p>В файле нет колонки даты: без даты ревизию нельзя отнести к началу или концу периода. '+(im.revD?'Предлагаем дату из '+esc(im.revSrc)+': <b>'+fcIsoRu(im.revD)+'</b>.':'Укажите дату пересчёта.')+'</p>'
    +'<label class="field w160"><span class="lbl">Дата ревизии</span><input type="date" data-act="fcRevD" data-edit value="'+esc(im.revD)+'"></label> <button type="button" class="btn mini primary" data-act="fcRevOk" data-edit'+(im.revD?'':' disabled')+'>Подтвердить дату</button></div>';
}
function fcRecClick(act,b){
  var s=S.fc,im=s.imp;
  switch(act){
    case'fcSkCsv':fcSkipCsv();return true;
    case'fcSelBack':if(im&&im.prevSel){var p=im.prevSel;s.sel.from=p.from;s.sel.to=p.to;if(p.obj){s.sel.obj=p.obj;s.sel.objName=p.objName;}im.prevSel=null;im.whOk=null;fcImpRun();}return true;
    case'fcSelHead':if(im){s.sel.from=im.A.head.from;s.sel.to=im.A.head.to;fcImpRun();}return true;
    case'fcObjHead':if(im){var id=b.getAttribute('data-id');fcObjList().forEach(function(o){if(o.id===id){s.sel.obj=o.id;s.sel.objName=o.name;}});im.whOk=null;fcImpRun();}return true;
    case'fcObjNew':if(im){var n=phObjName(im.A.head.obj),sl=phSlug(n);if(sl){s.sel.objs=(s.sel.objs||[]).concat([n]);s.sel.obj=sl;s.sel.objName=n;im.objNew='';im.whOk=null;fcImpRun();}}return true;
    case'fcImpAs':if(im){fcImpOpen(b.getAttribute('data-t'),im.orig,im.name);}return true;
    case'fcGross':if(im){im.showGross=true;renderAll();}return true;
    case'fcRevOk':if(im&&fcDate(im.revD)){im.revOk=true;var sl=S.fc.sel;if(im.revD<sl.from||im.revD>sl.to){var pv={from:sl.from,to:sl.to,obj:sl.obj,objName:sl.objName};fcRevPeriod(im);im.prevSel=im.prevSel||pv;}fcImpRun();}return true;
    case'fcRevEdit':if(im){im.revOk=false;fcImpRun();}return true;
  }
  return false;
}
function fcRecChange(act,t){
  var im=S.fc.imp;
  if(act==='fcRevD'&&im){im.revD=fcDate(t.value)||'';im.revOk=false;var bt=$('#fcImp [data-act="fcRevOk"]');if(bt)bt.disabled=!im.revD;return true;}
  return false;
}
