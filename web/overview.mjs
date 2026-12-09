import {findNodes,degree,SUBJECTS,STAGES} from './model.mjs';
import {SUBJECT_PALETTES,DEFAULT_PALETTE,resolveCover,renderBookFallback} from './covers.mjs';
import {publisherLabel,volumeLabel,sourceUrl} from './textbook-views.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>Number(n??0).toLocaleString('en-US');

const STAGE_ORDER=['primary','junior','senior','university'];
const STAGE_SHORT={primary:'小',junior:'初',senior:'高',university:'大'};
const STAGE_EN={primary:'Primary',junior:'Junior',senior:'Senior',university:'University'};

const GROUPS=[
  {id:'stem',label:'数理科学',subjects:['mathematics','physics','chemistry','biology','science']},
  {id:'lang',label:'语言文学',subjects:['chinese','english','japanese','russian']},
  {id:'humanities',label:'人文社会',subjects:['politics','history','geography']},
  {id:'tech',label:'信息与技术',subjects:['information-technology','general-technology']},
  {id:'arts',label:'艺术体育',subjects:['music','fine-arts','arts','physical-education']}
];
const ALL_SUBJECT_ORDER=GROUPS.flatMap(g=>g.subjects);
const GROUP_BY_SUBJECT=new Map(GROUPS.flatMap(g=>g.subjects.map(s=>[s,g.id])));

function paletteOf(subject){return SUBJECT_PALETTES[subject]??DEFAULT_PALETTE;}

function computeAtlasData(model,manifest){
  const scopeMap=new Map();
  for(const sc of manifest.scopes??[]){
    scopeMap.set(`${sc.subject}/${sc.stage}`,{...sc,sourceViews:0});
  }
  // Ensure every knowledge partition exists
  const kpByScope=new Map();
  const topicByScope=new Map();
  for(const n of model.nodes){
    const k=`${n.subject}/${n.stage}`;
    if(n.node_kind==='topic')topicByScope.set(k,(topicByScope.get(k)??0)+1);
    else kpByScope.set(k,(kpByScope.get(k)??0)+1);
  }
  const crossScopeEdges=new Map(); // "s1/st1->s2/st2" -> count
  const stageTotals={primary:0,junior:0,senior:0,university:0};
  for(const n of model.nodes){
    if(n.node_kind!=='topic'&&stageTotals[n.stage]!==undefined)stageTotals[n.stage]++;
  }
  for(const e of model.edges){
    if(e.type!=='PREREQUISITE')continue;
    const a=model.nodes[e.from],b=model.nodes[e.to];
    if(!a||!b)continue;
    const ka=`${a.subject}/${a.stage}`,kb=`${b.subject}/${b.stage}`;
    if(ka!==kb){
      const key=`${ka}->${kb}`;
      crossScopeEdges.set(key,(crossScopeEdges.get(key)??0)+1);
    }
  }
  const subjects=ALL_SUBJECT_ORDER.filter(s=>STAGE_ORDER.some(st=>(kpByScope.get(`${s}/${st}`)??0)>0)).map(subject=>{
    const stages=STAGE_ORDER.map(stage=>{
      const k=`${subject}/${stage}`;
      const sc=scopeMap.get(k);
      const concepts=kpByScope.get(k)??0;
      if(!concepts)return null;
      return{
        subject,stage,scope:k,concepts,
        topics:topicByScope.get(k)??0,
        prerequisites:sc?.prerequisites??0,
        textbooks:sc?.textbooks??0,
        keypoints:sc?.keypoints??0,
        exercises:sc?.exercises??0
      };
    }).filter(Boolean);
    return{
      subject,
      label:SUBJECTS[subject]??subject,
      group:GROUP_BY_SUBJECT.get(subject)??'stem',
      palette:paletteOf(subject),
      stages,
      concepts:stages.reduce((s,x)=>s+x.concepts,0),
      topics:stages.reduce((s,x)=>s+x.topics,0),
      prerequisites:stages.reduce((s,x)=>s+x.prerequisites,0),
      textbooks:stages.reduce((s,x)=>s+x.textbooks,0),
      exercises:stages.reduce((s,x)=>s+x.exercises,0)
    };
  });
  return{subjects,stageTotals,crossScopeEdges,scopeMap};
}

