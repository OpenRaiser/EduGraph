import { DependencyGraph } from './core/graph.mjs';
import { InvertedIndex, search } from './core/bm25.mjs';
/** @typedef {string} ConceptKey */
/** @typedef {number} NodeIndex */
/** @typedef {'knowledge_point'|'topic'} NodeKind */
/** @typedef {'PREREQUISITE'|'REFINES'|'RELATED'} EdgeType */
/** @typedef {'reviewed'|'human_reviewed'|'machine_reviewed'|'draft'|'candidate'|'auto_matched'|'spot_checked'|'verified'|'accepted'} ReviewStatus */
/** @typedef {'primary'|'review'|'mentioned'} TeachRole */
/** @typedef {{key:ConceptKey, id:NodeIndex, name:string, subject:string, stage:string, node_kind?:NodeKind, level_path?:string[], aliases?:string[], grade_band?:string, summary?:string, review_status?:ReviewStatus}} GraphNode */
/** @typedef {{from:NodeIndex, to:NodeIndex, type:EdgeType, confidence?:number, status?:ReviewStatus|null, rationale?:string|null}} GraphEdge */
/** @typedef {{nodes:GraphNode[], byKey:Map<ConceptKey,GraphNode>, edges:GraphEdge[], graph:DependencyGraph, index:InvertedIndex|null}} GraphModel */
export const SUBJECTS={mathematics:'数学',chinese:'语文',english:'英语',physics:'物理',chemistry:'化学',biology:'生物',history:'历史',geography:'地理',politics:'道德与法治',science:'科学','information-technology':'信息技术',music:'音乐','fine-arts':'美术',arts:'艺术','general-technology':'通用技术','physical-education':'体育与健康',japanese:'日语',russian:'俄语'};
export const STAGES={primary:'小学',junior:'初中',senior:'高中',university:'大学'};
export function standardLabel(record,fallbackStage=''){
  const stage=record?.applicable_stage??record?.stage??fallbackStage;
  if(stage==='university'||record?.school_stage==='大学'||record?.standard_family==='university-syllabus'||record?.standard_family==='university-course-syllabus')return '教学大纲';
  return record?.standard_family==='gaokao-outline'?'考试大纲':'课程标准';
}
export function createModel(data,indexData){
  const nodes=data.nodes.map((n,id)=>({...n,id}));
  const byKey=new Map(nodes.map(n=>[n.key,n]));
  const graph=new DependencyGraph();
  for(const n of nodes) graph.addNode(n);
  const edges=[],seenEdges=new Set();
  for(const [from,to,type,confidence,status,rationale] of data.edges){
    const fromKey=nodes[from]?.key,toKey=nodes[to]?.key;
    if(!fromKey||!toKey) throw new Error('图谱存在无效关联');
    if(type==='PREREQUISITE') graph.addPrerequisite({from:fromKey,to:toKey,confidence,status,rationale});
    else if(type==='REFINES') graph.addRefines(fromKey,toKey);
    const sig=`${from}\u0000${to}\u0000${type}`;
    if(!seenEdges.has(sig)){seenEdges.add(sig);edges.push({from,to,type,confidence,status,rationale});}
  }
  const index=indexData?InvertedIndex.deserialize({...indexData,docs:nodes.map(n=>({key:n.key,name:n.name,aliases:n.aliases,levelPath:n.level_path}))}):null;
  return {nodes,byKey,edges,graph,index};
}
export function attachSearchIndex(model,indexData){
  if(!model||!indexData)return model?.index??null;
  if(!model.index){
    model.index=InvertedIndex.deserialize({...indexData,docs:model.nodes.map(n=>({key:n.key,name:n.name,aliases:n.aliases,levelPath:n.level_path}))});
  }
  return model.index;
}
function quickFindNodes(nodes,q){
  const lower=q.toLowerCase();
  const exact=[],partial=[];
  for(const n of nodes){
    const name=String(n.name??'').toLowerCase();
    if(name===lower){exact.push(n);continue;}
    if(name.includes(lower)||(n.aliases??[]).some(a=>String(a).toLowerCase().includes(lower))||(n.level_path??[]).some(p=>String(p).toLowerCase().includes(lower))){
      partial.push(n);
    }
  }
  return [...exact,...partial];
}
export function findNodes(model,query,options={}){
  const {subject='',stage='',kind='knowledge_point'}=options??{};
  const q=String(query??'').trim();
  const matches=q?(model.index?search(model.index,q,{limit:100000}).items.map(i=>model.byKey.get(i.key)):quickFindNodes(model.nodes,q)):model.nodes;
  const result=matches.filter(n=>n&&(!subject||n.subject===subject)&&(!stage||n.stage===stage)&&(!kind||n.node_kind===kind));
  if(!q) result.sort((a,b)=>degree(model,b.key)-degree(model,a.key)||String(a.name??a.key).localeCompare(String(b.name??b.key),'zh'));
  return result;
}
export function degree(model,key){return(model.graph.prerequisites.get(key)?.length??0)+(model.graph.successors.get(key)?.length??0);}
export function pathEvidence(model,key){
  const incoming=model.graph.prerequisites.get(key)??[];
  const ancestors=new Set([key]),pending=[key];
  let candidatePrerequisites=0;
  while(pending.length){
    for(const edge of model.graph.prerequisites.get(pending.pop())??[]){
      if(['candidate','draft'].includes(edge.status)) candidatePrerequisites++;
      if(!ancestors.has(edge.to)){ancestors.add(edge.to);pending.push(edge.to);}
    }
  }
  return{hasPrerequisites:incoming.length>0,candidatePrerequisites};
}
export function neighborhood(model,key,options={}){
  const {depth=2,direction='both',limit=52}=options??{};
  const root=model.byKey.get(key);
  if(!root) return{nodes:[],edges:[],total:0,truncated:false};
  const info=new Map([[key,{role:'focus',depth:0}]]);
  if(root.node_kind==='topic'&&direction!=='topics'){
    const subtree=model.graph.collectSubtree(key,{maxNodes:100000});
    for(const k of subtree.inside) if(k!==key) info.set(k,{role:model.byKey.get(k)?.node_kind==='topic'?'topic':'successor',depth:1});
  }else{
    for(const dir of ['prerequisites','successors']){
      if(direction!=='both'&&direction!==dir)continue;
      for(const layer of model.graph.traverse(key,dir,{k:depth,limit:200}))for(const n of layer.nodes){
        if(!info.has(n.key))info.set(n.key,{role:dir==='prerequisites'?'prerequisite':'successor',depth:layer.depth});
      }
    }
  }
  let parent=model.graph.parent.get(key);
  for(let d=0;parent&&d<2;d++){
    if(!info.has(parent))info.set(parent,{role:'topic',depth:d+1});
    parent=model.graph.parent.get(parent);
  }
  const total=info.size;
  const sameScope=k=>{const n=model.byKey.get(k);return n?.subject===root.subject&&n?.stage===root.stage?0:1;};
  const ranked=[...info].sort((a,b)=>a[1].depth-b[1].depth||sameScope(a[0])-sameScope(b[0])||degree(model,b[0])-degree(model,a[0]));
  const anchors=[ranked.find(([k])=>k===key),ranked.find(([,n])=>n.role==='prerequisite'&&n.depth===1),...ranked.filter(([,n])=>n.role==='topic')].filter(Boolean);
  const preferred=new Map([...anchors,...ranked]);
  const cap=limit===Infinity?total:limit===-Infinity?0:Number.isFinite(limit)?Math.max(0,Math.trunc(limit)):52;
  const selected=[...preferred].slice(0,cap);
  const included=new Set(selected.map(([k])=>model.byKey.get(k).id));
  return{nodes:selected.map(([k,x])=>({...model.byKey.get(k),...x})),edges:model.edges.filter(e=>included.has(e.from)&&included.has(e.to)&&(direction!=='topics'||e.type==='REFINES')),total,truncated:total>cap};
}
export function orderChapters(chapters,textbookId){
  const scope=chapters.filter(c=>c.textbook_id===textbookId);
  const ids=new Set(scope.map(c=>c.chapter_id)),groups=new Map();
  for(const c of scope){const p=ids.has(c.parent_id)?c.parent_id:null;if(!groups.has(p))groups.set(p,[]);groups.get(p).push(c);}
  for(const list of groups.values())list.sort((a,b)=>a.order-b.order||a.chapter_id.localeCompare(b.chapter_id));
  const out=[],seen=new Set();
  const visit=(p,chain=[])=>{for(const c of groups.get(p)??[]){if(seen.has(c.chapter_id))continue;seen.add(c.chapter_id);const orderPath=[...chain,c.order];out.push({...c,orderPath});visit(c.chapter_id,orderPath);}};
  visit(null);
  for(const c of scope)if(!seen.has(c.chapter_id))out.push({...c,orderPath:[c.order]});
  return out;
}
export function statusLabel(status){return({reviewed:'已审核',human_reviewed:'人工审核',machine_reviewed:'机器审核',spot_checked:'抽检复核',draft:'待审核',candidate:'先修候选',auto_matched:'自动匹配',verified:'已核验',accepted:'已接受'})[status]??status??'未标注';}
