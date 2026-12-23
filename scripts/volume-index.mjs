// Resolve the business catalog from immutable release records. No TEACHES
// edges are read here. Source directories and canonical chapters keep their IDs.
const years = '一二三四五六七八九';
const is54 = b => /-ff\b|五[·•・]?四|54-/.test([b.textbook_id,b.series,b.volume,b.volume_label].join(' '));
const volume = b => b.volume?.replace(/-ff$/, '');
const series = b => b.textbook_id.split('.')[0].replace(/-(?:\d{4}|ref|ctg?[a-f\d]+)$/, '');
const rank = b => /^\d{4}$/.test(b.edition) ? Number(b.edition)
  : /^第[一二三四五六七八九]版$/.test(b.edition) ? years.indexOf(b.edition[1])+1 : 0;
const family = b => JSON.stringify([b.subject,b.stage,b.publisher,series(b),b.series,b.variant,
  is54(b),b.grade,volume(b)]);
const byId = items => new Map(items.map(b=>[b.textbook_id,b]));
function pathOf(link) {
  try { return decodeURIComponent(link.source_url ?? '').normalize('NFC'); }
  catch { return link.source_url ?? ''; }
}

// A series' starting grade is independent of the grade printed on a volume.
function normalize(book, path) {
  const b = {...book};
  const file = path.split('/').at(-1);
  const range = file.match(/([1-9])\s*(?:至|[-–—~])\s*([1-9])\s*年级全一册/);
  const printed = file.match(/([一二三四五六七八九])年级(?:上册|下册|全一册)/);
  if (range && +range[1] <= +range[2]) {
    b.grades = Array.from({length:+range[2]-range[1]+1},(_,i)=>'grade'+(+range[1]+i));
    b.volume_label = range[0];
  } else if (printed && ['primary','junior'].includes(b.stage)) {
    b.grade = 'grade'+(years.indexOf(printed[1])+1);
    b.volume_label = printed[0];
  }
  const edition = path.split('/').reverse().find(p=>!/\.pdf/.test(p) && /版(?:（|-|$)/.test(p));
  if (edition) b.sourceEdition=edition.split('-')[0];
  // Directory names are more reliable than the known corrupt OCR strings.
  // Keep the printed brand rather than guessing a legal publisher name.
  if (/^(出版山西人民出版社|的中齄出版社|湖南工朩出版社|[孬嫔]辽海出版社|江苏风凰少年儿出版社|江岿凤少年儿出版社|江苏凤少年儿帝出版社)$/.test(b.publisher) && b.sourceEdition) {
    b.publisher=b.sourceEdition;
  }
  if (/五[·•・]?四学制/.test(path) && !/五[·•・]?四学制/.test(b.series)) b.series=(b.series??'')+'（五四学制）';
  if (/教师|教学用书|教学参考|教参/.test(file)) b.teacherGuide=true;
  if (/\/人文地理\//.test(path)) b.variant = '（人文地理）';
  if (b.stage === 'university' && file) {
    b.volume_label=file.replace(/\.pdf(?:\.\d+|_merge_folder)?$/i,'');
    const e=path.match(/同济大学高等数学第([六七])版/);
    if (e) {
      b.edition='第'+e[1]+'版';
      if (/上册/.test(file)) b.volume='vol1';
      if (/下册/.test(file)) b.volume='vol2';
    }
  }
  if (b.subject === 'music' && b.stage === 'senior' && file) {
    const mod = file.match(/普通高中教科书·音乐(选择性必修|必修)([1-6])\s+([^.]+)\.pdf/i);
    if (mod && !b.volume_label?.includes(mod[3].trim())) {
      b.volume_label = `${mod[1]} 第${mod[2]}册 ${mod[3].trim()}`;
    }
  }
  return b;
}

// Senior source IDs restart the ordinal at 1 in each module. Older records
// may number every book consecutively. Compare the printed module and ordinal.
function sameVolume(a,b) {
  if (volume(a)===volume(b)) return true;
  if (a.stage!=='senior' || !/^vol\d+$/.test(b.volume)) return false;
  const code=a.volume?.match(/^(s?m)([1-9])$/);
  const label=b.volume_label?.replace(/\s/g,'').match(/^(选择性必修|必修)(?:中外历史纲要)?第?([1-9一二三四五六七八九上中下])/);
  if (!code || !label || (code[1]==='sm')!==(label[1]==='选择性必修')) return false;
  const ordinal=Number(label[2]) || years.indexOf(label[2])+1 ||
    ({上:1,中:2,下:code[1]==='sm'?3:2})[label[2]];
  return Number(code[2])===ordinal;
}

const editorOf = b => {
  const m = [b?.variant, b?.sourceEdition, b?.series].filter(Boolean).join(' ').match(/主编[：:]\s*([^）)，,、；;\s]+)/);
  return m ? m[1] : null;
};
const historyTrack = b => {
  if (b?.subject !== 'history') return null;
  const text = [b?.volume_label, b?.series, b?.variant].filter(Boolean).join(' ');
  if (text.includes('世界历史')) return 'world';
  if (text.includes('中国历史')) return 'china';
  return null;
};

