import {findNodes,degree,SUBJECTS,STAGES} from './model.mjs';
import {SUBJECT_PALETTES,DEFAULT_PALETTE,resolveCover,renderBookFallback} from './covers.mjs';
import {publisherLabel,volumeLabel,sourceUrl} from './textbook-views.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>Number(n??0).toLocaleString('en-US');

const STAGE_ORDER=['primary','junior','senior','university'];
const STAGE_SHORT={primary:'小',junior:'初',senior:'高',university:'大'};
const STAGE_EN={primary:'Primary',junior:'Junior',senior:'Senior',university:'University'};

const GROUPS=[
  {id:'stem',label:'数理科学',color:'#23518c',tint:'#eef4fb',line:'#cddced',subjects:['mathematics','physics','chemistry','biology','science']},
  {id:'lang',label:'语言文学',color:'#a8473a',tint:'#faf0ee',line:'#e9cdc7',subjects:['chinese','english','japanese','russian']},
  {id:'humanities',label:'人文社会',color:'#9a6220',tint:'#fbf4e7',line:'#e8d5b5',subjects:['politics','history','geography']},
  {id:'tech',label:'信息与技术',color:'#1c6b66',tint:'#e9f5f4',line:'#bee0dd',subjects:['information-technology','general-technology']},
  {id:'arts',label:'艺术体育',color:'#774574',tint:'#f7eff6',line:'#dfcadd',subjects:['music','fine-arts','arts','physical-education']}
];
const ALL_SUBJECT_ORDER=GROUPS.flatMap(g=>g.subjects);
const GROUP_BY_SUBJECT=new Map(GROUPS.flatMap(g=>g.subjects.map(s=>[s,g.id])));
const GROUP_BY_ID=new Map(GROUPS.map(g=>[g.id,g]));

function paletteOf(subject){return SUBJECT_PALETTES[subject]??DEFAULT_PALETTE;}
function groupOf(subject){return GROUP_BY_ID.get(GROUP_BY_SUBJECT.get(subject)??'stem')??GROUPS[0];}

/**
 * Strictly fit pill labels inside a tile's physical dimensions (in STAGE units, ~7px/unit)
 * so NO pill ever clips halfway off the bottom edge.
 */
function fitPills(items,physW,physH,headerUnits=5.4,fontPx=10.5,rowPx=24,nameOf=x=>x.name){
  const availPxW=Math.max(0,physW*6.0-16);
  const availPxH=Math.max(0,(physH-headerUnits)*5.9-8);
  const maxRows=Math.floor(availPxH/rowPx);
  if(maxRows<1||availPxW<66)return[];
  const picked=[];
  let row=1,curX=0;
  for(const it of items){
    const label=String(nameOf(it)??'');
    const cjk=(label.match(/[\u3400-\u9fff]/g)||[]).length;
    const estW=Math.min(availPxW,Math.ceil(cjk*fontPx+(label.length-cjk)*fontPx*0.64+18));
    if(curX>0&&curX+estW+4>availPxW){
      row++;
      curX=0;
      if(row>maxRows)break;
    }
    picked.push(it);
    curX+=estW+4;
  }
  return picked;
}

/**
 * Bruls-Huizing-van Wijk Squarified Treemap layout.
 * Takes items with positive `.weight` and container rect {x,y,w,h},
 * returns array of `{...item, rect:{x,y,w,h}}` with balanced aspect ratios.
 */
function squarify(rawItems,box){
  const items=rawItems.filter(it=>it.weight>0).slice().sort((a,b)=>b.weight-a.weight);
  if(!items.length||box.w<=0||box.h<=0)return[];
  const total=items.reduce((s,x)=>s+x.weight,0);
  const scale=(box.w*box.h)/total;
  const scaled=items.map(it=>({...it,_area:it.weight*scale}));
  const out=[];
  let x=box.x,y=box.y,w=box.w,h=box.h;

  const worst=(row,side)=>{
    if(!row.length||side<=0)return Infinity;
    const sum=row.reduce((s,it)=>s+it._area,0);
    let maxA=0,minA=Infinity;
    for(const it of row){if(it._area>maxA)maxA=it._area;if(it._area<minA)minA=it._area;}
    const s2=side*side,sum2=sum*sum;
    return Math.max((s2*maxA)/sum2,sum2/(s2*minA));
  };

  let idx=0;
  while(idx<scaled.length){
    const horiz=w>=h;
    const side=horiz?h:w;
    const row=[scaled[idx++]];
    while(idx<scaled.length){
      const next=scaled[idx];
      if(worst([...row,next],side)<=worst(row,side)){
        row.push(next);
        idx++;
      }else break;
    }
    const rowSum=row.reduce((s,it)=>s+it._area,0);
    const thick=side>0?rowSum/side:0;
    let cursor=horiz?y:x;
    for(const it of row){
      const len=thick>0?it._area/thick:0;
      const rect=horiz?{x,y:cursor,w:thick,h:len}:{x:cursor,y,w:len,h:thick};
      out.push({...it,rect});
      cursor+=len;
    }
    if(horiz){x+=thick;w=Math.max(0,w-thick);}
    else{y+=thick;h=Math.max(0,h-thick);}
  }
  return out;
}

/**
 * Aspect-ratio-aware squarify returning percentage rects (0..100).
 * Passing physical container aspect prevents tall boxes from slicing into skinny vertical slivers.
 */
function squarifyPct(items,aspectW=163,aspectH=100){
  const w=Math.max(1,aspectW),h=Math.max(1,aspectH);
  return squarify(items,{x:0,y:0,w,h}).map(it=>({
    ...it,
    rect:{
      x:(it.rect.x/w)*100,
      y:(it.rect.y/h)*100,
      w:(it.rect.w/w)*100,
      h:(it.rect.h/h)*100
    }
  }));
}

function buildHierarchyIndex(model,manifest){
  const scopeMap=new Map((manifest.scopes??[]).map(sc=>[`${sc.subject}/${sc.stage}`,sc]));
  const nodesByScope=new Map();
  const kpCountByKey=new Map(); // topic/node key -> total descendant knowledge_point count
  const stageTotals={primary:0,junior:0,senior:0,university:0};
  const crossScopeEdges=new Map();

  for(const n of model.nodes){
    const k=`${n.subject}/${n.stage}`;
    if(!nodesByScope.has(k))nodesByScope.set(k,[]);
    nodesByScope.get(k).push(n);
    if(n.node_kind!=='topic'&&stageTotals[n.stage]!==undefined)stageTotals[n.stage]++;
  }
  for(const e of model.edges){
    if(e.type!=='PREREQUISITE')continue;
    const a=model.nodes[e.from],b=model.nodes[e.to];
    if(!a||!b)continue;
    const ka=`${a.subject}/${a.stage}`,kb=`${b.subject}/${b.stage}`;
    if(ka!==kb)crossScopeEdges.set(`${ka}->${kb}`,(crossScopeEdges.get(`${ka}->${kb}`)??0)+1);
  }

  // Recursive memoized descendant KP count inside same scope
  const childrenInScope=new Map();
  const scopeRoots=new Map();
  for(const [sc,list]of nodesByScope){
    const keySet=new Set(list.map(n=>n.key));
    const roots=[];
    for(const n of list){
      const p=model.graph.parent.get(n.key);
      if(p&&keySet.has(p)){
        if(!childrenInScope.has(p))childrenInScope.set(p,[]);
        childrenInScope.get(p).push(n);
      }else roots.push(n);
    }
    scopeRoots.set(sc,roots);
  }

  function countKps(key,seen=new Set()){
    if(kpCountByKey.has(key))return kpCountByKey.get(key);
    if(seen.has(key))return 0;
    seen.add(key);
    const n=model.byKey.get(key);
    if(!n)return 0;
    const ch=childrenInScope.get(key)??[];
    let total=n.node_kind==='topic'?0:1;
    for(const c of ch)total+=countKps(c.key,seen);
    kpCountByKey.set(key,total);
    return total;
  }
  for(const n of model.nodes)countKps(n.key);

  // Sort every children list by KP count descending (topics first, then hub concepts)
  for(const [,list]of childrenInScope){
    list.sort((a,b)=>
      Number(b.node_kind==='topic')-Number(a.node_kind==='topic')||
      (kpCountByKey.get(b.key)??0)-(kpCountByKey.get(a.key)??0)||
      degree(model,b.key)-degree(model,a.key)||
      a.name.localeCompare(b.name,'zh')
    );
  }
  for(const [,roots]of scopeRoots){
    roots.sort((a,b)=>
      Number(b.node_kind==='topic')-Number(a.node_kind==='topic')||
      (kpCountByKey.get(b.key)??0)-(kpCountByKey.get(a.key)??0)||
      a.name.localeCompare(b.name,'zh')
    );
  }

  function getDisplayRoots(subject,stage){
    const sc=`${subject}/${stage}`;
    let roots=scopeRoots.get(sc)??[];
    // Unwrap single redundant root wrapper topic if it has >=2 child topics
    if(roots.length===1&&roots[0].node_kind==='topic'){
      const kids=childrenInScope.get(roots[0].key)??[];
      if(kids.filter(k=>k.node_kind==='topic').length>=2)roots=kids;
    }
    return roots;
  }

  function collectLeafKps(key,out=[],seen=new Set()){
    if(seen.has(key))return out;
    seen.add(key);
    const n=model.byKey.get(key);
    if(!n)return out;
    if(n.node_kind!=='topic')out.push(n);
    for(const c of childrenInScope.get(key)??[])collectLeafKps(c.key,out,seen);
    return out;
  }

  const subjects=ALL_SUBJECT_ORDER.map(subject=>{
    const stages=STAGE_ORDER.map(stage=>{
      const sc=`${subject}/${stage}`;
      const list=nodesByScope.get(sc)??[];
      const kps=list.filter(n=>n.node_kind!=='topic');
      if(!kps.length)return null;
      const meta=scopeMap.get(sc);
      const roots=getDisplayRoots(subject,stage);
      return{
        subject,stage,scope:sc,
        concepts:kps.length,
        topics:list.length-kps.length,
        prerequisites:meta?.prerequisites??0,
        textbooks:meta?.textbooks??0,
        keypoints:meta?.keypoints??0,
        exercises:meta?.exercises??0,
        topTopics:roots.filter(r=>r.node_kind==='topic').slice(0,5).map(r=>({key:r.key,name:r.name,cnt:kpCountByKey.get(r.key)??0}))
      };
    }).filter(Boolean);
    if(!stages.length)return null;
    return{
      subject,
      label:SUBJECTS[subject]??subject,
      group:GROUP_BY_SUBJECT.get(subject)??'stem',
      palette:paletteOf(subject),
      stages,
      concepts:stages.reduce((s,x)=>s+x.concepts,0),
      prerequisites:stages.reduce((s,x)=>s+x.prerequisites,0),
      textbooks:stages.reduce((s,x)=>s+x.textbooks,0)
    };
  }).filter(Boolean);

  const subjectById=new Map(subjects.map(s=>[s.subject,s]));
  const groups=GROUPS.map(g=>{
    const subs=g.subjects.map(id=>subjectById.get(id)).filter(Boolean);
    return{...g,subjects:subs,concepts:subs.reduce((s,x)=>s+x.concepts,0)};
  });

  return{
    groups,subjects,subjectById,stageTotals,crossScopeEdges,
    nodesByScope,childrenInScope,scopeRoots,kpCountByKey,
    getDisplayRoots,collectLeafKps,
    totalConcepts:subjects.reduce((s,x)=>s+x.concepts,0)
  };
}

