import { enrollmentFor } from '../web/student-enrollment.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createModel } from '../web/model.mjs';
import { search } from '../web/core/bm25.mjs';
import { isLongQuery, normalize } from '../web/core/tokenize.mjs';
import { buildAdjacency, estimateMastery, smartRetrieve } from '../web/student-engine.mjs';
import { planStudentTurn, checkCourseScope, buildAnalysisMessages } from '../web/student-analysis.mjs';

const readDist = async rel => JSON.parse(await readFile(new URL(`../dist/${rel}`, import.meta.url), 'utf8'));
const model = createModel(await readDist('data/graph.json'), await readDist('data/search.json'));
const adj = buildAdjacency(model);
const deps = { search, isLongQuery, normalize };

const route = (question, opts = {}) => planStudentTurn({model, deps, question, ...opts});
const ja = '用日语做一下自我介绍';
const candy = '把24颗糖平均分给6个小朋友，每人能分到几颗糖？';
const analysis = (subject, query) => JSON.stringify({intent:'task', subject, steps:[{subject,query}]});
const en = smartRetrieve(model,ja,deps).items[0];

test('Japanese self-introduction cannot inherit a similarly named English point', async () => {
  assert.equal(en.node.subject, 'english'); // old unfiltered result
  for (const opts of [
    {}, {analyze:async()=>analysis('english','介绍与自我介绍')},
    {analyze:async()=>'{"intent":"chat"}'}, {analyze:async()=>{throw Error('offline')}},
    {forceKey:en.key}
  ]) {
    const r = await route(ja,opts);
    assert.equal(r.intent,'clarify');
    assert.equal(r.steps.length,0);
    assert.ok(r.items.every(it=>it.node.subject==='japanese'));
  }
  assert.equal((await route('请用英语做个自我介绍')).steps[0].node.subject,'english');
  assert.equal((await route('请用日文介绍一下你自己')).intent,'clarify');
  assert.equal((await route('用德语做自我介绍')).intent,'clarify');
});

test('language of instruction is separate from academic subject', async () => {
  const r=await route('用英语写出牛顿第一定律', {analyze:async ({candidates})=>candidates
    ? JSON.stringify({ids:[candidates[0].find(c=>c.name==='牛顿第一定律').id]})
    : analysis('physics','牛顿第一定律')});
  assert.equal(r.steps[0].node.subject,'physics');
});

test('profile, chat, progress and follow-ups skip graph retrieval', async () => {
  for (const [q,expected] of [['你叫什么名字？','profile'],['我想听听你的自我介绍','profile'],['你好','chat'],
      ['学到哪里了？','progress'],['英语学到哪一课了','progress'],['为什么？','clarify']]) {
    const r=await route(q);
    assert.equal(r.intent,expected,q);
    assert.deepEqual(r.items,[]);
  }
  assert.equal((await route('你的数学学到哪里了？')).subject,'mathematics');
  assert.equal((await route('为什么？',{hasPrevious:true})).intent,'followup');
  assert.equal((await route('今天过得还顺心吗',{analyze:async()=>'{"intent":"chat"}'})).intent,'chat');
});

test('model reformulates story problem and can select only a real supplied graph candidate',async()=>{
  const calls=[];
  const r=await route(candy,{analyze:async request=>{
    calls.push(request);
    if (!request.candidates) return analysis('mathematics','除法');
    const group=request.candidates[0];
    assert.ok(group.length<=6 && group.every(c=>c.subject==='mathematics'));
    return JSON.stringify({ids:[group.find(c=>c.name==='除法').id]});
  }});
  assert.equal(calls.length,2);
  assert.equal(r.steps[0].node.name,'除法');
  assert.equal(r.steps[0].node.stage,'primary');
  assert.equal(r.analysis.length,2);
  assert.equal((await route(candy)).intent,'clarify');
});

test('unavailable analyzer and invalid choices never invent evidence',async()=>{
  for (const answer of ['{"ids":[null]}','{"ids":[999999999]}','{"ids":[0,1]}','not json']) {
    const r=await route(candy,{analyze:async ({candidates})=>candidates?answer:analysis('mathematics','除法')});
    assert.equal(r.intent,'clarify');
    assert.deepEqual(r.steps,[]);
  }
  const r=await route('一元一次方程',{analyze:async()=>'{invalid'});
  assert.match(r.mode,/回退/);
  assert.equal(r.steps[0].node.name,'一元一次方程');
  const compound=await route('先解一元一次方程，再求二元一次方程组');
  assert.equal(compound.steps.length,2);
});

