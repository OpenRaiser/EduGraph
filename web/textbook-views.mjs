// One persisted directory shape per book/file. The provenance tells us where
// a chapter came from. Forward and reverse lookups are built in memory only.
export function packCatalog(shard) {
  const {textbooks,chapters,chapterConcepts,sourceViews,catalogLabels,...rest}=shard;
  const groups=new Map();
  for(const c of chapters){
    if(!groups.has(c.textbook_id))groups.set(c.textbook_id,[]);
    groups.get(c.textbook_id).push(c);
  }
  const pack=(book,rows,index,origin=null,edges=[])=>{
    const full=new Map();
    for(const t of edges){
      if(!full.has(t.from))full.set(t.from,[]);
      full.get(t.from).push(t);
    }
    return {book,origin,chapters:rows.map(c=>({
      ...c,label:catalogLabels[c.chapter_id]??null,
      teaches:(index[c.chapter_id]??[]).map((hit,i)=>{
        const source=full.get(c.chapter_id)?.[i];
        if(!source)return hit;
        const {from,...metadata}=source;
        return {...metadata,id:hit.id};
      })
    }))};
  };
  const directories=textbooks.map(book=>pack(book,groups.get(book.textbook_id)??[],chapterConcepts));
  for(const {textbook,chapters:rows,teaches,chapterConcepts:index,...origin} of sourceViews)
    directories.push(pack(textbook,rows,index,origin,teaches));
  return {...rest,directories};
}

// Compatibility adapter for existing graph, study and command-line clients.
// Legacy releases and synthetic fixtures can still be read without migration.
export function hydrateCatalog(raw){
  if(!Array.isArray(raw?.directories))return raw;
  const {directories,...out}=raw;
  const textbooks=[],chapters=[],sourceViews=[],chapterConcepts=Object.create(null),catalogLabels=Object.create(null);
  for(const {book,origin,chapters:items} of directories){
    const rows=origin?[]:chapters,links=origin?Object.create(null):chapterConcepts,edges=[];
    if(!origin)textbooks.push(book);
    for(const {label,teaches,...chapter} of items){
      rows.push(chapter);
      const key=chapter.chapter_id;
      if(label)catalogLabels[key]=label;
      if(teaches.length)links[key]=teaches.map(t=>{
        if(!origin)return t;
        const {id,...edge}=t;
        edges.push({from:key,...edge});
        const {role,review_status,uncertain,method,confidence,reason,review_meta}=edge;
        return {id,role,review_status,uncertain,method,confidence,reason,review_method:review_meta?.method};
      });
    }
    if(origin)sourceViews.push({...origin,textbook:book,chapters:rows,chapterConcepts:links,teaches:edges});
  }
  return {...out,textbooks,chapters,chapterConcepts,sourceViews,catalogLabels};
}

export function editionLabel(book){return book?.edition?`目录版本 ${book.edition}`:'版次未确认';}
export function publisherLabel(book){return typeof book?.publisher==='string'&&book.publisher.trim()?book.publisher:'出版社待确认';}
export function volumeLabel(book){
  if(book?.volume_label)return book.volume_label;
  const grade=book?.grade?.match(/^grade(\d+)$/)?.[1];
  return [grade?`${grade} 年级`:null,book?.volume].filter(Boolean).join(' · ')||'册次待确认';
}
export function sourceUrl(view){
  try{
    const url=new URL(view?.source_url);
    if(url.protocol!=='https:')return null;
    if(url.hostname==='github.com'&&url.pathname.startsWith('/TapXWorld/ChinaTextbook/'))return url.href;
    if(url.hostname==='basic.smartedu.cn'&&url.pathname==='/tchMaterial/detail')return url.href;
    if(url.hostname==='www.renjiaoshe.com'&&/^\/(?:jiaocai\/\d+\.html|yingyu\/[a-z0-9-]+\/|yinyue\/[a-z0-9-]+\/)$/.test(url.pathname))return url.href;
    if(url.hostname==='www.seph.com.cn')return url.href;
    return null;
  }catch{return null;}
}

