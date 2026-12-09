import {STAGES} from './model.mjs';
import {routeCapsuleEdges} from './edge-routes.mjs';

const NS='http://www.w3.org/2000/svg';
const colors={
  focus:{fill:'#1d1f1b',stroke:'#1d1f1b',text:'#ffffff',dot:'#dff48e',edge:'#1d1f1b'},
  prerequisite:{fill:'#fffefa',stroke:'#e1ddd4',text:'#1f221d',dot:'#c47c2b',edge:'#c4853b'},
  successor:{fill:'#fffefa',stroke:'#e1ddd4',text:'#1f221d',dot:'#228260',edge:'#338b6b'},
  topic:{fill:'#f3f1ea',stroke:'#dcd8cd',text:'#50544b',dot:'#3f5a8a',edge:'#7388a6'},
  extension:{fill:'#faf9f5',stroke:'#e7e4dc',text:'#5a5e55',dot:'#7e8279',edge:'#9aa097'}
};
const roleNames={focus:'当前知识点',prerequisite:'前置知识',successor:'后继知识',topic:'所属主题',extension:'延伸关联'};
const STAGE_ORDER={primary:0,junior:1,senior:2,university:3};
const BREAK_BEFORE=new Set(['与','和','及','或','跟','同','对','在','的']);
const BREAK_AFTER=new Set(['、','，','；','：','·',' ','-','/']);
const NO_START=new Set(['、','，','。','；','：','）','】','》','”',')',']','%',',','.']);
const NO_END=new Set(['（','(','【','《','“']);
const LATIN_CH=/[A-Za-z0-9]/;

function el(tag,attrs={},text){const n=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;}
function units(text){return Array.from(text).reduce((sum,c)=>sum+(/[^\u0000-\u00ff]/u.test(c)?1:.58),0);}
export function relationLabel(type){return type==='REFINES'?'属于主题':type==='RELATED'?'相关概念':'先修关系';}

function bestSplit(chars,max,suffix=''){
  const n=chars.length,suffixUnits=units(suffix);
  const candidates=[];
  for(let i=1;i<n;i++){
    const l1=chars.slice(0,i).join(''),l2=chars.slice(i).join('');
    const u1=units(l1),u2=units(l2)+suffixUnits;
    if(u1>max||u2>max)continue;
    const prev=chars[i-1],next=chars[i];
    let score=Math.abs(u1-u2);
    const minLen=Math.min(i,n-i);
    if(NO_START.has(next)||NO_END.has(prev))score+=42;
    if(LATIN_CH.test(prev)&&LATIN_CH.test(next))score+=35;
    if(next==='与'||next==='和'||next==='及'||next==='或')score-=5.8;
    else if(BREAK_AFTER.has(prev))score-=4.8;
    else if(BREAK_BEFORE.has(next)&&next!=='的')score-=2.4;
    else if(prev==='的'&&i>=4&&n-i>=3)score-=1.2;
    candidates.push({l1,l2:l2+suffix,minLen,score,i});
  }
  if(!candidates.length)return null;
  const hasBalanced=candidates.some(c=>c.minLen>=3);
  const pool=hasBalanced?candidates.filter(c=>c.minLen>=3):candidates;
  pool.sort((a,b)=>a.score-b.score||a.i-b.i);
  return[pool[0].l1,pool[0].l2];
}

export function capsuleLabel(name,focus=false){
  const max=focus?15:14,fontSize=focus?15:13.5;
  const raw=String(name??''),chars=Array.from(raw);
  let lines;
  if(!chars.length||units(raw)<=max){
    lines=[raw];
  }else{
    const full=bestSplit(chars,max);
    if(full){
      lines=full;
    }else{
      let cut=null;
      for(let k=chars.length-1;k>=2;k--){
        cut=bestSplit(chars.slice(0,k),max,'…');
        if(cut)break;
      }
      if(cut){
        lines=cut;
      }else{
        let first='',w=0;
        for(const c of chars){if(w+units(c)>max-1)break;first+=c;w+=units(c);}
        lines=[first,'…'];
      }
    }
  }
  return{lines,fontSize,w:Math.max(focus?142:92,Math.ceil(Math.max(...lines.map(units))*fontSize)+42),h:lines.length>1?(focus?60:54):(focus?48:38)};
}

function visualRole(n){return n.role==='focus'?'focus':n.role==='topic'?'topic':n.depth>1?'extension':n.role==='prerequisite'?'prerequisite':'successor';}
function nodeRank(n){
  if(n.role==='focus')return 0;
  if(n.role==='topic')return null;
  const d=Math.max(1,Number.isFinite(n.depth)?Math.round(n.depth):1);
  return n.role==='prerequisite'?-d:d;
}

export function capsuleBoundary(n,dx,dy,padding=0){
  const length=Math.hypot(dx,dy);
  if(length<1e-8)return{x:n.x,y:n.y};
  const pad=Math.max(0,Number.isFinite(padding)?padding:0);
  const ux=dx/length,uy=dy/length,r=n.h/2+pad,c=Math.max(0,(n.w-n.h)/2);
  let lo=0,hi=Math.hypot(n.w/2+pad,r)+1;
  for(let i=0;i<24;i++){
    const t=(lo+hi)/2,qx=Math.max(Math.abs(ux*t)-c,0),qy=uy*t;
    if(qx*qx+qy*qy<=r*r)lo=t;else hi=t;
  }
  return{x:n.x+ux*lo,y:n.y+uy*lo};
}