function buildConstellationSvg(atlas,activeGroup='all'){
  const visibleSubjects=activeGroup==='all'?atlas.subjects:atlas.subjects.filter(s=>s.group===activeGroup);
  const W=1160;
  const colX={primary:250,junior:510,senior:770,university:1015};
  const topPad=54,bottomPad=22;
  // Row pitch fits all 18 subjects cleanly above the fold on 1440x900 desktop!
  const rowStep=visibleSubjects.length<=6?50:visibleSubjects.length<=10?35:23.5;
  let curY=topPad;
  const rowY=new Map();
  const bandLabels=[];
  let lastGroup=null;
  for(const s of visibleSubjects){
    if(activeGroup==='all'&&lastGroup&&lastGroup!==s.group)curY+=9;
    if(lastGroup!==s.group){
      const gObj=GROUPS.find(g=>g.id===s.group);
      if(gObj)bandLabels.push({group:s.group,label:gObj.label,y:curY});
      lastGroup=s.group;
    }
    rowY.set(s.subject,curY);
    curY+=rowStep;
  }
  const H=Math.max(330,Math.round(curY+bottomPad));

  // Position every partition node
  const nodePos=new Map();
  const maxC=Math.max(1,...visibleSubjects.flatMap(s=>s.stages.map(x=>x.concepts)));
  for(const s of visibleSubjects){
    const y=rowY.get(s.subject);
    for(const st of s.stages){
      const r=Math.round((visibleSubjects.length<=6?13:8.8)+Math.sqrt(st.concepts/maxC)*(visibleSubjects.length<=6?15:10.5));
      nodePos.set(st.scope,{...st,x:colX[st.stage],y,r,color:s.palette.bg,accent:s.palette.b,group:s.group});
    }
  }

  // Stage column headers & guides
  const guides=STAGE_ORDER.map(st=>{
    const x=colX[st];
    return`<g class="const-col">
      <line x1="${x}" y1="42" x2="${x}" y2="${H-16}" stroke="#e6e3d8" stroke-dasharray="3 4"/>
      <text x="${x}" y="22" text-anchor="middle" class="const-stage-zh">${STAGE_SHORT[st]==='小'?'小学':STAGE_SHORT[st]==='初'?'初中':STAGE_SHORT[st]==='高'?'高中':'大学'}</text>
      <text x="${x}" y="36" text-anchor="middle" class="const-stage-meta">${STAGE_EN[st]} · ${num(atlas.stageTotals[st])}</text>
    </g>`;
  }).join('');

  // Subtle horizontal subject rails + left labels
  const rails=visibleSubjects.map(s=>{
    const y=rowY.get(s.subject);
    const xs=s.stages.map(st=>colX[st.stage]);
    const minX=Math.min(...xs),maxX=Math.max(...xs);
    const defaultStage=s.stages.slice().sort((a,b)=>b.concepts-a.concepts)[0]?.stage??s.stages[0].stage;
    return`<g class="const-row" data-subj="${esc(s.subject)}" data-default-stage="${esc(defaultStage)}">
      <line x1="158" y1="${y}" x2="1095" y2="${y}" stroke="#f0ede4" stroke-width="1"/>
      ${xs.length>1?`<line x1="${minX}" y1="${y}" x2="${maxX}" y2="${y}" stroke="${s.palette.bg}" stroke-width="2" stroke-opacity="0.22" class="const-spine"/>`:''}
      <g class="const-row-label" data-open-subject="${esc(s.subject)}" data-open-stage="${esc(defaultStage)}" role="button" tabindex="0">
        <rect x="14" y="${y-11}" width="136" height="22" rx="6" fill="transparent"/>
        <circle cx="24" cy="${y}" r="3.6" fill="${s.palette.bg}"/>
        <text x="34" y="${y+4}" class="const-subj-name">${esc(s.label)}</text>
        <text x="144" y="${y+3.5}" text-anchor="end" class="const-subj-total">${num(s.concepts)}</text>
      </g>
    </g>`;
  }).join('');

  // Real cross-stage PREREQUISITE flow arcs (same-subject & cross-subject!)
  const arcs=[];
  for(const [edgeKey,cnt]of atlas.crossScopeEdges.entries()){
    const [fromK,toK]=edgeKey.split('->');
    const a=nodePos.get(fromK),b=nodePos.get(toK);
    if(!a||!b)continue;
    const sameSubj=a.subject===b.subject;
    const sw=Math.min(5,1.2+Math.log2(cnt+1)*0.85);
    let d;
    if(sameSubj){
      const midX=(a.x+b.x)/2;
      const lift=Math.min(26,12+Math.abs(b.x-a.x)*0.04);
      d=`M${a.x+a.r} ${a.y} Q${midX} ${a.y-lift} ${b.x-b.r-3} ${b.y}`;
    }else{
      const dx=b.x-a.x;
      const c1x=a.x+dx*0.42,c2x=b.x-dx*0.42;
      d=`M${a.x+a.r} ${a.y} C${c1x} ${a.y} ${c2x} ${b.y} ${b.x-b.r-3} ${b.y}`;
    }
    arcs.push(`<path class="const-arc ${sameSubj?'same-subj':'cross-subj'}" data-from-subj="${esc(a.subject)}" data-to-subj="${esc(b.subject)}" data-from="${esc(fromK)}" data-to="${esc(toK)}" data-count="${cnt}" d="${d}" fill="none" stroke="${a.color}" stroke-width="${sw.toFixed(1)}" stroke-opacity="${sameSubj?'0.48':'0.20'}"/>`);
  }

  // Partition constellation bubbles
  const bubbles=[...nodePos.values()].map(n=>{
    const haloR=n.r+Math.min(8,3+Math.log2((n.prerequisites||1)+1)*0.9);
    const showText=n.r>=9.5;
    return`<g class="const-node" data-subj="${esc(n.subject)}" data-stage="${esc(n.stage)}" data-scope="${esc(n.scope)}" data-open-subject="${esc(n.subject)}" data-open-stage="${esc(n.stage)}" role="button" tabindex="0" aria-label="${esc(SUBJECTS[n.subject])} ${esc(STAGES[n.stage])}，${n.concepts} 个知识点">
      <circle cx="${n.x}" cy="${n.y}" r="${haloR.toFixed(1)}" fill="${n.color}" fill-opacity="0.11" class="const-halo"/>
      <circle cx="${n.x}" cy="${n.y}" r="${n.r}" fill="${n.color}" stroke="#fffefa" stroke-width="2" class="const-core"/>
      ${showText?`<text x="${n.x}" y="${n.y+3.5}" text-anchor="middle" class="const-count" font-size="${n.r>=17?11:n.r>=13?9.5:8.5}">${n.concepts}</text>`:''}
    </g>`;
  }).join('');

  return`<svg class="constellation-svg" viewBox="0 0 ${W} ${H}" role="group" aria-label="18学科4学段跨学段知识星图">
    <g class="const-guides">${guides}</g>
    <g class="const-rails">${rails}</g>
    <g class="const-arcs">${arcs.join('')}</g>
    <g class="const-nodes">${bubbles}</g>
  </svg>`;
}