// These page numbers locate the evidence in the PDF, not the printed start
// page of a chapter. Keep them separate from chapter.page_start.
export function supplementLabel(supplement) {
  if(!supplement)return '';
  const method={'pdf-bookmarks':'PDF 书签','printed-toc':'原书目录','section-headings':'正文标题','reference-toc':'公开目录核验','publisher-toc':'出版社目录'}[supplement.method];
  const ranges=[];
  for(const p of supplement.pdf_pages??[]){
    const last=ranges.at(-1);
    if(last && p===last[1]+1)last[1]=p;
    else ranges.push([p,p]);
  }
  const pages=ranges.map(([a,b])=>a===b?a:a+'–'+b).join('、');
  const action=supplement.restored_count?' · 恢复 '+supplement.restored_count+' 条标题':'补录';
  return method+action+(pages?' · PDF 第 '+pages+' 页':'')+
    (supplement.crosscheck_url?' · 原文件受损，标题经同版目录核对':'');
}

// Collapse repeated printings of the same table of contents without copying
// any concept links between editions. Equality requires more than row numbers.
function sameOutline(a,b,labels) {
  if(!a.length || a.length!==b.length)return false;
  const normalize=s=>s?.normalize('NFKC').replace(/^(?:第?[一二三四五六七八九十百零〇0-9]+(?:课|节|章|单元|部分)?[.、\s]+)/,'').replace(/\s+/g,'');
  return a.every((ch,i)=>{
    const other=b[i],title=normalize(labels[ch.chapter_id]?.title);
    return title && title===normalize(labels[other.chapter_id]?.title) &&
      ch.order===other.order && ch.level===other.level &&
      a.findIndex(c=>c.chapter_id===ch.parent_id)===b.findIndex(c=>c.chapter_id===other.parent_id) &&
      ch.page_start!=null && ch.page_start===other.page_start;
  });
}

