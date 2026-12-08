const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const base='mathematics.primary.number-and-algebra.number-and-operations.';
const positions=[
 ['decimals-and-fractions.fractions',282,218,128,46,'focus'],
 ['decimals-and-fractions.decimals',92,150,104,36,'concept'],
 ['decimals-and-fractions.unit-fractions',92,262,118,36,'small'],
 ['decimals-and-fractions.decimal-fraction-conversion',282,364,162,36,'concept'],
 ['decimal-fraction-operations.four-operations-with-fractions',544,126,144,36,'concept'],
 ['decimals-and-fractions.fractions-and-decimals',544,364,126,36,'small'],
 ['decimals-and-fractions',104,458,158,36,'topic']
];
export function heroGraph(model){
 const nodes=positions.map(([suffix,x,y,w,h,kind])=>{const n=model.byKey.get(base+suffix);return n?{...n,x,y,w,h,r:h/2,kind}:null;}).filter(Boolean);
 const ids=new Set(nodes.map(n=>n.id));
 return{nodes,edges:model.edges.filter(e=>ids.has(e.from)&&ids.has(e.to))};
}
function routeHeroEdge(a,b,type){
 const aKey=a.key.slice(base.length),bKey=b.key.slice(base.length);
 if(type==='REFINES'){
  if(aKey==='decimals-and-fractions.decimals')return`M${a.x-a.w/2-3} ${a.y}C14 ${a.y} 14 ${b.y} ${b.x-b.w/2-6} ${b.y}`;
  if(aKey==='decimals-and-fractions.unit-fractions')return`M${a.x} ${a.y+a.h/2+3}C${a.x} 352 ${b.x-12} 372 ${b.x-12} ${b.y-b.h/2-6}`;
  if(aKey==='decimals-and-fractions.fractions')return`M${a.x-28} ${a.y+a.h/2+6}C${a.x-42} 312 ${b.x+32} 352 ${b.x+24} ${b.y-b.h/2-6}`;
  if(aKey==='decimals-and-fractions.decimal-fraction-conversion')return`M${a.x-18} ${a.y+a.h/2+3}C${a.x-18} 458 ${b.x+b.w/2+34} 458 ${b.x+b.w/2+6} ${b.y}`;
  if(aKey==='decimals-and-fractions.fractions-and-decimals')return`M${a.x-a.w/2-3} ${a.y+8}C412 ${a.y+12} 404 472 356 472C282 472 224 472 ${b.x+b.w/2+6} ${b.y+8}`;
 }
 if(aKey==='decimals-and-fractions.fractions'&&bKey==='decimal-fraction-operations.four-operations-with-fractions'){
  return`M${a.x+a.w/2+6} ${a.y-9}C408 ${a.y-9} 404 ${b.y} ${b.x-b.w/2-6} ${b.y}`;
 }
 if(aKey==='decimals-and-fractions.fractions'&&bKey==='decimals-and-fractions.decimal-fraction-conversion'){
  return`M${a.x+8} ${a.y+a.h/2+6}L${b.x+8} ${b.y-b.h/2-6}`;
 }
 if(aKey==='decimals-and-fractions.fractions'&&bKey==='decimals-and-fractions.fractions-and-decimals'){
  return`M${a.x+a.w/2+6} ${a.y+12}C402 ${a.y+12} 418 ${b.y} ${b.x-b.w/2-6} ${b.y}`;
 }
 if(aKey==='decimals-and-fractions.decimals'&&bKey==='decimals-and-fractions.decimal-fraction-conversion'){
  return`M${a.x+a.w/2+3} ${a.y+4}C188 ${a.y+4} 174 ${b.y} ${b.x-b.w/2-6} ${b.y}`;
 }
 const sx=a.x+Math.sign(b.x-a.x||1)*(a.w/2+3),tx=b.x-Math.sign(b.x-a.x||1)*(b.w/2+6),mx=(sx+tx)/2;
 return`M${sx} ${a.y}C${mx} ${a.y} ${mx} ${b.y} ${tx} ${b.y}`;
}
export function renderHero(container,model,resource){
 const graph=heroGraph(model),byId=new Map(graph.nodes.map(n=>[n.id,n]));
 const focus=graph.nodes.find(n=>n.kind==='focus');if(!focus)return;
 const href=n=>'#/concept/'+encodeURIComponent(n.key),entry=resource?.concepts[focus.id];
 const directPre=new Set(graph.edges.filter(e=>e.type==='PREREQUISITE'&&e.to===focus.id).map(e=>e.from));
 const directPost=new Set(graph.edges.filter(e=>e.type==='PREREQUISITE'&&e.from===focus.id).map(e=>e.to));
 const edgeSvg=graph.edges.map(e=>{
  const a=byId.get(e.from),b=byId.get(e.to),topic=e.type==='REFINES';
  return`<path class="hero-edge ${topic?'topic':''}" data-hero-edge="${e.from}:${e.to}:${e.type}" d="${routeHeroEdge(a,b,e.type)}" marker-end="url(#hero-${topic?'topic':'arrow'})"><title>${escape(a.name)} → ${escape(b.name)} · ${topic?'属于主题':'先修关系'}</title></path>`;
 }).join('');
 const nodeSvg=graph.nodes.map(n=>{
  const topic=n.kind==='topic',isFocus=n.kind==='focus',small=n.kind==='small'||topic;
  const fill=isFocus?'#1d1f1b':topic?'#f3f1ea':'#fffefa';
  const stroke=isFocus?'#1d1f1b':topic?'#ddd9ce':'#e2dfd6';
  const dot=isFocus?'#dff48e':topic?'#3f5a8a':directPre.has(n.id)?'#c47c2b':directPost.has(n.id)?'#228260':'#8b8e85';
  const rx=Math.min(isFocus?16:12,n.h/2);
  return`<a href="${href(n)}" class="hero-node ${isFocus?'focus':small?'small':''}" aria-label="探索${escape(n.name)}" data-hero-node="${n.id}"><g transform="translate(${n.x} ${n.y})">${isFocus?`<rect x="${-n.w/2-5}" y="${-n.h/2-5}" width="${n.w+10}" height="${n.h+10}" rx="${rx+4}" class="hero-focus-ring"/>`:''}<rect x="${-n.w/2}" y="${-n.h/2}" width="${n.w}" height="${n.h}" rx="${rx}" class="hero-pill" fill="${fill}" stroke="${stroke}" stroke-width="${isFocus?1.5:1}"/><circle cx="${-n.w/2+15}" cy="0" r="${isFocus?4:3.4}" fill="${dot}"/><text text-anchor="middle" x="7" y="${isFocus?5.5:4.5}" class="${topic?'hero-node-topic-label':''}">${escape(n.name)}</text><title>${escape(n.name)} · ${topic?'主题':'知识点'}</title></g></a>`;
 }).join('');
 const books=[];
 if(entry){
  for(const publisher of ['人民教育出版社','北京师范大学出版社']){
   const matches=entry.teaches.map(t=>({teach:t,chapter:resource.chapters.find(c=>c.chapter_id===t.from)})).filter(x=>x.chapter).map(x=>({...x,book:resource.textbooks.find(b=>b.textbook_id===x.chapter.textbook_id)})).filter(x=>x.book?.publisher===publisher&&x.teach.role==='primary').sort((a,b)=>a.book.grade.localeCompare(b.book.grade)||a.book.volume.localeCompare(b.book.volume)||a.chapter.order-b.chapter.order);
   if(matches[0])books.push(matches[0].book);
  }
 }
 const labels=books.map(b=>`${b.publisher==='人民教育出版社'?'人教版':'北师大版'} · ${b.volume_label}`);
 const key=escape(focus.key),resourceLink=(tab,cls,content)=>`<a href="${href(focus)}" data-key="${key}" data-hero-tab="${tab}" class="hero-resource ${cls}">${content}</a>`;
 const standards=resourceLink('standards','standard',`<rect x="192" y="18" width="224" height="58" rx="10"/><path d="M208 34h13l5 5v19h-18zM212 42h9M212 47h9M212 52h6"/><text class="resource-title" x="239" y="42">课程标准</text><text class="resource-subtitle" x="239" y="61">课程要求${entry?' · '+entry.standards.length+' 条':''}</text>`);
 const textbooks=resourceLink('textbooks','textbooks',`<rect x="436" y="196" width="228" height="102" rx="10"/><path d="M451 213q7-3 14 0v15q-7-3-14 0zM465 213q7-3 14 0v15q-7-3-14 0"/><text class="resource-title" x="490" y="220">教材视图</text><text class="resource-subtitle" x="490" y="237">多版本编排</text>${labels.map((s,i)=>`<text x="452" y="${261+i*19}" font-size="11.5">${escape(s)}</text>`).join('')}`);
 const explanations=resourceLink('keypoints','explanations',`<rect x="418" y="432" width="244" height="54" rx="10"/><path d="M434 449h15v17h-15zM438 454h7M438 459h7"/><text class="resource-title" x="461" y="456">讲解与例题</text><text class="resource-subtitle" x="461" y="473">${entry?entry.keypoints.length+' 条讲解 · '+entry.exercises.length+' 道例题':'知识讲解与例题'}</text>`);
 const markers=[['arrow','#3c9172'],['topic','#7c8fa8'],['resource','#b9956b']].map(([id,color])=>`<marker id="hero-${id}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M1 1.7L8.8 5L1 8.3Q2.8 5 1 1.7Z" fill="${color}"/></marker>`).join('');
 container.innerHTML=`<svg viewBox="0 0 680 546" role="group" aria-label="分数的真实知识关系与关联教学资源"><defs>${markers}</defs>${edgeSvg}<path class="hero-resource-edge" d="M282 76L282 188" marker-end="url(#hero-resource)"/><path class="hero-resource-edge" d="M436 226C404 226 392 218 354 218" marker-end="url(#hero-resource)"/><path class="hero-resource-edge" d="M326 246C384 294 388 458 418 458" marker-end="url(#hero-resource)"/>${nodeSvg}${standards}${textbooks}${explanations}<g class="hero-legend"><path d="M188 530h20" stroke="#3c9172"/><text x="214" y="534">先修关系</text><path d="M292 530h20" stroke="#7c8fa8" stroke-dasharray="3 4"/><text x="318" y="534">主题从属</text><path d="M396 530h20" stroke="#b9956b"/><text x="422" y="534">资源关联</text></g></svg>`;
}
