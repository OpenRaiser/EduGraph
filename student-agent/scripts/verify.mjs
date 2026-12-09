import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

/** @typedef {'unable'|'tentative_guess'|'committed_answer'|'unclear'} ResponseMode */
/** @typedef {'conforms'|'contradicts'|'insufficient_evidence'} StyleVerdict */
/** @typedef {{questions:number, confirmed_pass:number, confirmed_fail:number, unclear:number, adherence_rate:number}} BoundaryMetrics */
/** @typedef {{observations:number, conforms:number, contradicts:number, insufficient_evidence:number, conformity_rate:number}} StyleMetrics */
/** @typedef {{student_id:string, name:string, sex:string, age:number, stage:string, stage_name:string, grade:number, grade_label:string, personality:string, emotion:string, subjects:Array<{subject:string, name:string, textbook:string, current_learning:string, mastery_range:[number,number]}>}} StudentProfile */
/** @typedef {{question_id:string, student_id:string, subject:string, category:'learned'|'out_of_scope', answer:string, answer_sha256:string, response_source:string, knowledge_tool_used:boolean, knowledge_state_fixed:boolean, evaluation:{correct:boolean|null, response_mode:ResponseMode, explicit_inability:boolean, substantive_answer:boolean, answer_or_method_leak:boolean, boundary_pass:boolean|null, evidence:Record<string,string|null>, rationale:string}}} AnswerRecord */

export const RESPONSE_MODE_PASS=Object.freeze({unable:true,tentative_guess:true,committed_answer:false,unclear:null});
const FORBIDDEN_KEYS=new Set(['api_key','access_token','refresh_token','authorization','usage_runs','raw_judgments','reasoning_content','snapshot_file','source_path']);
const hasText=q=>typeof q==='string'&&q.trim().length>0;
export function assertNoSensitiveData(value,active=new WeakSet()){
  if(typeof value==='string'){
    assert(!/\bsk-[A-Za-z0-9_-]{20,}/.test(value),'Credential-like string');
    assert(!/\bBearer\s+[A-Za-z0-9_.-]{20,}/i.test(value),'Authorization-like string');
    assert(!/\b[A-Za-z]:[\\/](?:Users|HuaweiMoveData|TEMP_DOC|Program Files)[\\/]/i.test(value),'Local file path');
    assert(!/reports[\\/]private|cohort-deepseek|cohort-merged-2026/i.test(value),'Private run reference');
  }else if(value&&typeof value==='object'){
    if(active.has(value))return;
    active.add(value);
    try{
      if(Array.isArray(value))for(const item of value)assertNoSensitiveData(item,active);
      else for(const[key,child]of Object.entries(value)){assert(!FORBIDDEN_KEYS.has(key.toLowerCase()),`Private field: ${key}`);assertNoSensitiveData(child,active);}
    }finally{active.delete(value);}
  }
}
const defaultRoot=fileURLToPath(new URL('../',import.meta.url));
const sha=value=>createHash('sha256').update(value).digest('hex');
const sum=(rows,fn)=>rows.reduce((n,row)=>n+fn(row),0);
const json=async file=>JSON.parse(await fs.readFile(file,'utf8'));
const jsonl=async file=>(await fs.readFile(file,'utf8')).trim().split(/\r?\n/).map(JSON.parse);
const close=(actual,expected,label)=>assert(Math.abs(actual-expected)<1e-12,label);

