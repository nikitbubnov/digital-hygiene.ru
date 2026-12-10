'use strict';
// Native text PDF: embedded TrueType, Unicode extraction, logical structure, links and AcroForms.
function parseGuideFont(input){const bytes=input instanceof Uint8Array?input:new Uint8Array(input),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=o=>v.getUint16(o),i16=o=>v.getInt16(o),u32=o=>v.getUint32(o),tables={};for(let i=0;i<u16(4);i++){const o=12+i*16,tag=String.fromCharCode(...bytes.slice(o,o+4));tables[tag]=u32(o+8);}const head=tables.head,hhea=tables.hhea,units=u16(head+18),numMetrics=u16(hhea+34),hmtx=tables.hmtx,cmap=tables.cmap;let sub=0;for(let i=0;i<u16(cmap+2);i++){const o=cmap+4+i*8,at=cmap+u32(o+4);if(u16(at)===12){sub=at;break;}if(u16(at)===4)sub=at;}function glyph(cp){if(!sub)return 0;if(u16(sub)===12){const n=u32(sub+12);let l=0,r=n-1;while(l<=r){const m=(l+r)>>1,o=sub+16+m*12,start=u32(o),end=u32(o+4);if(cp<start)r=m-1;else if(cp>end)l=m+1;else return u32(o+8)+cp-start;}return 0;}const n=u16(sub+6)/2,end=sub+14,start=end+2*n+2,delta=start+2*n,range=delta+2*n;for(let i=0;i<n;i++)if(cp<=u16(end+2*i)){if(cp<u16(start+2*i))return 0;const ro=u16(range+2*i);if(!ro)return (cp+i16(delta+2*i))&65535;const at=range+2*i+ro+2*(cp-u16(start+2*i));const id=u16(at);return id?(id+i16(delta+2*i))&65535:0;}return 0;}const width=cp=>u16(hmtx+Math.min(glyph(cp),numMetrics-1)*4)/units*1000;return {bytes,glyph,width,ascent:i16(hhea+4)/units*1000,descent:i16(hhea+6)/units*1000,bbox:[36,38,40,42].map(o=>i16(head+o)/units*1000)};}
async function createPersonalPDF(answers,actions,progress={},options={}){const P=PDFLib,{PDFName:N,PDFHexString:H,PDFOperator:Op}=P;let fontBytes=options.fontBytes;if(!fontBytes){const res=await fetch('guide-font.ttf');if(!res.ok)throw Error('Font unavailable');fontBytes=new Uint8Array(await res.arrayBuffer());}const metrics=parseGuideFont(fontBytes),doc=await P.PDFDocument.create();doc.setTitle('Цифровая гигиена — личный маршрут');doc.setAuthor('Digital Hygiene');doc.setLanguage?.('ru-RU');doc.catalog.set(N.of('Lang'),H.fromText('ru-RU'));
const fontFile=doc.context.register(doc.context.flateStream(metrics.bytes,{Length1:metrics.bytes.length})),descriptor=doc.context.register(doc.context.obj({Type:'FontDescriptor',FontName:'DGUnicode',Flags:32,FontBBox:metrics.bbox,ItalicAngle:0,Ascent:metrics.ascent,Descent:metrics.descent,CapHeight:metrics.ascent,StemV:80,FontFile2:fontFile}));
const mapping=new Uint8Array(65536*2),widths=[];for(let cp=0;cp<65536;cp++){const gid=metrics.glyph(cp);mapping[cp*2]=gid>>8;mapping[cp*2+1]=gid&255;widths.push(Math.round(metrics.width(cp)));}const mapRef=doc.context.register(doc.context.flateStream(mapping));const cid=doc.context.register(doc.context.obj({Type:'Font',Subtype:'CIDFontType2',BaseFont:'DGUnicode',CIDSystemInfo:{Registry:P.PDFString.of('Adobe'),Ordering:P.PDFString.of('Identity'),Supplement:0},FontDescriptor:descriptor,DW:1000,W:[0,widths],CIDToGIDMap:mapRef}));
const cmap='/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /DGUnicode def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange 1 beginbfrange <0000> <FFFF> <0000> endbfrange endcmap CMapName currentdict /CMap defineresource pop end end';const unicode=doc.context.register(doc.context.flateStream(cmap));const fontRef=doc.context.register(doc.context.obj({Type:'Font',Subtype:'Type0',BaseFont:'DGUnicode',Encoding:'Identity-H',DescendantFonts:[cid],ToUnicode:unicode}));
const structRef=doc.context.nextRef(),parentRef=doc.context.nextRef(),rootKids=doc.context.obj([]),parentNums=doc.context.obj([]);doc.context.assign(structRef,doc.context.obj({Type:'StructTreeRoot',K:rootKids,ParentTree:parentRef,RoleMap:{}}));doc.catalog.set(N.of('StructTreeRoot'),structRef);doc.catalog.set(N.of('MarkInfo'),doc.context.obj({Marked:true}));
const W=595.28,Ht=841.89,M=39,bodyW=W-2*M,ink=P.rgb(.06,.17,.13),muted=P.rgb(.22,.34,.28),mint=P.rgb(.87,.92,.85),dark=P.rgb(.08,.23,.18);let page,y,mcid,parentArray,pageIndex,checkboxes=[];
const safe=s=>String(s??'').replace(/[\u2010-\u2015]/g,'-').replace(/[\u{10000}-\u{10ffff}]/gu,'');const hex=s=>Array.from(safe(s)).map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('');const width=(s,size)=>Array.from(safe(s)).reduce((n,c)=>n+metrics.width(c.charCodeAt(0))*size/1000,0);
function drawLine(text,x,yy,size=10,color=ink,tag='P'){const mc=mcid++,ref=doc.context.register(doc.context.obj({Type:'StructElem',S:tag,P:structRef,Pg:page.ref,K:mc}));rootKids.push(ref);parentArray.push(ref);page.pushOperators(Op.of('BDC',[N.of(tag),doc.context.obj({MCID:mc})]),P.beginText(),P.setFillingColor(color),P.setFontAndSize(N.of('DG'),size),P.setTextMatrix(1,0,0,1,x,yy),P.showText(P.PDFHexString.of(hex(text))),P.endText(),Op.of('EMC'));}
function newPage(label){page=doc.addPage([W,Ht]);pageIndex=doc.getPageCount()-1;page.node.setFontDictionary(N.of('DG'),fontRef);page.node.set(N.of('StructParents'),doc.context.obj(pageIndex));parentArray=doc.context.obj([]);parentNums.push(doc.context.obj(pageIndex));parentNums.push(parentArray);mcid=0;page.drawRectangle({x:0,y:0,width:W,height:Ht,color:P.rgb(1,1,1)});drawLine('DIGITAL HYGIENE',M,Ht-36,10,ink,'H1');drawLine(label,M,Ht-60,8,muted);page.drawLine({start:{x:M,y:Ht-72},end:{x:W-M,y:Ht-72},thickness:.5,color:mint});drawLine('Личный документ · '+new Date().toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'}),M,25,8,muted);drawLine(String(pageIndex+1),W-M-15,25,8,muted);y=Ht-87;}
function wrap(text,size,max){const rows=[];for(const para of safe(text).split('\n')){let row='';for(const word of para.split(' ')){const test=row?row+' '+word:word;if(row&&width(test,size)>max){rows.push(row);row=word;}else row=test;}rows.push(row);}return rows;}
function ensure(h,label='Продолжение инструкции'){if(y-h<54)newPage(label);}
function para(text,{size=9,line=13,color=ink,tag='P',indent=0,after=8}={}){for(const row of wrap(text,size,bodyW-indent)){ensure(line);drawLine(row,M+indent,y,size,color,tag);y-=line;}y-=after;}
function heading(text,level=2){ensure(62);para(text,{size:level===1?23:15,line:level===1?30:21,tag:level===1?'H1':'H2',after:12});}
const status=t=>t.verified?'verified':progress[t.id]?.signature===t.signature?progress[t.id].status:'todo';
const complete=t=>['done','verified'].includes(status(t));
const score=calculateScore(answers), main=actions.filter(t=>!t.advisory), pending=main.filter(t=>!complete(t));
const estimate=timeEstimate(pending,answers);
const arranged=PRIORITIES.flatMap(p=>actions.filter(t=>t.tier===p.id));
const shownIds=options.taskIds?new Set(options.taskIds):null;
const displayed=shownIds?arranged.filter(t=>shownIds.has(t.id)):arranged;
const numbers=new Map(arranged.map((t,i)=>[t.id,i+1]));
function visibleParts(t){
 const parts=t.parts?.length?t.parts:[t], available=parts.filter(p=>!p.verified);
 return available.length?available:parts;
}
const summaries=new Map();
const prepCounts=new Map();
for(const t of displayed)for(const p of visibleParts(t)){
 const g=p.question?instructionFor(p.question,answers):{};
 summaries.set(p,g);
 for(const note of g.prepare||[])prepCounts.set(note,(prepCounts.get(note)||0)+1);
}
const sharedPrep=[...prepCounts].filter(([,n])=>n>=4).map(([v])=>v);
const sharedSet=new Set(sharedPrep);
const white=P.rgb(1,1,1), accent=P.rgb(.14,.43,.32), warm=P.rgb(.50,.19,.16), soft=P.rgb(.95,.97,.94);
const label='Действия по срочности';
const body=(text,opts={})=>para(text,{size:10.25,line:12.5,after:3,...opts});
function uri(text,url){
 if(typeof url!=='string'||!/^https?:\/\//i.test(url))return;
 ensure(14,label);const size=9;
 drawLine(text,M+12,y,size,accent);
 page.node.addAnnot(doc.context.register(doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[M+12,y-3,M+12+width(text,size),y+size+2],Border:[0,0,0],A:{S:'URI',URI:P.PDFString.of(url)}})));
 y-=12;
}
function item(text,prefix=''){
 if(!text)return;
 const rows=wrap(prefix+text,10.25,bodyW-12);
 ensure(rows.length*12.5+2,label);
 body(prefix+text,{indent:12,after:2});
}
function section(tier){
 ensure(100,label); page.drawRectangle({x:M,y:y-29,width:bodyW,height:29,color:tier.id===0?warm:dark});
 drawLine(tier.title,M+11,y-19,13,white,'H2'); y-=46;
}
function titleFor(t,n){
 const title=wrap(n+'. '+deviceCopy(t.title),14,bodyW-32);
 ensure(title.length*19+48,label);
 page.drawLine({start:{x:M,y:y+15},end:{x:W-M,y:y+15},thickness:.6,color:mint});
 checkboxes.push({page,id:t.id,title:t.title,x:M+1,y:y-2,checked:complete(t)});
 for(const row of title){drawLine(row,M+23,y,14,ink,'H3');y-=19;}
 const state=complete(t)?'Выполнено':status(t)==='blocked'?'Есть затруднение':status(t)==='deferred'?'Отложено':'К выполнению';
 body([deviceCopy(t.target?.title||''),state,t.advisory?'Дополнительная проверка':null,!complete(t)?flowTime(t.min,t.max):null].filter(Boolean).join(' · '),{size:9,line:13,color:muted,indent:23,after:5});
}
function instruction(t){
 const shown=visibleParts(t);
 if(t.requires?.length){
  const before=t.requires.filter(id=>numbers.has(id)&&!complete(arranged[numbers.get(id)-1])).map(id=>String(numbers.get(id)));
  if(before.length)body('Сначала выполните шаги: '+before.join(', ')+'.',{color:warm,indent:12});
 }
 for(const part of shown){
  if(shown.length>1){
   const lines=wrap(part.title,12,bodyW-12);
   ensure(lines.length*16+25,label);
   body(deviceCopy(part.title),{size:12,line:16,tag:'H4',indent:12});
  }
  const steps=part.steps||[];
  const seen=new Set(steps.map(s=>s.trim()));
  steps.forEach((s,i)=>item(s,(i+1)+') '));
  if(part.check)item('Что должно получиться: '+part.check);
  const g=summaries.get(part)||{};
  const notes=[];
  function note(s){if(typeof s==='string'&&s.trim()&&!seen.has(s.trim())){seen.add(s.trim());notes.push(s);}}
  (g.prepare||[]).filter(s=>!sharedSet.has(s)).forEach(note);
  (g.inspectSteps?.length?g.inspectSteps:[g.inspect]).forEach(note);
  (g.inspectChecklist||[]).forEach(note);
  (g.inspectBlocks||[]).forEach(b=>note([b.title,b.text].filter(Boolean).join(': ')));
  if(notes.length){
   ensure(33,label);body('Где искать и что подготовить',{size:10,line:14,color:accent,indent:12});
   notes.forEach(s=>item(s,'• '));
  }
  if(g.inspectUrl)uri(g.inspectLinkLabel||'Страница проверки (нужен интернет)',g.inspectUrl);
  const guideUrl=g.url||part.url;
  if(guideUrl&&guideUrl!==g.inspectUrl)uri('Официальная справка (нужен интернет)',guideUrl);
  y-=5;
 }
 if(status(t)==='blocked'&&!complete(t)){const why=t.alternatives?.[progress[t.id]?.reason]||t.alternatives?.menu;if(why)item('Если не получается: '+why);}
 y-=7;
}
newPage('Персональная дорожная карта');y-=14;heading('Ваш план цифровой защиты',1);
if(options.volume)body('Часть '+options.volume.index+' из '+options.volume.total+' · шаги '+numbers.get(displayed[0]?.id)+'–'+numbers.get(displayed.at(-1)?.id),{size:11,line:15,color:muted});
if(options.sample)body('Пример маршрута · демонстрационный профиль',{size:10,line:14,color:muted});
ensure(65);
page.drawRectangle({x:M,y:y-52,width:bodyW,height:52,color:soft});
drawLine('Индекс выполнения мер безопасности: '+score.score+'/100',M+12,y-21,13,ink,'H2');
drawLine('Проверено настроек: '+score.coverage+'%  ·  Основных шагов выполнено: '+(main.length-pending.length)+' из '+main.length,M+12,y-40,10,muted);
y-=64;
body('Начните с ближайшего приоритета. Инструкции и признаки результата сохранены в PDF. Для некоторых настроек потребуется интернет; открывать сайт диагностики не нужно.');
body('Отметки в PDF не меняют прогресс на сайте.',{size:10,line:13,color:muted,after:9});
if(pending.length)body('Оценка активной работы: '+flowTime(estimate.min,estimate.max)+'.',{size:10,line:14,color:muted,after:10});
if(score.contradictions?.length){for(const c of score.contradictions)body(c.text,{color:warm});}
if(sharedPrep.length){
 body('Перед началом',{size:11,line:14,tag:'H2'});
 for(const s of sharedPrep)item(s,'• ');
 y-=5;
}
if(!actions.length)body('В этом маршруте нет задач.');
for(const tier of PRIORITIES){
 const items=displayed.filter(t=>t.tier===tier.id);
 if(!items.length)continue;
 section(tier);
 for(const t of items){titleFor(t,numbers.get(t.id));instruction(t);}
}
for(const b of checkboxes){const cb=doc.getForm().createCheckBox('step_'+b.id.replace(/[^A-Za-z0-9_-]/g,'_'));cb.acroField.dict.set(N.of('TU'),H.fromText(b.title));cb.addToPage(b.page,{x:b.x,y:b.y,width:13,height:13,borderWidth:1});if(b.checked)cb.check();else cb.uncheck();}
doc.context.assign(parentRef,doc.context.obj({Nums:parentNums}));const bytes=await doc.save();return options.withPageCount?{bytes,pages:doc.getPageCount()}:bytes;}
async function createPersonalPDFParts(answers,actions,progress={},options={}){
 const maxPages=40;
 const all=PRIORITIES.flatMap(p=>actions.filter(t=>t.tier===p.id));
 const first=await createPersonalPDF(answers,actions,progress,{...options,withPageCount:true});
 if(first.pages<=maxPages)return [first];
 const chunks=Array.from({length:Math.ceil(all.length/20)},(_,i)=>all.slice(i*20,i*20+20));
 while(true){
  const outputs=[];
  let split=-1;
  for(let i=0;i<chunks.length;i++){
   const file=await createPersonalPDF(answers,actions,progress,{...options,withPageCount:true,taskIds:chunks[i].map(t=>t.id),volume:{index:i+1,total:chunks.length}});
   if(file.pages>maxPages&&chunks[i].length>1){split=i;break;}
   outputs.push(file);
  }
  if(split<0)return outputs;
  const group=chunks[split],mid=Math.ceil(group.length/2);
  chunks.splice(split,1,group.slice(0,mid),group.slice(mid));
 }
}
async function downloadPDF(){
 try{
  const files=await createPersonalPDFParts(STATE.answers,plan(),STATE.progress,{baseline:STATE.baseline});
  const urls=files.map(f=>URL.createObjectURL(new Blob([f.bytes],{type:'application/pdf'})));
  const links=urls.map((url,i)=>'<p><a class="primary" href="'+url+'" download="Digital_Hygiene_Personal_Route'+(urls.length>1?'_Part_'+(i+1):'')+'.pdf" target="_blank" rel="noopener">'+(urls.length>1?'Сохранить часть '+(i+1)+' из '+urls.length:'Сохранить PDF')+'</a></p>').join('');
  modal('<h2>Ваш PDF готов</h2><p>В PDF есть все задачи вашего плана, инструкции по шагам и способы проверить результат. Сам PDF можно читать без интернета.</p>'+(urls.length>1?'<p>Большой маршрут разбит на части. Сохраните все файлы, чтобы иметь под рукой полный план.</p>':'')+'<p>На iPhone откройте документ → «Поделиться» → «Сохранить в Файлы».</p>'+links);
  setTimeout(()=>urls.forEach(url=>URL.revokeObjectURL(url)),600000);
 }catch(error){modal('<h2>Не удалось собрать PDF</h2><p>Ответы остаются в текущей вкладке. Попробуйте ещё раз или сохраните файл маршрута, чтобы продолжить позже.</p><button class="secondary" data-export-route>Сохранить файл маршрута</button>');}
}