// Every returned record is an edition. groupId points to the default edition.
// Other outlines are selectable evidence, not additional textbooks.
export function unifiedVolumes(res) {
  res=hydrateCatalog(res);
  const canonical=new Map((res.textbooks??[]).map(b=>[b.textbook_id,b]));
  const views=new Map((res.sourceViews??[]).map(v=>[v.source_id,v]));
  const chapters=new Map();
  for(const ch of res.chapters??[]) {
    if(!chapters.has(ch.textbook_id))chapters.set(ch.textbook_id,[]);
    chapters.get(ch.textbook_id).push(ch);
  }
  const rows=res.volumes??[...canonical.keys()].map(bookId=>({bookId,groupId:bookId,preferred:true,sourceIds:[]}));
  return rows.map(row=>{
    const sources=row.sourceIds.map(id=>views.get(id)).filter(Boolean);
    const base=canonical.get(row.bookId);
    const book=base??sources.find(v=>v.textbook.textbook_id===row.bookId)?.textbook;
    if(!book)throw Error('Missing volume '+row.bookId);
    const directories=sources.flatMap(source=>{
      const directory={book:source.textbook,source,chapters:source.chapters,chapterConcepts:source.chapterConcepts};
      const prior=source.catalog_supplement?.prior_chapter_ids;
      if(!prior)return [directory];
      return [{...directory,chapters:source.chapters.filter(c=>!prior.includes(c.chapter_id))},
        {...directory,source:{...source,catalog_supplement:undefined},chapters:source.chapters.filter(c=>prior.includes(c.chapter_id))}];
    });
    if(base)directories.unshift({book,source:null,chapters:chapters.get(row.bookId)??[],chapterConcepts:res.chapterConcepts});
    // The shelf and student form prefer a titled ChinaTextbook outline for the same book.
    const quality=d=>!d.chapters.length?0:d.chapters.some(c=>res.catalogLabels?.[c.chapter_id]?.title)?(d.source?3:2):1;
    directories.sort((a,b)=>quality(b)-quality(a)||Number(!!a.source)-Number(!!b.source)||b.chapters.length-a.chapters.length);
    // Keep the original IDs and authored links for identical reprints.
    const match=directories.findIndex(d=>!d.source && directories[0].source &&
      sameOutline(d.chapters,directories[0].chapters,res.catalogLabels??{}));
    if(match>0)directories.unshift(...directories.splice(match,1));
    const primary=directories[0];
    const alternatives=directories.slice(1).filter((d,i)=>d.chapters.length &&
      !directories.slice(0,i+1).some(prev=>sameOutline(prev.chapters,d.chapters,res.catalogLabels??{})));
    return {...primary,book,groupId:row.groupId,preferred:row.preferred,sources,alternatives,
      canonical:base?{book,chapters:chapters.get(row.bookId)??[],chapterConcepts:res.chapterConcepts}:null};
  });
}
export function groupTextbooks(resources,entry){
  if(!resources||!entry)return[];
  const chapters=resources.chapters??[],textbooks=resources.textbooks??[];
  const chapterMap=new Map(chapters.map(c=>[c.chapter_id,c]));
  const bookMap=new Map([...textbooks,...(resources.linkedTextbooks??[])].map(b=>[b.textbook_id,b]));
  const sources=new Map((resources.sourceViews??[]).map(v=>[v.source_id,v])),groups=new Map();
  const localBooks=new Set(textbooks.map(b=>b.textbook_id));
  const ensure=id=>{if(!bookMap.has(id))return null;if(!groups.has(id))groups.set(id,{book:bookMap.get(id),canonicalAvailable:localBooks.has(id),mappings:[],sourceMappings:[],sources:[]});return groups.get(id);};
  for(const teach of entry.teaches??[]){const chapter=chapterMap.get(teach.from),group=chapter&&ensure(chapter.textbook_id);if(group)group.mappings.push({teach,chapter});}
  for(const teach of entry.sourceTeaches??[]){
    const source=sources.get(teach.source_id);if(!source)continue;
    const chapter=(source.chapters??[]).find(c=>c.chapter_id===teach.from);if(!chapter)continue;
    const valid=(source.existing_textbook_ids??[]).filter(id=>bookMap.has(id));
    const id=source.volumeId??(valid.includes(source.preferred_textbook_id)?source.preferred_textbook_id:valid.find(id=>groups.has(id))??valid[0]??source.textbook.textbook_id);
    if(!bookMap.has(id))bookMap.set(id,resources.sourceViews.find(v=>v.textbook.textbook_id===id)?.textbook??source.textbook);
    const group=ensure(id);
    if(group){group.sourceOnly=!valid.length&&!group.mappings.length;group.sourceMappings.push({teach,chapter,source});}
  }
  for(const group of groups.values())group.sources=[...sources.values()].filter(v=>v.volumeId?v.volumeId===group.book.textbook_id:
    v.existing_textbook_ids?.includes(group.book.textbook_id)||v.textbook.textbook_id===group.book.textbook_id);
  const priority=b=>publisherLabel(b).includes('人民教育')?0:publisherLabel(b).includes('北京师范')?1:2;
  const preferred=new Set((resources.volumes??[]).filter(v=>v.preferred).map(v=>v.bookId));
  return [...groups.values()].sort((a,b)=>priority(a.book)-priority(b.book)||publisherLabel(a.book).localeCompare(publisherLabel(b.book),'zh')||Number(a.book.grade?.replace(/\D/g,''))-Number(b.book.grade?.replace(/\D/g,''))||String(a.book.volume).localeCompare(String(b.book.volume))||Number(preferred.has(b.book.textbook_id))-Number(preferred.has(a.book.textbook_id))||String(b.book.edition??'').localeCompare(String(a.book.edition??'')));
}
export function catalogForGroup(resources,group,selectedId){
  let source=group.sources.find(v=>v.source_id===selectedId);
  if((!selectedId&&!group.mappings.length)||group.sourceOnly||group.canonicalAvailable===false)source??=group.sourceMappings[0]?.source;
  return source?{source,book:source.textbook,chapters:source.chapters??[],chapterConcepts:source.chapterConcepts??{}}:
    {source:null,book:group.book,chapters:resources?.chapters??[],chapterConcepts:resources?.chapterConcepts??{}};
}

function labelText(value){return typeof value==='string'||typeof value==='number'?String(value).trim():'';}
function chapterKind(chapter){return({1:'章',2:'节',3:'小节'})[Number(chapter?.level)]??'目录条目';}
function originalChapterLabel(chapter){
  const title=labelText(chapter?.display_title)||labelText(chapter?.title)||labelText(chapter?.name);
  const number=labelText(chapter?.display_number)||labelText(chapter?.chapter_number)||labelText(chapter?.number);
  if(title)return!number||title.replace(/\s+/g,'').startsWith(number.replace(/\s+/g,''))?title:`${number} ${title}`;
  return number;
}

/** Metadata is display-only; source views keep their own numbering and titles. */
export function chapterLabel(chapter){
  return originalChapterLabel(chapter)||({1:'章节',2:'节',3:'小节'})[Number(chapter?.level)]||'目录条目';
}