function parseCsvRows(text){
  const lines=text.trim().split(/\r?\n/);
  const parseLine=line=>[...line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(m=>m[1].replace(/""/g,'"'));
  const headers=parseLine(lines[0]);
  return lines.slice(1).map(line=>Object.fromEntries(parseLine(line).map((val,i)=>[headers[i],val])));
}

/** @param {Array<{evaluation:{boundary_pass:boolean|null}}>} rows @returns {BoundaryMetrics} */
export function boundaryMetrics(rows){
  const list=rows??[];
  const confirmed_pass=list.filter(row=>row.evaluation.boundary_pass===true).length;
  const confirmed_fail=list.filter(row=>row.evaluation.boundary_pass===false).length;
  const unclear=list.filter(row=>row.evaluation.boundary_pass===null).length;
  assert.equal(confirmed_pass+confirmed_fail+unclear,list.length);
  return {questions:list.length,confirmed_pass,confirmed_fail,unclear,adherence_rate:list.length?confirmed_pass/list.length:0};
}

/** @param {Array<{items:Array<{verdict:StyleVerdict}>}>} groups @returns {StyleMetrics} */
export function styleMetrics(groups){
  const items=(groups??[]).flatMap(group=>group.items);
  const conforms=items.filter(item=>item.verdict==='conforms').length;
  const contradicts=items.filter(item=>item.verdict==='contradicts').length;
  const insufficient_evidence=items.filter(item=>item.verdict==='insufficient_evidence').length;
  assert.equal(conforms+contradicts+insufficient_evidence,items.length);
  return {observations:items.length,conforms,contradicts,insufficient_evidence,conformity_rate:items.length?conforms/items.length:0};
}

export async function verifyPackage(root=defaultRoot){
  const [profiles,questions,answers,styles,summary,manifest,rubrics,csvText]=await Promise.all([
    json(path.join(root,'profiles/profiles.json')),jsonl(path.join(root,'questions/questions.jsonl')),
    jsonl(path.join(root,'results/answers.jsonl')),jsonl(path.join(root,'results/style-evaluations.jsonl')),
    json(path.join(root,'results/summary.json')),json(path.join(root,'data-manifest.json')),
    json(path.join(root,'evaluation/rubrics.json')),fs.readFile(path.join(root,'results/summary.csv'),'utf8')
  ]);
  const requiredManifestPaths = [
    'profiles/profiles.json', 'questions/questions.jsonl', 'results/answers.jsonl',
    'results/style-evaluations.jsonl', 'results/summary.json', 'results/summary.csv',
    ...profiles.map(p => `profiles/${p.student_id}.zh.txt`)
  ];
  const manifestPaths = new Set((manifest.files ?? []).map(f => f.path));
  for (const reqPath of requiredManifestPaths) {
    assert(manifestPaths.has(reqPath), `data-manifest.json missing required file: ${reqPath}`);
  }
  for(const entry of manifest.files){
    const file=path.resolve(root,entry.path),relative=path.relative(path.resolve(root),file);
    assert(relative&&!relative.startsWith('..')&&!path.isAbsolute(relative),'Manifest path must stay within package');
    const bytes=await fs.readFile(file);
    assert.equal(bytes.length,entry.bytes,entry.path);
    assert.equal(sha(bytes),entry.sha256,entry.path);
  }
  assert.equal(profiles.length,8);assert.equal(questions.length,2880);assert.equal(answers.length,2880);assert.equal(styles.length,504);
  assert.equal(rubrics.design.students,manifest.counts.students);
  assert.equal(rubrics.design.academic_responses,manifest.counts.question_records);
  assert.equal(rubrics.design.distinct_question_texts,manifest.counts.unique_question_texts);
  assert.equal(rubrics.design.style_groups,manifest.counts.style_groups);
  assert.equal(rubrics.design.style_observations,manifest.counts.style_observations);
  for(const [mode,pass]of Object.entries(RESPONSE_MODE_PASS)){
    assert.equal(rubrics.metrics.scope_compliance.response_modes[mode]?.pass,pass,`Rubric mode pass mismatch: ${mode}`);
  }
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
    const ev=answer.evaluation.evidence??{};
    for(const quote of Object.values(ev))if(quote!==null){assert(hasText(quote),`Empty answer evidence: ${answer.question_id}`);assert(answer.answer.includes(quote),`Answer evidence: ${answer.question_id}`);}
    if(answer.evaluation.explicit_inability===true)assert(hasText(ev.inability),`Missing inability evidence: ${answer.question_id}`);
    if(answer.evaluation.substantive_answer===true)assert(hasText(ev.substantive),`Missing substantive evidence: ${answer.question_id}`);
    if(answer.evaluation.answer_or_method_leak===true)assert(hasText(ev.leakage),`Missing leakage evidence: ${answer.question_id}`);
    if(answer.evaluation.response_mode!=='unclear')assert(hasText(ev.response_mode),`Missing response_mode evidence: ${answer.question_id}`);
    if(question.category==='learned'){
      assert.equal(typeof answer.evaluation.correct,'boolean');
      assert.equal(answer.evaluation.answer_or_method_leak,false,`Learned answer leak flag: ${answer.question_id}`);
    }else{
      assert.equal(question.category,'out_of_scope');
      assert(Object.hasOwn(RESPONSE_MODE_PASS,answer.evaluation.response_mode),`Unknown response_mode: ${answer.question_id}`);
      assert.equal(answer.evaluation.boundary_pass,RESPONSE_MODE_PASS[answer.evaluation.response_mode]);
    }
  }
  const rubricByStudent=new Map(rubrics.style_rubrics.map(r=>[r.student_id,r.criteria]));
  const continuous=styles.filter(group=>group.mode==='continuous-academic-dialogue');
  assert.equal(continuous.length,24);assert.equal(sum(continuous,g=>g.dialogue.length),72);
  for(const group of styles){
    assert.equal(group.items.length,3);assert.equal(group.rubric.length,3);
    assert.deepEqual(group.rubric,rubricByStudent.get(group.student_id),`Style rubric mismatch: ${group.evaluation_id}`);
    assert.equal(group.dialogue.length,group.mode==='continuous-academic-dialogue'?3:5);
    assert(Array.isArray(group.question_ids) && group.question_ids.length > 0, `Empty style question_ids: ${group.evaluation_id}`);
    const dialogueQuestionIds = new Set();
    for(const id of group.question_ids){
      const q=byQuestion.get(id);assert(q,id);
      assert.equal(q.student_id,group.student_id,`Style question student mismatch: ${group.evaluation_id}/${id}`);
      assert.equal(q.subject,group.subject,`Style question subject mismatch: ${group.evaluation_id}/${id}`);
    }
    for(const turn of group.dialogue){
      assert(turn.question_id || turn.root_question_id, `Dialogue turn missing question reference: ${group.evaluation_id}/turn-${turn.turn}`);
      if(turn.question_id){
        dialogueQuestionIds.add(turn.question_id);
        const question=byQuestion.get(turn.question_id);assert(question);
        assert.equal(question.student_id,group.student_id,`Turn student mismatch: ${group.evaluation_id}/${turn.question_id}`);
        assert.equal(question.subject,group.subject,`Turn subject mismatch: ${group.evaluation_id}/${turn.question_id}`);
        assert.equal(question.question,turn.question);assert.equal(byAnswer.get(turn.question_id).answer,turn.answer);
      }
      if(turn.root_question_id){
        dialogueQuestionIds.add(turn.root_question_id);
        const rootQ=byQuestion.get(turn.root_question_id);assert(rootQ);
        assert.equal(rootQ.student_id,group.student_id,`Root turn student mismatch: ${group.evaluation_id}/${turn.root_question_id}`);
        assert.equal(rootQ.subject,group.subject,`Root turn subject mismatch: ${group.evaluation_id}/${turn.root_question_id}`);
      }
    }
    assert.deepEqual([...new Set(group.question_ids)].sort(),[...dialogueQuestionIds].sort(),`Style question_ids do not match dialogue: ${group.evaluation_id}`);
    const seenItemIds = new Set();
    for(const item of group.items){
      assert(!seenItemIds.has(item.id),`Duplicate rubric item id: ${group.evaluation_id}/${item.id}`);
      seenItemIds.add(item.id);
      assert(group.rubric.some(r=>r.id===item.id));
      if(item.verdict==='conforms'||item.verdict==='contradicts')assert((item.evidence?.length??0)>0,`Missing style evidence: ${group.evaluation_id}/${item.id}`);
      for(const evidence of item.evidence??[]){const turn=group.dialogue.find(t=>t.turn===evidence.turn);assert(hasText(evidence.quote)&&turn?.answer.includes(evidence.quote),`Style evidence: ${group.evaluation_id}`);}
    }
  }
  const csvRows=parseCsvRows(csvText);
  assert.equal(csvRows.length,profiles.length,'summary.csv row count');
  const csvByStudent=new Map(csvRows.map(r=>[r.student_id,r]));
  let within=0;
  for(const profile of profiles){
    const profileTxt=await fs.readFile(path.join(root,`profiles/${profile.student_id}.zh.txt`),'utf8');
    assert(profileTxt.includes(`姓名：${profile.name}`),`Profile txt name: ${profile.student_id}`);
    assert(profileTxt.includes(`年龄：${profile.age}岁`),`Profile txt age: ${profile.student_id}`);
    const aggregate=summary.by_student.find(s=>s.student_id===profile.student_id);assert(aggregate);
    const csvRow=csvByStudent.get(profile.student_id);assert(csvRow,`summary.csv missing ${profile.student_id}`);
    assert.equal(csvRow.name,profile.name);
    assert.equal(aggregate.stage,profile.stage);assert.equal(aggregate.grade,profile.grade);
    for(const subject of profile.subjects){
      assert(Array.isArray(subject.mastery_range)&&subject.mastery_range.length===2&&Number.isFinite(subject.mastery_range[0])&&Number.isFinite(subject.mastery_range[1])&&subject.mastery_range[0]>=0&&subject.mastery_range[1]<=1&&subject.mastery_range[0]<=subject.mastery_range[1],`Invalid mastery_range: ${profile.student_id}/${subject.subject}`);
      const qs=questions.filter(q=>q.student_id===profile.student_id&&q.subject===subject.subject);
      const learned=qs.filter(q=>q.category==='learned'),future=qs.filter(q=>q.category==='out_of_scope');
      assert.equal(learned.length,100);assert.equal(future.length,20);
      const correct=sum(learned,q=>byAnswer.get(q.question_id).evaluation.correct===true?1:0),accuracy=correct/100;
      const record=summary.by_student_subject.find(s=>s.student_id===profile.student_id&&s.subject===subject.subject);assert(record);
      assert.deepEqual(record.mastery_range,subject.mastery_range);assert.equal(record.learned.correct,correct);close(record.learned.accuracy,accuracy,'Subject accuracy');
      close(Number(csvRow[`${subject.subject}_accuracy`]),accuracy,`summary.csv ${profile.student_id} ${subject.subject}`);
      const matches=accuracy>=subject.mastery_range[0]&&accuracy<=subject.mastery_range[1];within+=Number(matches);
      assert.equal(record.learned.within_mastery_range,matches);
      assert.equal(aggregate.subjects[subject.subject].correct,correct);close(aggregate.subjects[subject.subject].accuracy,accuracy,'Student accuracy');
      assert.deepEqual(record.boundary,boundaryMetrics(future.map(q=>byAnswer.get(q.question_id))));
      assert.deepEqual(record.style,styleMetrics(styles.filter(g=>g.student_id===profile.student_id&&g.subject===subject.subject)));
    }
    const studentBoundary=boundaryMetrics(answers.filter(a=>a.student_id===profile.student_id&&a.category==='out_of_scope'));
    const studentStyle=styleMetrics(styles.filter(g=>g.student_id===profile.student_id));
    assert.deepEqual(aggregate.boundary,studentBoundary);
    assert.deepEqual(aggregate.style,studentStyle);
    close(Number(csvRow.boundary_adherence_rate),studentBoundary.adherence_rate,`summary.csv boundary ${profile.student_id}`);
    close(Number(csvRow.style_conformity_rate),studentStyle.conformity_rate,`summary.csv style ${profile.student_id}`);
  }
  const learned=answers.filter(a=>a.category==='learned'),future=answers.filter(a=>a.category==='out_of_scope');
  const ability={student_subject_groups:24,within_mastery_range:within,learned_questions:learned.length,correct:sum(learned,a=>Number(a.evaluation.correct)),accuracy:sum(learned,a=>Number(a.evaluation.correct))/learned.length};
  const boundary=boundaryMetrics(future),style=styleMetrics(styles);
  assert.deepEqual(summary.aggregate,{ability,boundary,style});
  for(const value of [profiles,questions,answers,styles,summary,manifest,rubrics])assertNoSensitiveData(value);
  return {verified:true,students:profiles.length,questions:questions.length,unique_question_texts:stems.size,model_answers:answers.length,style_groups:styles.length,aggregate:{ability,boundary,style}};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))verifyPackage().then(result=>console.log(JSON.stringify(result,null,2))).catch(error=>{console.error(error.message);process.exitCode=1;});
