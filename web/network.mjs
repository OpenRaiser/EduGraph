import {STAGES} from './model.mjs';
import {routeCapsuleEdges} from './edge-routes.mjs';

const NS='http://www.w3.org/2000/svg';
const colors={
  focus:{fill:'#fffdf5',stroke:'#3381ff',text:'#25272b',dot:'#3b82f6'},
  prerequisite:{fill:'#fffbeb',stroke:'#ff9800',text:'#b96508',dot:'#ff9900'},
  successor:{fill:'#f0fdf4',stroke:'#22c55e',text:'#15803d',dot:'#22c55e'},
  topic:{fill:'#eff6ff',stroke:'#3b82f6',text:'#2563eb',dot:'#3b82f6'},
  extension:{fill:'#f7f2ff',stroke:'#9561ff',text:'#7038d5',dot:'#8b5cf6'}
};
function el(tag,attrs={},text){const n=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;}
function hash(str){let n=2166136261;for(const c of str)n=Math.imul(n^c.charCodeAt(0),16777619);return(n>>>0)/4294967295;}
function units(text){return Array.from(text).reduce((sum,c)=>sum+(/[^\u0000-\u00ff]/u.test(c)?1:.58),0);}

export function relationLabel(type){return type==='REFINES'?'属于主题':type==='RELATED'?'相关概念':'先修关系';}
export function capsuleLabel(name,focus=false){
  const max=focus?15:14,fontSize=focus?16:14,lines=[];
  let line='',width=0;
  for(const c of Array.from(String(name??''))){
    const next=units(c);
    if(width+next>max&&line){lines.push(line);line='';width=0;}
    line+=c;width+=next;
  }
  if(line||!lines.length)lines.push(line);
  if(lines.length>2){lines.length=2;lines[1]=Array.from(lines[1]).slice(0,-1).join('')+'…';}
  return{lines,fontSize,w:Math.max(focus?142:92,Math.ceil(Math.max(...lines.map(units))*fontSize)+42),h:lines.length>1?(focus?60:54):(focus?48:38)};
}
function visualRole(n){return n.role==='focus'?'focus':n.role==='topic'?'topic':n.depth>1?'extension':n.role==='prerequisite'?'prerequisite':'successor';}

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
function separate(a,b,gap=17,strength=1){
  const dx=b.x-a.x,dy=b.y-a.y;
  const ox=(a.w+b.w)/2+gap-Math.abs(dx),oy=(a.h+b.h)/2+gap-Math.abs(dy);
  if(ox<=0||oy<=0)return false;
  const am=a.role==='focus'?0:b.role==='focus'?1:.5,bm=1-am;
  if(ox<oy){const push=(ox+.1)*strength*(dx>=0?1:-1);a.x-=push*am;b.x+=push*bm;}
  else{const push=(oy+.1)*strength*(dy>=0?1:-1);a.y-=push*am;b.y+=push*bm;}
  return true;
}