function buildTopicDomainData(model,subject,stage){
  const scopeNodes=model.nodes.filter(n=>n.subject===subject&&n.stage===stage);
  const scopeKeys=new Set(scopeNodes.map(n=>n.key));
  const kpNodes=scopeNodes.filter(n=>n.node_kind!=='topic');
  // Find top-level topic roots in this scope
  const topicNodes=scopeNodes.filter(n=>n.node_kind==='topic');
  const roots=topicNodes.filter(t=>!scopeKeys.has(model.graph.parent.get(t.key)));
  // If there is only 1 root wrapper topic (e.g. a single subject root), expand to its immediate child topics for better granularity!
  let domains=roots;
  if(roots.length===1){
    const kids=(model.graph.children.get(roots[0].key)??[]).map(k=>model.byKey.get(k)).filter(n=>n&&n.node_kind==='topic');
    if(kids.length>=2)domains=kids;
  }else if(roots.length===0){
    // Fallback: group by level_path[0]
    const byName=new Map();
    for(const kp of kpNodes){
      const name=kp.level_path?.[0]??SUBJECTS[subject]??subject;
      if(!byName.has(name))byName.set(name,{key:`virtual:${name}`,name,kps:[],subtopics:new Set()});
      byName.get(name).kps.push(kp);
    }
    return{
      domains:[...byName.values()].map(d=>({...d,hubs:d.kps.slice().sort((a,b)=>degree(model,b.key)-degree(model,a.key)).slice(0,6),subtopicCount:0})),
      domainEdges:new Map(),
      incomingStages:new Map(),
      outgoingStages:new Map(),
      totalKps:kpNodes.length,
      totalTopics:topicNodes.length
    };
  }

  // Assign every knowledge_point in scope to its domain ancestor
  const domainKeySet=new Set(domains.map(d=>d.key));
  const domainMap=new Map(domains.map(d=>[d.key,{key:d.key,name:d.name,kps:[],subtopics:new Set()}]));
  const kpToDomain=new Map();
  const orphanKps=[];

  for(const kp of kpNodes){
    let cur=model.graph.parent.get(kp.key),found=null,depthGuard=0;
    while(cur&&depthGuard++<12){
      if(domainKeySet.has(cur)){found=cur;break;}
      const node=model.byKey.get(cur);
      if(node?.node_kind==='topic'&&cur!==kp.key)cur=model.graph.parent.get(cur);
      else cur=model.graph.parent.get(cur);
    }
    if(found){
      domainMap.get(found).kps.push(kp);
      kpToDomain.set(kp.key,found);
      const pKey=model.graph.parent.get(kp.key);
      if(pKey&&pKey!==found&&scopeKeys.has(pKey))domainMap.get(found).subtopics.add(pKey);
    }else orphanKps.push(kp);
  }
  if(orphanKps.length){
    domainMap.set('__other',{key:'__other',name:'其他核心概念',kps:orphanKps,subtopics:new Set()});
    for(const kp of orphanKps)kpToDomain.set(kp.key,'__other');
  }

  // Count real PREREQUISITE edges between domains & across stages
  const domainEdges=new Map(); // "d1->d2" -> count
  const incomingStages=new Map(); // "subject/stage" -> count
  const outgoingStages=new Map(); // "subject/stage" -> count
  let internalPrereq=0;

  for(const e of model.edges){
    if(e.type!=='PREREQUISITE')continue;
    const a=model.nodes[e.from],b=model.nodes[e.to];
    if(!a||!b)continue;
    const aIn=a.subject===subject&&a.stage===stage;
    const bIn=b.subject===subject&&b.stage===stage;
    if(aIn&&bIn){
      internalPrereq++;
      const da=kpToDomain.get(a.key),db=kpToDomain.get(b.key);
      if(da&&db&&da!==db){
        const k=`${da}->${db}`;
        domainEdges.set(k,(domainEdges.get(k)??0)+1);
      }
    }else if(!aIn&&bIn){
      const sk=`${a.subject}/${a.stage}`;
      incomingStages.set(sk,(incomingStages.get(sk)??0)+1);
    }else if(aIn&&!bIn){
      const sk=`${b.subject}/${b.stage}`;
      outgoingStages.set(sk,(outgoingStages.get(sk)??0)+1);
    }
  }

  // Order domains roughly by net prerequisite flow (in-weight minus out-weight) then concept count
  const inFlow=new Map(),outFlow=new Map();
  for(const [k,cnt]of domainEdges){
    const [a,b]=k.split('->');
    outFlow.set(a,(outFlow.get(a)??0)+cnt);
    inFlow.set(b,(inFlow.get(b)??0)+cnt);
  }
  const domainList=[...domainMap.values()].filter(d=>d.kps.length>0).map(d=>{
    const sortedKps=d.kps.slice().sort((a,b)=>degree(model,b.key)-degree(model,a.key)||a.name.localeCompare(b.name,'zh'));
    return{
      key:d.key,
      name:d.name,
      kps:sortedKps,
      hubs:sortedKps.slice(0,6),
      subtopicCount:d.subtopics.size,
      inFlow:inFlow.get(d.key)??0,
      outFlow:outFlow.get(d.key)??0
    };
  }).sort((a,b)=>(a.inFlow-a.outFlow)-(b.inFlow-b.outFlow)||b.kps.length-a.kps.length);

  return{domains:domainList,domainEdges,incomingStages,outgoingStages,internalPrereq,totalKps:kpNodes.length,totalTopics:topicNodes.length};
}