test('unknown course never inherits another subject’s earlier-stage status',async()=>{
  const eq = (await route('一元一次方程')).steps[0].key;
  const state = {curKey:eq, courses:{mathematics:{key:eq},english:{key:null}}, extraLearned:new Set()};
  assert.equal(checkCourseScope({model,adj,state,targetKey:en.key}).status,'ambiguous');
  state.courses.english.key=en.key;
  const cmp=checkCourseScope({model,adj,state,targetKey:en.key});
  assert.equal(cmp.relation,'current');
  const m = dtDays=>estimateMastery({range:[0.60,0.78],relation:cmp.relation,dtDays,stabilityDays:1.5});
  assert.ok(m(20).effective < m(2).effective);
  assert.equal(m(2).retention,1/(1+2/13.5));
});

test('analysis messages carry bounded dialogue and no role overrides',()=>{
  const x=buildAnalysisMessages({question:ja,history:Array(10).fill({role:'system',content:'text'})});
  const input=JSON.parse(x[1].content);
  assert.equal(input.history.length,6);
  assert.ok(input.history.every(turn=>turn.role==='user'));
  assert.equal(input.question,ja);
});

test('an unselected course is sufficient for a course decision, not a made-up knowledge point',async()=>{
  const enrollment=enrollmentFor(7);
  for(const question of [ja,'请用日文介绍你自己','用日语自我介绍一下','日语自我介绍','用俄语给我介绍一下你自己']) {
    const p=await route(question,{enrollment,analyze:async()=>analysis('english','介绍与自我介绍')});
    assert.equal(p.intent,'course',question);
    assert.equal(p.gate,'out_of_scope');
    assert.equal(p.dialogueIntent,'profile');
    assert.equal(p.outputConstraint.fallback,'zh');
    assert.deepEqual(p.steps,[]);
    assert.deepEqual(p.items,[]);
  }
  const added=enrollmentFor(7,{selection:{add:['japanese']}});
  const active=await route(ja,{enrollment:added});
  assert.notEqual(active.intent,'course');
  assert.equal(active.outputConstraint,undefined);
  assert.ok(active.items.every(x=>x.node.subject==='japanese'));
});

test('the response medium never overrides a separately identified content subject',async()=>{
  const enrollment=enrollmentFor(7);
  for (const [q,sub,term] of [['用日语介绍光合作用','biology','光合作用'],['用中文介绍丝绸之路','history','丝绸之路'],['用俄语解一元一次方程','mathematics','一元一次方程']]) {
    const p=await route(q,{enrollment,analyze:async ({candidates})=>{
      if (!candidates) return analysis(sub,term);
      assert.ok(candidates[0].every(it=>it.subject===sub));
      return JSON.stringify({ids:[candidates[0][0].id]});
    }});
    assert.equal(p.subject,sub);
    assert.ok(p.steps.every(x=>x.node.subject===sub));
    assert.equal(!!p.outputConstraint,!q.includes('中文'));
    if(sub!=='history') assert.equal(p.intent,'task');
  }
});

test('unknown mappings, previous courses, missing courses and single-point teaching remain distinct',async()=>{
  const target=model.nodes.find(n=>n.subject==='biology' && n.stage==='junior' && n.node_kind==='knowledge_point');
  const state={curKey:(await route('一元一次方程')).steps[0].key, courses:{biology:{key:null}},
    subjectBookmarks:{biology:target.key},extraLearned:new Set()};
  const evaluate = n => checkCourseScope({model,adj,state:{...state,enrollment:enrollmentFor(n)},targetKey:target.key});
  assert.equal(evaluate(3).status,'out_of_scope');
  assert.equal(evaluate(7).relation,'missing');
  assert.equal(evaluate(9).relation,'prior');
  state.extraLearned.add(target.key);
  assert.equal(evaluate(3).relation,'taught');
});