// Give each branch room in a virtual canvas. Its size follows the content, not the
// browser width: opening a smaller viewport must not squeeze the same graph.
export function layoutCapsules(data,width,height){
  const nodes=data.nodes.map(n=>({...n,...capsuleLabel(n.name??n.key??'',n.role==='focus'),seed:String(n.key??n.id??''),visualRole:visualRole(n),vx:0,vy:0}));
  const area=nodes.reduce((sum,n)=>sum+(n.w+100)*(n.h+100),0)*1.9;
  const aspect=Math.max(1.4,Math.min(1.9,width/Math.max(height,1)));
  const w=Math.max(width,Math.sqrt(area*aspect)),h=Math.max(height,area/w),cx=w*.5,cy=h*.48;
  const byId=new Map(nodes.map(n=>[n.id,n])),seen=new Set(),edges=[];
  for(const e of data.edges){
    const a=byId.get(e.from),b=byId.get(e.to),sig=`${e.from}\u0000${e.to}\u0000${e.type}`;
    if(a&&b&&!seen.has(sig)){seen.add(sig);edges.push({...e,a,b});}
  }
  const branches=nodes.filter(n=>n.role!=='focus'&&n.role!=='topic'&&n.depth===1).sort((a,b)=>a.seed.localeCompare(b.seed));
  const before=branches.filter(n=>n.role==='prerequisite'),after=branches.filter(n=>n.role!=='prerequisite');
  const angles=new Map();
  const spread=(group,start,end)=>group.forEach((n,i)=>angles.set(n.id,group.length===1?(start+end)/2:start+(end-start)*i/(group.length-1)));
  if(before.length&&after.length){spread(before,Math.PI*.63,Math.PI*1.37);spread(after,-Math.PI*.33,Math.PI*.33);}
  else spread(branches,-Math.PI*.1,Math.PI*1.35);
  // Indirect concepts continue the direction of their actual nearer neighbor.
  for(const n of [...nodes].sort((a,b)=>a.depth-b.depth||a.seed.localeCompare(b.seed))){
    if(n.role==='focus')continue;
    if(n.role==='topic')angles.set(n.id,-Math.PI*.62+(hash(n.seed)-.5)*.32);
    if(!angles.has(n.id)){
      const nearer=edges.flatMap(e=>e.a.id===n.id?[e.b]:e.b.id===n.id?[e.a]:[]).filter(a=>a.role!=='topic'&&a.role!=='focus'&&a.depth<n.depth&&angles.has(a.id));
      angles.set(n.id,nearer.length?angles.get(nearer[0].id)+(hash(n.seed)-.5)*.65:hash(n.seed)*Math.PI*2);
    }
  }
  nodes.forEach(n=>{
    const angle=angles.get(n.id)??0,level=n.role==='topic'?1+(n.depth-1)*.5:1+(Math.max(1,n.depth)-1)*.44;
    const radius=level*(245+hash(n.seed+'r')*30);
    n.ax=n.role==='focus'?cx:cx+Math.cos(angle)*radius*1.32;
    n.ay=n.role==='focus'?cy:cy+Math.sin(angle)*radius*.64;
    n.x=n.ax;n.y=n.ay;
  });
  for(let iter=0;iter<280;iter++){
    const alpha=1-iter/350;
    for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
      const a=nodes[i],b=nodes[j],dx=b.x-a.x||.1,dy=b.y-a.y||.1,d=Math.max(Math.hypot(dx,dy),1),f=Math.min(8,11000/(d*d))*alpha;
      a.vx-=dx/d*f;b.vx+=dx/d*f;a.vy-=dy/d*f;b.vy+=dy/d*f;
      separate(a,b,70,.35);
    }
    for(const e of edges){
      const dx=e.b.x-e.a.x,dy=e.b.y-e.a.y,d=Math.max(Math.hypot(dx,dy),1);
      const desired=(e.a.w+e.b.w)*.35+180;
      const force=(d-desired)*.006*alpha;
      e.a.vx+=dx/d*force;e.b.vx-=dx/d*force;e.a.vy+=dy/d*force;e.b.vy-=dy/d*force;
    }
    for(const n of nodes){
      if(n.role==='focus'){n.x=cx;n.y=cy;n.vx=0;n.vy=0;continue;}
      n.vx+=(n.ax-n.x)*.022*alpha;n.vy+=(n.ay-n.y)*.022*alpha;
      n.x+=n.vx*=.6;n.y+=n.vy*=.6;
    }
  }
  for(let pass=0;pass<160;pass++){
    let moved=false;
    for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++)moved=separate(nodes[i],nodes[j],64)||moved;
    if(!moved)break;
  }
  return{nodes,edges};
}
export function capsuleFit(nodes,width,height){
  if(!nodes.length)return{zoom:1,pan:{x:0,y:0}};
  const left=Math.min(...nodes.map(n=>n.x-n.w/2-9)),right=Math.max(...nodes.map(n=>n.x+n.w/2+9));
  const top=Math.min(...nodes.map(n=>n.y-n.h/2-9)),bottom=Math.max(...nodes.map(n=>n.y+n.h/2+9));
  const inset={x:24,top:24,bottom:width<500?75:48};
  const usableW=Math.max(1,width-inset.x*2),usableH=Math.max(1,height-inset.top-inset.bottom);
  const zoom=Math.min(1.1,usableW/(right-left),usableH/(bottom-top));
  return{zoom,pan:{x:width/2-(left+right)/2*zoom,y:inset.top+usableH/2-(top+bottom)/2*zoom}};
}
export function capsuleInitialView(nodes,width,height){
  const fitted=capsuleFit(nodes,width,height);
  if(width>=900||fitted.zoom>=.9)return fitted;
  const focus=nodes.find(n=>n.role==='focus')??nodes[0];
  return focus?{zoom:.9,pan:{x:width/2-focus.x*.9,y:(height-40)/2-focus.y*.9}}:fitted;
}

