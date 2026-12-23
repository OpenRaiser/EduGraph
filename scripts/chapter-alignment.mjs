import { primaryMatches } from './alignment-primary.mjs';
import { caseMatches } from './alignment-cases.mjs';
import { englishMatches } from './alignment-english.mjs';
import {scienceMatches} from './alignment-science.mjs';
// One alignment pass across the existing volume index. Chapter IDs always
// belong to their own outline. There is no second textbook store.
import { languageMatches } from './alignment-language.mjs';
import { societyMatches } from './alignment-society.mjs';
import { artsMatches } from './alignment-arts.mjs';

const scopeOf=b=>b.subject+'/'+b.stage;
function groupBy(rows,fn){const groups=new Map();for(const row of rows){const k=fn(row);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(row)}return groups;}
const lang=new Set(['english','chinese','russian','japanese']);
const arts=new Set(['arts','music','fine-arts','physical-education']);
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const cleanTitle=s=>norm(String(s??'')
  .replace(/^\s*(?:第\s*[一二三四五六七八九十百零〇\d ]+\s*(?:单元|课时|章节|章|节|课|篇|部分|讲)|(?:unit|lesson|module|project)\s*\d+\b|(?:\d+[.．])+\d+[\s、.．]+|[一二三四五六七八九十百\d]+[\s、.．]+)\s*/i,'')
  .replace(/\s*[/…]\s*[\d ]+\s*$/,''));
