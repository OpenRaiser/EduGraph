export function editionLabel(book){return book?.edition?`目录版本 ${book.edition}`:'版次未确认';}
export function publisherLabel(book){return typeof book?.publisher==='string'&&book.publisher.trim()?book.publisher:'出版社待确认';}
export function volumeLabel(book){
  if(book?.volume_label)return book.volume_label;
  const grade=book?.grade?.match(/^grade(\d+)$/)?.[1];
  return [grade?`${grade} 年级`:null,book?.volume].filter(Boolean).join(' · ')||'册次待确认';
}
export function sourceUrl(view){
  try{const url=new URL(view?.source_url);return url.protocol==='https:'&&url.hostname==='github.com'&&url.pathname.startsWith('/TapXWorld/ChinaTextbook/')?url.href:null;}catch{return null;}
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
    const id=valid.includes(source.preferred_textbook_id)?source.preferred_textbook_id:valid.find(id=>groups.has(id))??valid[0]??source.textbook.textbook_id;
    if(!bookMap.has(id))bookMap.set(id,source.textbook);
    const group=ensure(id);
    if(group){group.sourceOnly=!valid.length&&!group.mappings.length;group.sourceMappings.push({teach,chapter,source});}
  }
  for(const group of groups.values())group.sources=[...sources.values()].filter(v=>v.existing_textbook_ids?.includes(group.book.textbook_id)||v.textbook.textbook_id===group.book.textbook_id);
  const priority=b=>publisherLabel(b).includes('人民教育')?0:publisherLabel(b).includes('北京师范')?1:2;
  return [...groups.values()].sort((a,b)=>priority(a.book)-priority(b.book)||publisherLabel(a.book).localeCompare(publisherLabel(b.book),'zh')||Number(a.book.grade?.replace(/\D/g,''))-Number(b.book.grade?.replace(/\D/g,''))||String(a.book.volume).localeCompare(String(b.book.volume)));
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