function buildTopicFlowSvg(topicData,palette){
  const domains=topicData.domains.slice(0,12);
  if(domains.length<=1)return'';
  const W=1120;
  // Arrange domains in 1 or 2 crisp horizontal tiers
  const perRow=domains.length<=5?domains.length:Math.ceil(domains.length/2);
  const rows=Math.ceil(domains.length/perRow);
  const H=rows===1?168:276;
  const padX=70,usableW=W-padX*2;
  const cardW=Math.min(184,Math.max(128,Math.floor(usableW/perRow)-18));
  const cardH=56;
  const pos=new Map();

  domains.forEach((d,idx)=>{
    const r=Math.floor(idx/perRow);
    const col=idx%perRow;
    const rowCount=r===rows-1?domains.length-r*perRow:perRow;
    const rowTotalW=rowCount*cardW+(rowCount-1)*20;
    const startX=(W-rowTotalW)/2;
    const x=startX+col*(cardW+20)+cardW/2;
    const y=rows===1?90:(r===0?72:198);
    pos.set(d.key,{...d,x,y,w:cardW,h:cardH,r});
  });

  // Curved prerequisite ribbons between domains
  const arcs=[];
  for(const [k,cnt]of topicData.domainEdges.entries()){
    const [aK,bK]=k.split('->');
    const a=pos.get(aK),b=pos.get(bK);
    if(!a||!b)continue;
    const sw=Math.min(4.2,1.2+Math.log2(cnt+1)*0.75);
    let dPath;
    if(a.r===b.r){
      const dir=b.x>a.x?1:-1;
      const arch=a.r===0?-34:36;
      const midX=(a.x+b.x)/2;
      const sy=a.y+(a.r===0?-a.h/2:a.h/2);
      const ey=b.y+(b.r===0?-b.h/2:b.h/2);
      dPath=`M${a.x+dir*10} ${sy} Q${midX} ${sy+arch} ${b.x-dir*10} ${ey}`;
    }else{
      const sy=a.r<b.r?a.y+a.h/2:a.y-a.h/2;
      const ey=a.r<b.r?b.y-b.h/2:b.y+b.h/2;
      const midY=(sy+ey)/2;
      dPath=`M${a.x} ${sy} C${a.x} ${midY} ${b.x} ${midY} ${b.x} ${ey}`;
    }
    arcs.push(`<path class="tf-arc" data-from="${esc(aK)}" data-to="${esc(bK)}" d="${dPath}" fill="none" stroke="${palette.bg}" stroke-width="${sw.toFixed(1)}" stroke-opacity="0.34" marker-end="url(#tf-arrow)"/>`);
  }

  const nodes=[...pos.values()].map(n=>{
    const shortName=n.name.length>11?n.name.slice(0,10)+'…':n.name;
    return`<g class="tf-node" data-domain-jump="${esc(n.key)}" role="button" tabindex="0">
      <rect x="${(n.x-n.w/2).toFixed(1)}" y="${(n.y-n.h/2).toFixed(1)}" width="${n.w}" height="${n.h}" rx="12" fill="#fffefa" stroke="${palette.bg}" stroke-opacity="0.35" stroke-width="1.4"/>
      <rect x="${(n.x-n.w/2).toFixed(1)}" y="${(n.y-n.h/2).toFixed(1)}" width="5" height="${n.h}" rx="2.5" fill="${palette.bg}"/>
      <text x="${(n.x-n.w/2+15).toFixed(1)}" y="${(n.y-4).toFixed(1)}" class="tf-title">${esc(shortName)}</text>
      <text x="${(n.x-n.w/2+15).toFixed(1)}" y="${(n.y+15).toFixed(1)}" class="tf-meta">${num(n.kps.length)} 知识点${n.outFlow?` · →${n.outFlow}`:''}</text>
    </g>`;
  }).join('');

  return`<div class="topic-flow-card">
    <div class="tf-head">
      <div><span class="eyebrow">TOPIC ARCHITECTURE</span><h3>主题域拓扑与先修流向</h3></div>
      <span class="tf-hint">点击任意主题卡片定位至下方枢纽知识点</span>
    </div>
    <svg class="topic-flow-svg" viewBox="0 0 ${W} ${H}" role="group" aria-label="学科主题域拓扑流向图">
      <defs>
        <marker id="tf-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M1 1.5L8.5 5L1 8.5Q3 5 1 1.5Z" fill="${palette.bg}" opacity="0.65"/>
        </marker>
      </defs>
      <g>${arcs.join('')}</g>
      <g>${nodes}</g>
    </svg>
  </div>`;
}