function compatible(a,b) {
  if (a.subject!==b.subject || a.stage!==b.stage || a.publisher!==b.publisher ||
    is54(a)!==is54(b) || (a.grade && b.grade && a.grade!==b.grade) || !sameVolume(a,b)) return false;
  const edA = editorOf(a), edB = editorOf(b);
  if (edA && edB && edA !== edB) return false;
  const htA = historyTrack(a), htB = historyTrack(b);
  if (htA && htB && htA !== htB) return false;
  return true;
}

function counterparts(book, path, links, textbooks) {
  if (book.teacherGuide || /\/人文地理\/|教师教学用书|学生活动手册|配套地理图册|书法练习指导/.test(path)) return [];
  const eligible=links.filter(b=>compatible(book,b));
  if (book.subject!=='english' || book.stage!=='primary') return eligible;
  // Re-index the actual printed grade within the same English series.
  // Do not coalesce readers by publisher alone (e.g. EEC and 龚亚夫).
  const allowed=new Set(links.map(series));
  let pool=textbooks.filter(b=>compatible(book,b) &&
    (allowed.size ? allowed.has(series(b)) : b.series===book.series));
  const bookEditor = editorOf(book);
  if (bookEditor) {
    const sameEditor = pool.filter(b => editorOf(b) === bookEditor);
    if (sameEditor.length) pool = sameEditor;
  }
  if (path.includes('EEC')) pool=pool.filter(b=>b.variant?.includes('EEC'));
  if (path.includes('龚亚夫')) pool=pool.filter(b=>b.variant?.includes('龚亚夫'));
  if (path.includes('粤教粤人版')) pool=pool.filter(b=>series(b)==='yuejiao-yueren');
  const start=path.match(/([一三])年级起点/)?.[0];
  if (start) {
    const exact=pool.filter(b=>b.variant?.includes(start));
    pool=exact.length?exact:pool.filter(b=>!b.variant?.includes('年级起点'));
  }
  return pool;
}