export class NetworkView{
  constructor(svg,onSelect,tooltip){
    this.svg=svg;this.onSelect=onSelect;this.tooltip=tooltip;this.zoom=1;this.pan={x:0,y:0};
    svg.addEventListener('wheel',e=>{e.preventDefault();this.scale(e.deltaY<0?1.12:1/1.12);},{passive:false});
    svg.addEventListener('pointerdown',e=>this.down(e));
    svg.addEventListener('pointermove',e=>this.move(e));
    svg.addEventListener('pointerup',e=>this.up(e));
    svg.addEventListener('pointercancel',()=>{this.drag=null;});
    svg.addEventListener('keydown',e=>{const id=e.target.closest('[data-node]')?.dataset.node;if(id!==undefined&&(e.key==='Enter'||e.key===' ')){e.preventDefault();this.onSelect(this.nodeById.get(Number(id)).key);}});
  }
  render(data){
    this.data=data;this.w=Math.max(this.svg.clientWidth,300);this.h=Math.max(this.svg.clientHeight,300);
    this.svg.setAttribute('viewBox',`0 0 ${this.w} ${this.h}`);this.svg.replaceChildren();
    const defs=el('defs');
    for(const role of ['prerequisite','successor','topic','extension']){
      const marker=el('marker',{id:`${role}-arrow`,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:4,markerHeight:4,orient:'auto-start-reverse'});
      marker.append(el('path',{d:'M0 1L9 5L0 9z',fill:colors[role].stroke}));defs.append(marker);
    }
    this.svg.append(defs);this.group=el('g');this.svg.append(this.group);
    const layout=layoutCapsules(data,this.w,this.h-30);this.nodes=layout.nodes;this.edges=layout.edges;
    this.nodeById=new Map(this.nodes.map(n=>[n.id,n]));
    this.lineEls=this.edges.map(e=>{
      const role=e.type==='REFINES'?'topic':e.a.role==='prerequisite'&&['prerequisite','focus'].includes(e.b.role)?'prerequisite':e.a.visualRole==='extension'||e.b.visualRole==='extension'?'extension':'successor';
      const direct=e.a.role==='focus'||e.b.role==='focus';
      const line=el('path',{class:`graph-edge ${role} ${direct?'direct':'indirect'}`,'data-relation':e.type,'marker-end':`url(#${role}-arrow)`});
      line.append(el('title',{},`${e.a.name} → ${e.b.name}\n${relationLabel(e.type)}${e.rationale?'\n'+e.rationale:''}`));
      this.group.append(line);return line;
    });
    this.nodeEls=this.nodes.map(n=>{
      const g=el('g',{class:`graph-node capsule-node role-${n.visualRole} ${n.role==='focus'?'selected':''} ${n.depth>1&&n.role!=='focus'?'indirect':''}`,'data-node':n.id,tabindex:0,role:'button','aria-label':`查看${n.name}`});
      const c=colors[n.visualRole];
      g.append(el('rect',{x:-n.w/2-6,y:-n.h/2-6,width:n.w+12,height:n.h+12,rx:n.h/2+6,class:'node-hit',fill:'transparent'}));
      if(n.role==='focus')g.append(el('rect',{x:-n.w/2-4,y:-n.h/2-4,width:n.w+8,height:n.h+8,rx:n.h/2+4,class:'node-ring',fill:'none',stroke:c.stroke,'stroke-width':2.5}));
      g.append(el('rect',{x:-n.w/2,y:-n.h/2,width:n.w,height:n.h,rx:n.h/2,class:`node-pill ${n.role==='focus'?'node-focus-inner':''}`,fill:c.fill,stroke:n.role==='focus'?'#ffd335':c.stroke,'stroke-width':n.role==='focus'?2.5:1.4}));
      g.append(el('circle',{cx:-n.w/2+17,cy:0,r:n.role==='focus'?5.5:4.5,class:'node-dot',fill:c.dot}));
      const text=el('text',{'text-anchor':'middle',x:9,y:n.lines.length===1?5:-(n.fontSize+3)/2+5,class:'node-label',fill:c.text,'font-size':n.fontSize,'font-weight':n.role==='focus'?700:600});
      n.lines.forEach((line,i)=>text.append(el('tspan',{x:9,dy:i?n.fontSize+3:0},line)));g.append(text,el('title',{},n.name));
      g.addEventListener('pointerenter',e=>{if(this.drag)return;this.tooltip.hidden=false;this.tooltip.textContent=n.name+' · '+(STAGES[n.stage]??'');const r=this.svg.getBoundingClientRect();this.tooltip.style.left=Math.max(10,Math.min(e.clientX-r.left+12,this.w-230))+'px';this.tooltip.style.top=Math.max(10,e.clientY-r.top-35)+'px';});
      g.addEventListener('pointerenter',()=>this.highlight(n.id));
      g.addEventListener('pointerleave',()=>{this.tooltip.hidden=true;this.highlight(null);});
      g.addEventListener('focus',()=>this.highlight(n.id));g.addEventListener('blur',()=>this.highlight(null));
      this.group.append(g);return g;
    });
    const initial=capsuleInitialView(this.nodes,this.w,this.h);
    this.zoom=initial.zoom;this.pan=initial.pan;this.fitZoom=capsuleFit(this.nodes,this.w,this.h).zoom;
    this.apply();this.update();
  }
  update(){
    this.nodeEls?.forEach((g,i)=>g.setAttribute('transform',`translate(${this.nodes[i].x},${this.nodes[i].y})`));
    const paths=routeCapsuleEdges(this.nodes??[],this.edges??[]);
    this.lineEls?.forEach((p,i)=>p.setAttribute('d',paths[i]));
  }
  apply(){this.group?.setAttribute('transform',`translate(${this.pan.x},${this.pan.y}) scale(${this.zoom})`);}
  highlight(id){
    const connected=new Set([id]);
    this.edges?.forEach((e,i)=>{const active=e.a.id===id||e.b.id===id;if(active){connected.add(e.a.id);connected.add(e.b.id);}this.lineEls[i].classList.toggle('muted',id!==null&&!active);this.lineEls[i].classList.toggle('highlighted',id!==null&&active);});
    this.nodeEls?.forEach((g,i)=>g.classList.toggle('muted',id!==null&&!connected.has(this.nodes[i].id)));
  }
  scale(factor){const next=Math.min(3,Math.max(Math.min(.35,(this.fitZoom??1)*.7),this.zoom*factor));const ratio=next/this.zoom;this.pan={x:this.w/2-(this.w/2-this.pan.x)*ratio,y:this.h/2-(this.h/2-this.pan.y)*ratio};this.zoom=next;this.apply();}
  fit(){const fitted=capsuleFit(this.nodes??[],this.w,this.h);this.zoom=fitted.zoom;this.fitZoom=fitted.zoom;this.pan=fitted.pan;this.apply();}
  down(e){if(e.button!==0)return;const id=e.target.closest('[data-node]')?.dataset.node;this.drag={id:id==null?null:Number(id),x:e.clientX,y:e.clientY,moved:false};this.svg.setPointerCapture(e.pointerId);this.tooltip.hidden=true;}
  move(e){if(!this.drag)return;const dx=e.clientX-this.drag.x,dy=e.clientY-this.drag.y;if(Math.abs(dx)+Math.abs(dy)>2)this.drag.moved=true;this.drag.x=e.clientX;this.drag.y=e.clientY;if(this.drag.id!==null){const n=this.nodeById.get(this.drag.id);n.x+=dx/this.zoom;n.y+=dy/this.zoom;this.update();}else{this.pan.x+=dx;this.pan.y+=dy;this.apply();}}
  up(e){if(!this.drag)return;const d=this.drag;this.drag=null;if(this.svg.hasPointerCapture(e.pointerId))this.svg.releasePointerCapture(e.pointerId);if(!d.moved&&d.id!==null)this.onSelect(this.nodeById.get(d.id).key);}
}
