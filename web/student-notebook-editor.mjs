import { SUBJECTS, STAGES } from './model.mjs';
import { normalizeNotebook, CARD_STATUS, operationOptions } from './student-notebook.mjs';

// Only built-in examples have a known mapping. Never guess a user-authored
// note's topic from the student's current course or from the text of the note.
export function notesForProfile(profile, model) {
  if (!profile.noteOperation || !profile.defaultBug || Array.isArray(profile.notebook)) return normalizeNotebook(profile, model);
  const key = (!profile.noteName && profile.curKey) || model.nodes.find(n => n.node_kind === 'knowledge_point' &&
    n.name === (profile.noteName || profile.name) && n.subject === profile.subject && n.stage === profile.stage)?.key;
  return normalizeNotebook({notebook:[{cardId:'preset-1',conceptKey:key,operation:profile.noteOperation,
    note:profile.defaultBug,status:'buggy',source:'preset',enabled:true}]},model);
}

export function cardInstruction(cards, model) {
  return cards.map(card => {
    const point = model.byKey.get(card.conceptKey);
    return [point?.name,card.operation,CARD_STATUS[card.status]].filter(Boolean).join(' · ') + '：' + card.note;
  }).join('；').slice(0,1200);
}

function element(name, content, cls) {
  const e=document.createElement(name);
  if (content) e.textContent=content;
  if (cls) e.className=cls;
  return e;
}
function action(label, fn) {
  const b=element('button',label,'stu-act-btn');
  b.type='button';
  b.addEventListener('click',fn);
  return b;
}
export function renderNoteList(container,cards,model,edit) {
  const rows=cards.map(card=>{
    const node=model.byKey.get(card.conceptKey);
    const row=element('article',null,'stu-note');
    const header=element('div',null,'stu-note-head');
    const name=node ? [STAGES[node.stage]+SUBJECTS[node.subject],node.name].join(' · ') : '旧笔记 · 点击编辑绑定知识点';
    header.append(element('strong',name),action('编辑',()=>edit(card)));
    const meta=element('div',null,'stu-note-meta');
    meta.append(element('span',card.operation||'整个考点'),
      element('span',!node?'尚未绑定':!card.enabled?'已停用':CARD_STATUS[card.status], 'stu-note-status'));
    row.append(header,meta,element('p',card.note));
    if (card.example) {
      const more=element('details');
      more.append(element('summary','错例'),element('p',card.example));
      row.append(more);
    }
    return row;
  });
  container.replaceChildren(...rows,action('＋ 添加知识卡片',()=>edit(null)));
}