const weak=/^(?:附录|目录|复习|整理和复习|复习与整理|综合复习|小结|本章小结|本章复习|练习|习题|习题课|考查|回顾|本章总结|本章提要|总复习|正文|序言|导言|引言|后记|实践活动|活动|项目|问题|拓展|课文|阅读|综合实践|练一练|训练|练习题|学习目标|[0-9零一二三四五六七八九十]+|review|revision|exercise|project|lesson)$/i;
const meaningful=s=>s.length>=2 && !weak.test(s) && !/义务教育教科书|普通高中教科书|出版社|网页下载|\.pdf|^未掌握/.test(s);
const nonLesson=s=>/(?:^|[-· ])(?:扉页|人名页|前言|后记|目录P?\d*|封面|版权页|编写说明|封底)$|四封-|扉页目录|带条码|^附页[\s.,，。0-9]*$|目录-CS\d|^序言$/i.test(s);
const reviewTitle=s=>/复习|回顾|整理与提高|review|revision|回眸|综合练习|归纳总结/i.test(s);
const projectOrThemeTitle=(book,title,method)=>{
  const raw=String(title??'').trim();
  const stripped=raw.replace(/^\s*(?:第\s*[一二三四五六七八九十百零〇\d ]+\s*(?:单元|课时|章节|章|节|课|篇|部分|讲)|(?:\d+[.．])+\d+[\s、.．]+|[一二三四五六七八九十百\d]+[\s、.．]+)\s*/i,'');
  if(/^(?:综合与实践|跨学科实践(?:活动\s*\d*)?|项目学习|项目式学习|数学活动|探究与实践|学习与探究|活动课|project\b)(?:[：:·\s\d]|$)/i.test(stripped))return true;
  if(book?.subject==='english' && method!=='subject' && /^(?:unit\s*\d+\b|starter\s*unit\s*\d+\b)/i.test(raw) && !/grammar|pronunciation|phonics|tense|clause|verb|noun|pronoun|语音|语法|时态|从句|词/i.test(raw))return true;
  return false;
};
const isFiveFourBook=b=>b?.school_system==='5-4'||/-ff\b|五[·•・]?四|54-/.test([b?.textbook_id,b?.series,b?.volume,b?.volume_label].join(' '));
const gradeOK=(book,node)=>{
  const year=Number(book.grade?.replace('grade',''));
  const range=String(node.grade_band??'').match(/^(\d+)(?:[-~–](\d+))?$/);
  if(!year || !range)return true;
  const lo=Number(range[1]), hi=Number(range[2]??range[1]);
  if(year>=lo && year<=hi)return true;
  // In China's 5-4 school system, Grade 6 is the first year of junior middle school,
  // matching junior concepts whose 6-3 grade_band starts at Grade 7.
  if(book.stage==='junior' && year===6 && isFiveFourBook(book) && node.stage==='junior' && lo===7)return true;
  return false;
};
function terms(s) {
  const set=new Set();
  for(const r of s.match(/[\u3400-\u9fff]+|[a-zа-яё]+|\d+/gi)??[]){
    if(/^[a-zа-яё]/i.test(r)){if(r.length>2)set.add(r);continue}
    for(let len=2;len<=3;len++)for(let i=0;i+len<=r.length;i++)set.add(r.slice(i,i+len));
  }
  return set;
}
const baseWords=new Set('学习 方法 探究 课题 认识 理解 了解 运用 实验 综合 活动 单元 复习 实践 内容 知识 练习 案例 生活 研究 发展 设计 设计与 制作 常见 概念 问题 的作用 作用 探索 应用 的应用 关系 的关系 性质 形成 情境 训练 教育 指导 中国 世界 我们 我的 什么 怎么 不同 一种 我们的 基本 技术 主要 特点'.split(' '));
const avoidSingle=/^(?:圆|角|边|线|面|点|光|力|根|水|声|数|和|积|倍|差|花|云|风|电|心|字|物|比|量|分|温度|时间|方向|位置|形状|观察|模型|数据|信息|知识|结构|形态|材料|比例|自然|语言|社会|环境|变化|运动|机械|安全|空间|文化|历史|艺术|音乐|体育|数学|生命|地球|人类|图像|图形|表达|语文|文学|现象|能量|植物|动物|物质|细胞|单位|系统|学校|家庭|国家)$/;
const polarityInverted=(haystack,needle)=>{
  const idx=haystack.indexOf(needle);
  if(idx<=0)return false;
  const prev=haystack[idx-1];
  return prev==='无'||prev==='非'||prev==='不'||prev==='未';
};
const compoundSplit=(haystack,needle)=>{
  if(needle!=='数的意义')return false;
  const idx=haystack.indexOf(needle);
  return idx>0 && /[小分百负倒因倍整自然偶奇质合]/.test(haystack[idx-1]);
};
const byScore=(a,b)=>b.score-a.score||a.key.localeCompare(b.key,'en');
function makeRanker(nodes,bodies) {
  const df=new Map(),docs=[],postings=new Map();
  for(const n of nodes){
    const names=[...new Set([n.name,...(n.aliases??[])].map(norm).filter(Boolean))];
    const weights=new Map();
    const add=(s,weight)=>{for(const word of terms(s))if(!baseWords.has(word))weights.set(word,Math.max(weights.get(word)??0,weight))};
    for(const name of names)add(name,1);
    for(const name of n.level_path?.slice(0,-1)??[])add(norm(name),.44);
    add((bodies.get(n.key)??'').toLowerCase().slice(0,320),.23);
    const doc={n,names,weights};
    docs.push(doc);
    for(const word of weights.keys()){
      df.set(word,(df.get(word)??0)+1);
      if(!postings.has(word))postings.set(word,[]);
      postings.get(word).push(doc);
    }
  }
  const idf=w=>Math.log(1+(nodes.length+1)/((df.get(w)??0)+1));
  const exact=groupBy(docs.flatMap(d=>d.names.map(name=>({name,d}))),v=>v.name);
  return (title,parent,book)=>{
    if(!meaningful(title))return [];
    const q=[...terms(title)].filter(w=>!baseWords.has(w)),p=terms(parent);
    const pool=new Set((exact.get(title)??[]).map(x=>x.d));
    for(const w of q)for(const d of postings.get(w)??[])pool.add(d);
    const ranks=[];
    const total=q.reduce((v,w)=>v+idf(w),0);
    for(const {n,names,weights} of pool){
      let strength=0,hit=0,context=0;
      for(const w of q)if(weights.has(w)){strength+=idf(w)*weights.get(w);hit+=idf(w)}
      for(const w of p)context=Math.max(context,weights.get(w)??0);
      const eq=names.includes(title);
      const inside=names.find(w=>w.length>=2 && title.includes(w)&&!polarityInverted(title,w)&&!compoundSplit(title,w)&&!baseWords.has(w)&&!avoidSingle.test(w));
      const outer=names.find(w=>title.length>=2 && w.includes(title)&&!polarityInverted(w,title)&&!baseWords.has(title));
      const common=inside||outer;
      let score=eq?.99:inside?Math.min(.96,.76+.035*inside.length+.05*inside.length/title.length)
        :outer?.73+.12*title.length/outer.length:Math.min(.81,.20+.47*strength/(total||1)+.16*hit/(total||1));
      if(!common&&!eq&&strength<.5)continue;
      if(!eq&&!common&&hit/(total||1)<.24)continue;
      if(!eq && !common && strength/Math.max(1,hit)<.3 && hit<5)continue;
      if(!gradeOK(book,n))score-=.14;
      if(!eq)score+=.035*context;
      if(inside&&inside.length===2&&title.length>=7)score-=.09;
      if(inside&&inside.length===2&&/^(?:制作|评价|设计|改进)/.test(title))score-=.12;
      if(eq&&exact.get(title)?.length>1)score-=.15;
      if(score>=.36)ranks.push({key:n.key,score,matched:eq?title:inside||null,reason:eq?'标题与知识点名称或别名一致':inside?'标题含知识点名称':outer?'知识点名称包含章标题':'标题与知识点释义或主题相关',method:eq?'exact':inside?'name':outer?'phrase':'text'});
    }
    const covered=ranks.filter(r=>(r.method==='exact'||r.method==='name')&&r.matched).map(r=>r.matched);
    return ranks.filter(r=>!(r.method==='name'&&r.matched&&covered.some(long=>long.length>r.matched.length&&long.includes(r.matched)))).sort(byScore);
  };
}