export function createOverviewController({container,model,manifest,getResources,getCoverCatalog,getCatalogLabels,onOpenConcept,onOpenSubject,onOpenOverview}){
  const atlas=computeAtlasData(model,manifest);
  let activeGroup='all';
  let currentMode='macro'; // 'macro' | 'meso'
  let currentSubject=null;
  let currentStage=null;
  let shelfBooks=[];

  function renderMacro(){
    currentMode='macro';
    currentSubject=null;
    currentStage=null;
    const svTotal=manifest.sourceViews?.counts?.source_views??0;
    const svCat=manifest.sourceViews?.counts?.with_catalog??0;
    const c=manifest.counts??{};
    const totalStandards=manifest.counts?.standard_items??6617;

    const groupPills=[{id:'all',label:'全部 18 学科'},...GROUPS.map(g=>({id:g.id,label:g.label}))].map(g=>
      `<button type="button" class="ov-pill${activeGroup===g.id?' active':''}" data-ov-group="${esc(g.id)}">${esc(g.label)}</button>`
    ).join('');

    const quickPicks=[
      {subj:'mathematics',stage:'junior',label:'数学 · 小学→大学全链路'},
      {subj:'physics',stage:'senior',label:'物理 · 力学与电磁学'},
      {subj:'information-technology',stage:'senior',label:'信息技术 · 数据与算法'},
      {subj:'japanese',stage:'junior',label:'日语 · 全套 8 册教材'},
      {subj:'biology',stage:'senior',label:'生物 · 分子与遗传'}
    ].map(q=>`<button type="button" class="ov-quick" data-open-subject="${q.subj}" data-open-stage="${q.stage}"><i style="background:${paletteOf(q.subj).bg}"></i>${esc(q.label)} ↗</button>`).join('');

    const cards=atlas.subjects.map(s=>{
      const stagePills=s.stages.map(st=>
        `<button type="button" class="sc-stage-btn" data-open-subject="${esc(s.subject)}" data-open-stage="${esc(st.stage)}" title="${esc(s.label)} · ${esc(STAGES[st.stage])}（${st.concepts} 知识点）">${STAGE_SHORT[st.stage]} <span>${st.concepts}</span></button>`
      ).join('');
      const barSegs=s.stages.map((st,i)=>{
        const pct=Math.max(8,Math.round(st.concepts/Math.max(1,s.concepts)*100));
        const op=(0.45+i*0.18).toFixed(2);
        return`<span style="width:${pct}%;background:${s.palette.bg};opacity:${op}" title="${esc(STAGES[st.stage])}: ${st.concepts}"></span>`;
      }).join('');
      const bestStage=s.stages.slice().sort((a,b)=>b.concepts-a.concepts)[0]?.stage??s.stages[0].stage;
      return`<article class="subject-card" style="--sc-accent:${s.palette.bg}">
        <div class="sc-top" data-open-subject="${esc(s.subject)}" data-open-stage="${esc(bestStage)}" role="button" tabindex="0">
          <div>
            <h3>${esc(s.label)}</h3>
            <span class="sc-slug">${esc(s.subject)}</span>
          </div>
          <strong class="sc-count">${num(s.concepts)}<small>知识点</small></strong>
        </div>
        <div class="sc-bar" aria-hidden="true">${barSegs}</div>
        <div class="sc-foot">
          <div class="sc-stages">${stagePills}</div>
          <span class="sc-meta">${num(s.prerequisites)} 先修</span>
        </div>
      </article>`;
    }).join('');

    container.innerHTML=`
      <section class="ov-hero">
        <div class="ov-hero-left">
          <div class="eyebrow">OPEN EDUCATION KNOWLEDGE ATLAS · v${esc(manifest.version)}</div>
          <h1>从全学科星图，钻入每一个知识点<span>.</span></h1>
          <p class="ov-lead">涵盖中国小学、初中、高中与大学 <strong>18 个学科</strong>，将国家课标、先修依赖与多版本教材编排连为一体。悬停星图洞察跨学段脉络，点击任意学科或学段逐层展开。</p>
          <div class="ov-metrics">
            <span><strong>${num(c.knowledge_points)}</strong> 知识点</span>
            <span><strong>${num(c.prerequisite_edges)}</strong> 先修关系</span>
            <span><strong>${num(totalStandards)}</strong> 课标与主题</span>
            <span><strong>${num(svTotal||c.textbooks)}</strong> 教材卷册<small>（${num(svCat)} 册已析目录）</small></span>
          </div>
        </div>
        <div class="ov-hero-search">
          <label class="ov-search-box">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>
            <input id="ov-search-input" type="search" placeholder="直接搜索知识点、主题或别名（如：分数、勾股定理、动量）" autocomplete="off">
            <kbd>/</kbd>
          </label>
          <div id="ov-search-drop" class="ov-search-drop" hidden></div>
          <div class="ov-quick-row">
            <span class="ov-quick-lbl">精选视角</span>
            ${quickPicks}
          </div>
        </div>
      </section>

      <section class="ov-constellation-card">
        <div class="ov-card-head">
          <div>
            <span class="eyebrow">01 / MACRO CONSTELLATION</span>
            <h2>18 学科 × 4 学段跨学段知识星图</h2>
          </div>
          <div class="ov-pills">${groupPills}</div>
        </div>
        <div class="ov-const-wrap" id="ov-const-wrap">
          ${buildConstellationSvg(atlas,activeGroup)}
          <div id="ov-const-tip" class="ov-const-tip" hidden></div>
        </div>
        <div class="ov-const-foot">
          <span>圆圈面积 = 知识点规模 · 弧线 = 真实跨学段先修流向 · 悬停高亮单学科成长脉络，点击任意节点钻入学科主题图谱</span>
          <a href="student-demo.html" class="ov-sim-link">切换到学生模拟器（18 学科掌握热图）↗</a>
        </div>
      </section>

      <section class="ov-subjects-section">
        <div class="ov-card-head">
          <div>
            <span class="eyebrow">02 / DISCIPLINE DIRECTORY</span>
            <h2>按学科进入宏观图谱</h2>
          </div>
          <span class="ov-sub-hint">点击卡片进入该学科全景，或点击「小 / 初 / 高 / 大」直达对应学段</span>
        </div>
        <div class="subject-grid">${cards}</div>
      </section>
    `;
    bindMacroEvents();
  }

  function bindMacroEvents(){
    // Filter discipline groups
    for(const btn of container.querySelectorAll('[data-ov-group]')){
      btn.onclick=()=>{
        activeGroup=btn.dataset.ovGroup;
        for(const b of container.querySelectorAll('[data-ov-group]'))b.classList.toggle('active',b===btn);
        const wrap=container.querySelector('#ov-const-wrap');
        const tip=container.querySelector('#ov-const-tip');
        wrap.innerHTML=buildConstellationSvg(atlas,activeGroup);
        wrap.appendChild(tip);
        bindConstellationHover();
      };
    }
    // Live command search
    const inp=container.querySelector('#ov-search-input');
    const drop=container.querySelector('#ov-search-drop');
    if(inp&&drop){
      const update=()=>{
        const q=inp.value.trim();
        if(!q){drop.hidden=true;return;}
        const hits=findNodes(model,q,{kind:''}).slice(0,12);
        if(!hits.length){
          drop.innerHTML='<div class="ov-drop-empty">未找到匹配知识点，试试更短的关键词</div>';
          drop.hidden=false;
          return;
        }
        drop.innerHTML=hits.map(n=>`<button type="button" class="ov-drop-item" data-ov-concept="${esc(n.key)}">
          <div class="ov-drop-main"><strong>${esc(n.name)}</strong><span>${esc((n.level_path??[]).slice(0,-1).join(' › '))}</span></div>
          <div class="ov-drop-meta"><em style="background:${paletteOf(n.subject).bg}"></em>${esc(SUBJECTS[n.subject])} · ${esc(STAGES[n.stage])} · ${degree(model,n.key)} 关联</div>
        </button>`).join('');
        drop.hidden=false;
      };
      inp.addEventListener('input',update);
      inp.addEventListener('focus',()=>{if(inp.value.trim())update();});
      document.addEventListener('click',e=>{if(!e.target.closest?.('.ov-hero-search'))drop.hidden=true;});
    }
    bindConstellationHover();
  }

  function bindConstellationHover(){
    const svg=container.querySelector('.constellation-svg');
    const tip=container.querySelector('#ov-const-tip');
    if(!svg||!tip)return;
    const clearHighlight=()=>{
      svg.classList.remove('has-hover');
      for(const el of svg.querySelectorAll('.lit'))el.classList.remove('lit');
      tip.hidden=true;
    };
    const highlightSubject=(subj,scope,ev)=>{
      svg.classList.add('has-hover');
      for(const el of svg.querySelectorAll('.lit'))el.classList.remove('lit');
      for(const el of svg.querySelectorAll(`[data-subj="${subj}"],[data-from-subj="${subj}"],[data-to-subj="${subj}"]`))el.classList.add('lit');
      const sObj=atlas.subjects.find(x=>x.subject===subj);
      const stObj=scope?sObj?.stages.find(x=>x.scope===scope):null;
      if(stObj){
        tip.innerHTML=`<strong>${esc(sObj.label)} · ${esc(STAGES[stObj.stage])}</strong>
          <div class="ov-tip-grid"><span>${num(stObj.concepts)} 知识点</span><span>${num(stObj.topics)} 主题</span><span>${num(stObj.prerequisites)} 先修边</span><span>${num(stObj.textbooks)} 规范教材</span></div>
          <div class="ov-tip-cta">点击进入「${esc(sObj.label)} · ${esc(STAGES[stObj.stage])}」宏观主题图谱 →</div>`;
      }else if(sObj){
        tip.innerHTML=`<strong>${esc(sObj.label)}（全学段）</strong>
          <div class="ov-tip-grid"><span>${num(sObj.concepts)} 知识点</span><span>${sObj.stages.map(x=>STAGES[x.stage]).join(' → ')}</span></div>
          <div class="ov-tip-cta">点击进入学科宏观图谱 →</div>`;
      }
      tip.hidden=false;
      const rect=svg.closest('.ov-const-wrap').getBoundingClientRect();
      const x=Math.min(rect.width-262,Math.max(12,(ev.clientX-rect.left)+18));
      const y=Math.min(rect.height-116,Math.max(12,(ev.clientY-rect.top)+22));
      tip.style.left=`${x}px`;
      tip.style.top=`${y}px`;
    };
    for(const node of svg.querySelectorAll('.const-node')){
      node.addEventListener('mouseenter',ev=>highlightSubject(node.dataset.subj,node.dataset.scope,ev));
      node.addEventListener('mousemove',ev=>highlightSubject(node.dataset.subj,node.dataset.scope,ev));
      node.addEventListener('mouseleave',clearHighlight);
    }
    for(const lbl of svg.querySelectorAll('.const-row-label')){
      const subj=lbl.dataset.openSubject;
      lbl.addEventListener('mouseenter',ev=>highlightSubject(subj,null,ev));
      lbl.addEventListener('mouseleave',clearHighlight);
    }
  }

  async function renderMeso(subject,requestedStage){
    currentMode='meso';
    const sObj=atlas.subjects.find(x=>x.subject===subject)??atlas.subjects[0];
    if(!sObj){renderMacro();return;}
    const stage=(requestedStage&&sObj.stages.some(x=>x.stage===requestedStage))?requestedStage:sObj.stages.slice().sort((a,b)=>b.concepts-a.concepts)[0].stage;
    currentSubject=sObj.subject;
    currentStage=stage;
    const palette=sObj.palette;
    const stInfo=sObj.stages.find(x=>x.stage===stage);
    const topicData=buildTopicDomainData(model,sObj.subject,stage);

    const stageTabs=sObj.stages.map(st=>
      `<button type="button" class="meso-stage-tab${st.stage===stage?' active':''}" data-open-subject="${esc(sObj.subject)}" data-open-stage="${esc(st.stage)}">${esc(STAGES[st.stage])} <span>${num(st.concepts)}</span></button>`
    ).join('');

    const inLinks=[...topicData.incomingStages.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([sk,cnt])=>{
      const [su,st]=sk.split('/');
      return`<button type="button" class="stage-bridge in" data-open-subject="${esc(su)}" data-open-stage="${esc(st)}">← 上游：${esc(SUBJECTS[su]??su)}·${esc(STAGES[st]??st)}（${cnt} 条先修）</button>`;
    }).join('');
    const outLinks=[...topicData.outgoingStages.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([sk,cnt])=>{
      const [su,st]=sk.split('/');
      return`<button type="button" class="stage-bridge out" data-open-subject="${esc(su)}" data-open-stage="${esc(st)}">下游：${esc(SUBJECTS[su]??su)}·${esc(STAGES[st]??st)}（${cnt} 条后继）→</button>`;
    }).join('');

    const domainCards=topicData.domains.map((d,idx)=>{
      const hubsHtml=d.hubs.map(kp=>`<button type="button" class="hub-chip" data-ov-concept="${esc(kp.key)}"><span class="hub-dot" style="background:${palette.bg}"></span>${esc(kp.name)}<small>${degree(model,kp.key)}</small></button>`).join('');
      const allList=d.kps.length>d.hubs.length?`<details class="domain-all"><summary>展开全部 ${num(d.kps.length)} 个知识点 ▾</summary><div class="domain-all-grid">${d.kps.map(kp=>`<button type="button" class="domain-leaf" data-ov-concept="${esc(kp.key)}">${esc(kp.name)}</button>`).join('')}</div></details>`:'';
      const topicExplore=d.key!=='__other'&&!d.key.startsWith('virtual:')?`<button type="button" class="domain-open-btn" data-ov-concept="${esc(d.key)}">在关系图中打开主题 ↗</button>`:'';
      return`<article class="domain-card" id="dom-${idx}" data-domain-key="${esc(d.key)}" style="--dom-accent:${palette.bg}">
        <div class="domain-head">
          <div>
            <span class="domain-idx">${String(idx+1).padStart(2,'0')}</span>
            <h3>${esc(d.name)}</h3>
          </div>
          <span class="domain-stat">${num(d.kps.length)} 知识点${d.subtopicCount?` · ${d.subtopicCount} 子主题`:''}</span>
        </div>
        <div class="domain-hubs-label">核心枢纽知识点（点击进入微观先修图谱）</div>
        <div class="domain-hubs">${hubsHtml}</div>
        <div class="domain-foot">${topicExplore}${allList}</div>
      </article>`;
    }).join('');

    container.innerHTML=`
      <section class="meso-header" style="--meso-accent:${palette.bg}">
        <div class="meso-crumb-row">
          <button type="button" class="crumb-back" data-ov-home>← 全景星图</button>
          <span class="crumb-sep">/</span>
          <span class="crumb-cur"><i style="background:${palette.bg}"></i>${esc(sObj.label)}</span>
          <span class="crumb-sep">/</span>
          <span>${esc(STAGES[stage])}</span>
          <div class="meso-stage-tabs">${stageTabs}</div>
        </div>
        <div class="meso-title-row">
          <div>
            <h1>${esc(sObj.label)} · ${esc(STAGES[stage])}</h1>
            <p class="meso-sub">宏观主题骨架与跨学段先修脉络 · 点击任意核心知识点无缝切入局部关系图与讲解例题</p>
          </div>
          <div class="ov-metrics">
            <span><strong>${num(topicData.totalKps)}</strong> 知识点</span>
            <span><strong>${num(topicData.domains.length)}</strong> 核心主题域</span>
            <span><strong>${num(stInfo?.prerequisites??topicData.internalPrereq)}</strong> 关联先修</span>
            <span id="meso-book-metric"><strong>${num(stInfo?.textbooks??0)}</strong> 规范教材</span>
          </div>
        </div>
        ${(inLinks||outLinks)?`<div class="meso-bridges">${inLinks}${outLinks}</div>`:''}
      </section>

      ${buildTopicFlowSvg(topicData,palette)}

      <section class="meso-domains-section">
        <div class="ov-card-head">
          <div>
            <span class="eyebrow">KNOWLEDGE DOMAINS &amp; HUB CONCEPTS</span>
            <h2>主题域与核心枢纽知识点</h2>
          </div>
          <span class="ov-sub-hint">每个主题域按连接度优先展示最核心的 6 个知识点，点击即进入微观图谱</span>
        </div>
        <div class="domain-grid">${domainCards}</div>
      </section>

      <section class="meso-books-section">
        <div class="ov-card-head">
          <div>
            <span class="eyebrow">MULTI-PUBLISHER TEXTBOOKS</span>
            <h2>本学段多版本教材书架（含 ChinaTextbook 全量目录）</h2>
          </div>
          <span class="ov-sub-hint" id="meso-books-hint">正在加载本学段教材与真实封面…</span>
        </div>
        <div class="meso-book-rail" id="meso-book-rail"><div class="loading-inline">正在加载教材…</div></div>
      </section>

      <dialog id="meso-toc-dialog" class="meso-toc-dialog"></dialog>
    `;

    // Wire SVG domain jump highlight
    for(const g of container.querySelectorAll('[data-domain-jump]')){
      g.addEventListener('click',()=>{
        const target=container.querySelector(`.domain-card[data-domain-key="${CSS.escape(g.dataset.domainJump)}"]`);
        if(target){
          target.scrollIntoView({behavior:'smooth',block:'center'});
          target.classList.add('flash');
          setTimeout(()=>target.classList.remove('flash'),1200);
        }
      });
    }

    // Lazily load shard resources, covers, and catalog labels for textbook gallery
    const token=`${sObj.subject}/${stage}`;
    try{
      const [res,coverCatalog,labels]=await Promise.all([getResources(sObj.subject,stage),getCoverCatalog(),getCatalogLabels()]);
      if(currentMode!=='meso'||`${currentSubject}/${currentStage}`!==token)return;
      renderMesoBooks(res,coverCatalog,labels);
    }catch(err){
      const rail=container.querySelector('#meso-book-rail');
      if(rail)rail.innerHTML=`<div class="empty-state">教材列表加载失败：${esc(err.message)}</div>`;
    }
  }

  function renderMesoBooks(res,coverCatalog,labels){
    const rail=container.querySelector('#meso-book-rail');
    const hint=container.querySelector('#meso-books-hint');
    const metric=container.querySelector('#meso-book-metric');
    if(!rail)return;

    // Combine canonical books + sourceViews (deduplicating canonical counterparts linked by sourceViews)
    const svList=res.sourceViews??[];
    const linkedCanonIds=new Set();
    const entries=[];
    for(const sv of svList){
      for(const cid of sv.existing_textbook_ids??[])linkedCanonIds.add(cid);
      const book=sv.textbook;
      if(!book)continue;
      const cover=resolveCover(book,coverCatalog,sv.existing_textbook_ids);
      entries.push({
        id:sv.source_id,
        book,
        cover,
        chapters:sv.chapters??[],
        chapterConcepts:sv.chapterConcepts??{},
        teachesCount:sv.teaches?.length??0,
        sourceUrl:sourceUrl(sv),
        isSource:true
      });
    }
    for(const cb of res.textbooks??[]){
      if(linkedCanonIds.has(cb.textbook_id))continue;
      const cover=resolveCover(cb,coverCatalog);
      const chs=(res.chapters??[]).filter(c=>c.textbook_id===cb.textbook_id);
      entries.push({
        id:cb.textbook_id,
        book:cb,
        cover,
        chapters:chs,
        chapterConcepts:res.chapterConcepts??{},
        teachesCount:chs.reduce((s,c)=>s+(res.chapterConcepts?.[c.chapter_id]?.length??0),0),
        sourceUrl:null,
        isSource:false
      });
    }

    // Natural logical ordering: real covers & parsed chapters first, then publisher, then grade/volume order (m1<m2<m3<sm1<sm2)
    const volRank=b=>{
      const g=Number((String(b.grade||'').match(/\d+/)||[])[0]||0);
      const v=String(b.volume||'');
      let vr=500;
      const mm=v.match(/^m(\d+)$/);const sm=v.match(/^sm(\d+)$/);
      if(mm)vr=100+Number(mm[1]);
      else if(sm)vr=200+Number(sm[1]);
      else if(v.startsWith('vol1'))vr=10;
      else if(v.startsWith('vol2'))vr=20;
      else if(v.startsWith('volall'))vr=30;
      return g*1000+vr;
    };
    entries.sort((a,b)=>
      Number(Boolean(b.cover))-Number(Boolean(a.cover))||
      Number(b.chapters.length>0)-Number(a.chapters.length>0)||
      String(a.book.publisher??'').localeCompare(String(b.book.publisher??''),'zh')||
      volRank(a.book)-volRank(b.book)||
      String(a.book.volume_label??a.book.volume??'').localeCompare(String(b.book.volume_label??b.book.volume??''),'zh')
    );
    shelfBooks=entries;

    const withCover=entries.filter(e=>e.cover).length;
    const withCh=entries.filter(e=>e.chapters.length>0).length;
    if(metric)metric.innerHTML=`<strong>${num(entries.length)}</strong> 教材卷册`;
    if(hint)hint.textContent=`共 ${num(entries.length)} 册 · ${num(withCover)} 册实拍封面 · ${num(withCh)} 册已析目录 · 点击任意教材查看原书目录`;

    if(!entries.length){
      rail.innerHTML='<div class="empty-state">当前学段暂无收录教材</div>';
      return;
    }

    rail.innerHTML=entries.slice(0,48).map((e,idx)=>{
      const subjLabel=SUBJECTS[e.book.subject]??e.book.subject;
      const vol=volumeLabel(e.book);
      const pub=publisherLabel(e.book);
      const fb=renderBookFallback(e.book,subjLabel,vol,pub);
      const img=e.cover?`<img class="textbook-cover" src="${esc(e.cover.asset)}" alt="${esc(pub)} ${esc(vol)}" loading="lazy" decoding="async">`:'';
      return`<button type="button" class="meso-book-card" data-meso-book="${idx}">
        <span class="meso-book-cover">${fb}${img}</span>
        <span class="meso-book-info">
          <strong>${esc(vol)}</strong>
          <small>${esc(pub)}</small>
          <em>${e.chapters.length?`${e.chapters.length} 章`:'元信息已收录'}${e.teachesCount?` · ${e.teachesCount} 关联`:''}</em>
        </span>
      </button>`;
    }).join('')+(entries.length>48?`<div class="meso-book-more">已展示前 48 册（共 ${entries.length} 册）</div>`:'');

    for(const btn of rail.querySelectorAll('[data-meso-book]')){
      btn.onclick=()=>openTocDialog(shelfBooks[Number(btn.dataset.mesoBook)],labels);
    }
  }

  function openTocDialog(entry,labels){
    const dlg=container.querySelector('#meso-toc-dialog');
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
    }).join('')}</ol>`:'<p class="empty-state">该册 PDF 为扫描版或自定义编码字体，按零编造原则仅保留卷册元信息与原文件链接。</p>';

    dlg.innerHTML=`
      <div class="dialog-header">
        <div class="meso-dlg-book">
          <span class="meso-book-cover sm">${fb}${img}</span>
          <div>
            <div class="eyebrow">${esc(pub)} · ${esc(STAGES[entry.book.stage]??'')}</div>
            <h2>${esc(subj)} · ${esc(vol)}${entry.book.variant?` ${esc(entry.book.variant)}`:''}</h2>
            <p class="meso-dlg-meta">${entry.chapters.length} 章节 · ${entry.teachesCount} 条知识点关联${entry.sourceUrl?` · <a href="${esc(entry.sourceUrl)}" target="_blank" rel="noopener noreferrer">ChinaTextbook PDF 原文件 ↗</a>`:''}</p>
          </div>
        </div>
        <button type="button" class="icon-button" data-close-toc aria-label="关闭">×</button>
      </div>
      <div class="meso-dlg-body">${chHtml}</div>
    `;
    dlg.querySelector('[data-close-toc]').onclick=()=>dlg.close();
    dlg.onclick=e=>{if(e.target===dlg)dlg.close();};
    dlg.showModal();
  }

  // Delegated click handler for entire overview container
  container.addEventListener('click',e=>{
    const home=e.target.closest('[data-ov-home]');
    if(home){onOpenOverview();return;}
    const conceptBtn=e.target.closest('[data-ov-concept]');
    if(conceptBtn){
      const dlg=container.querySelector('#meso-toc-dialog');
      if(dlg?.open)dlg.close();
      onOpenConcept(conceptBtn.dataset.ovConcept);
      return;
    }
    const subjBtn=e.target.closest('[data-open-subject]');
    if(subjBtn){
      onOpenSubject(subjBtn.dataset.openSubject,subjBtn.dataset.openStage||'');
    }
  });
  container.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){
      const target=e.target.closest('[data-open-subject]');
      if(target&&target.tagName!=='BUTTON'){
        e.preventDefault();
        onOpenSubject(target.dataset.openSubject,target.dataset.openStage||'');
      }
    }
  });

  return{
    renderMacro,
    renderMeso,
    focusSearch:()=>container.querySelector('#ov-search-input')?.focus()
  };
}