function buildMacroTreemapHtml(idx){
  const STAGE_W=163,STAGE_H=100;
  const groupBoxes=squarifyPct(idx.groups.map(g=>({...g,weight:g.concepts})),STAGE_W,STAGE_H);

  const html=groupBoxes.map(gb=>{
    const gr=gb.rect;
    const gPhysW=STAGE_W*gr.w/100;
    const gPhysH=Math.max(6,STAGE_H*gr.h/100-4.4);
    const pct=(gb.concepts/Math.max(1,idx.totalConcepts)*100).toFixed(1);
    const exp=gb.subjects.length<=2?0.76:0.86;
    const subjBoxes=squarifyPct(gb.subjects.map(s=>({...s,weight:Math.pow(s.concepts,exp)})),gPhysW,gPhysH);
    const subjHtml=subjBoxes.map(sb=>{
      const sr=sb.rect;
      const p=sb.palette;
      const sPhysW=gPhysW*sr.w/100;
      const sPhysH=Math.max(3,gPhysH*sr.h/100-3.8);
      if(sPhysW*sPhysH<150||sPhysH<5.8){
        const stSummary=sb.stages.map(st=>STAGE_SHORT[st.stage]).join('/');
        return`<div class="tm-subject" style="left:${sr.x.toFixed(2)}%;top:${sr.y.toFixed(2)}%;width:${sr.w.toFixed(2)}%;height:${sr.h.toFixed(2)}%;--tm-bg:${gb.color};--tm-c:${p.c}">
          <button type="button" class="tm-subj-card is-leaf" data-open-subject="${esc(sb.subject)}" title="进入「${esc(sb.label)}」（${num(sb.concepts)} 知识点 · ${sb.stages.map(s=>STAGES[s.stage]).join('/')}）">
            <span class="tm-subj-name"><i style="background:${gb.color}"></i><b>${esc(sb.label)}</b></span>
            <span class="tm-leaf-meta"><em>${num(sb.concepts)}</em><small>${stSummary}</small></span>
          </button>
        </div>`;
      }
      const showStages=sPhysW>=17&&sPhysH>=10.5;
      const stageBoxes=showStages?squarifyPct(sb.stages.map(st=>({...st,weight:Math.pow(st.concepts,0.86)})),sPhysW,sPhysH):[];
      const innerHtml=showStages?`<div class="tm-stages">${stageBoxes.map(stb=>{
        const str=stb.rect;
        const stPhysW=sPhysW*str.w/100;
        const stPhysH=sPhysH*str.h/100;
        const topics=stb.topTopics??[];
        const isLarge=stPhysW>=24&&stPhysH>=16;
        const fitted=stPhysW>=14.5&&stPhysH>=11.5?fitPills(topics,stPhysW,stPhysH,5.2,10.5,24):[];
        let extraHtml='';
        if(fitted.length){
          extraHtml=`<div class="tm-st-pills">${fitted.map(t=>`<button type="button" class="tm-st-pill" data-open-topic="${esc(t.key)}" title="${esc(t.name)}（${num(t.cnt)} 知识点）">${esc(t.name)}</button>`).join('')}</div>`;
        }else if(stPhysW>=17&&stPhysH>=8.8&&topics.length){
          extraHtml=`<span class="tm-st-topics">${esc(topics.slice(0,2).map(t=>t.name).join(' · '))}</span>`;
        }
        const isNarrow=stPhysW<10.5;
        return`<div class="tm-stage-wrap" style="left:${str.x.toFixed(2)}%;top:${str.y.toFixed(2)}%;width:${str.w.toFixed(2)}%;height:${str.h.toFixed(2)}%">
          <div class="tm-stage${isNarrow?' is-narrow':''}${isLarge?' is-large':''}" role="button" tabindex="0" data-open-subject="${esc(sb.subject)}" data-open-stage="${esc(stb.stage)}" title="${esc(sb.label)} · ${esc(STAGES[stb.stage])}（${num(stb.concepts)} 知识点）">
            <span class="tm-st-head"><b>${esc(STAGES[stb.stage])}</b><em>${num(stb.concepts)}</em></span>
            ${extraHtml}
          </div>
        </div>`;
      }).join('')}</div>`:`<div class="tm-compact-stages">${sb.stages.map(st=>`<button type="button" class="tm-mini-st" data-open-subject="${esc(sb.subject)}" data-open-stage="${esc(st.stage)}" title="${esc(sb.label)} · ${esc(STAGES[st.stage])}（${num(st.concepts)} 知识点）">${STAGE_SHORT[st.stage]}<em>${num(st.concepts)}</em></button>`).join('')}</div>`;

      const compactHead=sPhysW<13.5;
      return`<div class="tm-subject" style="left:${sr.x.toFixed(2)}%;top:${sr.y.toFixed(2)}%;width:${sr.w.toFixed(2)}%;height:${sr.h.toFixed(2)}%;--tm-bg:${gb.color};--tm-c:${p.c}">
        <div class="tm-subj-card">
          <button type="button" class="tm-subj-head${compactHead?' is-compact':''}" data-open-subject="${esc(sb.subject)}" title="进入「${esc(sb.label)}」学科全景（${num(sb.concepts)} 知识点）">
            <span class="tm-subj-name">${compactHead?'':`<i style="background:${gb.color}"></i>`}<b>${esc(sb.label)}</b></span>
            ${sPhysW>=17?`<span class="tm-subj-cnt">${num(sb.concepts)}</span>`:''}
          </button>
          ${innerHtml}
        </div>
      </div>`;
    }).join('');

    return`<section class="tm-group" style="left:${gr.x.toFixed(2)}%;top:${gr.y.toFixed(2)}%;width:${gr.w.toFixed(2)}%;height:${gr.h.toFixed(2)}%;--grp-color:${gb.color};--grp-tint:${gb.tint};--grp-line:${gb.line}">
      <div class="tm-group-card">
        <header class="tm-group-head">
          <strong><i class="tm-grp-dot" style="background:${gb.color}"></i>${esc(gb.label)}</strong>
          <span>${gb.subjects.length} 科 · ${num(gb.concepts)} (${pct}%)</span>
        </header>
        <div class="tm-group-body">${subjHtml}</div>
      </div>
    </section>`;
  }).join('');

  return`<div class="tm-canvas macro">${html}</div>`;
}

