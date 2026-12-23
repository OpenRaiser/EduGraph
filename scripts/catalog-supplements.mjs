// Add printed directory evidence to empty ChinaTextbook source views.
// Never synthesize teaching edges, edition matches, or progress points.
const methods=new Set(['pdf-bookmarks','printed-toc','section-headings']);
const regionalMethods=new Set(['reference-toc','publisher-toc','printed-toc']);
const regionalHosts=new Set(['www.renjiaoshe.com','www.seph.com.cn']);
const positive=n=>Number.isSafeInteger(n) && n>0;

function filePath(url,revision) {
  const parsed=new URL(url);
  if(parsed.search || parsed.hash || parsed.username || parsed.password)throw Error('Invalid supplement URL');
  const path=decodeURIComponent(parsed.pathname).normalize('NFC');
  const base='/TapXWorld/ChinaTextbook/';
  const kind=parsed.origin==='https://github.com'?'(?:blob|tree)/'
    :parsed.origin==='https://raw.githubusercontent.com'?'':null;
  if(kind===null || !path.startsWith(base))throw Error('Unexpected supplement repository');
  const match=path.slice(base.length).match(new RegExp('^'+kind+revision+'/(.+)$'));
  if(!match || match[1].split('/').some(p=>!p || p==='.' || p==='..'))throw Error('Invalid supplement revision or file path');
  return match[1];
}

function checkedUrl(link,url,revision,covers) {
  const actual=filePath(url,revision);
  const original=filePath(link.source_url,revision);
  let expected=original;
  if(link.source_url.includes('/tree/')){
    // A shared directory may contain other grades. Bind split files by the
    // exact cover source or the basename of a one-book merge directory.
    const known=covers?.covers?.[covers.byTextbook?.[link.source_textbook_id]]?.source;
    if(known)expected=filePath(known,revision);
    else if(original.endsWith('.pdf_merge_folder'))expected=original+'/'+original.split('/').at(-1).replace(/_merge_folder$/,'.1');
  }
  if(actual!==expected || !/\.pdf(?:\.\d+)?$/i.test(actual))throw Error('Source file does not match '+link.source_id);
  return 'https://github.com/TapXWorld/ChinaTextbook/blob/'+revision+'/'+actual.split('/').map(encodeURIComponent).join('/');
}

