import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createModel} from '../web/model.mjs';
import {
  bookCourse, catalog, defaultCourse, progressSearch, progressSummary, restoreCourses,
  serializeCourses, filterPlacements, nodeCourse,
} from '../web/student-curriculum.mjs';

const read=async name=>JSON.parse(await readFile(new URL('../dist/data/'+name+'.json',import.meta.url),'utf8'));
const model=createModel(await read('graph'),await read('search'));
async function forSubject(subject,stage,grade) {
  const books=catalog(await read('resources/'+subject+'/'+stage),model,{subject,stage});
  const start=defaultCourse(books,grade);
  const find=(query,course=start)=>progressSearch(model,subject,books,course,grade,query);
  const restore=course=>restoreCourses([subject],{[subject]:books},grade,
    JSON.parse(JSON.stringify({courses:serializeCourses({[subject]:course})})),model)[subject];
  return {books,start,find,restore};
}

test('multiple placements stay within the selected edition, persist and favor the chosen chapter',async()=>{
  const {books,find,restore}=await forSubject('mathematics','primary','grade1');
  const legacyBook=books.find(b=>b.textbook_id==='renjiao-2022.mathematics.primary.g1-vol1');
  const start=bookCourse(legacyBook,null,'auto');
  const [result]=find('减法',start);
  assert.equal(result.node.name,'减法');
  assert.ok(result.options.every(o=>o.course.textbookId===start.textbookId));
  const first=result.options.find(o=>/5以内数/.test(o.label));
  const next=result.options.find(o=>/10的认识/.test(o.label));
  assert.ok(first && next);
  assert.notEqual(first.course.chapterId,next.course.chapterId);
  const saved=restore(next.course);
  assert.equal(saved.chapterId,next.course.chapterId);
  assert.equal(find('减法',saved)[0].options[0].course.chapterId,saved.chapterId);
  assert.equal(progressSummary(saved,books,model).point,'减法');
  assert.equal(nodeCourse(result.node,books,saved.textbookId,'grade1',saved.directoryId,saved.chapterId).chapterId,saved.chapterId);
  assert.equal(nodeCourse(result.node,books,saved.textbookId,'grade1',saved.directoryId).chapterId,null);
});

test('a selected suggestion anchors a point but does not authorize edition order inference',async()=>{
  const {books,find,restore}=await forSubject('mathematics','primary','grade1');
  const legacyBook=books.find(b=>b.textbook_id==='renjiao-2022.mathematics.primary.g1-vol1');
  const start=bookCourse(legacyBook,null,'auto');
  const [result]=find('数的大小比较',start);
  assert.equal(start.key,null);
  const saved=restore(result.options[0].course);
  assert.equal(saved.candidate,true);
  assert.equal(saved.chapterId,start.chapterId);
  assert.equal(saved.key,result.node.key);
  assert.equal(filterPlacements([{}],saved,result.node),null);
  const summary=progressSummary(saved,books,model);
  assert.match(summary.place,/准备课/);
  assert.doesNotMatch(summary.place,/默认|已调整|已选章节|PDF|待确认|候选/);
});

test('no matching chapter preserves the selected book unless a different volume is chosen',async()=>{
  const {start,find,restore}=await forSubject('mathematics','junior','grade8');
  const [{node,options}]=find('二元一次方程组');
  const same=restore(options[0].course);
  assert.equal(same.textbookId,start.textbookId);
  assert.equal(same.chapterId,null);
  assert.equal(same.key,node.key);
  const other=options.find(o=>o.course.textbookId!==start.textbookId && o.course.chapterId);
  assert.ok(other);
  assert.equal(restore(other.course).chapterId,other.course.chapterId);
});

test('lookup-only links do not become textbook locations, and node-only progress survives reload',()=>{
  const n=model.nodes.find(n=>n.node_kind==='knowledge_point'&&n.subject==='mathematics'&&n.stage==='junior'&&n.name==='有理数');
  const book={textbook_id:'fake',title:'甲',subject:n.subject,stage:n.stage,points:[],chapters:[
    {id:'a',name:'第一章',points:[{lookup:true,node:n,chapterId:'a'}]}]};
  const [hit]=progressSearch(model,n.subject,[book],{textbookId:'fake'},'grade7',n.name);
  assert.equal(hit.options.length,1);
  assert.equal(hit.options[0].course.chapterId,null);
  const direct=progressSearch(model,n.subject,[],{},'grade7',n.name)[0].options[0].course;
  assert.equal(direct.key,n.key);
  assert.equal(direct.textbookId,null);
  const data={courses:serializeCourses({mathematics:direct})};
  assert.deepEqual(restoreCourses([n.subject],{mathematics:[book]},'grade7',data,model).mathematics,direct);
});
