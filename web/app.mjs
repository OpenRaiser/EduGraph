import {createModel,findNodes,neighborhood,degree,pathEvidence,statusLabel,standardLabel,SUBJECTS,STAGES} from './model.mjs';
import {NetworkView} from './network.mjs';
import {resolveCover} from './covers.mjs';
import {renderHero} from './hero.mjs';
import {groupTextbooks,catalogForGroup,catalogOutline,chapterPresentation,editionLabel,publisherLabel,volumeLabel,sourceUrl} from './textbook-views.mjs';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>Number(n??0).toLocaleString('en-US');
const state={key:null,tab:'keypoints',view:'network',browse:'results',direction:'both',depth:3,resultLimit:60,request:0};
let model,manifest,download,currentResources=null,standardsPromise=null;
let coverCatalog=null,coverPromise=null;
let catalogLabels=null,catalogLabelsPromise=null;
let heroLoaded=false;
const resourceCache=new Map();
const selectedCatalogs=new Map();
const expandedCatalogs=new Set();
let known=new Set();
try{const saved=JSON.parse(localStorage.getItem('edugraph.known.v1')||'[]');if(Array.isArray(saved))known=new Set(saved.filter(x=>typeof x==='string'));}catch{}
const network=new NetworkView($('#network'),key=>navigate(key),$('#graph-tooltip'));
function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').hidden=true,2600);}
async function fetchJson(url){const r=await fetch(new URL(url,import.meta.url));if(!r.ok)throw new Error(`无法读取 ${url} (${r.status})`);return r.json();}
function resourceScope(n){return`${n.subject}/${n.stage}`;}
async function resources(n){const scope=resourceScope(n);if(!resourceCache.has(scope))resourceCache.set(scope,fetchJson(`data/resources/${scope}.json`).catch(e=>{resourceCache.delete(scope);throw e;}));return resourceCache.get(scope);}
function entry(n=model.byKey.get(state.key)){return currentResources?.concepts[n?.id]??{keypoints:[],exercises:[],standards:[],teaches:[]};}
function nodeLink(key,name,cls=''){return`<button class="${cls}" data-key="${esc(key)}">${esc(name)}</button>`;}
function reviewTags(row){return`<div class="resource-provenance"><span>${esc(statusLabel(row.review_status))}</span>${row.authored_by==='llm-draft'?'<span>模型生成</span>':''}</div>`;}
function loadCovers(){
  if(!coverPromise)coverPromise=fetchJson('assets/covers/catalog.json').then(data=>{coverCatalog=data;if(state.tab==='textbooks')renderDetail();if(state.view==='textbooks')renderCenter();}).catch(()=>{});
}
function loadCatalogLabels(){
  if(!catalogLabelsPromise)catalogLabelsPromise=fetchJson('assets/catalog-labels.json').then(data=>{
    if(data.schema!==1||!data.chapters)throw new Error('Invalid catalog labels');
    catalogLabels=data;return data;
  }).catch(()=>{catalogLabels={schema:1,chapters:{}};return catalogLabels;});
  return catalogLabelsPromise;
}
function selectedCatalog(group){
  const chosen=selectedCatalogs.get(group.book.textbook_id);
  let selected=catalogForGroup(currentResources,group,chosen);
  const hasTitle=c=>Boolean(catalogLabels?.chapters[c.chapter_id]?.title||c.title||c.display_title);
  if(!chosen&&!selected.source&&!selected.chapters.some(c=>c.textbook_id===selected.book.textbook_id&&hasTitle(c))){
    const named=group.sourceMappings.find(m=>hasTitle(m.chapter));
    if(named)selected=catalogForGroup(currentResources,group,named.source.source_id);
  }
  return {...selected,chapters:selected.chapters.map(c=>{
    const label=catalogLabels?.chapters[c.chapter_id];
    return label?{...c,display_title:label.title,display_number:label.number}:c;
  })};
}
function bookCover(book){
  const cover=resolveCover(book,coverCatalog),label=`${publisherLabel(book)} · ${SUBJECTS[book.subject]??book.subject} · ${volumeLabel(book)}`;
  const fallback=`<span class="cover-fallback" aria-hidden="true"><i>EDUGRAPH</i><strong>${esc(SUBJECTS[book.subject]??'教材')}</strong><span>${esc(volumeLabel(book))}</span></span>`;
  if(!cover)return`<span class="cover-wrap"><span class="cover-link" role="img" aria-label="${esc(label)}，教材册次信息">${fallback}</span><span class="cover-credit">${coverCatalog?'册次信息':'教材'}</span></span>`;
  const title=`${label}。同出版社、学科、系列与册次的参考封面；具体印次未核验。点击查看来源。`;
  return`<span class="cover-wrap"><a class="cover-link" href="${esc(cover.source)}" target="_blank" rel="noopener noreferrer" title="${esc(title)}">${fallback}<img class="textbook-cover" src="${esc(cover.asset)}" alt="${esc(label)}教材参考封面" width="58" height="80" loading="lazy" decoding="async"></a><a class="cover-credit" href="${esc(cover.source)}" target="_blank" rel="noopener noreferrer" title="${esc(title)}">同册参考 ↗</a></span>`;
}
function saveKnown(){try{localStorage.setItem('edugraph.known.v1',JSON.stringify([...known]));}catch{toast('浏览器未允许保存，标记仅在本次访问有效。');}}
function toggleKnown(key){if(known.has(key))known.delete(key);else known.add(key);saveKnown();renderHeading();if($('#path-dialog').open)renderPath();}
function navigate(key){if(!model.byKey.has(key)){toast('未找到这个知识点');return;}location.hash=`/concept/${encodeURIComponent(key)}`;if(state.key===key){$('#about').hidden=true;$('#explorer').hidden=false;requestAnimationFrame(renderCenter);}}
function pathFromHash(){const match=location.hash.match(/^#\/concept\/(.+)$/);if(!match)return null;try{return decodeURIComponent(match[1]);}catch{return null;}}
async function route(){
  const about=location.hash==='#/about';$('#about').hidden=!about;$('#explorer').hidden=about;$('#nav-about').classList.toggle('active',about);$('#nav-explore').classList.toggle('active',!about);
  if(about){document.title='EduGraph — 关于数据集';loadHeroResources();return;}
  const requested=pathFromHash();
  if(requested&&!model.byKey.has(requested))toast('这个链接中的知识点不存在，已返回默认知识点。');
  const key=model.byKey.has(requested)?requested:(state.key??manifest.defaultKey);
  if(state.key!==key||!currentResources)await select(key);else requestAnimationFrame(renderCenter);
}
async function select(key){
  state.key=key;currentResources=null;const token=++state.request;
  const node=model.byKey.get(key);document.title=`${node.name} · EduGraph Explorer`;
  $('#graph-title').textContent=node.name;renderHeading();renderResults();renderCenter();
  $('#detail-content').innerHTML='<div class="loading-inline">正在加载关联资源…</div>';
  try{const loaded=await resources(node);if(token!==state.request)return;currentResources=loaded;renderHeading();renderTabCounts();await renderDetail();if(state.view==='textbooks')renderTextbookView();}
  catch(e){if(token!==state.request)return;$('#detail-content').innerHTML=`<div class="empty-state"><strong>资源暂时无法加载</strong>${esc(e.message)}<br><button id="retry-resource" class="retry-button">重新加载</button></div>`;$('#retry-resource').onclick=()=>select(key);}
}
function renderHeading(){
  const n=model.byKey.get(state.key);if(!n)return;
  const pre=model.graph.prerequisites.get(n.key)?.length??0,post=model.graph.successors.get(n.key)?.length??0;
  const breadcrumbs=[];let k=model.graph.parent.get(n.key);while(k&&breadcrumbs.length<8){const p=model.byKey.get(k);if(!p)break;breadcrumbs.unshift(nodeLink(k,p.name));k=model.graph.parent.get(k);}
  const books=currentResources?booksForConcept().length:'—';
  $('#detail-heading').innerHTML=`<div class="meta-top"><span class="small-tag">${n.node_kind==='topic'?'TOPIC':'CONCEPT'} / ${esc(SUBJECTS[n.subject])}</span><span>${esc(STAGES[n.stage])}</span></div><h2>${esc(n.name)}</h2><div class="breadcrumb">${breadcrumbs.join(' <span>›</span> ')||esc(SUBJECTS[n.subject])}</div><div class="node-tags"><span class="tag">${esc(STAGES[n.stage])}</span>${n.grade_band?`<span class="tag">${esc(n.grade_band)} 年级</span>`:''}<span class="tag">${esc(statusLabel(n.review_status))}</span>${n.node_kind!=='topic'?`<button id="mark-known" class="known-button ${known.has(n.key)?'active':''}">${known.has(n.key)?'✓ 已掌握':'＋ 已掌握'}</button>`:''}</div><div class="node-counts"><div><strong>${num(pre)}</strong><span>直接前置</span></div><div><strong>${num(post)}</strong><span>直接后继</span></div><div><strong>${books==='—'?books:num(books)}</strong><span>关联教材册次</span></div></div>`;
  if($('#mark-known'))$('#mark-known').onclick=()=>toggleKnown(n.key);
  $('#open-path').disabled=n.node_kind==='topic';$('#open-path').title=n.node_kind==='topic'?'请先选择一个具体知识点':'生成先修学习路径';
  renderPathPreview(n);
}
function renderPathPreview(node){
  if(node.node_kind==='topic'){$('#path-preview').textContent='选择具体知识点，查看先修学习路径。';return;}
  const chain=[node],seen=new Set([node.key]);
  while(chain.length<3){
    const edge=(model.graph.prerequisites.get(chain[0].key)??[]).find(e=>!seen.has(e.to));
    const previous=edge&&model.byKey.get(edge.to);if(!previous)break;
    chain.unshift(previous);seen.add(previous.key);
  }
  $('#path-preview').innerHTML=chain.map(n=>nodeLink(n.key,n.name,`path-crumb${n.key===node.key?' current':''}`)).join('<span class="path-arrow" aria-hidden="true">→</span>');
  $('#path-preview').title=chain.map(n=>n.name).join(' → ');
}
function renderTabCounts(){
  const n=model.byKey.get(state.key),r=entry();const counts={keypoints:r.keypoints.length,exercises:r.exercises.length,textbooks:booksForConcept().length,standards:r.standards.length};
  for(const b of $$('#detail-tabs button')){const names={keypoints:'讲解',exercises:'例题',textbooks:'教材',standards:n.stage==='university'?'教学大纲':'课标'};b.innerHTML=`${names[b.dataset.tab]}<span class="tab-count">${counts[b.dataset.tab]}</span>`;}
}
function renderResults(){
  if(!model)return;$('#result-list').classList.toggle('tree-mode',state.browse==='tree');
  if(state.browse==='tree'){renderTree();return;}
  const query=$('#search').value;const results=findNodes(model,query,{subject:$('#subject').value,stage:$('#stage').value,kind:query.trim()?'':'knowledge_point'});
  $('#result-count').textContent=num(results.length);
  let list=results;
  if(!query.trim()){
    const focus=model.byKey.get(state.key),near=new Set(neighborhood(model,state.key,{depth:2,limit:200}).nodes.map(n=>n.key));
    const rank=n=>n.key===state.key?0:near.has(n.key)?1:n.subject===focus.subject&&n.stage===focus.stage?2:n.subject===focus.subject?3:4;
    list=[...results].sort((a,b)=>rank(a)-rank(b)||degree(model,b.key)-degree(model,a.key));
  }
  $('#result-list').innerHTML=list.slice(0,state.resultLimit).map(n=>`<button class="result-item ${n.key===state.key?'active':''}" data-key="${esc(n.key)}"><span class="result-arrow">${n.key===state.key?'↗':''}</span><h3>${esc(n.name)}</h3><div class="result-path">${esc((n.level_path??[]).slice(0,-1).join(' › '))}</div><div class="result-meta"><span class="mini-pill">${esc(SUBJECTS[n.subject])}</span><span class="mini-pill">${esc(STAGES[n.stage])}</span>${n.node_kind==='topic'?'<span class="mini-pill">Topic</span>':''}<span class="connection-count">${degree(model,n.key)} 个关联</span></div></button>`).join('')+(results.length>state.resultLimit?`<button id="more-results" class="show-more">显示更多（已显示 ${state.resultLimit} / ${num(results.length)}）</button>`:'');
  if(!list.length)$('#result-list').innerHTML='<div class="empty-state"><strong>没有匹配结果</strong>试试更短的关键词，或切换学科和学段。</div>';
  if($('#more-results'))$('#more-results').onclick=()=>{state.resultLimit+=60;renderResults();};
}
function renderTree(){
  const subject=$('#subject').value||model.byKey.get(state.key).subject,stage=$('#stage').value||model.byKey.get(state.key).stage;
  const scope=model.nodes.filter(n=>n.subject===subject&&n.stage===stage);const ids=new Set(scope.map(n=>n.key));
  const roots=scope.filter(n=>!ids.has(model.graph.parent.get(n.key)));
  const ancestors=new Set([state.key]);let parent=model.graph.parent.get(state.key);while(parent){ancestors.add(parent);parent=model.graph.parent.get(parent);}
  const tree=(n,visited=new Set())=>{if(visited.has(n.key))return'';const seen=new Set([...visited,n.key]);const children=(model.graph.children.get(n.key)??[]).filter(k=>ids.has(k)).map(k=>model.byKey.get(k));if(!children.length)return nodeLink(n.key,n.name,`tree-leaf ${n.key===state.key?'active':''}`);return`<details class="tree-node" ${ancestors.has(n.key)?'open':''}><summary>${esc(n.name)} <small>(${children.length})</small></summary><div class="tree-children">${nodeLink(n.key,'查看主题关系 ↗','tree-explore')}${children.map(c=>tree(c,seen)).join('')}</div></details>`;};
  $('#result-count').textContent=num(scope.length);$('#result-list').innerHTML=`<p class="query-note">${esc(SUBJECTS[subject])} · ${esc(STAGES[stage])} · 按 REFINES 从属关系展开</p>${roots.map(n=>tree(n)).join('')}`;
}
function renderCenter(){
  if(!model||$('#explorer').hidden)return;
  const graph=state.view==='network';$('#network-stage').hidden=!graph;$('#textbook-stage').hidden=graph;$('#graph-controls').hidden=!graph;$('#graph-legend').hidden=!graph;$('#depth-control').hidden=!graph;
  if(!graph){renderTextbookView();return;}
  const width=$('#network-stage').clientWidth;
  const data=neighborhood(model,state.key,{depth:state.depth,direction:state.direction,limit:width<450?8:width<800?10:12});
  requestAnimationFrame(()=>{if(state.view==='network'&&!$('#explorer').hidden){network.render(data);$('#graph-status').textContent=`${data.nodes.length} 个节点 · ${data.edges.length} 条关系${data.truncated?` · 当前范围共 ${data.total} 个节点，优先显示近邻`:''}`;}});
}
function setView(view){state.view=view;for(const b of $$('.view-switch button')){const active=b.id===`view-${view}`;b.classList.toggle('active',active);b.setAttribute('aria-selected',active);}renderCenter();}
async function renderDetail(){
  const n=model.byKey.get(state.key),r=entry(),token=state.request;
  const requirement=n.stage==='university'?'教学大纲':'课标';
  for(const b of $$('#detail-tabs button')){const active=b.dataset.tab===state.tab;b.classList.toggle('active',active);b.setAttribute('aria-selected',active);}
  if(!currentResources)return;
  let html='';
  if(n.node_kind==='topic'){
    const kids=(model.graph.children.get(n.key)??[]).map(k=>model.byKey.get(k));
    html=`<div class="textbook-note">这是用于组织知识的 Topic。选择下属 Concept，可以查看对应讲解、例题和教材。</div><div class="section-mini">下属知识与主题 · ${kids.length}</div>${kids.map(c=>nodeLink(c.key,c.name,'related-link')).join('')}`;
  }else if(state.tab==='keypoints'){
    const kind={definition:'定义',property:'性质',formula:'公式',method:'方法',pitfall:'易错点',example:'示例'};
    html=r.keypoints.map(k=>`<article class="resource-card"><div class="card-label"><i></i>${esc(kind[k.kind]??k.kind)}</div><h3>${esc(k.title)}</h3><p>${esc(k.body)}</p>${reviewTags(k)}</article>`).join('');
    if(!r.keypoints.length)html=`<div class="empty-state"><strong>本节点无独立讲解记录</strong>可查看所属主题${r.standards.length?'和'+requirement+'要求':''}。${r.standards.length?`<br><button class="text-button" data-open-standards>查看${requirement}依据 →</button>`:''}</div>`;
    const direct=model.graph.successors.get(n.key)??[];
    if(direct.length)html+=`<div class="section-mini">以此为基础，可以继续学习</div>${direct.slice(0,8).map(e=>nodeLink(e.to,model.byKey.get(e.to)?.name??e.to,'related-link')).join('')}`;
  }else if(state.tab==='exercises'){
    const kinds={single_choice:'单选题',multi_choice:'多选题',fill_blank:'填空题',short_answer:'简答题',calculation:'计算题',proof:'证明题',open_ended:'开放题'};
    html=r.exercises.map((e,i)=>`<article class="resource-card"><div class="card-label"><i></i>例题 ${String(i+1).padStart(2,'0')} · ${esc(kinds[e.question_kind]??e.question_kind)}</div><h3>${esc(e.stem)}</h3>${(e.choices??[]).map(c=>`<div class="exercise-choice">${esc(typeof c==='string'?c:`${c.label}. ${c.text}`)}</div>`).join('')}<details class="exercise-solution"><summary>查看答案与解析</summary><p><strong>答案：</strong>${esc(typeof e.answer==='object'?JSON.stringify(e.answer):e.answer)}</p><p>${esc(e.explanation)}</p></details>${reviewTags(e)}<div class="source-id">${esc(e.key)}</div></article>`).join('')||'<div class="empty-state">本节点无例题记录，可查看讲解及关联知识。</div>';
  }else if(state.tab==='textbooks'){
    loadCovers();
    await loadCatalogLabels();if(token!==state.request||state.tab!=='textbooks')return;
    const books=booksForConcept();
    html='<div class="textbook-note">查看知识点所在章节、教学角色，以及同册前后内容的安排。</div>';
    html+=books.map(item=>{
      const selected=selectedCatalog(item),{book}=selected,outline=catalogOutline(selected,n.id);
      const rows=outline.nodes.filter(c=>c.directCurrent),byId=new Map(outline.nodes.map(c=>[c.chapter_id,c]));
      const position=c=>{const label=x=>chapterPresentation(x,id=>model.nodes[id]?.name).title;const labels=[label(c)],seen=new Set([c.chapter_id]);let p=byId.get(c.parent_id);while(p&&!seen.has(p.chapter_id)){seen.add(p.chapter_id);labels.unshift(label(p));p=byId.get(p.parent_id);}return labels.join(' › ');};
      return`<article class="resource-card textbook-mini"><div class="book-overview">${bookCover(book)}<div class="book-meta"><h3 class="publisher-name">${esc(publisherLabel(book))}</h3><p>${esc(volumeLabel(book))}</p><p class="book-edition">${esc(editionLabel(book))} · ${esc(SUBJECTS[book.subject])}</p></div></div>${rows.map(c=>`<div class="book-position"><span>${esc(position(c))}</span><small>${esc([...new Set(c.directConcepts.filter(x=>x.id===n.id).map(x=>roleName(x.role)))].filter(Boolean).join(' / '))}</small></div>`).join('')}${item.sources.length?`<p class="source-catalog-summary">${item.sources.length} 份教材目录可切换查看</p>`:''}<button class="button" data-book="${esc(item.book.textbook_id)}">查看所在章节与前后内容 →</button></article>`;
    }).join('');
    if(!books.length)html+='<div class="empty-state">本节点无教材关联记录，可从其他知识点查看教材编排。</div>';
  }else if(state.tab==='standards'){
    $('#detail-content').innerHTML=`<div class="loading-inline">正在读取${requirement}条目…</div>`;
    try{if(!standardsPromise)standardsPromise=fetchJson('data/standards.json').then(rows=>new Map(rows.map(s=>[s.id,s]))).catch(e=>{standardsPromise=null;throw e;});const all=await standardsPromise;if(token!==state.request||state.tab!=='standards')return;
      html=r.standards.map(link=>{const s=all.get(link.from);if(!s)return'';return`<article class="resource-card standard-card"><div class="card-label">${esc(standardLabel(s,n.stage))} · COVERS</div><div class="standard-meta">${esc(s.education_phase||'')} ${esc(s.school_stage||STAGES[s.applicable_stage]||'')} ${s.grade_band?'· '+esc(s.grade_band)+' 年级':''}</div><p>${esc(s.text)}</p>${reviewTags(link)}<div class="source-id">${esc(s.id)}</div></article>`;}).join('')||`<div class="empty-state">本节点无独立${requirement}关联记录，可查看所属主题与知识关系。</div>`;
    }catch(e){html=`<div class="empty-state">${esc(e.message)}<br><button id="retry-standard" class="retry-button">重试</button></div>`;}
  }
  if(token!==state.request)return;$('#detail-content').innerHTML=html;$('#detail-content').scrollTop=0;
  const openStandards=$('[data-open-standards]');if(openStandards)openStandards.onclick=()=>{state.tab='standards';renderDetail();};
  if($('#retry-standard'))$('#retry-standard').onclick=renderDetail;
}
function roleName(role){return({primary:'主讲',review:'复习',mentioned:'提及'})[role]??role;}
function booksForConcept(){
  return groupTextbooks(currentResources,entry());
}
function catalogSelector(group,selected){
  if(!group.sources.length)return'';
  const active=selected.source?.source_id??'canonical';
  return`<div class="catalog-selector"><label>查看目录<select data-catalog-book="${esc(group.book.textbook_id)}" aria-label="${esc(publisherLabel(group.book)+' '+volumeLabel(group.book))}的目录来源">${(group.sourceOnly||group.canonicalAvailable===false)?'':`<option value="canonical" ${active==='canonical'?'selected':''}>EduGraph 主图目录</option>`}${group.sources.map((s,i)=>`<option value="${esc(s.source_id)}" ${active===s.source_id?'selected':''}>独立目录 ${group.sources.length>1?`${i+1} · `:''}${esc(s.textbook.edition?`${s.textbook.edition} 年版`:'版次未确认')} · ${s.chapters.length?'章节目录':'册次信息'}</option>`).join('')}</select></label><span>各来源分别保留编排顺序</span></div>`;
}
function catalogTrack(selected){
  const outline=catalogOutline(selected,model.byKey.get(state.key).id);
  if(!outline.total)return'<div class="catalog-empty">此视图提供教材册次信息。可通过教材来源链接查看原书，或切换其他目录视图。</div>';
  const viewKey=`${state.key}|${selected.source?.source_id??selected.book.textbook_id}`,full=expandedCatalogs.has(viewKey);
  const roots=full?outline.roots:outline.roots.filter(c=>outline.contextIds.has(c.chapter_id));
  const conceptButtons=items=>items.map(x=>{const n=model.nodes[x.id];if(!n)return'';return`<button data-key="${esc(n.key)}" class="${n.key===state.key?'current':''}" title="${esc(n.name)}${x.role?' · '+esc(roleName(x.role)):''}">${esc(n.name)}${x.role==='review'?'<span class="catalog-role">复习</span>':''}</button>`;}).join('');
  const row=c=>{
    const display=chapterPresentation(c,id=>model.nodes[id]?.name);
    const marker=c.directCurrent?'当前知识点所在位置':c.containsCurrent?'下含当前知识点':'';
    const summary=`<span class="catalog-line">${display.inferred?`<span class="catalog-kind">${esc(display.kind)}</span>`:''}<span class="catalog-title ${display.inferred?'catalog-content-title':''}">${esc(display.title)}</span>${c.page_start!=null?`<span class="catalog-leader" aria-hidden="true"></span><span class="catalog-page">起始页 ${esc(c.page_start)}</span>`:''}</span>${marker||c.concepts.length?`<span class="catalog-node-meta">${marker?`<span class="catalog-current-tag ${c.directCurrent?'':'catalog-ancestor-tag'}">${marker}</span>`:''}${c.concepts.length?`<span>${c.children.length?'汇总':'关联'} ${c.concepts.length} 个知识点${c.children.length?' · 含下属内容':''}</span>`:''}</span>`:''}`;
    const content=`${c.directConcepts.length?`<details class="catalog-knowledge" ${c.directCurrent?'open':''}><summary>查看此处关联的 ${c.directConcepts.length} 个知识点</summary><div class="catalog-concepts">${conceptButtons(c.directConcepts)}</div></details>`:''}${c.children.length?`<div class="catalog-children">${c.children.map(row).join('')}</div>`:''}`;
    const cls=`catalog-entry ${c.containsCurrent?'contains-current':''} ${c.directCurrent?'direct-current':''}`;
    if(c.children.length)return`<details class="${cls} catalog-branch" ${full||c.containsCurrent?'open':''}><summary>${summary}</summary>${content}</details>`;
    return`<article class="${cls} catalog-leaf"><div class="catalog-leaf-heading">${summary}</div>${content}</article>`;
  };
  const inferred=outline.nodes.some(c=>chapterPresentation(c).inferred);
  return`<div class="catalog-overview"><div><strong>${!outline.currentIds.size?'教材目录':full?'完整目录':'当前知识点与前后章节'}</strong><span>按原有目录顺序排列${outline.currentIds.size?` · ${outline.currentIds.size} 个知识点定位`:''}</span></div><button class="catalog-toggle" data-catalog-toggle="${esc(viewKey)}" aria-expanded="${full}">${full?(outline.currentIds.size?'只看附近章节':'折叠目录'):'查看完整目录'}<span aria-hidden="true">${full?'−':'＋'}</span></button></div>${inferred?'<p class="catalog-label-note">有原书标题时直接显示；“关联内容”依据知识点映射说明该处内容。</p>':''}<div class="catalog-track catalog-outline">${roots.map(c=>`<div class="chapter-stop ${c.containsCurrent?'current':''}">${row(c)}</div>`).join('')}</div>`;
}
function renderTextbookView(){
  if(!currentResources){$('#textbook-stage').innerHTML='<div class="loading-inline">正在加载教材视图…</div>';return;}
  if(!catalogLabels){$('#textbook-stage').innerHTML='<div class="loading-inline">正在读取教材目录…</div>';loadCatalogLabels().then(()=>{if(state.view==='textbooks')renderTextbookView();});return;}
  loadCovers();
  const books=booksForConcept(),publishers=new Map();for(const b of books){const label=publisherLabel(b.book);if(!publishers.has(label))publishers.set(label,[]);publishers.get(label).push(b);}
  let html='<div class="textbook-note"><strong>像读教材目录一样，查看知识点学在哪里。</strong><br>从上到下表示教学顺序，缩进表示章节层级；蓝色定位当前知识点，页码单独标注。点击章节展开内容，或查看完整目录。<a href="assets/covers/NOTICE.txt" target="_blank" rel="noopener noreferrer">封面来源</a></div>';
  for(const [publisher,group]of publishers){html+=`<section class="publisher-group"><div class="publisher-header"><span class="book-symbol">书</span><div><h3>${esc(publisher)}</h3><small>${group.length} 册关联教材 · 教材视图</small></div></div>`;
    for(const item of group){const selected=selectedCatalog(item),{book}=selected,url=sourceUrl(selected.source);
      html+=`<div class="volume-row" data-volume="${esc(item.book.textbook_id)}"><header>${bookCover(book)}<div class="volume-heading"><strong>${esc(volumeLabel(book))}</strong><small>${esc(editionLabel(book))} · ${esc(statusLabel(book.review_status))}</small></div></header>${catalogSelector(item,selected)}`;
      if(selected.source)html+=`<div class="source-catalog-note"><strong>独立教材目录视图</strong><span>${esc(editionLabel(selected.book))}。${item.sourceOnly?'独立教材来源，保留本册目录和知识点关联。':'按教材系列与册次关联，保留各来源的独立编排。'}</span>${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">查看教材来源 ↗</a>`:''}</div>`;
      html+=catalogTrack(selected)+'</div>';
    }
    html+='</section>';
  }
  if(!books.length)html+='<div class="empty-state"><strong>本节点无教材关联记录</strong>可从其他知识点探索教材编排。</div>';
  $('#textbook-stage').innerHTML=html;
}
function renderPath(){
  const n=model.byKey.get(state.key);if(!n||n.node_kind==='topic')return;
  $('#path-title').textContent=`学会「${n.name}」`;
  const evidence=pathEvidence(model,n.key);
  $('#path-description').textContent=evidence.candidatePrerequisites?`依据当前先修记录生成顺序，其中 ${evidence.candidatePrerequisites} 条为待审核候选。已掌握标记可用于调整路径。`:'收集数据中已记录的前置知识，按先修依赖排序。把已经掌握的知识标记出来，路径会随之更新。';
  $('#known-summary').textContent=`已标记 ${known.size} 个知识点为已掌握 · 仅保存在此浏览器`;
  $('#path-footnote').textContent=evidence.hasPrerequisites?'先修约束下的一条可行顺序；教材编排可单独查看。':'缺少先修记录不等于无需前置知识。';
  if(!evidence.hasPrerequisites){
    $('#path-content').innerHTML='<div class="empty-state"><strong>本节点无先修关系记录</strong>可查看课程要求、所属主题与教材编排。</div>';
    return;
  }
  try{const plan=model.graph.learningPath([n.key],[...known],{maxLength:500});
    $('#path-content').innerHTML=plan.sequence.map((step,i)=>{const node=model.byKey.get(step.key);const why=step.reason==='目标知识点'?'目标知识点':step.reason.replace(/(\S+) 的前置/,(_,key)=>`${model.byKey.get(key)?.name??key} 的前置`);return`<div class="path-step"><span class="step-number">${i+1}</span><div>${nodeLink(node.key,node.name,'step-name')}<small>${esc(STAGES[node.stage])} · ${esc(why)}</small></div><button class="known-step" data-known="${esc(node.key)}">标记已掌握</button></div>`;}).join('')||'<div class="empty-state"><strong>目标已标记为掌握</strong>可以选择下一个目标，或清空标记重新查看。</div>';
    if(plan.total_length>plan.sequence.length)$('#path-content').insertAdjacentHTML('beforeend',`<p class="query-note">已显示 ${plan.sequence.length} / ${plan.total_length} 项。</p>`);
  }catch(e){$('#path-content').innerHTML=`<div class="empty-state">${esc(e.message)}</div>`;}
}
function populateAbout(){
  const c=manifest.counts,subjectCount=new Set(manifest.scopes.map(s=>s.subject)).size;$('#sidebar-stat').textContent=`${num(c.knowledge_points)} concepts · ${subjectCount} subjects`;
  $('#header-stat').textContent=`${num(c.knowledge_points)} 知识点 · ${subjectCount} 学科`;
  $('#landscape-description').textContent=`当前公开数据覆盖 ${subjectCount} 个学科、${manifest.scopes.length} 个学科与学段分区。各分区按实际收录范围提供知识点、讲解、习题与关联资源。`;
  $('#publication-note').hidden=manifest.publication_status!=='public-preview';
  $('#hero-stats').innerHTML=[[c.knowledge_points,'CONCEPTS'],[new Set(manifest.scopes.map(s=>s.subject)).size,'SUBJECTS'],[new Set(manifest.scopes.map(s=>s.stage)).size,'LEARNING STAGES']].map(([value,label])=>`<div><strong>${num(value)}</strong><span>${label}</span></div>`).join('');
  renderHero($('#hero-network'),model);
  $('#about-stats').innerHTML=[[c.knowledge_points,'Concepts / 知识点'],[c.topic_nodes,'Topics / 主题'],[c.prerequisite_edges,'Prerequisites / 先修'],[c.keypoints,'KeyPoints / 讲解'],[c.exercises,'Exercises / 习题'],[c.textbooks,'Volumes / 教材册次']].map(([value,label])=>`<div><strong>${num(value)}</strong><span>${label}</span></div>`).join('');
  for(const id of ['#download-about','#download-card','#download-top']){$(id).href=download.file;$(id).setAttribute('download','');}
  $('#download-description').textContent=`JSONL + manifest · ${(download.bytes/1048576).toFixed(1)} MiB · tar.gz`;
  $('#checksum-link').href=download.file+'.sha256';
}
async function loadHeroResources(){
  if(heroLoaded)return;
  try{const data=await resources(model.byKey.get(manifest.defaultKey));renderHero($('#hero-network'),model,data);heroLoaded=true;}catch{}
}
function bind(){
  document.addEventListener('change',event=>{const selector=event.target.closest?.('[data-catalog-book]');if(!selector)return;selectedCatalogs.set(selector.dataset.catalogBook,selector.value);renderTextbookView();if(state.tab==='textbooks')renderDetail();});
  document.addEventListener('error',event=>{if(event.target instanceof HTMLImageElement&&event.target.classList.contains('textbook-cover')){event.target.hidden=true;event.target.closest('.cover-wrap')?.classList.add('cover-unavailable');}},true);
  let searchTimer;$('#search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{state.resultLimit=60;if(state.browse==='tree')setBrowse('results');else renderResults();},120);});
  for(const select of ['#subject','#stage'])$(select).onchange=()=>{state.resultLimit=60;renderResults();};
  $('#browse-results').onclick=()=>setBrowse('results');$('#browse-tree').onclick=()=>setBrowse('tree');
  function setBrowse(mode){state.browse=mode;for(const b of $$('.sidebar-tabs button')){const active=b.id===`browse-${mode}`;b.classList.toggle('active',active);b.setAttribute('aria-selected',active);}renderResults();}
  $('#depth').onchange=()=>{state.depth=Number($('#depth').value);renderCenter();};
  for(const b of $$('[data-direction]'))b.onclick=()=>{state.direction=b.dataset.direction;for(const x of $$('[data-direction]')){const active=x===b;x.classList.toggle('active',active);x.setAttribute('aria-pressed',active);}renderCenter();};
  $('#view-network').onclick=()=>setView('network');$('#view-textbooks').onclick=()=>setView('textbooks');
  for(const b of $$('#detail-tabs button'))b.onclick=()=>{state.tab=b.dataset.tab;renderDetail();};
  document.addEventListener('click',e=>{
    const catalogToggle=e.target.closest('[data-catalog-toggle]');if(catalogToggle){const key=catalogToggle.dataset.catalogToggle;if(expandedCatalogs.has(key))expandedCatalogs.delete(key);else expandedCatalogs.add(key);renderTextbookView();return;}
    const heroLink=e.target.closest('[data-hero-tab]');if(heroLink){e.preventDefault();state.tab=heroLink.dataset.heroTab;const same=state.key===heroLink.dataset.key;navigate(heroLink.dataset.key);if(same)renderDetail();return;}
    const link=e.target.closest('[data-key]');if(link){if($('#path-dialog').open)$('#path-dialog').close();navigate(link.dataset.key);return;}
    const know=e.target.closest('[data-known]');if(know){toggleKnown(know.dataset.known);return;}
    const book=e.target.closest('[data-book]');if(book){setView('textbooks');const row=$$('[data-volume]').find(el=>el.dataset.volume===book.dataset.book);row?.scrollIntoView({behavior:'smooth',block:'nearest'});}
  });
  $('#zoom-in').onclick=()=>network.scale(1.2);$('#zoom-out').onclick=()=>network.scale(1/1.2);$('#zoom-fit').onclick=()=>network.fit();
  $('#open-path').onclick=()=>{renderPath();$('#path-dialog').showModal();};$('#close-path').onclick=()=>$('#path-dialog').close();
  $('#clear-known').onclick=()=>{known.clear();saveKnown();renderHeading();renderPath();};
  $('#path-dialog').addEventListener('click',e=>{if(e.target===$('#path-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
  $('#copy-link').onclick=async()=>{const url=new URL(location.href);url.hash=`/concept/${encodeURIComponent(state.key)}`;try{await navigator.clipboard.writeText(url.href);toast('知识点链接已复制');}catch{toast('请复制地址栏中的知识点链接');location.hash=url.hash;}};
  $('#export-node').onclick=()=>{
    if(!currentResources){toast('关联资源仍在加载，请稍后重试');return;}
    const data={release:manifest.version,concept:model.byKey.get(state.key),resources:entry(),relations:model.edges.filter(e=>model.nodes[e.from].key===state.key||model.nodes[e.to].key===state.key).map(e=>({...e,from:model.nodes[e.from].key,to:model.nodes[e.to].key}))};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=`edugraph-${model.byKey.get(state.key).name}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)&&!$('#path-dialog').open){e.preventDefault();$('#search').focus();}});
  window.addEventListener('hashchange',()=>route());
  let resizeTimer;new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(state.view==='network')renderCenter();},150);}).observe($('#network-stage'));
}
try{
  const[data,index,meta,dl]=await Promise.all([fetchJson('data/graph.json'),fetchJson('data/search.json'),fetchJson('data/manifest.json'),fetchJson('data/download.json')]);
  $('#loading-text').textContent='正在准备知识网络…';model=createModel(data,index);manifest=meta;download=dl;
  known=new Set([...known].filter(k=>model.byKey.has(k)&&model.byKey.get(k).node_kind!=='topic'));
  const availableSubjects=new Set(manifest.scopes.map(s=>s.subject));
  for(const [key,label]of Object.entries(SUBJECTS))if(availableSubjects.has(key))$('#subject').insertAdjacentHTML('beforeend',`<option value="${key}">${label}</option>`);
  populateAbout();bind();$('#loading').hidden=true;await route();
}catch(error){$('#loading').innerHTML=`<h1>暂时无法打开 EduGraph</h1><p>${esc(error.message)}</p><p style="margin-top:12px">请通过本地预览服务或 GitHub Pages 访问，而非直接双击 HTML 文件。</p><button class="button secondary" style="margin-top:20px" onclick="location.reload()">重试</button>`;console.error(error);}