export function compileCatalogSupplements({supplement,sourceLinks,sourceChapters,covers,existingLabels={}}) {
  const {revision,books}=supplement;
  if(!/^[a-f0-9]{40}$/.test(revision) || !Array.isArray(books))throw Error('Invalid catalog supplement');
  const links=new Map(sourceLinks.map(l=>[l.source_id,l]));
  const occupied=new Set(sourceChapters.map(ch=>ch.textbook_id));
  const chapters=[],labels=Object.create(null),provenance=new Map();
  let additionalOutlines=0;
  for(const {source_id,textbook_id,method,pdf_pages,source_url,crosscheck_url,items,prior_chapter_ids} of books) {
    const link=links.get(source_id);
    if(!link || link.source_textbook_id!==textbook_id || link.source_revision!==revision)
      throw Error('Unmatched catalog supplement '+source_id);
    if(link.teaches || provenance.has(source_id))
      throw Error('Cannot replace a catalog '+source_id);
    // Preserve an unlabelled source outline separately, including its old IDs.
    // Do not splice the printed directory into that chapter sequence.
    if(occupied.has(textbook_id) || link.chapters || prior_chapter_ids!==undefined){
      const old=sourceChapters.filter(c=>c.textbook_id===textbook_id);
      if(!Array.isArray(prior_chapter_ids) || !old.length || old.length!==link.chapters ||
        old.length!==prior_chapter_ids.length || old.some((c,i)=>c.chapter_id!==prior_chapter_ids[i] ||
          existingLabels[c.chapter_id] || c.page_start!=null || !c.uncertain))
        throw Error('Cannot replace a catalog '+source_id);
      additionalOutlines++;
    }
    if(!methods.has(method) || !Array.isArray(pdf_pages) || (!pdf_pages.length && method!=='pdf-bookmarks') ||
       !pdf_pages.every(positive) || !Array.isArray(items) || !items.length)
      throw Error('Missing catalog evidence '+source_id);
    const url=checkedUrl(link,source_url,revision,covers);
    if(crosscheck_url!==undefined && crosscheck_url!=='https://www.renjiaoshe.com/yinyue/hujiaoban/')
      throw Error('Unexpected secondary source '+source_id);
    provenance.set(source_id,{source_url:url,method,pdf_pages:[...new Set(pdf_pages)].sort((a,b)=>a-b),
      ...(crosscheck_url?{crosscheck_url}:{}),...(prior_chapter_ids?{prior_chapter_ids}:{})});
    occupied.add(textbook_id);
    const parents=[],order=[];
    for(const [i,item] of items.entries()){
      const {title,level=1,page_start=null}=item;
      if(!positive(level) || level>parents.length+1 || typeof title!=='string' ||
         !title.trim() || title.length>240 || (page_start!==null && !positive(page_start)))
        throw Error('Invalid catalog chapter '+source_id+' at '+(i+1));
      parents.length=level-1;
      order.length=level;
      order[level-1]=(order[level-1]??0)+1;
      const chapter_id=textbook_id+'.supplement.'+order.join('.');
      chapters.push({type:'TextbookChapter',chapter_id,textbook_id,parent_id:parents.at(-1)??null,
        level,order:order[level-1],page_start,uncertain:true});
      labels[chapter_id]={title:title.trim()};
      parents.push(chapter_id);
    }
  }
  return {chapters,labels,provenance,additionalOutlines};
}

// Reattach audited short display labels by *existing* ID. The build checks
// those IDs against the actual chapters of the owning book in its own shard.
export function restoreCatalogLabels({records,revision,sourceLinks,volumes,covers,labels}) {
  const links=new Map(sourceLinks.map(link=>[link.source_id,link]));
  const owners=new Map(volumes.map(v=>[v.bookId,v.sourceIds]));
  const restored=new Map();
  let count=0;
  for(const {textbook_id,source_id,source_url,items,chapter_count=items?.length} of records){
    const link=links.get(source_id);
    const ownsFile=owners.get(textbook_id)?.includes(source_id) || link?.source_textbook_id===textbook_id;
    if(!link || link.source_revision!==revision || !ownsFile || !positive(chapter_count) ||
      !Array.isArray(items) || !items.length || items.length>chapter_count || restored.has(textbook_id))throw Error('Invalid title source '+textbook_id);
    const url=checkedUrl(link,source_url,revision,covers);
    const pdf_pages=[...new Set(items.map(c=>c.pdf_page))].sort((a,b)=>a-b);
    for(const {chapter_id,title,pdf_page} of items){
      if(!positive(pdf_page) || typeof title!=='string' || !title.trim() || title.length>240 ||
        !chapter_id.startsWith(textbook_id+'.') || Object.hasOwn(labels,chapter_id))
        throw Error('Invalid restored title '+chapter_id);
      labels[chapter_id]={title:title.trim()};
      count++;
    }
    restored.set(textbook_id,{ids:items.map(c=>c.chapter_id),chapter_count,
      evidence:{source_url:url,method:'printed-toc',pdf_pages,restored_count:items.length}});
  }
  const pending=new Set(restored.keys());
  function evidenceFor(book,chapters){
    const id=book.textbook_id,record=restored.get(id);
    if(!record)return;
    const ids=new Set(chapters.filter(c=>c.textbook_id===id).map(c=>c.chapter_id));
    if(ids.size!==record.chapter_count || record.ids.some(key=>!ids.has(key)))throw Error('Stale title evidence '+id);
    pending.delete(id);
    return record.evidence;
  }
  return {evidenceFor,pending,books:restored.size,count};
}