export function resolveVolumes({textbooks,sourceBooks,sourceLinks}) {
  const canon=byId(textbooks), originals=byId(sourceBooks), normalized=new Map();
  const families=new Map(), records=new Map(), links=[], corrections=[];
  const stats={canonical:textbooks.length,sources:sourceBooks.length,correctedGrades:0,
    combinedGrades:0,attachedSources:0,distinctEditions:0,unresolvedEdition:0,mergedFiles:0};
  function insert(book,key) {
    if (records.has(book.textbook_id)) throw Error('Duplicate volume '+book.textbook_id);
    const row={bookId:book.textbook_id,sourceIds:[]};
    records.set(row.bookId,row);
    if (!families.has(key)) families.set(key,[]);
    families.get(key).push(row);
    return row;
  }
  for(const book of textbooks)insert(book,family(book));
  const files=new Map();
  const ordered=[...sourceLinks].sort((a,b)=>Number(pathOf(a).endsWith('_merge_folder'))-Number(pathOf(b).endsWith('_merge_folder')) ||
    a.source_id.localeCompare(b.source_id,'en'));
  for(const link of ordered) {
    const original=originals.get(link.source_textbook_id), path=pathOf(link);
    if(!original || normalized.has(original.textbook_id))throw Error('Invalid source '+link.source_id);
    const book=normalize(original,path);
    normalized.set(book.textbook_id,book);
    if(book.grade!==original.grade)stats.correctedGrades++;
    if(book.grades)stats.combinedGrades++;
    const previous=link.existing_textbook_ids.map(id=>canon.get(id));
    if(previous.some(x=>!x)) throw Error('Invalid textbook link '+link.source_id);
    const candidates=counterparts(book,path,previous,textbooks);
    const familyKeys=new Set(candidates.map(family));
    const key=familyKeys.size===1?family(candidates[0]):null;
    const sameYear=candidates.filter(b=>b.edition && b.edition===book.edition);
    // A choice of latest edition never promotes an undated directory to that
    // edition, or imports another edition's chapter numbering.
    let match=sameYear.length===1?sameYear[0]:null;
    if(!match && candidates.length===1) {
      const b=candidates[0];
      if(!book.edition || (!b.edition && book.source!=='smartedu_supplement' && book.source!=='regional_supplement')) match=b;
    }
    let row=match && records.get(match.textbook_id);
    const fileKey=/\.pdf(?:_merge_folder)?$/i.test(path)
      ? JSON.stringify([path.replace('/tree/','/blob/').replace(/_merge_folder$/,''),book.subject,book.stage,book.grade,volume(book)]) : null;
    const existing=fileKey && files.get(fileKey);
    const fileBook=existing && (canon.get(existing.bookId)??normalized.get(existing.bookId));
    if(existing && !(fileBook.edition && book.edition && fileBook.edition!==book.edition)) {
      row=existing;
      stats.mergedFiles++;
    }
    if(!row) {
      // University courses include distinct languages, supplements and books
      // sharing a generic volume name. Only group explicitly identified series.
      const calculus=book.stage==='university' && path.match(/同济大学高等数学第[六七]版/);
      const single=calculus ? 'tongji-calculus/'+book.volume+'/'+(/习题|指南|答案/.test(path)?'guide':'text')
        : book.source==='regional_supplement' ? family(book) : book.textbook_id;
      row=insert(book,key || single);
      if(key && book.edition)stats.distinctEditions++;
      if(key && !book.edition)stats.unresolvedEdition++;
    }
    if(fileKey) files.set(fileKey,row);
    const canonical=canon.get(row.bookId);
    if(canonical)stats.attachedSources++;
    row.sourceIds.push(link.source_id);
    const ids=canonical?[row.bookId]:[];
    const corrected={...link,existing_textbook_ids:ids,preferred_textbook_id:ids[0]??null};
    links.push(corrected);
    if(original.grade!==book.grade || original.publisher!==book.publisher || ids.join()!==link.existing_textbook_ids.join()) {
      corrections.push({sourceId:link.source_id,sourceUrl:link.source_url,originalGrade:original.grade,
        grade:book.grade,originalPublisher:original.publisher,publisher:book.publisher,before:link.existing_textbook_ids,after:ids,bookId:row.bookId});
    }
  }
  if(normalized.size!==originals.size || sourceBooks.length!==originals.size || new Set(links.map(l=>l.source_id)).size!==links.length) throw Error('Missing textbook source');
  const get=row=>canon.get(row.bookId)??normalized.get(row.bookId);
  for(const editions of families.values()) {
    editions.sort((a,b)=>rank(get(b))-rank(get(a)) ||
      Number(canon.has(b.bookId))-Number(canon.has(a.bookId)) || a.bookId.localeCompare(b.bookId,'en'));
    for(const v of editions) {
      v.groupId=editions[0].bookId;
      v.preferred=v===editions[0];
    }
  }
  stats.volumes=records.size;
  stats.groups=families.size;
  stats.multiEditionGroups=[...families.values()].filter(v=>v.length>1).length;
  stats.publisherFallbacks=corrections.filter(c=>c.originalPublisher!==c.publisher).length;
  return {sourceBooks:sourceBooks.map(b=>normalized.get(b.textbook_id)),sourceLinks:links,
    volumes:[...families.values()].flat(),stats,corrections};
}
