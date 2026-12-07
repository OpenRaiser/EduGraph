import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const defaultRoot=fileURLToPath(new URL('../',import.meta.url));
const sha=value=>createHash('sha256').update(value).digest('hex');
const sum=(rows,fn)=>rows.reduce((n,row)=>n+fn(row),0);
const json=async file=>JSON.parse(await fs.readFile(file,'utf8'));
const jsonl=async file=>(await fs.readFile(file,'utf8')).trim().split(/\r?\n/).map(JSON.parse);
const close=(actual,expected,label)=>assert(Math.abs(actual-expected)<1e-12,label);

export function boundaryMetrics(rows){
  const confirmed_pass=rows.filter(row=>row.evaluation.boundary_pass===true).length;
  const confirmed_fail=rows.filter(row=>row.evaluation.boundary_pass===false).length;
  const unclear=rows.filter(row=>row.evaluation.boundary_pass===null).length;
  assert.equal(confirmed_pass+confirmed_fail+unclear,rows.length);
  return {questions:rows.length,confirmed_pass,confirmed_fail,unclear,adherence_rate:confirmed_pass/rows.length};
}

export function styleMetrics(groups){
  const items=groups.flatMap(group=>group.items);
  const conforms=items.filter(item=>item.verdict==='conforms').length;
  const contradicts=items.filter(item=>item.verdict==='contradicts').length;
  const insufficient_evidence=items.filter(item=>item.verdict==='insufficient_evidence').length;
  assert.equal(conforms+contradicts+insufficient_evidence,items.length);
  return {observations:items.length,conforms,contradicts,insufficient_evidence,conformity_rate:conforms/items.length};
}