export function compileExternalSupplements(external = {}) {
  const {schema,provider,books=[],restored_labels=[]}=external??{};
  if(schema!==1 || provider!=='smartedu' || !Array.isArray(books) || !Array.isArray(restored_labels))throw Error('Invalid external catalog supplement');
  const seenSources=new Set(),seenBooks=new Set();
  const sourceBooks=[],sourceLinks=[],chapters=[],labels=Object.create(null),provenance=new Map();
  for(const item of restored_labels){
    const {chapter_id,title,content_id,pdf_page}=item??{};
    if(typeof chapter_id!=='string' || !chapter_id.includes('.') || Object.hasOwn(labels,chapter_id) ||
       typeof title!=='string' || !title.trim() || title.length>240 ||
       !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(content_id) ||
       !positive(pdf_page))
      throw Error('Invalid external restored label '+chapter_id);
    labels[chapter_id]={title:title.trim()};
  }
  for(const entry of books){
    const {source_id,textbook_id,content_id,all_content_ids,source_url,subject,stage,publisher,series,
      variant=null,source_edition,edition,curriculum_standard_year,edition_year,printing_year,
      school_system,grade,volume,volume_label,isbn,existing_textbook_ids=[],method,pdf_pages,items}=entry;
    const expectedUrl='https://basic.smartedu.cn/tchMaterial/detail?contentType=assets_document&contentId='+content_id+'&catalogType=tchMaterial&subCatalog=dzjc';
    if(!/^smartedu-source-[0-9a-f]{20}$/.test(source_id) || seenSources.has(source_id) ||
       !/^[a-z0-9-]+-\d{4}\.[a-z-]+\.(?:primary|junior|senior)\.[a-z0-9-]+$/.test(textbook_id) || seenBooks.has(textbook_id) ||
       !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(content_id) ||
       source_url!==expectedUrl || !methods.has(method) || !Array.isArray(pdf_pages) ||
       !pdf_pages.length || !pdf_pages.every(positive) || !Array.isArray(items) || !items.length ||
       !Array.isArray(existing_textbook_ids))
      throw Error('Invalid external supplement record '+source_id);
    if(Number.isInteger(edition_year) && Number.isInteger(printing_year) && printing_year<edition_year)
      throw Error('Invalid printing_year < edition_year for '+source_id);
    if(Array.isArray(all_content_ids) && all_content_ids.length && !all_content_ids.includes(content_id))
      throw Error('Primary content_id missing from all_content_ids for '+source_id);
    seenSources.add(source_id);
    seenBooks.add(textbook_id);
    sourceBooks.push({
      type:'Textbook',textbook_id,publisher,series,variant:variant??null,edition,subject,stage,grade,volume,volume_label,
      ...(source_edition?{sourceEdition:source_edition}:{}),
      ...(isbn?{isbn}:{}),
      ...(Number.isInteger(curriculum_standard_year)?{curriculum_standard_year}:{}),
      ...(Number.isInteger(edition_year)?{edition_year}:{}),
      ...(Number.isInteger(printing_year)?{printing_year}:{}),
      ...(school_system==='6-3'||school_system==='5-4'?{school_system}:{}),
      smartedu_content_id:content_id,
      ...(Array.isArray(all_content_ids)&&all_content_ids.length?{all_smartedu_ids:all_content_ids}:{}),
      toc_verification:'verified',
      source:'smartedu_supplement',toc_completeness:'supplemented_outline',review_status:'supplemented'
    });
    sourceLinks.push({
      source_id,source_textbook_id:textbook_id,existing_textbook_ids,preferred_textbook_id:existing_textbook_ids[0]??null,
      range_match_status:existing_textbook_ids.length?'edition_sibling':'source_only',
      catalog_status:'supplemented',chapters:items.length,teaches:0,
      source_url,source_revision:content_id
    });
    provenance.set(source_id,{provider:'smartedu',source_url,method,pdf_pages:[...new Set(pdf_pages)].sort((a,b)=>a-b)});
    const parents=[],order=[];
    let lastPage=0;
    for(const [i,item] of items.entries()){
      const {title,level=1,page_start=null}=item;
      if(!positive(level) || level>parents.length+1 || typeof title!=='string' ||
         !title.trim() || title.length>240 || (page_start!==null && (!positive(page_start) || page_start<lastPage)))
        throw Error('Invalid external catalog chapter '+source_id+' at '+(i+1));
      if(page_start!==null)lastPage=page_start;
      parents.length=level-1;
      order.length=level;
      order[level-1]=(order[level-1]??0)+1;
      const chapter_id=textbook_id+'.supplement.'+order.join('.');
      chapters.push({type:'TextbookChapter',chapter_id,textbook_id,parent_id:parents.at(-1)??null,
        level,order:order[level-1],page_start,uncertain:true});
      labels[chapter_id]={title:title.trim()};
      parents.push(chapter_id);
    }
  }
  return {sourceBooks,sourceLinks,chapters,labels,provenance};
}