function buildConstellationSvg(idx){
  const W=1180;
  const colX={primary:372,junior:622,senior:872,university:1092};
  const headerH=64,rowStep=29.5,bandPad=6,bandGap=7,footerH=28;
  const rowY=new Map();
  const groupBands=[];
  let curY=headerH;
  for(const g of idx.groups){
    if(!g.subjects.length)continue;
    const top=curY;
    curY+=bandPad;
    for(const s of g.subjects){
      rowY.set(s.subject,curY+rowStep/2);
      curY+=rowStep;
    }
    curY+=bandPad;
    groupBands.push({group:g,top,bottom:curY,mid:(top+curY)/2});
    curY+=bandGap;
  }
  const gridBottom=curY-bandGap;
  const H=Math.round(gridBottom+footerH);
  const nodePos=new Map();
  const maxC=Math.max(1,...idx.subjects.flatMap(s=>s.stages.map(x=>x.concepts)));
  for(const s of idx.subjects){
    const y=rowY.get(s.subject);
    const col=groupOf(s.subject).color;
    for(const st of s.stages){
      const r=Number((9.2+Math.sqrt(st.concepts/maxC)*4.8).toFixed(1));
      nodePos.set(st.scope,{...st,x:colX[st.stage],y,r,color:col});
    }
  }

  const bands=groupBands.map(b=>{
    const h=b.bottom-b.top;
    return`<g class="const-band">
      <rect x="14" y="${b.top.toFixed(1)}" width="${W-28}" height="${h.toFixed(1)}" rx="10" fill="${b.group.tint}" fill-opacity="0.68" stroke="${b.group.line}" stroke-width="0.9"/>
      <rect x="14" y="${(b.top+9).toFixed(1)}" width="3.5" height="${Math.max(12,h-18).toFixed(1)}" rx="1.75" fill="${b.group.color}"/>
      <text x="27" y="${(b.mid+4).toFixed(1)}" class="const-group-lbl" fill="${b.group.color}">${esc(b.group.label)}</text>
    </g>`;
  }).join('');

  const guides=STAGE_ORDER.map(st=>{
    const x=colX[st];
    return`<g>
      <line x1="${x}" y1="${headerH-6}" x2="${x}" y2="${gridBottom}" stroke="#dcd8cb" stroke-width="1" stroke-dasharray="3 4"/>
      <text x="${x}" y="26" text-anchor="middle" class="const-stage-zh">${STAGES[st]}</text>
      <text x="${x}" y="44" text-anchor="middle" class="const-stage-meta">${STAGE_EN[st]} · ${num(idx.stageTotals[st])}</text>
    </g>`;
  }).join('');

  const rails=idx.subjects.map(s=>{
    const y=rowY.get(s.subject),xs=s.stages.map(st=>colX[st.stage]);
    const minX=Math.min(...xs),maxX=Math.max(...xs);
    const col=groupOf(s.subject).color;
    return`<g class="const-row" data-subj="${esc(s.subject)}">
      <line x1="274" y1="${y.toFixed(1)}" x2="${W-34}" y2="${y.toFixed(1)}" stroke="rgba(29,31,27,0.06)"/>
      ${xs.length>1?`<line x1="${minX}" y1="${y.toFixed(1)}" x2="${maxX}" y2="${y.toFixed(1)}" stroke="${col}" stroke-width="2" stroke-opacity="0.24"/>`:''}
      <g class="const-row-label" data-open-subject="${esc(s.subject)}" role="button" tabindex="0">
        <rect x="104" y="${(y-12).toFixed(1)}" width="166" height="24" rx="6" fill="transparent"/>
        <circle cx="115" cy="${y.toFixed(1)}" r="3.4" fill="${col}"/>
        <text x="126" y="${(y+4.2).toFixed(1)}" class="const-subj-name">${esc(s.label)}</text>
        <text x="262" y="${(y+4).toFixed(1)}" text-anchor="end" class="const-subj-total">${num(s.concepts)}</text>
      </g>
    </g>`;
  }).join('');

  const arcs=[];
  for(const [edgeKey,cnt]of idx.crossScopeEdges.entries()){
    const [fk,tk]=edgeKey.split('->');
    const a=nodePos.get(fk),b=nodePos.get(tk);
    if(!a||!b)continue;
    const same=a.subject===b.subject;
    const sw=Math.min(4.2,1.1+Math.log2(cnt+1)*0.72);
    const d=same
      ?`M${(a.x+a.r).toFixed(1)} ${a.y.toFixed(1)} Q${((a.x+b.x)/2).toFixed(1)} ${(a.y-Math.min(20,10+Math.abs(b.x-a.x)*0.032)).toFixed(1)} ${(b.x-b.r-1.5).toFixed(1)} ${b.y.toFixed(1)}`
      :`M${(a.x+a.r).toFixed(1)} ${a.y.toFixed(1)} C${(a.x+(b.x-a.x)*0.44).toFixed(1)} ${a.y.toFixed(1)} ${(b.x-(b.x-a.x)*0.44).toFixed(1)} ${b.y.toFixed(1)} ${(b.x-b.r-1.5).toFixed(1)} ${b.y.toFixed(1)}`;
    arcs.push(`<path class="const-arc" data-from-subj="${esc(a.subject)}" data-to-subj="${esc(b.subject)}" d="${d}" fill="none" stroke="${a.color}" stroke-width="${sw.toFixed(1)}" stroke-opacity="${same?'0.48':'0.15'}"/>`);
  }

  const bubbles=[...nodePos.values()].map(n=>{
    const haloR=Math.min(n.r+4.2,n.r+1.8+Math.log2((n.prerequisites||1)+1)*0.36);
    return`<g class="const-node" data-subj="${esc(n.subject)}" data-scope="${esc(n.scope)}" data-open-subject="${esc(n.subject)}" data-open-stage="${esc(n.stage)}" role="button" tabindex="0">
      <circle cx="${n.x}" cy="${n.y.toFixed(1)}" r="${haloR.toFixed(1)}" fill="${n.color}" fill-opacity="0.14" class="const-halo"/>
      <circle cx="${n.x}" cy="${n.y.toFixed(1)}" r="${n.r}" fill="${n.color}" stroke="#fffefa" stroke-width="1.8" class="const-core"/>
      <text x="${n.x}" y="${(n.y+3.6).toFixed(1)}" text-anchor="middle" class="const-count" font-size="${n.r>=13?10.8:n.r>=11.5?10:9.4}">${n.concepts}</text>
    </g>`;
  }).join('');

  const legend=`<text x="${W/2}" y="${(H-8).toFixed(1)}" text-anchor="middle" class="const-legend">圆圈面积 = 学段知识点规模 · 外圈光晕 = 先修关联密度 · 连线 = 真实跨学段/跨学科先修链 · 悬停高亮单学科成长脉络，点击下钻</text>`;
  return`<div class="ov-const-wrap"><svg class="constellation-svg" viewBox="0 0 ${W} ${H}">${bands}${guides}${rails}${arcs.join('')}${bubbles}${legend}</svg><div id="ov-const-tip" class="ov-const-tip" hidden></div></div>`;
}

/**
 * Nested Subject Multi-Stage Treemap (L1: Subject -> Stages -> Level-1 Topics -> Hub preview)
 */
function buildSubjectTreemapHtml(idx,model,subject){
  const sObj=idx.subjectById.get(subject);
  if(!sObj)return'';
  const grp=groupOf(subject);
  const STAGE_W=163,STAGE_H=100;
  const stageBoxes=squarifyPct(sObj.stages.map(st=>({...st,weight:Math.pow(st.concepts,0.85)})),STAGE_W,STAGE_H);
  const html=stageBoxes.map(stb=>{
    const sr=stb.rect;
    const sPhysW=STAGE_W*sr.w/100;
    const sPhysH=Math.max(8,STAGE_H*sr.h/100-4.6);
    const roots=idx.getDisplayRoots(subject,stb.stage);
    const maxTiles=14;
    const shownRoots=roots.length>maxTiles?roots.slice(0,maxTiles-1):roots;
    const overflowRoots=roots.length>maxTiles?roots.slice(maxTiles-1):[];
    const tileItems=shownRoots.map(r=>({node:r,weight:Math.pow(Math.max(1,idx.kpCountByKey.get(r.key)??1),0.78)}));
    if(overflowRoots.length){
      const restKps=overflowRoots.reduce((s,r)=>s+(idx.kpCountByKey.get(r.key)??1),0);
      const minW=Math.min(...tileItems.map(t=>t.weight));
      tileItems.push({node:{key:`__more:${subject}:${stb.stage}`,name:`其余 ${overflowRoots.length} 主题`,node_kind:'more',_cnt:restKps,_items:overflowRoots},weight:Math.max(4,minW*0.92)});
    }
    const topicBoxes=squarifyPct(tileItems,sPhysW,sPhysH);
    const inner=topicBoxes.map(tb=>{
      const tr=tb.rect;
      const isMore=tb.node.node_kind==='more';
      const kpCnt=isMore?tb.node._cnt:(idx.kpCountByKey.get(tb.node.key)??1);
      const tPhysW=sPhysW*tr.w/100;
      const tPhysH=sPhysH*tr.h/100;
      const isTopic=tb.node.node_kind==='topic';
      const rawChildren=isMore?(tb.node._items??[]):(idx.childrenInScope.get(tb.node.key)??[]);
      const children=fitPills(rawChildren.slice(0,8),tPhysW,tPhysH,5.2,11,24);
      const pillsHtml=children.length?`<div class="tm-pills">${children.map(ch=>`<button type="button" class="tm-pill" ${ch.node_kind==='topic'?`data-open-topic="${esc(ch.key)}"`:`data-ov-concept="${esc(ch.key)}"`}>${esc(ch.name)}</button>`).join('')}</div>`:'';
      const openAttr=isMore?`data-open-subject="${esc(subject)}" data-open-stage="${esc(stb.stage)}"`:(isTopic?`data-open-topic="${esc(tb.node.key)}"`:`data-ov-concept="${esc(tb.node.key)}"`);
      return`<div class="tm-topic-cell" style="left:${tr.x.toFixed(2)}%;top:${tr.y.toFixed(2)}%;width:${tr.w.toFixed(2)}%;height:${tr.h.toFixed(2)}%">
        <div class="tm-topic-card${isMore?' is-more-tile':''}">
          <button type="button" class="tm-topic-btn" ${openAttr} title="${esc(tb.node.name)}（${num(kpCnt)} 知识点）">
            <strong>${esc(tb.node.name)}</strong>
            <em>${num(kpCnt)}</em>
          </button>
          ${pillsHtml}
        </div>
      </div>`;
    }).join('');
    return`<section class="tm-group tm-stage-box" style="left:${sr.x.toFixed(2)}%;top:${sr.y.toFixed(2)}%;width:${sr.w.toFixed(2)}%;height:${sr.h.toFixed(2)}%;--grp-color:${grp.color};--grp-tint:${grp.tint};--grp-line:${grp.line}">
      <div class="tm-group-card">
        <header class="tm-group-head clickable" data-open-subject="${esc(subject)}" data-open-stage="${esc(stb.stage)}">
          <strong><i class="tm-grp-dot" style="background:${grp.color}"></i>${esc(STAGES[stb.stage])}</strong>
          <span>${num(stb.concepts)} 知识点 · 进入学段 ↗</span>
        </header>
        <div class="tm-group-body">${inner}</div>
      </div>
    </section>`;
  }).join('');
  return`<div class="tm-canvas meso">${html}</div>`;
}