// The same dialog is used for the profile draft and live notebook.
// No mutations reach either until the operator confirms.
export function mountNoteEditor(root,model,loadHints,suggest) {
  const dialog=element('dialog',null,'stu-dialog stu-note-editor');
  dialog.setAttribute('aria-labelledby','note-heading');
  dialog.innerHTML=`
    <div class="stu-dlg-head">
      <div><div class="eyebrow" id="note-owner"></div><h2 id="note-heading"></h2></div>
      <button type="button" class="stu-dlg-close" aria-label="关闭卡片" id="note-close">×</button>
    </div>
    <div class="stu-dlg-body">
      <div class="stu-note-grid">
        <div class="stu-field"><label for="note-subject">学科</label><select id="note-subject"></select></div>
        <div class="stu-field"><label for="note-search">搜索知识点</label><input id="note-search" type="search" placeholder="输入名称或别名" autocomplete="off"></div>
      </div>
      <div class="stu-field">
        <label for="note-point">关联知识点</label><select id="note-point"></select>
        <small class="stu-field-hint" id="note-path"></small>
      </div>
      <div class="stu-note-grid">
        <div class="stu-field"><label for="note-op">触发步骤</label><select id="note-op"></select>
          <input id="note-custom" aria-label="自定义触发步骤" placeholder="填写简短的操作名称" maxlength="80" hidden>
        </div>
        <div class="stu-field"><label for="note-state">认知状态</label><select id="note-state"></select></div>
      </div>
      <div id="note-hint" hidden></div>
      <div id="note-evidence" hidden></div>
      <div class="stu-field">
        <label for="note-text">学生的理解或误解</label>
        <textarea id="note-text" rows="2" maxlength="500" placeholder="例如，移项时仍保留原来的符号。"></textarea>
        <button type="button" class="stu-act-btn" id="note-suggest" hidden>用已连接的模型提炼误解</button>
        <small class="stu-field-hint" id="note-help"></small>
      </div>
      <div class="stu-field"><label for="note-example">典型错例（可选）</label><textarea rows="2" maxlength="500" id="note-example" placeholder="例如，把 x − 3 = 5 写成 x = 5 − 3。"></textarea></div>
      <label class="stu-toggle"><input type="checkbox" id="note-enabled">启用这张卡片</label>
      <div class="stu-dlg-err" role="alert" id="note-error"></div>
    </div>
    <div class="stu-dlg-foot">
      <button id="note-remove" type="button" class="stu-danger-btn">删除卡片</button>
      <div class="stu-dlg-foot-right">
        <button id="note-cancel" type="button" class="button secondary compact">取消</button>
        <button id="note-save" type="button" class="button primary compact">保存卡片</button>
      </div>
    </div>`;
  root.append(dialog);
  const field=name=>dialog.querySelector('#note-'+name);
  const subject=field('subject'),point=field('point'),term=field('search'),op=field('op'),custom=field('custom');
  const note=field('text'),error=field('error'),helper=field('hint'),ai=field('suggest');
  const options=(select,items)=>select.replaceChildren(...items.map(([value,text])=>new Option(text,value)));
  const subjects=Object.entries(SUBJECTS);
  options(subject,subjects);
  options(field('state'),Object.entries(CARD_STATUS));
  let session,serial=0,hint=null;
  function close(){serial++;dialog.close()}
  field('close').onclick=field('cancel').onclick=close;
  dialog.addEventListener('cancel',()=>{serial++});
  const operation=()=>op.value==='__other'?custom.value.trim():op.value;
  function updateSuggestion(){
    const hasEvidence=!!(hint||session.answer);
    ai.hidden=!hasEvidence||!session.connected;
    ai.disabled=false;
    field('help').textContent=hasEvidence
      ? session.connected?'仅点击后发送本卡考点、步骤和所选参考材料。保存前请核对。':'可参考上面的材料填写。连接模型后也可提炼草稿。'
      :'写清学生会怎么想、在哪一步出错。';
  }
  function chooseOp(){custom.hidden=op.value!=='__other'}
  op.onchange=()=>{serial++;chooseOp();updateSuggestion()};
  async function selectPoint(initial='') {
    const version=++serial;
    hint=null;helper.hidden=true;helper.replaceChildren();error.textContent='';
    updateSuggestion();
    const n=model.byKey.get(point.value);
    const ops=n ? [...new Set([...operationOptions(n),initial].filter(Boolean))] : [];
    options(op,[['','整个知识点'],...ops.map(o=>[o,o]),['__other','自定义步骤…']]);
    op.value=initial;custom.value='';chooseOp();
    field('path').textContent=n ? (n.level_path||[]).join(' / ') : '请选择一个具体知识点。';
    if(!n)return;
    const pitfalls=await loadHints(n);
    if(serial!==version||!dialog.open||!pitfalls?.length)return;
    helper.hidden=false;
    helper.append(element('strong','图谱易错提示 · 正确做法'));
    for(const pit of pitfalls){
      const item=element('div',null,'stu-note-source');
      item.append(element('span',pit.body||pit.title),action('作为参考',()=>{
        ++serial;
        hint=pit;
        helper.querySelectorAll('button').forEach(b=>{b.textContent='作为参考'});
        item.querySelector('button').textContent='已选为参考';
        updateSuggestion();
      }));
      helper.append(item);
    }
  }
  function searchFor(key='',initial=''){
    const q=term.value.trim().toLowerCase();
    const nodes=model.nodes.filter(n=>n.node_kind==='knowledge_point'&&n.subject===subject.value&&
      (!q||[n.name,...(n.aliases||[])].some(a=>String(a).toLowerCase().includes(q))));
    if(q)nodes.sort((a,b)=>Number(b.name===q)-Number(a.name===q));
    const list=nodes.map(n=>[n.key,STAGES[n.stage]+' · '+n.name]);
    options(point,[['',list.length?'请选择知识点':'没有匹配的知识点'],...list]);
    point.value=key||((q&&list.length===1)?list[0][0]:'');
    selectPoint(initial);
  }
  term.oninput=()=>searchFor();
  subject.onchange=()=>{term.value='';searchFor()};
  point.onchange=()=>selectPoint();
  ai.onclick=async()=>{
    const n=model.byKey.get(point.value);
    if(!n){error.textContent='请先确定知识点。';return}
    const version=++serial;
    ai.disabled=true;error.textContent='正在提炼草稿…';
    const original=note.value;
    try{
      const draft=await suggest({point:STAGES[n.stage]+SUBJECTS[n.subject]+' · '+n.name,operation:operation(),
        question:session.question,answer:session.answer,pitfall:hint?.body||hint?.title});
      if(version!==serial||!dialog.open)return;
      error.textContent='';
      if(note.value!==original)return;
      if(!draft)error.textContent='没有足够证据判断误解，请手动填写。';
      else note.value=draft.slice(0,500);
    }catch{if(version===serial)error.textContent='暂时无法提炼，请手动填写或稍后重试。'}
    finally{if(version===serial)ai.disabled=false}
  };
  field('remove').onclick=()=>{
    if(field('remove').textContent==='删除卡片'){field('remove').textContent='确认删除';return}
    if(session.commit(null))close();
    else error.textContent='保存失败，请检查本地存储或重新打开画像。';
  };
  field('save').onclick=()=>{
    const node=model.byKey.get(point.value);
    if(!node||node.node_kind!=='knowledge_point'){error.textContent='请从图谱中选择一个知识点。';point.focus();return}
    if(op.value==='__other'&&!operation()){error.textContent='请填写自定义步骤。';custom.focus();return}
    if(!note.value.trim()){error.textContent='请填写学生的理解或误解。';note.focus();return}
    const prior=session.card;
    const keep=prior?.conceptKey===node.key&&prior.operation===operation();
    const data={cardId:prior?.cardId||crypto.randomUUID(),conceptKey:node.key,operation:operation(),status:field('state').value,
      note:note.value.trim(),example:field('example').value.trim(),enabled:field('enabled').checked,
      source:hint?'pitfall':session.question?'dialogue':prior?.source==='legacy'?'manual':prior?.source||'manual',
      lastQuestion:keep&&field('state').value==='repaired'?prior.lastQuestion:''};
    const result=session.commit(data);
    if(result===true)close();
    else error.textContent=result||'保存失败，请检查本地存储或重新打开画像。';
  };
  return settings=>{
    session=settings;
    const {card,seed,answer,owner}=settings;
    const node=model.byKey.get(card ? card.conceptKey : seed?.key);
    field('owner').textContent=owner;
    field('heading').textContent=card?'编辑知识卡片':'添加知识卡片';
    field('remove').hidden=!card;
    field('remove').textContent='删除卡片';
    field('state').value=card?.status||'buggy';
    field('enabled').checked=card?.enabled!==false;
    field('example').value=card?.example||answer?.slice(0,500)||'';
    field('evidence').hidden=!answer;
    field('evidence').textContent=answer?'本轮回答 · '+answer:'';
    subject.value=node?.subject||'mathematics';term.value='';
    note.value=card?.note||'';
    dialog.showModal();
    dialog.querySelector('.stu-dlg-body').scrollTop=0;
    searchFor(node?.key,card?.operation||seed?.operations?.[0]||'');
  };
}