function distinct(options,limit=3){
  const byKey=new Map();
  for(const v of options)if(v.key&&v.score>0&&(!byKey.has(v.key)||v.score>byKey.get(v.key).score))byKey.set(v.key,v);
  const top=[...byKey.values()].sort(byScore);
  return top.filter((v,i)=>!i || (v.score>=.78&&v.score>=top[0].score-.075)).slice(0,limit);
}

function asCandidates(hits,method,score,reason){
  return hits.slice(0,3).map(h=>({key:h.key,method,score,reason}));
}
function inherited(row,origin,method,score,reason) {
  if(!origin)return [];
  const trusted=origin.choices.filter(a=>a.score>=.72);
  return asCandidates(trusted.filter(a=>row.valid.has(a.key)),method,score,reason);
}

// Each existing link is retained with its own role and review status.
// Only knowledge points count towards coverage. Topics cannot fill a gap.
export function alignChapters({nodes,books,chapters,teaches,labels,owners=new Map(),bodies=new Map(),evidence={}}) {
  const parts=groupBy(nodes.filter(n=>n.node_kind==='knowledge_point'),scopeOf);
  // Primary art books combine two curricular domains that the graph stores separately.
  if(!parts.has('arts/primary'))parts.set('arts/primary',[...(parts.get('music/primary')??[]),...(parts.get('fine-arts/primary')??[])]);
  parts.set('arts/junior',[...(parts.get('arts/junior')??[]),...(parts.get('music/junior')??[]),...(parts.get('fine-arts/junior')??[])]);
  const registry=new Map(books.map(b=>[b.textbook_id,b]));
  const original=groupBy(teaches,t=>t.from);
  const rows=[],byId=new Map(),indices=new Map();
  for(const c of chapters){
    const id=c.chapter_id,book=registry.get(c.textbook_id);
    if(!book||byId.has(id))throw Error('Missing book or duplicate chapter '+id);
    const scope=scopeOf(book);
    if(!indices.has(scope)){
      const pool=parts.get(scope)??[];
      indices.set(scope,{nodes:pool,valid:new Map(pool.map(v=>[v.key,v])),rank:makeRanker(pool,bodies)});
    }
    const index=indices.get(scope),title=labels[id]?.title??'';
    const choices=(original.get(id)??[]).filter(t=>index.valid.has(t.to)&&t.review_status!=='rejected')
      .map(t=>({key:t.to,score:t.role==='primary'&&!t.uncertain&&t.review_status!=='candidate'?1:.75,method:'existing'}));
    const row={id,book,scope,chapter:c,title,norm:cleanTitle(title),children:[],choices,existing:!!choices.length,
      owner:owners.get(c.textbook_id)??c.textbook_id,...index};
    rows.push(row);byId.set(id,row);
  }
  for(const [id,hits] of Object.entries(evidence)){
    const row=byId.get(id);
    if(!row||!hits.length||hits.some(h=>!row.valid.has(h.key)||!(h.score>0&&h.score<=1)))throw Error('Invalid chapter evidence '+id);
  }
  for(const row of rows){
    const parent=byId.get(row.chapter.parent_id);
    if(parent && (parent.chapter.level>=row.chapter.level || parent.chapter.textbook_id!==row.chapter.textbook_id))throw Error('Invalid parent of '+row.id);
    if(parent?.chapter.textbook_id===row.chapter.textbook_id){row.parent=parent;parent.children.push(row)}
  }
  const sameTitle=groupBy(rows.filter(r=>r.existing&&meaningful(r.norm)),r=>r.scope+':'+r.norm);
  for(const r of rows){
    if(r.existing||nonLesson(r.title))continue;
    const parents=[];
    for(let n=r.parent;n&&parents.length<10;n=n.parent)parents.unshift(n.title);
    const where={book:r.book,chapter:r.chapter,title:r.title,nodes:r.nodes,parents};
    const expert=lang.has(r.book.subject)?languageMatches:arts.has(r.book.subject)?artsMatches:['geography','politics','history'].includes(r.book.subject)?societyMatches:scienceMatches;
    const options=(evidence[r.id]??[]).map(x=>({...x,method:x.method==='semantic'?'semantic':'evidence',reason:x.reason??x.method}));
    if(expert&&r.title)for(const hit of expert(where))options.push({...hit,method:'subject'});
    if(r.book.subject==='english'&&r.title&&!options.some(x=>x.method==='subject'))for(const hit of englishMatches(where))options.push({...hit,method:'subject'});
    if(r.title&&r.book.stage==='primary')for(const hit of primaryMatches(where))options.push({...hit,method:'subject'});
    if(r.title)for(const hit of caseMatches(where))options.push({...hit,method:'subject'});
    if(r.book.subject==='arts'&&r.title&&['primary','junior'].includes(r.book.stage)&&!options.some(x=>x.method==='subject')){
      for(const subject of ['music','fine-arts']){
        for(const hit of artsMatches({...where,book:{...r.book,subject}})){
          options.push({...hit,score:Math.min(.79,hit.score),method:'subject'});
        }
      }
    }
    const titlePeers=sameTitle.get(r.scope+':'+r.norm);
    if(titlePeers?.length&&r.norm.length>=3&&!reviewTitle(r.title)){
      const votes=new Map();
      for(const peer of titlePeers)for(const hit of peer.choices)if(hit.score===1)votes.set(hit.key,(votes.get(hit.key)??0)+1);
      for(const [key,n] of votes)if(n>titlePeers.length*.5)
        options.push({key,score:n>1?.9:.76,reason:'同学段同名章节已有主讲关联',method:'peer'});
    }
    const ranked=r.rank(r.norm,cleanTitle(parents.join(' ')),r.book);
    // For a work of art or a foreign-language utterance the title alone
    // can suggest the wrong skill. Prefer a specific subject rule.
    const subjectHit=options.some(v=>v.method==='subject' && v.score>=.72);
    if(options.some(v=>v.method==='subject')&&arts.has(r.book.subject)){
      for(const v of options)if(v.method==='semantic')v.score=Math.min(v.score,.36);
    }
    const top=ranked[0];
    if(top&&(!subjectHit||top.method==='exact')){
      for(const item of ranked.slice(0,4)){
        if(item.method==='text'&&(lang.has(r.book.subject)||arts.has(r.book.subject))&&item.score<.65)continue;
        if(item.method==='text' && (r.norm.length<3||reviewTitle(r.title)))continue;
        if(item.method==='name'&&item.score>=.85 && ranked[1] && top.score-ranked[1].score<.04)item.score=Math.min(item.score,.84);
        options.push(item);
      }
    }
    r.choices=distinct(options.filter(h=>r.valid.has(h.key)&&h.score>=.36&&h.score<=1));
  }
  // Aggregate the content of deeper sections before considering chapter context.
  const byDepth=[...rows].sort((a,b)=>b.chapter.level-a.chapter.level);
  for(const r of byDepth){
    if(r.existing||r.choices[0]?.score>=.72||!r.children.length)continue;
    const votes=new Map();
    for(const child of r.children)for(const x of child.choices)if(x.score>=.55)
      votes.set(x.key,(votes.get(x.key)??0)+x.score);
    const best=[...votes.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4);
    if(best.length)r.choices=best.map(([key])=>({key,method:'sections',score:.71,reason:'本章下属小节的知识点'}));
  }
  const roots=groupBy(rows.filter(r=>!r.parent),r=>r.owner);
  for(const row of byDepth.reverse()){
    if(row.existing||nonLesson(row.title)||row.choices[0]?.score>=.58)continue;
    const context=inherited(row,row.parent,'parent',.56,'所属章节的知识点，待核对小节');
    if(context.length&&(!row.choices.length||!meaningful(row.norm))){row.choices=context;continue}
    if(!row.choices.length&&!meaningful(row.norm)&&!row.parent){
      // A legacy row with no printed title may have an exact volume counterpart.
      // Restrict this to equal-size outlines with identical top-level positions.
      const siblings=roots.get(row.owner),sets=groupBy(siblings,s=>s.chapter.textbook_id);
      const count=sets.get(row.chapter.textbook_id).length;
      const aligned=siblings.filter(s=>s.chapter.textbook_id!==row.chapter.textbook_id &&
        s.chapter.order===row.chapter.order && sets.get(s.chapter.textbook_id).length===count && meaningful(s.norm));
      if(aligned.length===1)row.choices=inherited(row,aligned[0],'same-volume',.48,'同册同结构目录的对应位置，待核对');
    }
    if(!row.choices.length&&reviewTitle(row.title)){
      const earlier=(row.parent?.children??roots.get(row.owner)).filter(s=>s.chapter.textbook_id===row.chapter.textbook_id&&s.chapter.order<row.chapter.order).sort((a,b)=>b.chapter.order-a.chapter.order);
      const hits=earlier.flatMap(s=>s.choices.filter(h=>h.score>=.75));
      row.choices=asCandidates([...new Map(hits.map(h=>[h.key,h])).values()],'review',.56,'本册前序章节的复习内容');
    }
  }
  assignContext(rows,roots);
  proposeFromOutline(rows);
  for(const row of rows){
    if(row.existing)continue;
    if(nonLesson(row.title))row.choices=[];
    else if(!row.choices.length)row.choices=skillLookup(row);
  }
  const added=[],stats={chapters:rows.length,existing:0,automatic:0,candidate:0,lookup:0,unresolved:0,edges:0,methods:{}};
  for(const r of rows){
    if(r.existing){stats.existing++;continue}
    if(!r.choices.length){stats.unresolved++;continue}
    let automatic=false;
    for(const h of r.choices){
      const point=r.valid.get(h.key);
      const guarded=projectOrThemeTitle(r.book,r.title,h.method)&&h.method!=='exact'&&h.method!=='evidence';
      const accept=h.method!=='semantic'&&!guarded&&h.score>=.85&&gradeOK(r.book,point)&&point.subject===r.book.subject&&!reviewTitle(r.title);
      const edge={type:h.score<.35?'RELATED':'TEACHES',from:r.id,to:h.key,role:h.score<.35?'related':reviewTitle(r.title)?'review':'primary',
        confidence:Math.round(h.score*100)/100,method:'chapter-'+h.method,
        review_status:accept?'auto_matched':'candidate',uncertain:!accept,reason:h.reason};
      added.push(edge);automatic||=accept;
    }
    stats[automatic?'automatic':r.choices.every(h=>h.score<.35)?'lookup':'candidate']++;
    const method=r.choices[0].method;stats.methods[method]=(stats.methods[method]??0)+1;
  }
  stats.edges=added.length;
  return {added,stats};
}