function checkedRegionalUrl(url, method, sourceId) {
  let parsed;
  try { parsed=new URL(url); } catch { throw Error('Invalid regional source URL '+sourceId); }
  if(parsed.protocol!=='https:' || !regionalHosts.has(parsed.hostname) || parsed.port || parsed.search || parsed.username || parsed.password || parsed.hash)
    throw Error('Unexpected regional source host '+sourceId);
  if(parsed.hostname==='www.renjiaoshe.com'){
    if(!/^\/jiaocai\/\d+\.html$/.test(parsed.pathname))
      throw Error('Regional renjiaoshe URL must be a single-book detail page '+sourceId);
    if(method!=='reference-toc')
      throw Error('Regional renjiaoshe source must use reference-toc '+sourceId);
  }
  if(parsed.hostname==='www.seph.com.cn' && (parsed.pathname==='/' || !parsed.pathname) && method!=='reference-toc')
    throw Error('Publisher homepage source must use reference-toc '+sourceId);
  return parsed.href;
}

const dirtyRegionalTitle=/&#(?:x[0-9a-f]+|\d+);|&(?:nbsp|emsp|ensp|bull|quot);|(?:课件|教案|试卷|学案|PPT)\s*下载|免费下载/i;
const stageGradeBounds={primary:[1,6],junior:[6,9],senior:[10,12]};