/**
 * Nested Stage/Topic Hierarchy Treemap (L2: Level-1 Topics -> Level-2 Subtopics -> Concept Capsules!)
 */
function buildNestedScopeTreemapHtml(idx,model,subject,stage,focusTopicKey=null){
  const grp=groupOf(subject);
  const p={bg:grp.color};
  let containers=[];
  if(focusTopicKey){
    const focusNode=model.byKey.get(focusTopicKey);
    if(!focusNode)return'<div class="empty-state">未找到该主题</div>';
    const kids=idx.childrenInScope.get(focusTopicKey)??[];
    const subTopics=kids.filter(k=>k.node_kind==='topic');
    const directKps=kids.filter(k=>k.node_kind!=='topic');
    if(subTopics.length){
      containers=subTopics.map(st=>({node:st,weight:Math.max(1,idx.kpCountByKey.get(st.key)??1)}));
      if(directKps.length)containers.push({node:{key:`__direct:${focusTopicKey}`,name:'直属核心知识点',node_kind:'virtual',_kps:directKps},weight:directKps.length});
    }else{
      // Leaf-only topic: render clean structured concept constellation grid directly!
      const allKps=idx.collectLeafKps(focusTopicKey).sort((a,b)=>degree(model,b.key)-degree(model,a.key));
      return`<div class="topic-leaf-view" style="--dom-accent:${p.bg}">
        <div class="tlv-head">
          <div><span class="eyebrow">TOPIC CONCEPTS</span><h3>${esc(focusNode.name)} · 全部 ${num(allKps.length)} 个知识点</h3></div>
          <span class="tlv-hint">按先修关联度排序 · 点击任意卡片进入关系图谱与讲解</span>
        </div>
        <div class="tlv-grid">${allKps.map(kp=>{
          const pre=model.graph.prerequisites.get(kp.key)?.length??0;
          const post=model.graph.successors.get(kp.key)?.length??0;
          return`<button type="button" class="tlv-card" data-ov-concept="${esc(kp.key)}">
            <strong>${esc(kp.name)}</strong>
            <span>${pre} 前置 · ${post} 后继${kp.grade_band?` · ${esc(kp.grade_band)}年级`:''}</span>
          </button>`;
        }).join('')}</div>
      </div>`;
    }
  }else{
    const roots=idx.getDisplayRoots(subject,stage);
    containers=roots.map(r=>({node:r,weight:Math.pow(Math.max(1,idx.kpCountByKey.get(r.key)??1),0.82)}));
  }

  const STAGE_W=163,STAGE_H=100;
  const boxes=squarifyPct(containers,STAGE_W,STAGE_H);
  const html=boxes.map(box=>{
    const r=box.rect;
    const dPhysW=STAGE_W*r.w/100;
    const dPhysH=Math.max(8,STAGE_H*r.h/100-4.5);
    const node=box.node;
    const isVirtual=node.node_kind==='virtual';
    const kpCnt=isVirtual?node._kps.length:(idx.kpCountByKey.get(node.key)??1);
    const children=isVirtual?node._kps:(idx.childrenInScope.get(node.key)??[]);
    const subTopics=children.filter(c=>c.node_kind==='topic');
    const directKps=children.filter(c=>c.node_kind!=='topic');

    let bodyHtml='';
    if(subTopics.length&&dPhysW>=24&&dPhysH>=15){
      const subItems=subTopics.map(st=>({node:st,weight:Math.pow(Math.max(1,idx.kpCountByKey.get(st.key)??1),0.72)}));
      if(directKps.length===1){
        subItems.push({node:directKps[0],weight:Math.pow(2.4,0.72)});
      }else if(directKps.length>1){
        const label=directKps.length<=2?directKps.map(k=>k.name).join(' · '):'直属概念';
        subItems.push({node:{key:`__d:${node.key}`,name:label,node_kind:'virtual',_kps:directKps},weight:Math.pow(Math.max(2,directKps.length),0.72)});
      }
      const subBoxes=squarifyPct(subItems,dPhysW,dPhysH);
      bodyHtml=subBoxes.map(sb=>{
        const sr=sb.rect,sn=sb.node;
        const sPhysW=dPhysW*sr.w/100,sPhysH=dPhysH*sr.h/100;
        if(sn.node_kind!=='topic'&&sn.node_kind!=='virtual'){
          const pre=model.graph.prerequisites.get(sn.key)?.length??0;
          const post=model.graph.successors.get(sn.key)?.length??0;
          return`<div class="tm-subtopic" style="left:${sr.x.toFixed(2)}%;top:${sr.y.toFixed(2)}%;width:${sr.w.toFixed(2)}%;height:${sr.h.toFixed(2)}%">
            <button type="button" class="tm-sub-card is-direct-kp" data-ov-concept="${esc(sn.key)}" title="直接查看知识点「${esc(sn.name)}」">
              <strong class="tm-dk-name"><i style="background:${p.bg}"></i>${esc(sn.name)}</strong>
              <em class="tm-dk-meta">${pre} 前置 · ${post} 后继 ↗</em>
            </button>
          </div>`;
        }
        const sIsVirt=sn.node_kind==='virtual';
        const sKps=sIsVirt?sn._kps:idx.collectLeafKps(sn.key).sort((a,b)=>degree(model,b.key)-degree(model,a.key));
        const fittedKps=fitPills(sKps.slice(0,16),sPhysW,sPhysH,5.2,11,25);
        const kpsHtml=fittedKps.length?`<div class="tm-kp-wrap">${fittedKps.map(kp=>`<button type="button" class="tm-kp-chip" data-ov-concept="${esc(kp.key)}" title="${esc(kp.name)}（${degree(model,kp.key)} 关联）">${esc(kp.name)}</button>`).join('')}${sKps.length>fittedKps.length?`<button type="button" class="tm-kp-more" ${sIsVirt?'':`data-open-topic="${esc(sn.key)}"`}>+${sKps.length-fittedKps.length}</button>`:''}</div>`:`<div class="tm-sub-cta">${sIsVirt?`${sKps.length} 概念`:'点击展开 ↗'}</div>`;
        return`<div class="tm-subtopic" style="left:${sr.x.toFixed(2)}%;top:${sr.y.toFixed(2)}%;width:${sr.w.toFixed(2)}%;height:${sr.h.toFixed(2)}%">
          <div class="tm-sub-card">
            <button type="button" class="tm-sub-head" ${sIsVirt?'disabled':`data-open-topic="${esc(sn.key)}"`} title="聚焦子主题「${esc(sn.name)}」（${num(sKps.length)} 知识点）">
              <b>${esc(sn.name)}</b><em>${num(sKps.length)}</em>
            </button>
            ${kpsHtml}
          </div>
        </div>`;
      }).join('');
    }else{
      const leafKps=isVirtual?node._kps:idx.collectLeafKps(node.key).sort((a,b)=>degree(model,b.key)-degree(model,a.key));
      const fittedLeaf=fitPills(leafKps.slice(0,16),dPhysW,dPhysH,1.8,11,25);
      bodyHtml=fittedLeaf.length?`<div class="tm-leaf-box"><div class="tm-kp-wrap">${fittedLeaf.map(kp=>`<button type="button" class="tm-kp-chip" data-ov-concept="${esc(kp.key)}">${esc(kp.name)}</button>`).join('')}${leafKps.length>fittedLeaf.length?`<button type="button" class="tm-kp-more" ${isVirtual?'':`data-open-topic="${esc(node.key)}"`}>全部 ${leafKps.length} ›</button>`:''}</div></div>`:`<div class="tm-leaf-box"><button type="button" class="tm-kp-more" ${isVirtual?'':`data-open-topic="${esc(node.key)}"`}>展开 ${leafKps.length} 知识点 ↗</button></div>`;
    }

    return`<section class="tm-group tm-domain-box" style="left:${r.x.toFixed(2)}%;top:${r.y.toFixed(2)}%;width:${r.w.toFixed(2)}%;height:${r.h.toFixed(2)}%;--grp-color:${grp.color};--grp-tint:${grp.tint};--grp-line:${grp.line}">
      <div class="tm-group-card">
        <header class="tm-group-head${isVirtual?'':' clickable'}" ${isVirtual?'':`data-open-topic="${esc(node.key)}"`}>
          <strong><i class="tm-grp-dot" style="background:${grp.color}"></i>${esc(node.name)}</strong>
          <span>${num(kpCnt)} 知识点${subTopics.length?` · ${subTopics.length} 子主题`:''}${isVirtual?'':' ↗'}</span>
        </header>
        <div class="tm-group-body">${bodyHtml}</div>
      </div>
    </section>`;
  }).join('');

  return`<div class="tm-canvas meso">${html}</div>`;
}