// Only use explicit unit labels or matching outlines within the same volume.
// A unit number on its own cannot establish mastery.
function unitNumber(row){
  const explicit=row.title.normalize('NFKC').match(/^(?:unit|module|lesson)\s*0*(\d+)\b/i);
  if(explicit)return +explicit[1];
  const id=row.id.match(/\.u(\d+)$/);
  if(!row.title&&id)return +id[1];
}
function assignContext(rows,roots){

  const sources=groupBy(rows.filter(r=>r.choices.length&&r.title&&meaningful(r.norm)&&!r.parent&&unitNumber(r)),r=>r.owner+':'+unitNumber(r));
  for(const r of rows){
    if(r.choices.length||r.parent||!unitNumber(r)||meaningful(r.norm))continue;
    const peers=(sources.get(r.owner+':'+unitNumber(r))??[]).filter(s=>s.chapter.textbook_id!==r.chapter.textbook_id);
    if(peers.length&&new Set(peers.map(x=>x.norm)).size===1){
      const peer=peers[0];
      r.choices=asCandidates(peer.choices.filter(x=>r.valid.has(x.key)),'unit',.45,'同册目录单元号一致，参考「'+peer.title+'」');
    }
  }
  // Do not let one recommendation seed another book. Retain both the
  // evidence type and the section label in the reason attached to the edge.
  for(const r of rows){
    if(r.choices.length||!r.parent)continue;
    const anchor=r.parent;
    const hits=anchor.choices.filter(h=>!['parent','review','unit'].includes(h.method));
    if(hits.length)r.choices=asCandidates(hits,'parent',.38,'仅有上级章节依据，参考「'+(anchor.title||anchor.id)+'」');
  }
  for(const r of rows.slice().reverse()){
    if(r.choices.length||!r.children.length)continue;
    const sections=r.children.flatMap(c=>c.choices.filter(h=>!['parent','review','unit'].includes(h.method)));
    if(sections.length)r.choices=asCandidates([...new Map(sections.map(h=>[h.key,h])).values()].sort(byScore),'sections',.41,'下属小节的候选知识点汇总');
  }
  for(const r of rows){
    if(r.choices.length)continue;

    const peers=(r.parent?.children??roots.get(r.owner)??[]).filter(s=>s.chapter.textbook_id===r.chapter.textbook_id);
    const near=peers.filter(s=>s!==r&&s.choices.some(h=>h.score>=.62))
      .sort((a,b)=>Math.abs(r.chapter.order-a.chapter.order)-Math.abs(r.chapter.order-b.chapter.order));
    const title=r.title.normalize('NFKC');
    if(near.length&&(/复习|整理|回顾|总结|习题|练习|实习|活动|习作|检测|实践|训练|考查|概述|复盘|园地|回眸|回望|拓展|小结|反思|review|revision|end-? ?of-? ?chapter|project|workshop|checkpoint/i.test(title)||/\.act$/.test(r.id))){
      const scope=near.filter(s=>s.chapter.order<r.chapter.order).slice(0,2);
      if(!scope.length&&!/准备|序章|引言/.test(title))scope.push(near[0]);
      if(!scope.length)continue;
      const hits=scope.flatMap(s=>s.choices.filter(h=>h.score>=.62));
      r.choices=asCandidates([...new Map(hits.map(h=>[h.key,h])).values()],'practice',.39,'按本册相邻教学内容推荐，参考「'+(scope[0].title||scope[0].id)+'」');
    }
    if(!r.choices.length&&r.parent){
      const anchor=r.parent.choices.length?r.parent:r.parent.parent;
      if(anchor?.choices.length)r.choices=asCandidates(anchor.choices,'parent',.34,'仅依据所属单元「'+(anchor.title||anchor.id)+'」推荐');
    }
  }
}