function countPairCrossings(leftItems,rightItems,adjRight){
  const posL=new Map(leftItems.map((it,i)=>[it.uid,i]));
  const posR=new Map(rightItems.map((it,i)=>[it.uid,i]));
  const segs=[];
  for(const it of leftItems){
    const u=posL.get(it.uid);
    for(const rUid of adjRight.get(it.uid)??[]){
      const v=posR.get(rUid);
      if(v!==undefined)segs.push([u,v]);
    }
  }
  let cross=0;
  for(let i=0;i<segs.length;i++){
    const [u1,v1]=segs[i];
    for(let j=i+1;j<segs.length;j++){
      const [u2,v2]=segs[j];
      if((u1-u2)*(v1-v2)<0)cross++;
    }
  }
  return cross;
}

function totalLayerCrossings(ranks,cols,adjRight){
  let sum=0;
  for(let i=0;i<ranks.length-1;i++)sum+=countPairCrossings(cols.get(ranks[i]),cols.get(ranks[i+1]),adjRight);
  return sum;
}

function segHitsBox(x1,y1,x2,y2,n,pad=7){
  const minX=n.x-n.w/2-pad,maxX=n.x+n.w/2+pad,minY=n.y-n.h/2-pad,maxY=n.y+n.h/2+pad;
  if(Math.max(x1,x2)<minX||Math.min(x1,x2)>maxX||Math.max(y1,y2)<minY||Math.min(y1,y2)>maxY)return false;
  let t0=0,t1=1;
  const dx=x2-x1,dy=y2-y1;
  const clip=(p,q)=>{
    if(Math.abs(p)<1e-9)return q>=0;
    const r=q/p;
    if(p<0){if(r>t1)return false;if(r>t0)t0=r;}
    else{if(r<t0)return false;if(r<t1)t1=r;}
    return true;
  };
  return clip(-dx,x1-minX)&&clip(dx,maxX-x1)&&clip(-dy,y1-minY)&&clip(dy,maxY-y1);
}

function polylineHits(pts,nodes,aId,bId){
  for(let k=0;k<pts.length-1;k++){
    const p0=pts[k],p1=pts[k+1];
    for(const n of nodes){
      if(n.id===aId||n.id===bId)continue;
      if(segHitsBox(p0.x,p0.y,p1.x,p1.y,n,10))return true;
    }
  }
  return false;
}

function polylineLen(pts){
  let s=0;
  for(let k=0;k<pts.length-1;k++)s+=Math.hypot(pts[k+1].x-pts[k].x,pts[k+1].y-pts[k].y);
  return s;
}

function roundedOrthPath(pts,r=12){
  if(pts.length<2)return'';
  if(pts.length===2)return`M${pts[0].x} ${pts[0].y}L${pts[1].x} ${pts[1].y}`;
  let d=`M${pts[0].x} ${pts[0].y}`;
  for(let i=1;i<pts.length-1;i++){
    const p0=pts[i-1],p1=pts[i],p2=pts[i+1];
    const d1=Math.hypot(p1.x-p0.x,p1.y-p0.y),d2=Math.hypot(p2.x-p1.x,p2.y-p1.y);
    const rad=Math.min(r,d1/2,d2/2);
    if(rad<1){d+=`L${p1.x} ${p1.y}`;continue;}
    const sx=p1.x-(p1.x-p0.x)/d1*rad,sy=p1.y-(p1.y-p0.y)/d1*rad;
    const ex=p1.x+(p2.x-p1.x)/d2*rad,ey=p1.y+(p2.y-p1.y)/d2*rad;
    d+=`L${sx} ${sy}Q${p1.x} ${p1.y} ${ex} ${ey}`;
  }
  const last=pts[pts.length-1];
  return d+`L${last.x} ${last.y}`;
}