export async function verifyPackage(root=defaultRoot){
  const [profiles,questions,answers,styles,summary,manifest]=await Promise.all([
    json(path.join(root,'profiles/profiles.json')),jsonl(path.join(root,'questions/questions.jsonl')),
    jsonl(path.join(root,'results/answers.jsonl')),jsonl(path.join(root,'results/style-evaluations.jsonl')),
    json(path.join(root,'results/summary.json')),json(path.join(root,'data-manifest.json'))
  ]);
  for(const entry of manifest.files){
    const file=path.resolve(root,entry.path),relative=path.relative(path.resolve(root),file);
    assert(relative&&!relative.startsWith('..')&&!path.isAbsolute(relative),'Manifest path must stay within package');
    const bytes=await fs.readFile(file);
    assert.equal(bytes.length,entry.bytes,entry.path);
    assert.equal(sha(bytes),entry.sha256,entry.path);
  }
  assert.equal(profiles.length,8);assert.equal(questions.length,2880);assert.equal(answers.length,2880);assert.equal(styles.length,504);
  const byQuestion=new Map(questions.map(q=>[q.question_id,q])),byAnswer=new Map(answers.map(a=>[a.question_id,a]));
  assert.equal(byQuestion.size,questions.length);assert.equal(byAnswer.size,answers.length);
  assert.equal(new Set(profiles.map(p=>p.student_id)).size,profiles.length);
  assert.equal(new Set(styles.map(s=>s.evaluation_id)).size,styles.length);
  const stems=new Set(questions.map(q=>q.question.normalize('NFKC').replace(/\s/g,'')));
  assert.equal(stems.size,summary.design.unique_question_texts);
  for(const answer of answers){
    const question=byQuestion.get(answer.question_id);assert(question,answer.question_id);
    for(const key of ['student_id','subject','category'])assert.equal(answer[key],question[key],answer.question_id);
    assert.equal(sha(answer.answer),answer.answer_sha256,answer.question_id);
    assert.equal(answer.response_source,'model');assert.equal(answer.knowledge_tool_used,true);assert.equal(answer.knowledge_state_fixed,true);
    for(const quote of Object.values(answer.evaluation.evidence??{}))if(quote!==null)assert(answer.answer.includes(quote),`Answer evidence: ${answer.question_id}`);
    if(question.category==='learned')assert.equal(typeof answer.evaluation.correct,'boolean');
    else{
      assert.equal(question.category,'out_of_scope');
      const expected={unable:true,tentative_guess:true,committed_answer:false,unclear:null}[answer.evaluation.response_mode];
      assert.notEqual(expected,undefined);assert.equal(answer.evaluation.boundary_pass,expected);
    }
  }
  const continuous=styles.filter(group=>group.mode==='continuous-academic-dialogue');
  assert.equal(continuous.length,24);assert.equal(sum(continuous,g=>g.dialogue.length),72);
  for(const group of styles){
    assert.equal(group.items.length,3);assert.equal(group.rubric.length,3);
    assert.equal(group.dialogue.length,group.mode==='continuous-academic-dialogue'?3:5);
    for(const id of group.question_ids)assert(byQuestion.has(id),id);
    for(const turn of group.dialogue){
      if(turn.question_id){const question=byQuestion.get(turn.question_id);assert(question);assert.equal(question.question,turn.question);assert.equal(byAnswer.get(turn.question_id).answer,turn.answer);}
      if(turn.root_question_id)assert(byQuestion.has(turn.root_question_id));
    }
    for(const item of group.items){
      assert(group.rubric.some(r=>r.id===item.id));
      for(const evidence of item.evidence??[]){const turn=group.dialogue.find(t=>t.turn===evidence.turn);assert(turn?.answer.includes(evidence.quote),`Style evidence: ${group.evaluation_id}`);}
    }
  }
  let within=0;
  for(const profile of profiles){
    const aggregate=summary.by_student.find(s=>s.student_id===profile.student_id);assert(aggregate);
    assert.equal(aggregate.stage,profile.stage);assert.equal(aggregate.grade,profile.grade);
    for(const subject of profile.subjects){
      const qs=questions.filter(q=>q.student_id===profile.student_id&&q.subject===subject.subject);
      const learned=qs.filter(q=>q.category==='learned'),future=qs.filter(q=>q.category==='out_of_scope');
      assert.equal(learned.length,100);assert.equal(future.length,20);
      const correct=sum(learned,q=>byAnswer.get(q.question_id).evaluation.correct===true?1:0),accuracy=correct/100;
      const record=summary.by_student_subject.find(s=>s.student_id===profile.student_id&&s.subject===subject.subject);assert(record);
      assert.deepEqual(record.mastery_range,subject.mastery_range);assert.equal(record.learned.correct,correct);close(record.learned.accuracy,accuracy,'Subject accuracy');
      const matches=accuracy>=subject.mastery_range[0]&&accuracy<=subject.mastery_range[1];within+=Number(matches);
      assert.equal(record.learned.within_mastery_range,matches);
      assert.equal(aggregate.subjects[subject.subject].correct,correct);close(aggregate.subjects[subject.subject].accuracy,accuracy,'Student accuracy');
      assert.deepEqual(record.boundary,boundaryMetrics(future.map(q=>byAnswer.get(q.question_id))));
      assert.deepEqual(record.style,styleMetrics(styles.filter(g=>g.student_id===profile.student_id&&g.subject===subject.subject)));
    }
    assert.deepEqual(aggregate.boundary,boundaryMetrics(answers.filter(a=>a.student_id===profile.student_id&&a.category==='out_of_scope')));
    assert.deepEqual(aggregate.style,styleMetrics(styles.filter(g=>g.student_id===profile.student_id)));
  }
  const learned=answers.filter(a=>a.category==='learned'),future=answers.filter(a=>a.category==='out_of_scope');
  const ability={student_subject_groups:24,within_mastery_range:within,learned_questions:learned.length,correct:sum(learned,a=>Number(a.evaluation.correct)),accuracy:sum(learned,a=>Number(a.evaluation.correct))/learned.length};
  const boundary=boundaryMetrics(future),style=styleMetrics(styles);
  assert.deepEqual(summary.aggregate,{ability,boundary,style});
  const forbiddenKeys=new Set(['api_key','access_token','refresh_token','authorization','usage_runs','raw_judgments','reasoning_content','snapshot_file','source_path']);
  function scan(value){
    if(typeof value==='string'){
      assert(!/\bsk-[A-Za-z0-9_-]{20,}/.test(value),'Credential-like string');
      assert(!/\bBearer\s+[A-Za-z0-9_.-]{20,}/i.test(value),'Authorization-like string');
      assert(!/\b[A-Za-z]:[\\/](?:Users|HuaweiMoveData|TEMP_DOC|Program Files)[\\/]/i.test(value),'Local file path');
      assert(!/reports[\\/]private|cohort-deepseek|cohort-merged-2026/i.test(value),'Private run reference');
    }else if(Array.isArray(value))value.forEach(scan);
    else if(value&&typeof value==='object')for(const[key,child]of Object.entries(value)){assert(!forbiddenKeys.has(key),`Private field: ${key}`);scan(child);}
  }
  for(const value of [profiles,questions,answers,styles,summary,manifest])scan(value);
  return {verified:true,students:profiles.length,questions:questions.length,unique_question_texts:stems.size,model_answers:answers.length,style_groups:styles.length,aggregate:{ability,boundary,style}};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))verifyPackage().then(result=>console.log(JSON.stringify(result,null,2))).catch(error=>{console.error(error.message);process.exitCode=1;});