function buildTopicFlowHtml(idx,model,subject,stage){
  const p={bg:groupOf(subject).color};
  const roots=idx.getDisplayRoots(subject,stage).filter(r=>r.node_kind==='topic');
  const scopeKeys=new Set((idx.nodesByScope.get(`${subject}/${stage}`)??[]).map(n=>n.key));
  const kpToRoot=new Map();
  for(const r of roots){
    for(const kp of idx.collectLeafKps(r.key))kpToRoot.set(kp.key,r.key);
  }
  const domainEdges=new Map(),inSt=new Map(),outSt=new Map();
  for(const e of model.edges){
    if(e.type!=='PREREQUISITE')continue;
    const a=model.nodes[e.from],b=model.nodes[e.to];
    if(!a||!b)continue;
    const aIn=scopeKeys.has(a.key),bIn=scopeKeys.has(b.key);
    if(aIn&&bIn){
      const da=kpToRoot.get(a.key),db=kpToRoot.get(b.key);
      if(da&&db&&da!==db)domainEdges.set(`${da}->${db}`,(domainEdges.get(`${da}->${db}`)??0)+1);
    }else if(!aIn&&bIn){
      const k=`${a.subject}/${a.stage}`;inSt.set(k,(inSt.get(k)??0)+1);
    }else if(aIn&&!bIn){
      const k=`${b.subject}/${b.stage}`;outSt.set(k,(outSt.get(k)??0)+1);
    }
  }
  const bridgesHtml=`<div class="meso-bridges">
    ${[...inSt.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([sk,c])=>{const[su,st]=sk.split('/');return`<button type="button" class="stage-bridge in" data-open-subject="${esc(su)}" data-open-stage="${esc(st)}">← 上游：${esc(SUBJECTS[su]??su)}·${esc(STAGES[st]??st)}（${c} 先修）</button>`;}).join('')}
    ${[...outSt.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([sk,c])=>{const[su,st]=sk.split('/');return`<button type="button" class="stage-bridge out" data-open-subject="${esc(su)}" data-open-stage="${esc(st)}">下游：${esc(SUBJECTS[su]??su)}·${esc(STAGES[st]??st)}（${c} 后继）→</button>`;}).join('')}
  </div>`;

  const domains=roots.slice(0,14);
  if(domains.length<=1)return`<div class="flow-panel">${bridgesHtml}<div class="empty-state">本学段暂无跨主题拓扑流，请切回「层级嵌套图」浏览全部知识点。</div></div>`;
  const W=1120,perRow=domains.length<=5?domains.length:Math.ceil(domains.length/2),rows=Math.ceil(domains.length/perRow);
  const H=rows===1?200:310,cardW=Math.min(184,Math.max(126,Math.floor((W-120)/perRow)-18)),cardH=58;
  const pos=new Map();
  domains.forEach((d,i)=>{
    const r=Math.floor(i/perRow),col=i%perRow,rowCnt=r===rows-1?domains.length-r*perRow:perRow;
    const x=(W-(rowCnt*cardW+(rowCnt-1)*18))/2+col*(cardW+18)+cardW/2;
    const y=rows===1?105:(r===0?82:222);
    pos.set(d.key,{node:d,x,y,w:cardW,h:cardH,r,cnt:idx.kpCountByKey.get(d.key)??0});
  });
  const arcs=[];
  for(const [k,cnt]of domainEdges){
    const [ak,bk]=k.split('->');
    const a=pos.get(ak),b=pos.get(bk);
    if(!a||!b)continue;
    const sw=Math.min(4.2,1.3+Math.log2(cnt+1)*0.8);
    const d=a.r===b.r
      ?`M${a.x} ${a.y+(a.r===0?-a.h/2:a.h/2)} Q${(a.x+b.x)/2} ${a.y+(a.r===0?-a.h/2-38:a.h/2+38)} ${b.x} ${b.y+(b.r===0?-b.h/2:b.h/2)}`
      :`M${a.x} ${a.r<b.r?a.y+a.h/2:a.y-a.h/2} C${a.x} ${(a.y+b.y)/2} ${b.x} ${(a.y+b.y)/2} ${b.x} ${a.r<b.r?b.y-b.h/2:b.y+b.h/2}`;
    arcs.push(`<path d="${d}" fill="none" stroke="${p.bg}" stroke-width="${sw.toFixed(1)}" stroke-opacity="0.38" marker-end="url(#tf-arr)"/>`);
  }
  const cards=[...pos.values()].map(n=>{
    const name=n.node.name.length>11?n.node.name.slice(0,10)+'…':n.node.name;
    return`<g class="tf-node" data-open-topic="${esc(n.node.key)}" role="button" tabindex="0">
      <rect x="${(n.x-n.w/2).toFixed(1)}" y="${(n.y-n.h/2).toFixed(1)}" width="${n.w}" height="${n.h}" rx="11" fill="#fffefa" stroke="${p.bg}" stroke-opacity="0.38" stroke-width="1.4"/>
      <rect x="${(n.x-n.w/2).toFixed(1)}" y="${(n.y-n.h/2).toFixed(1)}" width="5" height="${n.h}" rx="2.5" fill="${p.bg}"/>
      <text x="${(n.x-n.w/2+15).toFixed(1)}" y="${(n.y-4).toFixed(1)}" class="tf-title">${esc(name)}</text>
      <text x="${(n.x-n.w/2+15).toFixed(1)}" y="${(n.y+15).toFixed(1)}" class="tf-meta">${num(n.cnt)} 知识点 · 聚焦 ↗</text>
    </g>`;
  }).join('');

  return`<div class="flow-panel">
    ${bridgesHtml}
    <svg class="topic-flow-svg" viewBox="0 0 ${W} ${H}">
      <defs><marker id="tf-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M1 1.5L8.5 5L1 8.5Q3 5 1 1.5Z" fill="${p.bg}" opacity="0.7"/></marker></defs>
      ${arcs.join('')}${cards}
    </svg>
  </div>`;
}