export function layoutCapsules(data,width,height){
  const nodes=data.nodes.map(n=>({
    ...n,
    ...capsuleLabel(n.name??n.key??'',n.role==='focus'),
    visualRole:visualRole(n),
    rank:nodeRank(n),
    uid:`n:${n.id}`,
    degree:0
  }));
  const byId=new Map(nodes.map(n=>[n.id,n])),seen=new Set(),edges=[];
  for(const e of data.edges){
    const a=byId.get(e.from),b=byId.get(e.to),sig=`${e.from}\u0000${e.to}\u0000${e.type}`;
    if(a&&b&&!seen.has(sig)){seen.add(sig);edges.push({...e,a,b,waypoints:[]});a.degree++;b.degree++;}
  }

  const cols=new Map();
  const topics=[];
  for(const n of nodes){
    if(n.rank===null)topics.push(n);
    else{
      if(!cols.has(n.rank))cols.set(n.rank,[]);
      cols.get(n.rank).push(n);
    }
  }
  const stableCmp=(a,b)=>(STAGE_ORDER[a.stage]??9)-(STAGE_ORDER[b.stage]??9)||String(a.key??'').localeCompare(String(b.key??''))||Number(a.id)-Number(b.id);
  for(const list of cols.values())list.sort(stableCmp);
  topics.sort(stableCmp);
  for(const r of [...cols.keys()]){
    const list=cols.get(r);
    if(r===0||list.length<=6)continue;
    const sign=r>0?1:-1;
    const further=new Map(list.map(n=>[n.id,0]));
    for(const e of edges){
      if(e.a.rank===r&&e.b.rank!==null&&Math.abs(e.b.rank)>Math.abs(r))further.set(e.a.id,(further.get(e.a.id)??0)+1);
      if(e.b.rank===r&&e.a.rank!==null&&Math.abs(e.a.rank)>Math.abs(r))further.set(e.b.id,(further.get(e.b.id)??0)+1);
    }
    const ordered=[...list].sort((a,b)=>(further.get(a.id)??0)-(further.get(b.id)??0)||stableCmp(a,b));
    const chunks=Math.ceil(ordered.length/6),per=Math.ceil(ordered.length/chunks);
    cols.set(r,ordered.slice(0,per));
    for(let c=1;c<chunks;c++){
      const sub=ordered.slice(c*per,(c+1)*per);
      if(!sub.length)continue;
      const subRank=Number((r+sign*(0.8*c/chunks)).toFixed(3));
      for(const n of sub)n.rank=subRank;
      cols.set(subRank,sub);
    }
  }

  const ranks=[...cols.keys()].sort((a,b)=>a-b);
  const rankIndex=new Map(ranks.map((r,i)=>[r,i]));
  const adjRight=new Map(),adjLeft=new Map();
  const addLink=(u,v)=>{
    if(!adjRight.has(u))adjRight.set(u,[]);
    if(!adjLeft.has(v))adjLeft.set(v,[]);
    adjRight.get(u).push(v);adjLeft.get(v).push(u);
  };

  let wpSeq=0;
  for(const e of edges){
    if(e.a.rank===null||e.b.rank===null||e.a.rank===e.b.rank)continue;
    const iA=rankIndex.get(e.a.rank),iB=rankIndex.get(e.b.rank);
    const leftFirst=iA<iB;
    const lo=leftFirst?iA:iB,hi=leftFirst?iB:iA;
    let prevUid=leftFirst?e.a.uid:e.b.uid;
    const wps=[];
    for(let idx=lo+1;idx<hi;idx++){
      const r=ranks[idx];
      const wp={uid:`wp:${wpSeq++}`,virtual:true,rank:r,w:10,h:12,x:0,y:0};
      cols.get(r).push(wp);
      wps.push(wp);
      addLink(prevUid,wp.uid);
      prevUid=wp.uid;
    }
    addLink(prevUid,leftFirst?e.b.uid:e.a.uid);
    e.waypoints=leftFirst?wps:wps.reverse();
  }

  const snapshot=()=>new Map(ranks.map(r=>[r,[...cols.get(r)]]));
  const totalEdgeSpan=()=>{
    let span=0;
    for(let i=0;i<ranks.length-1;i++){
      const L=cols.get(ranks[i]),R=cols.get(ranks[i+1]);
      const pL=new Map(L.map((it,idx)=>[it.uid,L.length===1?.5:idx/(L.length-1)]));
      const pR=new Map(R.map((it,idx)=>[it.uid,R.length===1?.5:idx/(R.length-1)]));
      for(const it of L){
        const u=pL.get(it.uid);
        for(const rUid of adjRight.get(it.uid)??[]){
          const v=pR.get(rUid);
          if(v!==undefined)span+=Math.abs(u-v);
        }
      }
    }
    return span;
  };
  let bestCols=snapshot(),bestScore=totalLayerCrossings(ranks,cols,adjRight),bestSpan=totalEdgeSpan();
  const sweep=(fromIdx,toIdx,step,neighborMap)=>{
    for(let idx=fromIdx;idx!==toIdx;idx+=step){
      const prevRank=ranks[idx-step],curRank=ranks[idx];
      const prevList=cols.get(prevRank),curList=cols.get(curRank);
      const prevDen=Math.max(1,prevList.length-1);
      const prevPos=new Map(prevList.map((it,i)=>[it.uid,prevList.length===1?.5:i/prevDen]));
      const curPos=new Map(curList.map((it,i)=>[it.uid,i]));
      const scored=curList.map(it=>{
        const nbrs=(neighborMap.get(it.uid)??[]).map(u=>prevPos.get(u)).filter(v=>v!==undefined);
        const bary=nbrs.length?nbrs.reduce((s,v)=>s+v,0)/nbrs.length:(curPos.get(it.uid)/Math.max(1,curList.length-1));
        return{it,bary,orig:curPos.get(it.uid)};
      });
      scored.sort((a,b)=>a.bary-b.bary||a.orig-b.orig);
      cols.set(curRank,scored.map(s=>s.it));
    }
  };
  for(let iter=0;iter<6;iter++){
    if(ranks.length>1){
      sweep(1,ranks.length,1,adjLeft);
      let s=totalLayerCrossings(ranks,cols,adjRight),sp=totalEdgeSpan();
      if(s<bestScore||(s===bestScore&&sp<bestSpan-1e-6)){bestScore=s;bestSpan=sp;bestCols=snapshot();}
      sweep(ranks.length-2,-1,-1,adjRight);
      s=totalLayerCrossings(ranks,cols,adjRight);sp=totalEdgeSpan();
      if(s<bestScore||(s===bestScore&&sp<bestSpan-1e-6)){bestScore=s;bestSpan=sp;bestCols=snapshot();}
    }
  }
  for(const [r,list]of bestCols.entries())cols.set(r,[...list]);
  for(let pass=0;pass<6;pass++){
    let improved=false;
    for(let idx=0;idx<ranks.length;idx++){
      const r=ranks[idx],list=cols.get(r);
      for(let i=0;i<list.length-1;i++){
        const before=totalLayerCrossings(ranks,cols,adjRight),beforeSp=totalEdgeSpan();
        [list[i],list[i+1]]=[list[i+1],list[i]];
        const after=totalLayerCrossings(ranks,cols,adjRight),afterSp=totalEdgeSpan();
        if(after<before||(after===before&&afterSp<beforeSp-1e-6))improved=true;
        else[list[i],list[i+1]]=[list[i+1],list[i]];
      }
    }
    if(!improved)break;
  }

  const sparse=nodes.length<=10;
  const gutter=sparse?78:74;
  const colMaxW=new Map();
  for(const r of ranks){
    const real=cols.get(r).filter(it=>!it.virtual);
    colMaxW.set(r,real.length?Math.max(...real.map(n=>n.w)):120);
  }
  const colX=new Map();
  let cursor=0;
  for(let i=0;i<ranks.length;i++){
    const r=ranks[i],cw=colMaxW.get(r);
    if(i===0)colX.set(r,0);
    else{
      const prevR=ranks[i-1];
      cursor=colX.get(prevR)+colMaxW.get(prevR)/2+gutter+cw/2;
      colX.set(r,cursor);
    }
  }
  const originX=colX.get(0)??0;
  for(const r of ranks)colX.set(r,colX.get(r)-originX);

  const rowGap=62;
  const pairGap=(prev,cur)=>prev.virtual&&cur.virtual?14:(prev.virtual||cur.virtual?26:rowGap);
  let minMainY=0,maxMainY=0,minMainX=0,maxMainX=0,hasMain=false;
  for(const r of ranks){
    const list=cols.get(r),x=colX.get(r);
    const totalH=list.reduce((s,it,i)=>s+it.h+(i?pairGap(list[i-1],it):0),0);
    let y=-totalH/2;
    for(let i=0;i<list.length;i++){
      const it=list[i];
      if(i)y+=pairGap(list[i-1],it);
      it.x=x;it.y=y+it.h/2;
      y+=it.h;
      if(!it.virtual){
        minMainY=hasMain?Math.min(minMainY,it.y-it.h/2):it.y-it.h/2;
        maxMainY=hasMain?Math.max(maxMainY,it.y+it.h/2):it.y+it.h/2;
        minMainX=hasMain?Math.min(minMainX,it.x-it.w/2):it.x-it.w/2;
        maxMainX=hasMain?Math.max(maxMainX,it.x+it.w/2):it.x+it.w/2;
        hasMain=true;
      }
    }
  }
  const focusNode=nodes.find(n=>n.role==='focus');
  if(focusNode&&cols.get(0)?.length===1){focusNode.x=0;focusNode.y=0;}

  if(topics.length){
    const topicScore=t=>{
      const linked=edges.filter(e=>e.to===t.id||e.from===t.id).map(e=>e.from===t.id?e.b:e.a).filter(x=>x.rank!==null);
      if(!linked.length)return 0;
      return linked.reduce((s,x)=>s+x.x,0)/linked.length;
    };
    topics.sort((a,b)=>topicScore(a)-topicScore(b)||stableCmp(a,b));
    const maxRowW=Math.max(540,hasMain?maxMainX-minMainX:540);
    const topicGap=64,rows=[];
    let row=[],rowW=0;
    for(const t of topics){
      const nextW=row.length?rowW+topicGap+t.w:t.w;
      if(row.length&&nextW>maxRowW){rows.push({items:row,w:rowW});row=[t];rowW=t.w;}
      else{row.push(t);rowW=nextW;}
    }
    if(row.length)rows.push({items:row,w:rowW});
    const shelfCenterX=hasMain?(minMainX+maxMainX)/2:0;
    let shelfBottom=(hasMain?minMainY:0)-66;
    for(let rIdx=rows.length-1;rIdx>=0;rIdx--){
      const {items,w:rw}=rows[rIdx];
      const rh=Math.max(...items.map(t=>t.h));
      let tx=shelfCenterX-rw/2;
      for(const t of items){
        t.x=tx+t.w/2;t.y=shelfBottom-rh/2;
        tx+=t.w+topicGap;
      }
      shelfBottom-=rh+62;
    }
  }
  return{nodes,edges};
}