// Suggestions have no effect on progress. Freeze the set of anchors before
// proposing anything, so the result is independent of the input file order.
function proposeFromOutline(rows){
  const dirs=groupBy(rows,r=>r.chapter.textbook_id);
  const peers=groupBy(rows,r=>r.owner);
  const rootOf=r=>{let a=r;while(a.parent)a=a.parent;return a;};
  const anchor=new Map();
  for(const r of rows){
    const direct=r.choices.filter(h=>h.score>=.60 &&
      !['semantic','review','parent','practice','unit','same-volume'].includes(h.method));
    if(direct.length)anchor.set(r,direct);
  }
  const gradeKey=r=>[r.scope,r.book.grade,r.book.volume].join('|');
  const comparable=groupBy([...anchor.keys()].filter(r=>r.book.grade&&r.book.volume&&!r.parent),gradeKey);
  const rank=new Map();
  for(const members of dirs.values()){
    const roots=members.filter(r=>!r.parent).sort((a,b)=>a.chapter.order-b.chapter.order);
    roots.forEach((r,i)=>rank.set(r,[i+1,roots.length]));
  }
  for(const row of rows){
    if(row.choices.length)continue;
    const root=rootOf(row);
    const [ordinal,total]=rank.get(root)??[root.chapter.order,1];
    const numbered=unitNumber(root)??ordinal;
    const all=peers.get(row.owner);
    const choices=new Map();
    function vote(peer,weight){
      for(const hit of anchor.get(peer)??[]){
        if(!row.valid.has(hit.key))continue;
        const item=choices.get(hit.key)??{key:hit.key,books:new Set(),score:0,peer};
        if(!item.books.has(peer.owner))item.score+=weight*hit.score;
        item.books.add(peer.owner);
        choices.set(hit.key,item);
      }
    }
    if(row.parent){
      const family=all.filter(a=>rootOf(a)===root&&anchor.has(a));
      for(const a of family)vote(a,1/(1+Math.abs(a.chapter.order-row.chapter.order)));
    }
    const best=()=>[...choices.values()].sort(byScore);
    if(choices.size){
      const [first]=best();
      row.choices=asCandidates([first],'unit-context',.32,'同一单元内有内容关联的条目「'+(first.peer.title||first.peer.id)+'」，仅供定位');
      continue;
    }
    // A unit in an untitled source may have an explicit counterpart in the
    // other directory of the very same volume. No edition boundary is crossed.
    const parallel=all.filter(a=>a.chapter.textbook_id!==row.chapter.textbook_id&&anchor.has(a)
      &&!a.parent&&(unitNumber(a)??rank.get(a)[0])===numbered);
    if(parallel.length===1&&(!meaningful(row.norm)||row.parent||!row.title)){
      const peer=parallel[0];
      row.choices=asCandidates(anchor.get(peer),'parallel',.30,'同册另一份目录的相应单元「'+(peer.title||peer.id)+'」，仅供定位');
      continue;
    }
    const local=all.filter(a=>a.chapter.textbook_id===row.chapter.textbook_id&&anchor.has(a));
    if(local.length){
      const nearby=local.map(a=>[a,Math.abs(rank.get(rootOf(a))[0]-ordinal)]).sort((a,b)=>a[1]-b[1]);
      const nearest=nearby.filter(([,d])=>d===nearby[0][1]).slice(0,2).map(([a])=>a);
      const keys=new Map(nearest.flatMap(a=>anchor.get(a)).map(x=>[x.key,x]));
      if(nearby[0][1]<=2 || !meaningful(row.norm)){
        row.choices=asCandidates([...keys.values()],'neighbour',.24,'仅作查找线索，来自本册邻近章节'+nearest.map(a=>'「'+(a.title||a.id)+'」').join('、')+'，未据本节内容确认');
        continue;
      }
    }
    // For outline stubs, expose recurrence across independent books at the
    // same grade, semester and unit. Never transfer an older edition's link.
    if(!row.book.grade||!row.book.volume||meaningful(row.norm)&&!/^((?:Unit|Lesson|第)[\s\d一二三四五六七八九十课单元]+|[一二三四五六七八九上册下全P0-9()~ -]+)$/i.test(row.title))continue;
    for(const a of comparable.get(gradeKey(row))??[]){
      if(a.owner===row.owner||a.book.publisher===row.book.publisher)continue;
      const [i,n]=rank.get(a);
      if((unitNumber(a)??i)!==numbered)continue;
      if(!gradeOK(row.book,row.valid.get(anchor.get(a)[0].key)))continue;
      vote(a,n===total?1:.75);
    }
    const matches=best().filter(x=>x.books.size>=2);
    if(matches.length){
      row.choices=asCandidates(matches.slice(0,2),'curriculum',.18,'同年级同册次第'+numbered+'单元在多本教材中共同出现，仅作检索建议，未确认本章内容');
    }
  }
}