export function compileRegionalSupplements(regional = {}) {
  const {schema,provider,books=[]}=regional??{};
  if(schema!==1 || provider!=='regional_verified' || !Array.isArray(books))
    throw Error('Invalid regional catalog supplement');
  const seenSources=new Set(),seenBooks=new Set();
  const sourceBooks=[],sourceLinks=[],chapters=[],labels=Object.create(null),provenance=new Map();
  for(const entry of books){
    const {source_id,textbook_id,source_url,source_revision='regional-v1',subject,stage,publisher,series,
      variant=null,source_edition,edition=null,curriculum_standard_year,edition_year,printing_year,
      school_system,grade,volume,volume_label,isbn,existing_textbook_ids=[],method,pdf_pages=[],items}=entry;
    const gradeNum=typeof grade==='string'?Number(grade.match(/^grade(\d+)$/)?.[1]):NaN;
    const bounds=stageGradeBounds[stage];
    const hasEdition=edition!==null && edition!==undefined;
    if(!/^regional-source-[a-z0-9-]+$/.test(source_id) || seenSources.has(source_id) ||
       !/^[a-z0-9-]+-(?:\d{4}|ref)\.[a-z-]+\.(?:primary|junior|senior)\.[a-z0-9-]+$/.test(textbook_id) || seenBooks.has(textbook_id) ||
       typeof publisher!=='string' || !publisher.trim() || typeof series!=='string' || !series.trim() ||
       typeof subject!=='string' || !subject.trim() || !bounds ||
       !Number.isInteger(gradeNum) || gradeNum<bounds[0] || gradeNum>bounds[1] ||
       typeof volume!=='string' || !volume.trim() || typeof volume_label!=='string' || !volume_label.trim() ||
       (hasEdition && (typeof edition!=='string' || !/^\d{4}$/.test(edition))) ||
       (Number.isInteger(edition_year) && (!hasEdition || edition!==String(edition_year))) ||
       !['6-3','5-4'].includes(school_system) ||
       (school_system==='5-4' && (!volume.endsWith('-ff') || !textbook_id.endsWith('-ff'))) ||
       (school_system==='6-3' && (volume.endsWith('-ff') || textbook_id.endsWith('-ff'))) ||
       !regionalMethods.has(method) || !Array.isArray(pdf_pages) || !pdf_pages.every(positive) ||
       (method==='printed-toc' && !pdf_pages.length) ||
       !Array.isArray(items) || !items.length || !Array.isArray(existing_textbook_ids))
      throw Error('Invalid regional supplement record '+source_id);
    if(Number.isInteger(edition_year) && Number.isInteger(printing_year) && printing_year<edition_year)
      throw Error('Invalid printing_year < edition_year for '+source_id);
    const url=checkedRegionalUrl(source_url,method,source_id);
    seenSources.add(source_id);
    seenBooks.add(textbook_id);
    sourceBooks.push({
      type:'Textbook',textbook_id,publisher,series,variant:variant??null,
      ...(hasEdition?{edition}:{}),
      subject,stage,grade,volume,volume_label,
      ...(source_edition?{sourceEdition:source_edition}:{}),
      ...(isbn?{isbn}:{}),
      ...(Number.isInteger(curriculum_standard_year)?{curriculum_standard_year}:{}),
      ...(Number.isInteger(edition_year)?{edition_year}:{}),
      ...(Number.isInteger(printing_year)?{printing_year}:{}),
      school_system,
      toc_verification:method==='printed-toc'?'verified':'reference',
      source:'regional_supplement',toc_completeness:'supplemented_outline',review_status:'supplemented'
    });
    sourceLinks.push({
      source_id,source_textbook_id:textbook_id,existing_textbook_ids,preferred_textbook_id:existing_textbook_ids[0]??null,
      range_match_status:existing_textbook_ids.length?'edition_sibling':'source_only',
      catalog_status:'supplemented',chapters:items.length,teaches:0,
      source_url:url,source_revision
    });
    provenance.set(source_id,{provider:'regional_verified',source_url:url,method,pdf_pages:[...new Set(pdf_pages)].sort((a,b)=>a-b)});
    const parents=[],order=[];
    let lastPage=0,prevKey='';
    for(const [i,item] of items.entries()){
      const {title,level=1,page_start=null}=item;
      if(!positive(level) || level>parents.length+1 || typeof title!=='string' ||
         !title.trim() || title.length>240 || dirtyRegionalTitle.test(title) ||
         (page_start!==null && (!positive(page_start) || page_start<lastPage)))
        throw Error('Invalid regional catalog chapter '+source_id+' at '+(i+1));
      if(page_start!==null)lastPage=page_start;
      parents.length=level-1;
      order.length=level;
      order[level-1]=(order[level-1]??0)+1;
      const parentId=parents.at(-1)??null;
      const dedupKey=(parentId??'')+'|'+title.trim();
      if(dedupKey===prevKey)throw Error('Consecutive duplicate regional chapter '+source_id+' at '+(i+1));
      prevKey=dedupKey;
      const chapter_id=textbook_id+'.supplement.'+order.join('.');
      chapters.push({type:'TextbookChapter',chapter_id,textbook_id,parent_id:parentId,
        level,order:order[level-1],page_start,uncertain:true});
      labels[chapter_id]={title:title.trim()};
      parents.push(chapter_id);
    }
  }
  return {sourceBooks,sourceLinks,chapters,labels,provenance};
}