export function capsuleFit(nodes,width,height){
  if(!nodes.length)return{zoom:1,pan:{x:0,y:0}};
  const left=Math.min(...nodes.map(n=>n.x-n.w/2-22)),right=Math.max(...nodes.map(n=>n.x+n.w/2+22));
  const top=Math.min(...nodes.map(n=>n.y-n.h/2-18)),bottom=Math.max(...nodes.map(n=>n.y+n.h/2+18));
  const inset={x:width<500?18:40,top:height>520?54:20,bottom:width<500?58:68};
  const usableW=Math.max(1,width-inset.x*2),usableH=Math.max(1,height-inset.top-inset.bottom);
  const maxZoom=nodes.length<=10?1.16:1.06;
  const zoom=Math.min(maxZoom,usableW/(right-left),usableH/(bottom-top));
  return{zoom,pan:{x:width/2-(left+right)/2*zoom,y:inset.top+usableH/2-(top+bottom)/2*zoom}};
}
export function capsuleInitialView(nodes,width,height){
  const fitted=capsuleFit(nodes,width,height);
  if(width>=640||fitted.zoom>=.9)return fitted;
  const focus=nodes.find(n=>n.role==='focus')??nodes[0];
  return focus?{zoom:.9,pan:{x:width/2-focus.x*.9,y:(height-40)/2-focus.y*.9}}:fitted;
}