export function createOverviewController({
  spineEl,zoomBarEl,stageEl,
  model,manifest,
  getResources,getCoverCatalog,getCatalogLabels,
  onOpenConcept,onOpenSubject,onOpenTopic,onOpenOverview,onToggleSpine
}){
  const idx=buildHierarchyIndex(model,manifest);
  let state={
    mode:'macro',        // 'macro' | 'subject' | 'stage' | 'topic' | 'concept'
    macroView:'treemap', // 'treemap' | 'constellation'
    mesoView:'treemap',  // 'treemap' | 'flow' | 'books'
    subject:null,
    stage:null,
    topicKey:null,
    conceptKey:null
  };
  let shelfBooks=[];

  function ancestryOf(key){
    const chain=[];
    let cur=key,guard=0;
    while(cur&&guard++<12){
      const n=model.byKey.get(cur);
      if(!n)break;
      chain.unshift(n);
      cur=model.graph.parent.get(cur);
    }
    return chain;
  }

  /**
   * Persistent Left Hierarchy Spine — synchronized across ALL zoom levels (L0 -> L1 -> L2 -> L3)!
   */
  function renderSpine(){
    if(!spineEl)return;
    const activeKey=state.conceptKey||state.topicKey;
    const ancSet=new Set(activeKey?ancestryOf(activeKey).map(n=>n.key):[]);

    const renderTreeBranch=(node,depth=0,idxInParent=0,siblingCount=1)=>{
      const isTopic=node.node_kind==='topic';
      const isCur=node.key===activeKey;
      const isInAnc=ancSet.has(node.key);
      const kids=idx.childrenInScope.get(node.key)??[];
      if(!isTopic||!kids.length){
        return`<button type="button" class="sp-leaf${isCur?' active':''}" data-ov-concept="${esc(node.key)}" title="${esc(node.name)}"><i class="sp-dot"></i><span>${esc(node.name)}</span></button>`;
      }
      const isOpen=isInAnc||(state.mode==='stage'&&depth===0&&(siblingCount<=4||idxInParent<2));
      const cnt=idx.kpCountByKey.get(node.key)??0;
      return`<details class="sp-branch${isCur?' cur-branch':''}${isInAnc?' in-anc':''}" ${isOpen?'open':''}>
        <summary>
          <span class="sp-caret" aria-hidden="true">▸</span>
          <button type="button" class="sp-topic-link${node.key===state.topicKey?' active':''}${isInAnc&&node.key!==state.topicKey?' in-path':''}" data-open-topic="${esc(node.key)}">${esc(node.name)}</button>
          <em class="sp-cnt">${num(cnt)}</em>
        </summary>
        <div class="sp-kids">${kids.slice(0,80).map((c,ci)=>renderTreeBranch(c,depth+1,ci,kids.length)).join('')}${kids.length>80?`<div class="sp-more">其余 ${kids.length-80} 项…</div>`:''}</div>
      </details>`;
    };

    const groupsHtml=idx.groups.map(g=>{
      const subsHtml=g.subjects.map(s=>{
        const isSubjActive=state.subject===s.subject;
        const stagesHtml=isSubjActive?`<div class="sp-stages">${s.stages.map(st=>{
          const isStActive=isSubjActive&&state.stage===st.stage;
          const displayRoots=isStActive?idx.getDisplayRoots(s.subject,st.stage):[];
          const topicsHtml=isStActive?`<div class="sp-topics">${displayRoots.map((r,ri)=>renderTreeBranch(r,0,ri,displayRoots.length)).join('')}</div>`:'';
          return`<div class="sp-stage-wrap${isStActive?' is-active-stage':''}">
            <button type="button" class="sp-stage-btn${isStActive&&!state.topicKey&&!state.conceptKey?' active':''}${isStActive?' in-path':''}" data-open-subject="${esc(s.subject)}" data-open-stage="${esc(st.stage)}">
              <span>${esc(STAGES[st.stage])}</span><em>${num(st.concepts)}</em>
            </button>
            ${topicsHtml}
          </div>`;
        }).join('')}</div>`:'';

        return`<div class="sp-subj-wrap${isSubjActive?' expanded':''}" style="--spine-accent:${g.color}">
          <button type="button" class="sp-subj-btn${isSubjActive&&!state.stage?' active':''}${isSubjActive?' in-path':''}" data-open-subject="${esc(s.subject)}">
            <i class="sp-color" style="background:${g.color}"></i>
            <span class="sp-subj-lbl">${esc(s.label)}</span>
            <em class="sp-cnt">${num(s.concepts)}</em>
          </button>
          ${stagesHtml}
        </div>`;
      }).join('');
      return`<div class="sp-group"><div class="sp-group-title">${esc(g.label)}</div>${subsHtml}</div>`;
    }).join('');

    spineEl.innerHTML=`
      <div class="sp-head">
        <button type="button" class="sp-root-btn${state.mode==='macro'?' active':''}" data-ov-home>
          <span>全部 18 学科</span>
          <em>${num(idx.totalConcepts)}</em>
        </button>
      </div>
      <div class="sp-scroll">${groupsHtml}</div>
    `;

    // Smoothly bring active item into view without jerking
    requestAnimationFrame(()=>{
      const activeEl=spineEl.querySelector('.sp-leaf.active, .sp-topic-link.active, .sp-stage-btn.active, .sp-subj-btn.active');
      activeEl?.scrollIntoView({block:'nearest'});
    });
  }

  /**
   * Persistent Top Hierarchy Zoom Rail — always shows exact depth & 1-click zoom-out!
   */
  function renderZoomBar(){
    if(!zoomBarEl)return;
    const crumbs=[`<button type="button" class="zb-crumb${state.mode==='macro'?' current':''}" data-ov-home><span class="zb-lvl">全景</span>18 学科</button>`];
    if(state.subject){
      const sLabel=SUBJECTS[state.subject]??state.subject;
      const grp=groupOf(state.subject);
      crumbs.push(`<span class="zb-sep">›</span><button type="button" class="zb-crumb${state.mode==='subject'?' current':''}" data-open-subject="${esc(state.subject)}"><i style="background:${grp.color}"></i>${esc(sLabel)}</button>`);
    }
    if(state.subject&&state.stage){
      crumbs.push(`<span class="zb-sep">›</span><button type="button" class="zb-crumb${state.mode==='stage'?' current':''}" data-open-subject="${esc(state.subject)}" data-open-stage="${esc(state.stage)}">${esc(STAGES[state.stage])}</button>`);
    }
    const deepKey=state.conceptKey||state.topicKey;
    if(deepKey){
      const chain=ancestryOf(deepKey);
      const rawRoots=idx.scopeRoots.get(`${state.subject}/${state.stage}`)??[];
      const dispRoots=idx.getDisplayRoots(state.subject,state.stage);
      const unwrappedRoot=rawRoots.length===1&&dispRoots.length&&dispRoots[0].key!==rawRoots[0].key?rawRoots[0].key:null;
      for(const node of chain){
        if(node.key===unwrappedRoot&&chain.length>1)continue;
        const isLast=node.key===deepKey;
        if(node.node_kind==='topic'){
          crumbs.push(`<span class="zb-sep">›</span><button type="button" class="zb-crumb${isLast?' current':''}" data-open-topic="${esc(node.key)}">${esc(node.name)}</button>`);
        }else{
          crumbs.push(`<span class="zb-sep">›</span><span class="zb-crumb current leaf">${esc(node.name)}</span>`);
        }
      }
    }

    let modeSwitch='';
    if(state.mode==='macro'){
      modeSwitch=`<div class="zb-switch" role="tablist">
        <button type="button" class="${state.macroView==='treemap'?'active':''}" data-macro-view="treemap">嵌套全景</button>
        <button type="button" class="${state.macroView==='constellation'?'active':''}" data-macro-view="constellation">跨学段星图</button>
      </div>`;
    }else if(state.mode==='stage'||state.mode==='topic'){
      modeSwitch=`<div class="zb-switch" role="tablist">
        <button type="button" class="${state.mesoView==='treemap'?'active':''}" data-meso-view="treemap">层级嵌套</button>
        <button type="button" class="${state.mesoView==='flow'?'active':''}" data-meso-view="flow">先修拓扑</button>
        <button type="button" class="${state.mesoView==='books'?'active':''}" data-meso-view="books">多版本教材</button>
      </div>`;
    }else if(state.mode==='subject'){
      const sObj=idx.subjectById.get(state.subject);
      modeSwitch=`<div class="zb-stage-pills">${(sObj?.stages??[]).map(st=>`<button type="button" class="zb-st-pill" data-open-subject="${esc(state.subject)}" data-open-stage="${esc(st.stage)}">${esc(STAGES[st.stage])} ${st.concepts}</button>`).join('')}</div>`;
    }else if(state.mode==='concept'&&state.conceptKey){
      const parentKey=model.graph.parent.get(state.conceptKey);
      const parentNode=parentKey?model.byKey.get(parentKey):null;
      if(parentNode&&parentNode.node_kind==='topic'){
        modeSwitch=`<button type="button" class="zb-up-btn" data-open-topic="${esc(parentNode.key)}">↑ 返回「${esc(parentNode.name)}」主题图</button>`;
      }else if(state.subject&&state.stage){
        modeSwitch=`<button type="button" class="zb-up-btn" data-open-subject="${esc(state.subject)}" data-open-stage="${esc(state.stage)}">↑ 返回 ${esc(SUBJECTS[state.subject]??'')}${esc(STAGES[state.stage]??'')}嵌套图</button>`;
      }
    }

    zoomBarEl.innerHTML=`
      <div class="zb-left">
        <button type="button" class="zb-spine-toggle" data-toggle-spine title="展开/收起层级大纲" aria-label="展开或收起左侧层级大纲">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2.5 4h11M2.5 8h7M2.5 12h9"/></svg>
        </button>
        <nav class="zb-crumbs" aria-label="层级路径">${crumbs.join('')}</nav>
      </div>
      <div class="zb-right">
        <div class="zb-search-wrap">
          <label class="zb-search"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input id="zb-search-input" type="search" placeholder="搜索知识点或主题…" autocomplete="off"><kbd>/</kbd></label>
          <div id="zb-search-drop" class="ov-search-drop" hidden></div>
        </div>
        ${modeSwitch}
      </div>
    `;
    bindZoomSearch();
  }

  function bindZoomSearch(){
    const inp=zoomBarEl.querySelector('#zb-search-input');
    const drop=zoomBarEl.querySelector('#zb-search-drop');
    if(!inp||!drop)return;
    const update=()=>{
      const q=inp.value.trim();
      if(!q){drop.hidden=true;return;}
      const hits=findNodes(model,q,{subject:state.subject||'',stage:state.stage||'',kind:''}).slice(0,12);
      const fallback=!hits.length&&(state.subject||state.stage)?findNodes(model,q,{kind:''}).slice(0,12):hits;
      if(!fallback.length){
        drop.innerHTML='<div class="ov-drop-empty">未找到匹配知识点</div>';
        drop.hidden=false;
        return;
      }
      drop.innerHTML=fallback.map(n=>`<button type="button" class="ov-drop-item" ${n.node_kind==='topic'?`data-open-topic="${esc(n.key)}"`:`data-ov-concept="${esc(n.key)}"`}>
        <div class="ov-drop-main"><strong>${esc(n.name)}</strong><span>${esc((n.level_path??[]).slice(0,-1).join(' › '))}</span></div>
        <div class="ov-drop-meta"><em style="background:${paletteOf(n.subject).bg}"></em>${esc(SUBJECTS[n.subject])}·${esc(STAGES[n.stage])}</div>
      </button>`).join('');
      drop.hidden=false;
    };
    inp.addEventListener('input',update);
    inp.addEventListener('focus',()=>{if(inp.value.trim())update();});
  }

  function bindConstellationHover(){
    const svg=stageEl.querySelector('.constellation-svg');
    const tip=stageEl.querySelector('#ov-const-tip');
    if(!svg||!tip)return;
    const clear=()=>{svg.classList.remove('has-hover');for(const el of svg.querySelectorAll('.lit'))el.classList.remove('lit');tip.hidden=true;};
    const show=(subj,scope,ev)=>{
      svg.classList.add('has-hover');
      for(const el of svg.querySelectorAll('.lit'))el.classList.remove('lit');
      for(const el of svg.querySelectorAll(`[data-subj="${subj}"],[data-from-subj="${subj}"],[data-to-subj="${subj}"]`))el.classList.add('lit');
      const sObj=idx.subjectById.get(subj);
      const stObj=scope?sObj?.stages.find(x=>x.scope===scope):null;
      if(stObj){
        tip.innerHTML=`<strong>${esc(sObj.label)} · ${esc(STAGES[stObj.stage])}</strong><div class="ov-tip-grid"><span>${num(stObj.concepts)} 知识点</span><span>${num(stObj.topics)} 主题</span><span>${num(stObj.prerequisites)} 先修边</span><span>${num(stObj.textbooks)} 规范教材</span></div><div class="ov-tip-cta">点击进入层级嵌套图谱 →</div>`;
      }else if(sObj){
        tip.innerHTML=`<strong>${esc(sObj.label)}（全学段）</strong><div class="ov-tip-grid"><span>${num(sObj.concepts)} 知识点</span><span>${sObj.stages.map(x=>STAGES[x.stage]).join(' → ')}</span></div><div class="ov-tip-cta">点击进入该学科 →</div>`;
      }
      tip.hidden=false;
      const rect=svg.closest('.ov-const-wrap').getBoundingClientRect();
      tip.style.left=`${Math.min(rect.width-255,Math.max(12,(ev.clientX-rect.left)+18))}px`;
      tip.style.top=`${Math.min(rect.height-110,Math.max(12,(ev.clientY-rect.top)+20))}px`;
    };
    for(const n of svg.querySelectorAll('.const-node')){
      n.addEventListener('mouseenter',ev=>show(n.dataset.subj,n.dataset.scope,ev));
      n.addEventListener('mousemove',ev=>show(n.dataset.subj,n.dataset.scope,ev));
      n.addEventListener('mouseleave',clear);
    }
    for(const l of svg.querySelectorAll('.const-row-label')){
      l.addEventListener('mouseenter',ev=>show(l.dataset.openSubject,null,ev));
      l.addEventListener('mouseleave',clear);
    }
  }

  async function renderBooksIntoStage(subject,stage){
    stageEl.innerHTML=`<div class="books-panel"><div class="loading-inline">正在加载「${esc(SUBJECTS[subject]??subject)}·${esc(STAGES[stage]??stage)}」多版本教材与实拍封面…</div></div><dialog id="meso-toc-dialog" class="meso-toc-dialog"></dialog>`;
    const token=`${subject}/${stage}`;
    try{
      const [res,coverCatalog,labels]=await Promise.all([getResources(subject,stage),getCoverCatalog(),getCatalogLabels()]);
      if((state.mode!=='stage'&&state.mode!=='topic')||state.mesoView!=='books'||`${state.subject}/${state.stage}`!==token)return;
      const linkedCanon=new Set();
      const entries=[];
      for(const sv of res.sourceViews??[]){
        for(const cid of sv.existing_textbook_ids??[])linkedCanon.add(cid);
        if(!sv.textbook)continue;
        entries.push({id:sv.source_id,book:sv.textbook,cover:resolveCover(sv.textbook,coverCatalog,sv.existing_textbook_ids),chapters:sv.chapters??[],chapterConcepts:sv.chapterConcepts??{},teachesCount:sv.teaches?.length??0,sourceUrl:sourceUrl(sv)});
      }
      for(const cb of res.textbooks??[]){
        if(linkedCanon.has(cb.textbook_id))continue;
        const chs=(res.chapters??[]).filter(c=>c.textbook_id===cb.textbook_id);
        entries.push({id:cb.textbook_id,book:cb,cover:resolveCover(cb,coverCatalog),chapters:chs,chapterConcepts:res.chapterConcepts??{},teachesCount:chs.reduce((s,c)=>s+(res.chapterConcepts?.[c.chapter_id]?.length??0),0),sourceUrl:null});
      }
      const volRank=b=>{
        const g=Number((String(b.grade||'').match(/\d+/)||[])[0]||0),v=String(b.volume||'');
        const mm=v.match(/^m(\d+)$/),sm=v.match(/^sm(\d+)$/);
        return g*1000+(mm?100+Number(mm[1]):sm?200+Number(sm[1]):v.startsWith('vol1')?10:v.startsWith('vol2')?20:30);
      };
      entries.sort((a,b)=>Number(Boolean(b.cover))-Number(Boolean(a.cover))||Number(b.chapters.length>0)-Number(a.chapters.length>0)||String(a.book.publisher??'').localeCompare(String(b.book.publisher??''),'zh')||volRank(a.book)-volRank(b.book));
      shelfBooks=entries;
      const withCover=entries.filter(e=>e.cover).length,withCh=entries.filter(e=>e.chapters.length>0).length;
      const cardsHtml=entries.length?entries.map((e,i)=>{
        const subj=SUBJECTS[e.book.subject]??e.book.subject,vol=volumeLabel(e.book),pub=publisherLabel(e.book);
        const fb=renderBookFallback(e.book,subj,vol,pub);
        const img=e.cover?`<img class="textbook-cover" src="${esc(e.cover.asset)}" alt="${esc(pub)} ${esc(vol)}" loading="lazy" decoding="async">`:'';
        return`<button type="button" class="meso-book-card" data-meso-book="${i}"><span class="meso-book-cover">${fb}${img}</span><span class="meso-book-info"><strong>${esc(vol)}</strong><small>${esc(pub)}</small><em>${e.chapters.length?`${e.chapters.length} 章`:'元信息'}${e.teachesCount?` · ${e.teachesCount} 关联`:''}</em></span></button>`;
      }).join(''):'<div class="empty-state">当前学段暂无收录教材</div>';

      stageEl.innerHTML=`<div class="books-panel">
        <div class="bp-head">
          <div><h3>${esc(SUBJECTS[subject]??subject)} · ${esc(STAGES[stage]??stage)} 多版本教材书架</h3><p>共 ${num(entries.length)} 册 · ${num(withCover)} 册实拍封面 · ${num(withCh)} 册已析目录 · 点击任意教材查看完整目录与关联知识点</p></div>
        </div>
        <div class="meso-book-rail">${cardsHtml}</div>
      </div><dialog id="meso-toc-dialog" class="meso-toc-dialog"></dialog>`;

      for(const btn of stageEl.querySelectorAll('[data-meso-book]')){
        btn.onclick=()=>openTocDialog(shelfBooks[Number(btn.dataset.mesoBook)],labels);
      }
    }catch(err){
      stageEl.innerHTML=`<div class="books-panel"><div class="empty-state">教材加载失败：${esc(err.message)}</div></div>`;
    }
  }

  function openTocDialog(entry,labels){
    const dlg=stageEl.querySelector('#meso-toc-dialog');
    if(!dlg||!entry)return;
    const pub=publisherLabel(entry.book),vol=volumeLabel(entry.book),subj=SUBJECTS[entry.book.subject]??entry.book.subject;
    const fb=renderBookFallback(entry.book,subj,vol,pub);
    const img=entry.cover?`<img class="textbook-cover" src="${esc(entry.cover.asset)}" alt="${esc(pub)} ${esc(vol)}">`:'';
    const chHtml=entry.chapters.length?`<ol class="meso-toc-list">${entry.chapters.map(ch=>{
      const l=labels?.chapters?.[ch.chapter_id];
      const title=l?.title||`第 ${ch.order} 单元`;
      const mapped=(entry.chapterConcepts?.[ch.chapter_id]??[]).map(m=>model.nodes[m.id]).filter(Boolean);
      const tags=mapped.length?`<div class="meso-toc-kps">${mapped.map(n=>`<button type="button" class="hub-chip sm" data-ov-concept="${esc(n.key)}">${esc(n.name)} ↗</button>`).join('')}</div>`:'';
      return`<li class="lvl${Math.min(3,ch.level||1)}"><div class="meso-toc-row"><span>${esc(title)}</span>${ch.page_start?`<small>P.${ch.page_start}</small>`:''}</div>${tags}</li>`;
    }).join('')}</ol>`:'<p class="empty-state">该册 PDF 为扫描版或自定义编码字体，按零编造原则保留卷册元信息与原文件链接。</p>';
    dlg.innerHTML=`<div class="dialog-header"><div class="meso-dlg-book"><span class="meso-book-cover sm">${fb}${img}</span><div><div class="eyebrow">${esc(pub)} · ${esc(STAGES[entry.book.stage]??'')}</div><h2>${esc(subj)} · ${esc(vol)}${entry.book.variant?` ${esc(entry.book.variant)}`:''}</h2><p class="meso-dlg-meta">${entry.chapters.length} 章节 · ${entry.teachesCount} 条知识点关联${entry.sourceUrl?` · <a href="${esc(entry.sourceUrl)}" target="_blank" rel="noopener noreferrer">ChinaTextbook PDF 原文件 ↗</a>`:''}</p></div></div><button type="button" class="icon-button" data-close-toc aria-label="关闭">×</button></div><div class="meso-dlg-body">${chHtml}</div>`;
    dlg.querySelector('[data-close-toc]').onclick=()=>dlg.close();
    dlg.onclick=e=>{if(e.target===dlg)dlg.close();};
    dlg.showModal();
  }

  function renderStage(){
    const c=manifest.counts??{};
    const svTotal=manifest.sourceViews?.counts?.source_views??c.textbooks;
    if(state.mode==='macro'){
      const visual=state.macroView==='constellation'?buildConstellationSvg(idx):buildMacroTreemapHtml(idx);
      stageEl.innerHTML=`
        <div class="atlas-stage-head">
          <div class="ash-copy">
            <h1>中国课程体系知识全景</h1>
            <p>${state.macroView==='treemap'?'按知识点规模嵌套呈现 <strong>5 大学科群 ⊃ 18 学科 ⊃ 42 学段分区</strong>，点击任意区块或左侧大纲逐层下钻':'18 学科 × 小初高大 4 学段跨学段先修流向，悬停高亮单学科成长脉络，点击进入层级嵌套'}</p>
          </div>
          <div class="ash-stats">
            <span><strong>${num(c.knowledge_points)}</strong> 知识点</span>
            <span><strong>${num(c.prerequisite_edges)}</strong> 先修关系</span>
            <span><strong>${num(c.standard_items)}</strong> 课标与主题</span>
            <span><strong>${num(svTotal)}</strong> 教材卷册</span>
          </div>
        </div>
        <div class="atlas-stage-body">${visual}</div>
      `;
      if(state.macroView==='constellation')bindConstellationHover();
      return;
    }

    if(state.mode==='subject'){
      const sObj=idx.subjectById.get(state.subject);
      if(!sObj){renderMacro();return;}
      const grp=groupOf(state.subject);
      stageEl.innerHTML=`
        <div class="atlas-stage-head">
          <div class="ash-copy">
            <h1><i class="ash-dot" style="background:${grp.color}"></i>${esc(sObj.label)} · 全学段知识架构</h1>
            <p>按学段嵌套呈现一级主题骨架 · 点击学段标题进入该学段完整主题嵌套图，或直接点击任意主题/子主题下钻</p>
          </div>
          <div class="ash-stats">
            <span><strong>${num(sObj.concepts)}</strong> 知识点</span>
            <span><strong>${sObj.stages.length}</strong> 个学段</span>
            <span><strong>${num(sObj.prerequisites)}</strong> 关联先修</span>
          </div>
        </div>
        <div class="atlas-stage-body">${buildSubjectTreemapHtml(idx,model,state.subject)}</div>
      `;
      return;
    }

    if(state.mode==='stage'||state.mode==='topic'){
      const sObj=idx.subjectById.get(state.subject);
      const stObj=sObj?.stages.find(x=>x.stage===state.stage);
      const focusNode=state.topicKey?model.byKey.get(state.topicKey):null;
      const p={bg:groupOf(state.subject).color};
      if(state.mesoView==='books'){
        renderBooksIntoStage(state.subject,state.stage);
        return;
      }
      const visual=state.mesoView==='flow'
        ?buildTopicFlowHtml(idx,model,state.subject,state.stage)
        :buildNestedScopeTreemapHtml(idx,model,state.subject,state.stage,state.topicKey);
      const title=focusNode?`${sObj?.label??''} · ${STAGES[state.stage]??''} · ${focusNode.name}`:`${sObj?.label??''} · ${STAGES[state.stage]??''}`;
      const kpCount=focusNode?(idx.kpCountByKey.get(focusNode.key)??0):(stObj?.concepts??0);
      const prereqCount=focusNode
        ?idx.collectLeafKps(focusNode.key).reduce((s,kp)=>s+(model.graph.prerequisites.get(kp.key)?.length??0),0)
        :(stObj?.prerequisites??0);
      stageEl.innerHTML=`
        <div class="atlas-stage-head">
          <div class="ash-copy">
            <h1><i class="ash-dot" style="background:${p.bg}"></i>${esc(title)}</h1>
            <p>${state.mesoView==='flow'?'跨学段上下游先修桥接与主题域拓扑流向 · 点击任意主题卡片聚焦其子主题':'一级主题 ⊃ 二级子主题 ⊃ 核心知识点 · 点击标题继续下钻，点击任意知识点胶囊进入先修关系图与讲解例题'}</p>
          </div>
          <div class="ash-stats">
            <span><strong>${num(kpCount)}</strong> 知识点</span>
            <span><strong>${num(prereqCount)}</strong> 关联先修</span>
            ${focusNode?`<button type="button" class="button quiet compact" data-ov-concept="${esc(focusNode.key)}">在关系图谱查看 ↗</button>`:''}
          </div>
        </div>
        <div class="atlas-stage-body">${visual}</div>
      `;
    }
  }

  function renderMacro(){
    state={...state,mode:'macro',subject:null,stage:null,topicKey:null,conceptKey:null};
    renderSpine();renderZoomBar();renderStage();
  }
  function renderSubject(subject){
    const sObj=idx.subjectById.get(subject);
    if(!sObj){renderMacro();return;}
    // If subject only has 1 stage (like IT or general-technology), drill directly into that stage's nested topic map!
    if(sObj.stages.length===1){renderStageView(subject,sObj.stages[0].stage);return;}
    state={...state,mode:'subject',subject:sObj.subject,stage:null,topicKey:null,conceptKey:null};
    renderSpine();renderZoomBar();renderStage();
  }
  function renderStageView(subject,stage){
    const sObj=idx.subjectById.get(subject);
    if(!sObj){renderMacro();return;}
    const validStage=sObj.stages.some(x=>x.stage===stage)?stage:sObj.stages[0].stage;
    state={...state,mode:'stage',subject:sObj.subject,stage:validStage,topicKey:null,conceptKey:null};
    renderSpine();renderZoomBar();renderStage();
  }
  function renderTopicView(topicKey){
    const node=model.byKey.get(topicKey);
    if(!node){renderMacro();return;}
    state={...state,mode:'topic',mesoView:'treemap',subject:node.subject,stage:node.stage,topicKey:node.key,conceptKey:null};
    renderSpine();renderZoomBar();renderStage();
  }
  function syncConcept(conceptKey){
    const node=model.byKey.get(conceptKey);
    if(!node)return;
    state={...state,mode:'concept',subject:node.subject,stage:node.stage,topicKey:null,conceptKey:node.key};
    renderSpine();renderZoomBar();
  }

  // Unified delegated click handler across Spine + ZoomBar + Stage
  const handleInteraction=e=>{
    if(!e.target.closest?.('.zb-search-wrap')){
      const drop=zoomBarEl?.querySelector('#zb-search-drop');
      if(drop)drop.hidden=true;
    }
    const tog=e.target.closest('[data-toggle-spine]');
    if(tog){onToggleSpine?.();return;}
    const home=e.target.closest('[data-ov-home]');
    if(home){onOpenOverview();return;}
    const mv=e.target.closest('[data-macro-view]');
    if(mv){state.macroView=mv.dataset.macroView;renderZoomBar();renderStage();return;}
    const mev=e.target.closest('[data-meso-view]');
    if(mev){state.mesoView=mev.dataset.mesoView;renderZoomBar();renderStage();return;}
    const conceptBtn=e.target.closest('[data-ov-concept]');
    if(conceptBtn){
      const dlg=stageEl?.querySelector('#meso-toc-dialog');
      if(dlg?.open)dlg.close();
      onOpenConcept(conceptBtn.dataset.ovConcept);
      return;
    }
    const topicBtn=e.target.closest('[data-open-topic]');
    if(topicBtn){
      e.preventDefault();
      e.stopPropagation();
      onOpenTopic(topicBtn.dataset.openTopic);
      return;
    }
    const subjBtn=e.target.closest('[data-open-subject]');
    if(subjBtn){
      e.stopPropagation();
      onOpenSubject(subjBtn.dataset.openSubject,subjBtn.dataset.openStage||'');
    }
  };
  spineEl?.addEventListener('click',handleInteraction);
  zoomBarEl?.addEventListener('click',handleInteraction);
  stageEl?.addEventListener('click',handleInteraction);
  document.addEventListener('click',e=>{
    if(!e.target.closest?.('.zb-search-wrap')){
      const drop=zoomBarEl?.querySelector('#zb-search-drop');
      if(drop)drop.hidden=true;
    }
  });

  return{
    renderMacro,renderSubject,renderStageView,renderTopicView,syncConcept,
    focusSearch:()=>zoomBarEl?.querySelector('#zb-search-input')?.focus()
  };
}
