import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createModel} from '../web/model.mjs';
import {catalog, profileStart, profileChapter, profileCourses, progressSummary, serializeCourses,
  progressSearch, filterPlacements, viewOf} from '../web/student-curriculum.mjs';
import {gradeSubjects, enrollmentFor} from '../web/student-enrollment.mjs';
import {checkCourseScope} from '../web/student-analysis.mjs';
import {buildAdjacency} from '../web/student-engine.mjs';
import {summarizeStudentSubjects} from '../web/student-graph.mjs';

const read = async name => JSON.parse(await readFile(new URL('../dist/data/'+name+'.json',import.meta.url),'utf8'));
const model = createModel(await read('graph'),await read('search'));
const adj = buildAdjacency(model);
const catalogs = {};
for (const {subject,stage} of (await read('manifest')).scopes) {
  if (!catalogs[stage]) catalogs[stage]={};
  catalogs[stage][subject]=catalog(await read('resources/'+subject+'/'+stage),model,{subject,stage});
}
const start = (year,profile={}) => {
  const grade = 'grade'+year;
  const stage = year<=6?'primary':year<=9?'junior':year<=12?'senior':'university';
  return profileCourses(gradeSubjects(grade),catalogs[stage],grade,profile,model);
};
const nameOf = course=>model.byKey.get(course.key)?.name;

test('all default subjects from grade one through university have a concrete, restorable graph point',()=>{
  for(let year=1;year<=16;year++){
    const courses=start(year);
    const saved = JSON.parse(JSON.stringify(serializeCourses(courses)));
    const reopened = start(year,{courses:saved});
    const view = viewOf(courses,null);
    assert.equal(1+Object.keys(view.subjectBookmarks).length,gradeSubjects(year).length);
    for (const [subject,course] of Object.entries(courses)){
      const node=model.byKey.get(course.key);
      const context=year+'/'+subject;
      assert.equal(node?.node_kind,'knowledge_point',context);
      assert.equal(node.subject,subject,context);
      assert.equal(reopened[subject].key,course.key,context);
      assert.equal(reopened[subject].chapterId,course.chapterId,context);
      assert.equal(reopened[subject].pointOnly,course.pointOnly,context);
      const books=catalogs[node.stage]?.[subject] ?? [];
      assert.equal(progressSummary(course,books,model).point,node.name);
      if(course.chapterId){
        const book=books.find(b=>b.textbook_id===course.textbookId);
        const place=book?.chapters.find(ch=>ch.id===course.chapterId)?.points.find(p=>p.node.key===course.key);
        assert.ok(place && !place.lookup,context);
        if(!place.primary)assert.equal(filterPlacements([{}],course,node),null,context);
      }
    }
  }
});

test('a new grade uses its own course starts, while a saved manual choice within that grade survives editing',()=>{
  const algebra = model.nodes.find(n=>n.name==='一元一次方程' && n.node_kind==='knowledge_point').key;
  const old = start(8,{bookmarks:{mathematics:algebra}});
  assert.equal(old.mathematics.key,algebra);
  const third=start(3);
  assert.equal(Object.keys(third).length,9);
  assert.equal(nameOf(third.mathematics),'从不同角度观察物体');
  assert.match(third.mathematics.volumeLabel,/三年级上册/);
  assert.equal(nameOf(third.science),'天气观察');
  assert.match(third.science.textbookId,/^jiaoke-202\d\.science\.primary\.g3-vol1$/);
  assert.notEqual(start(4).mathematics.key,third.mathematics.key);
  const math=catalogs.primary.mathematics;
  const manual=progressSearch(model,'mathematics',math,third.mathematics,'grade3','减法')[0].options[0].course;
  const again=start(3,{courses:serializeCourses({...third,mathematics:manual})});
  assert.equal(again.mathematics.key,manual.key);
  assert.equal(again.mathematics.chapterId,manual.chapterId);
  assert.equal(nameOf(profileStart('mathematics',math,'grade3',model)),'从不同角度观察物体');
});

test('book, chapter and profile start agree on a suggested concept without promoting it to a teaching edge',()=>{
  const books=catalogs.primary.mathematics;
  const book=books.find(b=>b.textbook_id==='renjiao-2022.mathematics.primary.g1-vol1');
  const initial=profileStart('mathematics',books,'grade1',model,book);
  assert.equal(nameOf(initial),'数的大小比较');
  assert.match(initial.label,/准备课/);
  const chapter=profileChapter(book,initial.chapterId);
  assert.equal(chapter.key,initial.key);
  assert.equal(chapter.candidate,true);
  assert.equal(filterPlacements([{}],chapter,model.byKey.get(chapter.key)),null);
  const legacy={courses:{mathematics:{mode:'manual',textbookId:book.textbook_id,chapterId:chapter.chapterId,key:null}}};
  assert.equal(start(1,legacy).mathematics.key,initial.key);
});

test('an IT starter from a different graph stage cannot imply other high school material was studied',()=>{
  const subject='information-technology';
  for(let year=3;year<=8;year++){
    const courses=start(year);
    const c=courses[subject];
    assert.ok(c.pointOnly);
    assert.equal(c.textbookId,null);
    assert.doesNotMatch(c.label,/高中/);
    const state={courses,enrollment:enrollmentFor(year),...viewOf(courses,c.key)};
    const check=targetKey=>checkCourseScope({model,adj,state,targetKey});
    assert.equal(check(c.key).status,'learned');
    const other=model.nodes.find(n=>n.subject===subject && n.node_kind==='knowledge_point' && n.key!==c.key);
    assert.equal(check(other.key).status,'ambiguous');
    const row=summarizeStudentSubjects(model,adj,{...state,subjectOrder:[subject]}).find(s=>s.subject===subject);
    assert.equal(row.learnedCount,1);
    assert.ok(!row.stages.some(s=>s.status==='current'));
  }
});