export class NetworkView{
  constructor(svg,onSelect,tooltip){
    this.svg=svg;this.onSelect=onSelect;this.tooltip=tooltip;this.zoom=1;this.pan={x:0,y:0};
    svg.addEventListener('wheel',e=>{
      e.preventDefault();
      const r=this.svg.getBoundingClientRect();
      this.scale(e.deltaY<0?1.12:1/1.12,{x:e.clientX-r.left,y:e.clientY-r.top});
    },{passive:false});
    svg.addEventListener('pointerdown',e=>this.down(e));
    svg.addEventListener('pointermove',e=>this.move(e));
    svg.addEventListener('pointerup',e=>this.up(e));
    svg.addEventListener('pointercancel',()=>{if(this.drag){this.drag=null;this.update();}});
    svg.addEventListener('keydown',e=>{
      if(e.key==='Escape'){this.highlight(null);this.tooltip.hidden=true;return;}
      const id=e.target.closest('[data-node]')?.dataset.node;
      if(id!==undefined&&(e.key==='Enter'||e.key===' ')){e.preventDefault();this.onSelect(this.nodeById.get(Number(id)).key);}
    });
  }
  highlight(id){
    this.svg.classList.toggle('has-hover',id!==null);
    if(id===null){
      this.nodeEls?.forEach(g=>g.classList.remove('is-linked'));
      this.lineEls?.forEach(p=>p.classList.remove('is-linked'));
      return;
    }
    const linked=this.adj?.get(id)??new Set([id]);
    this.nodeEls?.forEach((g,i)=>g.classList.toggle('is-linked',linked.has(this.nodes[i].id)));
    this.lineEls?.forEach((p,i)=>{const e=this.edges[i];p.classList.toggle('is-linked',e.from===id||e.to===id);});
  }
  showNodeTooltip(n,clientX,clientY){
    this.tooltip.hidden=false;
    const layer=n.depth>1?` · 第 ${n.depth} 层`:'';
    const cta=n.role==='focus'?'':' · 点击切换';
    this.tooltip.textContent=`${n.name} · ${STAGES[n.stage]??''}${roleNames[n.visualRole]?' · '+roleNames[n.visualRole]:''}${layer}${cta}`;
    const r=this.svg.getBoundingClientRect();
    let x,y;
    if(clientX!=null&&clientY!=null){x=clientX-r.left+14;y=clientY-r.top-38;}
    else{x=this.pan.x+n.x*this.zoom+12;y=this.pan.y+(n.y-n.h/2)*this.zoom-40;}
    this.tooltip.style.left=Math.max(10,Math.min(x,this.w-270))+'px';
    this.tooltip.style.top=Math.max(10,Math.min(y,this.h-44))+'px';
  }
  render(data){
    this.data=data;this.w=Math.max(this.svg.clientWidth,300);this.h=Math.max(this.svg.clientHeight,300);
    this.svg.setAttribute('viewBox',`0 0 ${this.w} ${this.h}`);this.svg.replaceChildren();this.svg.classList.remove('has-hover');
    this.tooltip.hidden=true;
    const defs=el('defs');
    for(const role of ['prerequisite','successor','topic','related']){
      const fill=role==='related'?'#8b8d84':colors[role].edge;
      const marker=el('marker',{id:`${role}-arrow`,viewBox:'0 0 10 10',refX:8.5,refY:5,markerWidth:5.5,markerHeight:5.5,orient:'auto-start-reverse'});
      marker.append(el('path',{d:'M1 1.6L8.8 5L1 8.4Q2.8 5 1 1.6Z',fill}));defs.append(marker);
    }
    this.svg.append(defs);this.group=el('g');this.svg.append(this.group);
    const layout=layoutCapsules(data,this.w,this.h);this.nodes=layout.nodes;this.edges=layout.edges;
    this.nodeById=new Map(this.nodes.map(n=>[n.id,n]));
    this.adj=new Map(this.nodes.map(n=>[n.id,new Set([n.id])]));
    for(const e of this.edges){this.adj.get(e.from)?.add(e.to);this.adj.get(e.to)?.add(e.from);}
    this.lineEls=this.edges.map(e=>{
      const isIndirect=(e.a.depth>1&&e.a.role!=='topic')||(e.b.depth>1&&e.b.role!=='topic');
      const role=e.type==='REFINES'?'topic':e.type==='RELATED'?'related':(e.a.role==='prerequisite'||e.b.role==='prerequisite')?'prerequisite':'successor';
      const line=el('path',{class:`graph-edge ${role}${isIndirect?' indirect-edge':''}`,'data-relation':e.type,'marker-end':`url(#${role}-arrow)`});
      line.append(el('title',{},`${e.a.name} → ${e.b.name}\n${relationLabel(e.type)}${e.rationale?'\n'+e.rationale:''}`));
      this.group.append(line);return line;
    });
    this.nodeEls=this.nodes.map(n=>{
      const g=el('g',{class:`graph-node capsule-node role-${n.visualRole} ${n.role==='focus'?'selected':''} ${n.depth>1&&n.role!=='focus'?'indirect':''}`,'data-node':n.id,tabindex:0,role:'button','aria-label':`查看${n.name}`});
      const c=colors[n.visualRole],rx=Math.min(n.role==='focus'?16:13,n.h/2);
      const dotColor=n.role==='focus'?c.dot:n.role==='prerequisite'?colors.prerequisite.dot:n.role==='successor'?colors.successor.dot:n.role==='topic'?colors.topic.dot:c.dot;
      const dotR=n.role==='focus'?4.2:3.6;
      g.append(el('rect',{x:-n.w/2-6,y:-n.h/2-6,width:n.w+12,height:n.h+12,rx:rx+6,class:'node-hit',fill:'transparent'}));
      if(n.role==='focus')g.append(el('rect',{x:-n.w/2-5,y:-n.h/2-5,width:n.w+10,height:n.h+10,rx:rx+4,class:'node-ring',fill:'none',stroke:'rgba(29,31,27,0.14)','stroke-width':1.5}));
      g.append(el('rect',{x:-n.w/2,y:-n.h/2,width:n.w,height:n.h,rx,class:`node-pill ${n.role==='focus'?'node-focus-inner':''}`,fill:c.fill,stroke:c.stroke,'stroke-width':n.role==='focus'?1.5:1}));
      g.append(el('circle',{cx:-n.w/2+16,cy:0,r:dotR,class:'node-dot',fill:dotColor}));
      const text=el('text',{'text-anchor':'middle',x:8,y:n.lines.length===1?4.8:-(n.fontSize+3)/2+4.8,class:'node-label',fill:c.text,'font-size':n.fontSize,'font-weight':n.role==='focus'?600:500});
      n.lines.forEach((line,i)=>text.append(el('tspan',{x:8,dy:i?n.fontSize+3:0},line)));g.append(text,el('title',{},n.name));
      g.addEventListener('pointerenter',e=>{if(this.drag)return;this.highlight(n.id);this.showNodeTooltip(n,e.clientX,e.clientY);});
      g.addEventListener('pointerleave',()=>{this.highlight(null);this.tooltip.hidden=true;});
      g.addEventListener('focus',()=>{this.highlight(n.id);this.showNodeTooltip(n);});
      g.addEventListener('blur',()=>{this.highlight(null);this.tooltip.hidden=true;});
      this.group.append(g);return g;
    });
    this.customPos=false;
    const initial=capsuleInitialView(this.nodes,this.w,this.h);
    this.zoom=initial.zoom;this.pan=initial.pan;this.fitZoom=capsuleFit(this.nodes,this.w,this.h).zoom;
    this.apply();this.update();
  }
  update(){
    this.nodeEls?.forEach((g,i)=>g.setAttribute('transform',`translate(${this.nodes[i].x},${this.nodes[i].y})`));
    if(this.customPos){
      const paths=routeCapsuleEdges(this.nodes??[],this.edges??[]);
      this.lineEls?.forEach((p,i)=>p.setAttribute('d',paths[i]));
      return;
    }
    const mainNodes=this.nodes.filter(n=>n.role!=='topic');
    const skyY=mainNodes.length?Math.min(...mainNodes.map(n=>n.y-n.h/2))-26:-80;
    const minAllX=this.nodes.length?Math.min(...this.nodes.map(n=>n.x-n.w/2)):0;
    const maxAllX=this.nodes.length?Math.max(...this.nodes.map(n=>n.x+n.w/2)):0;
    const colExtents=new Map();
    for(const n of mainNodes){
      const r=n.rank;
      const cur=colExtents.get(r)??{minX:Infinity,maxX:-Infinity};
      cur.minX=Math.min(cur.minX,n.x-n.w/2);cur.maxX=Math.max(cur.maxX,n.x+n.w/2);
      colExtents.set(r,cur);
    }

    const outPorts=new Map(),inPorts=new Map();
    for(let i=0;i<this.edges.length;i++){
      const e=this.edges[i];
      if(e.type==='REFINES'||e.a.role==='topic'||e.b.role==='topic')continue;
      if(Math.abs(e.b.x-e.a.x)<Math.max(e.a.w,e.b.w)*.55)continue;
      const dir=e.b.x>=e.a.x?'R':'L';
      const kOut=`${e.a.id}:${dir}`,kIn=`${e.b.id}:${dir==='R'?'L':'R'}`;
      if(!outPorts.has(kOut))outPorts.set(kOut,[]);
      if(!inPorts.has(kIn))inPorts.set(kIn,[]);
      const firstY=e.waypoints?.length?e.waypoints[0].y:e.b.y;
      const lastY=e.waypoints?.length?e.waypoints[e.waypoints.length-1].y:e.a.y;
      outPorts.get(kOut).push({i,otherY:firstY});
      inPorts.get(kIn).push({i,otherY:lastY});
    }
    const portOffset=new Map(),hubFan=new Map();
    const assignPorts=(bucket,tag)=>{
      for(const [k,items]of bucket.entries()){
        items.sort((a,b)=>a.otherY-b.otherY||a.i-b.i);
        const node=this.nodeById.get(Number(k.split(':')[0]));
        const maxOff=Math.max(0,node.h/2-11);
        const span=Math.min(maxOff,items.length*3.2);
        if(tag==='s')hubFan.set(k,items.length);
        items.forEach((it,idx)=>{
          const frac=items.length===1?0:(idx/(items.length-1)*2-1);
          portOffset.set(`${tag}:${it.i}`,frac*span);
        });
      }
    };
    assignPorts(outPorts,'s');assignPorts(inPorts,'t');

    let topicLaneIdx=0;
    this.lineEls?.forEach((p,i)=>{
      const e=this.edges[i],a=e.a,b=e.b;
      if(a.role==='topic'&&b.role==='topic'){
        const dir=b.x>=a.x?1:-1;
        const sx=a.x+dir*(a.w/2+3),tx=b.x-dir*(b.w/2+6);
        if(Math.abs(a.y-b.y)<10){
          const direct=[{x:sx,y:a.y},{x:tx,y:b.y}];
          if(!polylineHits(direct,this.nodes,a.id,b.id)){p.setAttribute('d',`M${sx} ${a.y}L${tx} ${b.y}`);return;}
          const archY=Math.min(a.y-a.h/2,b.y-b.h/2)-18;
          p.setAttribute('d',`M${a.x} ${a.y-a.h/2-3}C${a.x} ${archY} ${b.x} ${archY} ${b.x} ${b.y-b.h/2-6}`);
          return;
        }
        const vdir=b.y>=a.y?1:-1;
        const sy=a.y+vdir*(a.h/2+3),ty=b.y-vdir*(b.h/2+6);
        const my=(sy+ty)/2;
        p.setAttribute('d',`M${a.x} ${sy}C${a.x} ${my} ${b.x} ${my} ${b.x} ${ty}`);
        return;
      }
      if(b.role==='topic'||a.role==='topic'){
        const child=a.role==='topic'?b:a,topic=a.role==='topic'?a:b;
        const reversed=a.role==='topic';
        const tx=topic.x+((topicLaneIdx%3)-1)*14,ty=topic.y+topic.h/2+6;
        const laneY=skyY-(topicLaneIdx%4)*7;
        const laneShift=(topicLaneIdx%4)*7;
        topicLaneIdx++;
        const topStart={x:child.x,y:child.y-child.h/2-(child.role==='focus'?7:3)};
        const directPts=[topStart,{x:topStart.x,y:laneY},{x:tx,y:laneY},{x:tx,y:ty}];
        const ext=colExtents.get(child.rank)??{minX:child.x-child.w/2,maxX:child.x+child.w/2};
        const leftLaneX=ext.minX-18-laneShift,rightLaneX=ext.maxX+18+laneShift;
        const outerLeftX=minAllX-24-laneShift,outerRightX=maxAllX+24+laneShift;
        const candidates=[
          directPts,
          [{x:child.x-child.w/2-(child.role==='focus'?7:3),y:child.y},{x:leftLaneX,y:child.y},{x:leftLaneX,y:laneY},{x:tx,y:laneY},{x:tx,y:ty}],
          [{x:child.x+child.w/2+(child.role==='focus'?7:3),y:child.y},{x:rightLaneX,y:child.y},{x:rightLaneX,y:laneY},{x:tx,y:laneY},{x:tx,y:ty}],
          [{x:child.x-child.w/2-3,y:child.y},{x:outerLeftX,y:child.y},{x:outerLeftX,y:laneY},{x:tx,y:laneY},{x:tx,y:ty}],
          [{x:child.x+child.w/2+3,y:child.y},{x:outerRightX,y:child.y},{x:outerRightX,y:laneY},{x:tx,y:laneY},{x:tx,y:ty}]
        ];
        const clear=candidates.filter(pts=>!polylineHits(pts,this.nodes,a.id,b.id));
        const chosen=(clear.length?clear:candidates).sort((p1,p2)=>polylineLen(p1)-polylineLen(p2))[0];
        p.setAttribute('d',roundedOrthPath(reversed?chosen.slice().reverse():chosen,12));
        return;
      }
      const sameCol=Math.abs(b.x-a.x)<Math.max(a.w,b.w)*.55;
      if(sameCol){
        const dy=b.y-a.y;
        const direct=[{x:a.x,y:a.y+Math.sign(dy||1)*(a.h/2+3)},{x:b.x,y:b.y-Math.sign(dy||1)*(b.h/2+6)}];
        if(!polylineHits(direct,this.nodes,a.id,b.id)){
          p.setAttribute('d',`M${direct[0].x} ${direct[0].y}L${direct[1].x} ${direct[1].y}`);
          return;
        }
        const ext=colExtents.get(a.rank)??{minX:Math.min(a.x-a.w/2,b.x-b.w/2),maxX:Math.max(a.x+a.w/2,b.x+b.w/2)};
        const rightLane=ext.maxX+20,leftLane=ext.minX-20;
        const rPts=[{x:a.x+a.w/2+3,y:a.y},{x:rightLane,y:a.y},{x:rightLane,y:b.y},{x:b.x+b.w/2+6,y:b.y}];
        const lPts=[{x:a.x-a.w/2-3,y:a.y},{x:leftLane,y:a.y},{x:leftLane,y:b.y},{x:b.x-b.w/2-6,y:b.y}];
        const chosen=!polylineHits(rPts,this.nodes,a.id,b.id)?rPts:lPts;
        p.setAttribute('d',roundedOrthPath(chosen,12));
        return;
      }
      const dir=b.x>=a.x?1:-1;
      const fanKey=`${a.id}:${dir>0?'R':'L'}`;
      const isTrunk=(hubFan.get(fanKey)??0)>=5;
      const sOff=isTrunk?0:(portOffset.get(`s:${i}`)??0),tOff=portOffset.get(`t:${i}`)??0;
      const sx=a.x+dir*(a.w/2+(a.role==='focus'?7:3)),sy=a.y+sOff;
      const tx=b.x-dir*(b.w/2+(b.role==='focus'?8:5)),ty=b.y+tOff;
      if(e.waypoints?.length&&!this.drag){
        let d=`M${sx} ${sy}`,curX=sx,curY=sy;
        for(const w of e.waypoints){
          const ext=colExtents.get(w.rank);
          const enterX=ext?(dir>0?ext.minX-10:ext.maxX+10):w.x;
          const exitX=ext?(dir>0?ext.maxX+10:ext.minX-10):w.x;
          const mx=(curX+enterX)/2;
          d+=`C${mx} ${curY} ${mx} ${w.y} ${enterX} ${w.y}`;
          if(exitX!==enterX)d+=`H${exitX}`;
          curX=exitX;curY=w.y;
        }
        const mx=(curX+tx)/2;
        d+=`C${mx} ${curY} ${mx} ${ty} ${tx} ${ty}`;
        p.setAttribute('d',d);
        return;
      }
      if(isTrunk){
        const aExt=colExtents.get(a.rank),bExt=colExtents.get(b.rank);
        const trunkX=(dir>0?Math.max(sx+14,(aExt?.maxX??sx)+18):Math.min(sx-14,(aExt?.minX??sx)-18));
        const entryX=(dir>0?Math.min(tx-6,(bExt?.minX??tx)-10):Math.max(tx+6,(bExt?.maxX??tx)+10));
        const c1x=trunkX+dir*Math.max(24,Math.abs(entryX-trunkX)*.56);
        const c2x=entryX-dir*Math.max(24,Math.abs(entryX-trunkX)*.56);
        p.setAttribute('d',`M${sx} ${a.y}H${trunkX}C${c1x} ${a.y} ${c2x} ${ty} ${entryX} ${ty}H${tx}`);
        return;
      }
      const aExt=colExtents.get(a.rank),bExt=colExtents.get(b.rank);
      const L=dir>0?Math.max(sx+6,(aExt?.maxX??sx)+8):Math.min(sx-6,(aExt?.minX??sx)-8);
      const R=dir>0?Math.min(tx-6,(bExt?.minX??tx)-8):Math.max(tx+6,(bExt?.maxX??tx)+8);
      if((dir>0&&R>L+8)||(dir<0&&L>R+8)){
        const mid=(L+R)/2;
        p.setAttribute('d',`M${sx} ${sy}H${L}C${mid} ${sy} ${mid} ${ty} ${R} ${ty}H${tx}`);
        return;
      }
      const ctrl=Math.max(28,Math.abs(tx-sx)*.46)*dir;
      p.setAttribute('d',`M${sx} ${sy}C${sx+ctrl} ${sy} ${tx-ctrl} ${ty} ${tx} ${ty}`);
    });
  }
  apply(){this.group?.setAttribute('transform',`translate(${this.pan.x},${this.pan.y}) scale(${this.zoom})`);}
  scale(factor,anchor){
    const next=Math.min(3,Math.max(Math.min(.35,(this.fitZoom??1)*.7),this.zoom*factor));
    const ratio=next/this.zoom;
    const ax=anchor?.x??this.w/2,ay=anchor?.y??this.h/2;
    this.pan={x:ax-(ax-this.pan.x)*ratio,y:ay-(ay-this.pan.y)*ratio};
    this.zoom=next;this.apply();
  }
  fit(){const fitted=capsuleFit(this.nodes??[],this.w,this.h);this.zoom=fitted.zoom;this.fitZoom=fitted.zoom;this.pan=fitted.pan;this.apply();}
  down(e){if(e.button!==0)return;const id=e.target.closest('[data-node]')?.dataset.node;this.drag={id:id==null?null:Number(id),startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,moved:false};this.svg.setPointerCapture(e.pointerId);this.highlight(null);this.tooltip.hidden=true;}
  move(e){
    if(!this.drag)return;
    const total=Math.hypot(e.clientX-this.drag.startX,e.clientY-this.drag.startY);
    if(!this.drag.moved&&total<6)return;
    this.drag.moved=true;
    const dx=e.clientX-this.drag.x,dy=e.clientY-this.drag.y;
    this.drag.x=e.clientX;this.drag.y=e.clientY;
    if(this.drag.id!==null){this.customPos=true;const n=this.nodeById.get(this.drag.id);n.x+=dx/this.zoom;n.y+=dy/this.zoom;this.update();}
    else{this.pan.x+=dx;this.pan.y+=dy;this.apply();}
  }
  up(e){
    if(!this.drag)return;
    const d=this.drag;this.drag=null;
    if(this.svg.hasPointerCapture(e.pointerId))this.svg.releasePointerCapture(e.pointerId);
    if(d.moved&&d.id!==null)this.update();
    if(!d.moved&&d.id!==null)this.onSelect(this.nodeById.get(d.id).key);
  }
}