/** Knowledge summaries are explicitly identified, never presented as printed titles. */
export function chapterPresentation(chapter,nameOf=()=>undefined){
  const kind=chapterKind(chapter),original=originalChapterLabel(chapter);
  if(original)return{title:original,kind,inferred:false};
  const namesFor=items=>[...new Set((items??[]).map(item=>nameOf(item.id)).filter(name=>typeof name==='string'&&name.trim()).map(name=>name.trim()))];
  const direct=namesFor(chapter?.directConcepts),names=direct.length?direct:namesFor(chapter?.concepts);
  const title=names.length?`关联内容：${names.slice(0,2).join('、')}${names.length>2?'等':''}`:`${kind==='章'?'章节':kind}内容`;
  return{title,kind,inferred:true};
}

function mergeConcepts(groups){
  const merged=new Map(),priority={primary:0,review:1,mentioned:2};
  for(const items of groups)for(const item of items){
    if(!Number.isInteger(item?.id)||item.id<0)continue;
    const previous=merged.get(item.id),roles=[...new Set([...(previous?.roles??[]),...(item.roles??[item.role]).filter(Boolean)])];
    const chapterIds=[...new Set([...(previous?.chapterIds??[]),...(item.chapterIds??[])])];
    const selected=!previous||(priority[item.role]??9)<(priority[previous.role]??9)?item:previous;
    merged.set(item.id,{...selected,roles,chapterIds});
  }
  return[...merged.values()];
}

/** A source-specific, ordered outline with deduplicated descendant summaries. */
export function catalogOutline(selected,currentConceptId){
  const bookId=selected?.book?.textbook_id,byId=new Map();
  if(bookId)for(const chapter of selected.chapters??[]){
    if(chapter.textbook_id!==bookId||!chapter.chapter_id||byId.has(chapter.chapter_id))continue;
    const directConcepts=mergeConcepts([(selected.chapterConcepts?.[chapter.chapter_id]??[]).map(c=>({...c,chapterIds:[chapter.chapter_id]}))]);
    const node={...chapter,label:chapterLabel({...chapter,source_catalog:!!selected.source}),children:[],directConcepts,concepts:[],directCurrent:directConcepts.some(c=>c.id===currentConceptId),containsCurrent:false};
    byId.set(chapter.chapter_id,node);
  }
  const sorted=[...byId.values()].sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0)||a.chapter_id.localeCompare(b.chapter_id));
  const parents=new Map(),roots=[],parentIds=new Map(sorted.map(n=>[n.chapter_id,byId.has(n.parent_id)?n.parent_id:null]));
  for(const node of sorted){
    let cursor=node.chapter_id;const path=new Set();
    while(cursor&&parentIds.get(cursor)){
      if(path.has(cursor)){parentIds.set(cursor,null);break;}
      path.add(cursor);cursor=parentIds.get(cursor);
    }
  }
  for(const node of sorted){
    const parent=byId.get(parentIds.get(node.chapter_id));
    if(parent){parent.children.push(node);parents.set(node.chapter_id,parent);}else roots.push(node);
  }
  const nodes=[],stack=[...roots].reverse();
  while(stack.length){const node=stack.pop();nodes.push(node);stack.push(...node.children.slice().reverse());}
  for(const node of nodes.slice().reverse()){
    node.concepts=mergeConcepts([node.directConcepts,...node.children.map(c=>c.concepts)]);
    node.containsCurrent=node.concepts.some(c=>c.id===currentConceptId);
  }
  const currentIds=new Set(nodes.filter(n=>n.directCurrent).map(n=>n.chapter_id)),openIds=new Set(),contextIds=new Set();
  for(const currentId of currentIds){
    let node=byId.get(currentId);
    while(node){
      openIds.add(node.chapter_id);
      const parent=parents.get(node.chapter_id),siblings=parent?.children??roots,index=siblings.indexOf(node);
      for(const nearby of siblings.slice(Math.max(0,index-1),index+2)){
        openIds.add(nearby.chapter_id);if(!parent)contextIds.add(nearby.chapter_id);
      }
      node=parent;
    }
  }
  if(!currentIds.size)for(const root of roots)contextIds.add(root.chapter_id);
  return{roots,nodes,currentIds,openIds,contextIds,total:nodes.length};
}