// Broad retrieval aids for units whose texts are absent (number-only units,
// scanned page intervals, and fragments). Never mark these as teaching evidence.
// Each anchor names a curriculum skill, not an invented chapter topic.
function skillLookup(row){
  const {scope,book,title}=row;
  const skills={
    'english/primary':Number(book.grade?.replace('grade',''))>=5?
      ['认读单词与短句','一级词汇（听说认读）']:['在语境中理解词义','借助图片实物理解词义'],
    'english/junior':['主题范围内的扩展词汇','理解语篇整体意义'],
    'english/senior':['主题相关的扩展词汇','依据线索预测语篇内容'],
    'chinese/primary':['阅读方法','汉字形音义'],
    'chinese/junior':['默读','阅读计划'],
    'mathematics/junior':['数学问题','数学方法'],
    'geography/junior':['区域地理特征认识方法','地图判读'],
    'science/primary':['观察结果交流','设计草图'],
    'music/primary':['音乐主题','音乐表现要素'],
    'music/junior':['音乐表现要素','音乐风格'],
    'music/senior':['音乐欣赏方法','音乐作品分析'],
    'fine-arts/primary':['造型元素','美术欣赏'],
    'fine-arts/junior':['造型元素','美术鉴赏'],
    'fine-arts/senior':['美术鉴赏方法','美术创作过程'],
    'physical-education/primary':['国家学生体质健康标准','体育锻炼对身心健康的影响'],
    'physical-education/junior':['健康影响因素','运动与心理健康'],
    'arts/primary':['音乐与其他艺术的关系','美术欣赏'],
    'arts/junior':['跨学科创作','音乐与其他艺术的关系'],
    'arts/senior':['综合艺术表现','艺术语言'],
    'politics/primary':['自主学习','社会规则'],
    'politics/junior':['个人与集体的关系'],
  }[scope]??[];
  const hits=[];
  for(const skill of skills){
    const found=row.nodes.filter(n=>n.name===skill);
    if(found.length===1)hits.push({key:found[0].key,score:.10,method:'scope',
      reason:(title?'目录信息不足':'缺单元题名')+'，仅提供本学段的通用学习入口，不代表本章教授该知识点'});
  }
  return hits;
}
