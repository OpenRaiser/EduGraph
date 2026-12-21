// Export the same grouped, edition-specific directories used on the shelf.
// A single chapter format for all editions, with direct links to graph keys.
import {readFile,writeFile} from 'node:fs/promises';
import {hydrateCatalog,unifiedVolumes} from '../web/textbook-views.mjs';
import {orderChapters} from '../web/model.mjs';

const read=async name=>JSON.parse(await readFile(new URL('../dist/data/'+name+'.json',import.meta.url),'utf8'));
const manifest=await read('manifest');
const {nodes}=await read('graph');
const groups=new Map(),files=new Set(),books=new Set();
const stats={...manifest.volumeIndex,chapterLinks:0,original:0,automatic:0,candidate:0,lookup:0,unmapped:0,directories:0,chapterRows:0,withoutDirectory:0,defaultsWithoutDirectory:0,
  withoutTitles:0,defaultsWithoutTitles:0,referenceTitlesOnly:0,partiallyTitledPrimary:0,
  restoredTitles:manifest.sourceViews.restoredTitles,supplement:manifest.sourceViews.supplement};
for(const {subject,stage} of manifest.scopes) {
  const shard=hydrateCatalog(await read('resources/'+subject+'/'+stage));
  for(const record of unifiedVolumes(shard)) {
    const {book,groupId,preferred,sources,alternatives}=record;
    if(!groups.has(groupId))groups.set(groupId,{default_textbook_id:groupId,subject,stage,editions:[]});
    const group=groups.get(groupId);
    if(books.has(book.textbook_id))throw Error('Duplicate '+book.textbook_id);
    books.add(book.textbook_id);
    const sourceFiles=sources.map(({source_id,source_url,textbook,catalog_status})=>{
      if(files.has(source_id))throw Error('Duplicate '+source_id);
      files.add(source_id);
      return {source_id,source_url,source_textbook_id:textbook.textbook_id,edition:textbook.edition??null,catalog_status};
    });
    const directories=[record,...alternatives].filter(d=>d.chapters.length).map(d=>{
      const id=d.source?.textbook.textbook_id??book.textbook_id;
      const chapters=orderChapters(d.chapters,id).map(({chapter_id,parent_id,level,order,page_start,uncertain})=>{
        const label=shard.catalogLabels[chapter_id];
        const teaches=(d.chapterConcepts?.[chapter_id]??[]).map(link=>{
          const node=nodes[link.id];
          if(!node)throw Error('Missing knowledge point in '+chapter_id);
          const {role,confidence,method,review_status,uncertain,reason}=link;
          return {key:node.key,name:node.name,role,method,confidence,review_status,uncertain,reason};
        });
        const valid=teaches.filter((t,i)=>{
          const node=nodes[d.chapterConcepts[chapter_id][i].id];
          return node.node_kind==='knowledge_point' && node.stage===stage &&
            (node.subject===subject || (subject==='arts' && ['primary','junior'].includes(stage) && ['music','fine-arts'].includes(node.subject)));
        });
        const status=valid.some(t=>!t.method?.startsWith('chapter-'))?'original':
          valid.some(t=>t.review_status==='auto_matched')?'automatic':!valid.length?'unmapped':valid.every(t=>t.role==='related')?'lookup':'candidate';
        stats[status]++;
        stats.chapterLinks+=teaches.length;
        return {chapter_id,parent_id,level,order,alignment:status,teaches,number:label?.number??null,title:label?.title??null,
          page_start:page_start??null,uncertain:!!uncertain};
      });
      stats.directories++;
      stats.chapterRows+=chapters.length;
      return {textbook_id:id,source_id:d.source?.source_id??null,
        catalog_supplement:d.source?.catalog_supplement,
        catalog_restore:(d.source?.textbook??book).catalog_restore,
        reference_only:d!==record,chapters};
    });
    if(!directories.length)stats.withoutDirectory++;
    if(preferred && !directories.length)stats.defaultsWithoutDirectory++;
    const titled=directories.filter(d=>d.chapters.some(c=>c.title?.trim()));
    if(directories.length && !titled.length){
      stats.withoutTitles++;
      if(preferred)stats.defaultsWithoutTitles++;
    }
    if(titled.length && titled.every(d=>d.reference_only))stats.referenceTitlesOnly++;
    if(titled.includes(directories[0]) && directories[0].chapters.some(c=>!c.title?.trim()))
      stats.partiallyTitledPrimary++;
    const {textbook_id,publisher,series,variant,grade,grades,volume,volume_label,edition,teacherGuide,sourceEdition,
      curriculum_standard_year,edition_year,printing_year,school_system,isbn,smartedu_content_id,all_smartedu_ids,toc_verification}=book;
    group.editions.push({textbook_id,preferred,edition:edition??null,publisher,series,variant,grade,grades,
      volume,volume_label,teacherGuide,sourceEdition,
      ...(curriculum_standard_year!==undefined?{curriculum_standard_year}:{}),
      ...(edition_year!==undefined?{edition_year}:{}),
      ...(printing_year!==undefined?{printing_year}:{}),
      ...(school_system!==undefined?{school_system}:{}),
      ...(isbn!==undefined?{isbn}:{}),
      ...(smartedu_content_id!==undefined?{smartedu_content_id}:{}),
      ...(all_smartedu_ids!==undefined?{all_smartedu_ids}:{}),
      ...(toc_verification!==undefined?{toc_verification}:{}),
      source_files:sourceFiles,directories});
  }
}
if(files.size!==stats.sources || books.size!==stats.volumes || groups.size!==stats.groups ||
   [...groups.values()].some(g=>!g.editions[0].preferred || g.editions.filter(e=>e.preferred).length!==1))
  throw Error('Volume export is incomplete');
const data={release:manifest.version,project:'https://github.com/OpenRaiser/EduGraph',license:'CC BY-SA 4.0',
  source:'https://github.com/TapXWorld/ChinaTextbook',
  providers:['ChinaTextbook','SmartEdu'],
  sources:['https://github.com/TapXWorld/ChinaTextbook','https://basic.smartedu.cn/tchMaterial'],
  stats,groups:[...groups.values()]};
const file=process.argv[2];
if(!file)throw Error('Usage: node scripts/export-volumes.mjs <output.json>');
await writeFile(file,JSON.stringify(data,null,2)+'\n');
console.log(stats);
