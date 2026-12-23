import {createModel,attachSearchIndex,findNodes,neighborhood,degree,pathEvidence,orderChapters,standardLabel,SUBJECTS,STAGES} from './model.mjs';
import {NetworkView} from './network.mjs';
import {resolveCover,renderBookFallback,chapterCoverMeta,renderChapterCover} from './covers.mjs';
import {renderHero} from './hero.mjs';
import {renderRichText} from './math.mjs';
import {hydrateCatalog,groupTextbooks,catalogForGroup,catalogOutline,publisherLabel,volumeLabel,sourceUrl} from './textbook-views.mjs';
import {createOverviewController} from './overview.mjs';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>Number(n??0).toLocaleString('en-US');
const reducedMotion=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
const yearLabel=book=>book?.edition?`${book.edition} 年版`:'';
const state={key:null,history:[],tab:'keypoints',view:'network',browse:'results',direction:'both',depth:3,resultLimit:60,request:0,trayOpen:false,focusMode:false};
let model,manifest,download,currentResources=null,standardsPromise=null,searchIndexPromise=null,overview=null;
let coverCatalog=null,coverPromise=null;
let catalogLabels=null,catalogLabelsPromise=null;
let heroLoaded=false;
const resourceCache=new Map();
const selectedCatalogs=new Map();
const network=new NetworkView($('#network'),key=>navigate(key),$('#graph-tooltip'));
function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').hidden=true,2400);}
async function fetchJson(url){const r=await fetch(new URL(url,import.meta.url));if(!r.ok)throw new Error(`无法读取 ${url} (${r.status})`);return r.json();}
function resourceScope(n){return`${n.subject}/${n.stage}`;}
async function resourcesByScope(subject,stage){const scope=`${subject}/${stage}`;if(!resourceCache.has(scope))resourceCache.set(scope,fetchJson(`data/resources/${scope}.json`).then(hydrateCatalog).catch(e=>{resourceCache.delete(scope);throw e;}));return resourceCache.get(scope);}
async function resources(n){return resourcesByScope(n.subject,n.stage);}
function entry(n=model.byKey.get(state.key)){return currentResources?.concepts[n?.id]??{keypoints:[],exercises:[],standards:[],teaches:[]};}
function nodeLink(key,name,cls=''){return`<button class="${cls}" data-key="${esc(key)}">${esc(name)}</button>`;}
function setTray(open){
  state.trayOpen=Boolean(open);
  $('#search-tray').hidden=!state.trayOpen;
  $('.search-panel')?.classList.toggle('tray-open',state.trayOpen);
  const toggle=$('#toggle-tray');
  if(toggle){toggle.setAttribute('aria-expanded',String(state.trayOpen));toggle.textContent=state.trayOpen?'收起 ▴':'目录 ▾';}
}
function setFocusMode(on){
  state.focusMode=Boolean(on)&&window.innerWidth>950;
  $('#explorer').classList.toggle('focus-mode',state.focusMode);
  $('#atlas-shell')?.classList.toggle('spine-collapsed',state.focusMode);
  const btn=$('#toggle-focus');
  if(btn){btn.setAttribute('aria-pressed',String(state.focusMode));btn.classList.toggle('active',state.focusMode);btn.textContent=state.focusMode?'显示详情':'专注';}
  if(state.view==='network')requestAnimationFrame(()=>renderCenter());
}
function ensureSearchIndex(){
  if(model?.index)return Promise.resolve(model.index);
  if(!searchIndexPromise){
    searchIndexPromise=fetchJson('data/search.json').then(indexData=>{
      const idx=attachSearchIndex(model,indexData);
      if($('#search')?.value.trim()&&state.trayOpen)renderResults();
      return idx;
    }).catch(err=>{searchIndexPromise=null;console.warn('检索索引加载失败',err);return null;});
  }
  return searchIndexPromise;
}
function scheduleSearchPreload(){
  const load=()=>{ensureSearchIndex();};
  if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(load,{timeout:2500});
  else setTimeout(load,1500);
}
function loadCovers(){
  if(!coverPromise)coverPromise=fetchJson('assets/covers/catalog.json').then(data=>{
    coverCatalog=data;
    const detailScroll=$('#detail-content')?.scrollTop??0;
    if(state.tab==='textbooks'&&!$('#explorer').hidden)renderDetail().then(()=>{if($('#detail-content'))$('#detail-content').scrollTop=detailScroll;});
    if(state.view==='textbooks'&&!$('#explorer').hidden){
      const stageScroll=$('#textbook-stage')?.scrollTop??0;
      renderTextbookView();
      if($('#textbook-stage'))$('#textbook-stage').scrollTop=stageScroll;
    }
    return data;
  }).catch(()=>null);
  return coverPromise;
}
function loadCatalogLabels(){
  if(!catalogLabelsPromise)catalogLabelsPromise=fetchJson('assets/catalog-labels.json').then(data=>{
    if(data.schema!==1||!data.chapters)throw new Error('Invalid catalog labels');
    catalogLabels=data;return data;
  }).catch(()=>{catalogLabels={schema:1,chapters:{}};return catalogLabels;});
  return catalogLabelsPromise;
}
function decorateCatalog(selected){
  return {...selected,chapters:selected.chapters.map(c=>{
    const label=catalogLabels?.chapters[c.chapter_id];
    return label?{...c,display_title:label.title,display_number:label.number}:c;
  })};
}
function selectedCatalog(group){
  const chosen=selectedCatalogs.get(group.book.textbook_id);
  let selected=catalogForGroup(currentResources,group,chosen);
  const hasTitle=c=>Boolean(catalogLabels?.chapters[c.chapter_id]?.title||c.title||c.display_title);
  if(!chosen&&!selected.source&&!selected.chapters.some(c=>c.textbook_id===selected.book.textbook_id&&hasTitle(c))){
    const named=group.sourceMappings.find(m=>hasTitle(m.chapter));
    if(named)selected=catalogForGroup(currentResources,group,named.source.source_id);
  }
  return decorateCatalog(selected);
}
function catalogForDetail(group,conceptId){
  const primary=selectedCatalog(group);
  const hasConcept=sel=>sel.chapters.some(c=>c.textbook_id===sel.book.textbook_id&&(sel.chapterConcepts[c.chapter_id]??[]).some(x=>x.id===conceptId));
  if(hasConcept(primary))return primary;
  if(group.mappings?.length){
    const canon=decorateCatalog(catalogForGroup(currentResources,group,'canonical'));
    if(hasConcept(canon))return canon;
  }
  for(const m of group.sourceMappings??[]){
    const alt=decorateCatalog(catalogForGroup(currentResources,group,m.source.source_id));
    if(hasConcept(alt))return alt;
  }
  return primary;
}
function chapterTitleText(ch,meta){
  if(ch?.display_title){
    const title=ch.display_title.trim(),number=ch.display_number?.trim()??'';
    return !number||title.replace(/\s+/g,'').startsWith(number.replace(/\s+/g,''))?title:`${number} ${title}`;
  }
  return meta?`第 ${meta.orderText} ${meta.unitLabel}`:(ch?`第 ${(ch.orderPath??[ch.order]).join('.')} 单元`:'');
}
function bookCover(book,size='detail'){
  const cover=resolveCover(book,coverCatalog),pub=publisherLabel(book),subj=SUBJECTS[book.subject]??book.subject,vol=volumeLabel(book);
  const label=`${pub} · ${subj} · ${vol}`;
  const dims=size==='shelf'?{w:86,h:118}:{w:58,h:80};
  const fallback=renderBookFallback(book,subj,vol,pub);
  if(!cover)return`<span class="cover-wrap ${size}"><span class="cover-link" role="img" aria-label="${esc(label)}">${fallback}</span></span>`;
  const title=`${label}（点击查看教材封面来源）`;
  return`<span class="cover-wrap ${size}"><a class="cover-link" href="${esc(cover.source)}" target="_blank" rel="noopener noreferrer" title="${esc(title)}">${fallback}<img class="textbook-cover" src="${esc(cover.asset)}" alt="${esc(label)}封面" width="${dims.w}" height="${dims.h}" loading="lazy" decoding="async"></a></span>`;
}
function navigate(key,options={}){
  const opts=options??{};
  if(!model.byKey.has(key)){toast('未找到这个知识点');return;}
  if(state.key&&state.key!==key&&!opts.fromHistory){
    if(state.history[state.history.length-1]!==state.key)state.history.push(state.key);
    if(state.history.length>24)state.history.shift();
  }
  setTray(false);
  location.hash=`/concept/${encodeURIComponent(key)}`;
  if(state.key===key){setActivePage('explorer');overview?.syncConcept(key);document.title=`${model.byKey.get(key).name} · EduGraph Explorer`;requestAnimationFrame(renderCenter);}
}
function pathFromHash(){const match=location.hash.match(/^#\/concept\/(.+)$/);if(!match)return null;try{return decodeURIComponent(match[1]);}catch{return null;}}
function topicFromHash(){const match=location.hash.match(/^#\/topic\/(.+)$/);if(!match)return null;try{return decodeURIComponent(match[1]);}catch{return null;}}
function subjectFromHash(){const match=location.hash.match(/^#\/subject\/([a-z-]+)(?:\/([a-z]+))?(?:\/(books))?$/);return match?{subject:match[1],stage:match[2]||'',view:match[3]||''}:null;}
function setActivePage(mode){
  const inAtlas=mode==='stage'||mode==='explorer';
  $('#atlas-shell').hidden=!inAtlas;
  $('#atlas-stage').hidden=mode!=='stage';
  $('#explorer').hidden=mode!=='explorer';
  $('#about').hidden=mode!=='about';
  $('#nav-explore')?.classList.toggle('active',inAtlas);
  $('#nav-about')?.classList.toggle('active',mode==='about');
}
async function route(){
  const h=location.hash||'';
  if(h==='#/about'){
    setActivePage('about');
    document.title='EduGraph — 关于数据集';
    loadHeroResources();
    return;
  }
  const topicKey=topicFromHash();
  if(topicKey){
    setActivePage('stage');
    const node=model.byKey.get(topicKey);
    if(node){
      document.title=`${node.name} · ${SUBJECTS[node.subject]??''} · EduGraph`;
      overview.renderTopicView(topicKey);
      return;
    }
    toast('未找到该主题，已返回全学科知识全景。');
    overview.renderMacro();
    return;
  }
  const subjMatch=subjectFromHash();
  if(subjMatch){
    setActivePage('stage');
    if(subjMatch.stage){
      document.title=`${SUBJECTS[subjMatch.subject]??subjMatch.subject} · ${STAGES[subjMatch.stage]??''}${subjMatch.view==='books'?' · 多版本教材':''} · EduGraph`;
      overview.renderStageView(subjMatch.subject,subjMatch.stage,subjMatch.view||'treemap');
    }else{
      document.title=`${SUBJECTS[subjMatch.subject]??subjMatch.subject} · EduGraph 学科全景`;
      overview.renderSubject(subjMatch.subject);
    }
    return;
  }
  if(!h||h==='#'||h==='#/'||h==='#/overview'){
    setActivePage('stage');
    document.title='EduGraph — 全学科知识全景';
    overview.renderMacro();
    return;
  }
  setActivePage('explorer');
  const requested=pathFromHash();
  if(requested&&!model.byKey.has(requested))toast('这个链接中的知识点不存在，已返回默认知识点。');
  const key=model.byKey.has(requested)?requested:(state.key??manifest.defaultKey);
  if(state.key!==key||!currentResources)await select(key);
  else{overview?.syncConcept(key);document.title=`${model.byKey.get(key).name} · EduGraph Explorer`;requestAnimationFrame(renderCenter);}
}
async function select(key){
  state.key=key;currentResources=null;const token=++state.request;
  const node=model.byKey.get(key);document.title=`${node.name} · EduGraph Explorer`;
  overview?.syncConcept(key);
  $('#graph-title').textContent=node.name;renderBackChip();renderHeading();if(state.trayOpen&&$('.search-panel')?.offsetParent!==null)renderResults();renderCenter();
  $('#detail-content').innerHTML='<div class="loading-inline">正在加载内容…</div>';
  try{const loaded=await resources(node);if(token!==state.request)return;currentResources=loaded;renderHeading();renderTabCounts();await renderDetail();if(state.view==='textbooks')renderTextbookView();}
  catch(e){if(token!==state.request)return;$('#detail-content').innerHTML=`<div class="empty-state"><strong>内容暂时无法加载</strong>${esc(e.message)}<br><button id="retry-resource" class="retry-button">重新加载</button></div>`;$('#retry-resource').onclick=()=>select(key);}
}
function renderBackChip(){
  const btn=$('#back-concept');if(!btn)return;
  while(state.history.length&&state.history[state.history.length-1]===state.key)state.history.pop();
  const prevKey=state.history[state.history.length-1];
  const prev=prevKey?model.byKey.get(prevKey):null;
  if(!prev){btn.hidden=true;return;}
  btn.hidden=false;btn.textContent=`← 返回「${prev.name}」`;btn.dataset.backKey=prev.key;
}
function renderHeading(){
  const n=model.byKey.get(state.key);if(!n)return;
  const pre=model.graph.prerequisites.get(n.key)?.length??0,post=model.graph.successors.get(n.key)?.length??0;
  const breadcrumbs=[];let k=model.graph.parent.get(n.key);while(k&&breadcrumbs.length<8){const p=model.byKey.get(k);if(!p)break;breadcrumbs.unshift(nodeLink(k,p.name));k=model.graph.parent.get(k);}
  const books=currentResources?booksForConcept().length:'—';
  const metaParts=[n.node_kind==='topic'?'主题':null,SUBJECTS[n.subject],STAGES[n.stage],n.grade_band?`${n.grade_band} 年级`:null].filter(Boolean);
  $('#detail-heading').innerHTML=`<div class="meta-top"><span class="small-tag">${esc(metaParts.join(' · '))}</span></div><h2>${esc(n.name)}</h2><div class="breadcrumb">${breadcrumbs.join(' <span>›</span> ')||esc(SUBJECTS[n.subject])}</div><div class="node-counts"><button type="button" class="count-link" data-jump-dir="prerequisites" title="查看前置知识"><strong>${num(pre)}</strong><span>前置</span></button><button type="button" class="count-link" data-jump-dir="successors" title="查看后继知识"><strong>${num(post)}</strong><span>后继</span></button><button type="button" class="count-link" data-jump-tab="textbooks" title="查看关联教材"><strong>${books==='—'?books:num(books)}</strong><span>教材</span></button></div>`;
  const crumb=$('#scope-crumb');
  if(crumb)crumb.innerHTML=`<a href="#/overview" class="sc-link">全景</a><span>›</span><a href="#/subject/${encodeURIComponent(n.subject)}/${encodeURIComponent(n.stage)}" class="sc-link">${esc(SUBJECTS[n.subject]??n.subject)} · ${esc(STAGES[n.stage]??n.stage)}</a>`;
  $('#open-path').disabled=n.node_kind==='topic';
  renderPathPreview(n);
}
function renderPathPreview(node){
  const footer=$('#graph-footer');
  if(!footer)return;
  if(node.node_kind==='topic'){footer.hidden=true;return;}
  const chain=[node],seen=new Set([node.key]);
  while(chain.length<3){
    const edge=(model.graph.prerequisites.get(chain[0].key)??[]).find(e=>!seen.has(e.to));
    const previous=edge&&model.byKey.get(edge.to);if(!previous)break;
    chain.unshift(previous);seen.add(previous.key);
  }
  if(chain.length<=1){
    footer.hidden=true;
    $('#path-preview').innerHTML='';
    return;
  }
  footer.hidden=false;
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
  $('#result-count').textContent=`${num(results.length)} 项`;
  let list=results;
  if(!query.trim()){
    const focus=model.byKey.get(state.key),near=new Set(neighborhood(model,state.key,{depth:2,limit:200}).nodes.map(n=>n.key));
    const rank=n=>n.key===state.key?0:near.has(n.key)?1:n.subject===focus.subject&&n.stage===focus.stage?2:n.subject===focus.subject?3:4;
    list=[...results].sort((a,b)=>rank(a)-rank(b)||degree(model,b.key)-degree(model,a.key));
  }
  $('#result-list').innerHTML=list.slice(0,state.resultLimit).map(n=>`<button class="result-item ${n.key===state.key?'active':''}" data-key="${esc(n.key)}"><span class="result-arrow">${n.key===state.key?'↗':''}</span><h3>${esc(n.name)}</h3><div class="result-path">${esc((n.level_path??[]).slice(0,-1).join(' › '))}</div><div class="result-meta"><span class="mini-pill">${esc(SUBJECTS[n.subject])}</span><span class="mini-pill">${esc(STAGES[n.stage])}</span>${n.node_kind==='topic'?'<span class="mini-pill">主题</span>':''}<span class="connection-count">${degree(model,n.key)} 关联</span></div></button>`).join('')+(results.length>state.resultLimit?`<button id="more-results" class="show-more">显示更多（${state.resultLimit} / ${num(results.length)}）</button>`:'');
  if(!list.length)$('#result-list').innerHTML='<div class="empty-state"><strong>没有匹配结果</strong>试试更短的关键词，或切换学科和学段。<br><button id="clear-filters" class="retry-button">清除筛选</button></div>';
  if($('#more-results'))$('#more-results').onclick=()=>{state.resultLimit+=60;renderResults();};
  if($('#clear-filters'))$('#clear-filters').onclick=()=>{$('#search').value='';$('#subject').value='';$('#stage').value='';state.resultLimit=60;renderResults();};
}
function renderTree(){
  const subject=$('#subject').value||model.byKey.get(state.key).subject,stage=$('#stage').value||model.byKey.get(state.key).stage;
  const scope=model.nodes.filter(n=>n.subject===subject&&n.stage===stage);const ids=new Set(scope.map(n=>n.key));
  const roots=scope.filter(n=>!ids.has(model.graph.parent.get(n.key)));
  const ancestors=new Set([state.key]);let parent=model.graph.parent.get(state.key);while(parent){ancestors.add(parent);parent=model.graph.parent.get(parent);}
  const tree=(n,visited=new Set())=>{if(visited.has(n.key))return'';const seen=new Set([...visited,n.key]);const children=(model.graph.children.get(n.key)??[]).filter(k=>ids.has(k)).map(k=>model.byKey.get(k));if(!children.length)return nodeLink(n.key,n.name,`tree-leaf ${n.key===state.key?'active':''}`);return`<details class="tree-node" ${ancestors.has(n.key)?'open':''}><summary>${esc(n.name)} <small>(${children.length})</small></summary><div class="tree-children">${nodeLink(n.key,'查看主题关系 ↗','tree-explore')}${children.map(c=>tree(c,seen)).join('')}</div></details>`;};
  $('#result-count').textContent=`${num(scope.length)} 项`;$('#result-list').innerHTML=`<p class="query-note">${esc(SUBJECTS[subject])} · ${esc(STAGES[stage])} · 主题层级</p>${roots.map(n=>tree(n)).join('')}`;
}
function renderFlowCue(node,data){
  const cue=$('#graph-flow-cue');if(!cue||!node)return;
  const truePre=(model.graph.prerequisites.get(node.key)??[]).map(e=>model.byKey.get(e.to)).filter(Boolean);
  const truePost=(model.graph.successors.get(node.key)??[]).map(e=>model.byKey.get(e.to)).filter(Boolean);
  const parts=[];
  if(truePre.length)parts.push(`先学 ${truePre.slice(0,2).map(n=>n.name).join('、')}`);
  parts.push(node.name);
  if(truePost.length)parts.push(`后续 ${truePost.slice(0,2).map(n=>n.name).join('、')}`);
  cue.textContent=parts.join(' → ');
}
function renderCenter(){
  if(!model||$('#explorer').hidden)return;
  const graph=state.view==='network';
  $('.graph-panel').classList.toggle('is-textbooks',!graph);
  $('#network-stage').hidden=!graph;$('#textbook-stage').hidden=graph;$('#graph-controls').hidden=!graph;$('#depth-control').hidden=!graph;$('#graph-status').hidden=!graph;
  if(!graph){renderTextbookView();return;}
  const width=$('#network-stage').clientWidth;
  const data=neighborhood(model,state.key,{depth:state.depth,direction:state.direction,limit:width<450?8:width<800?10:14});
  renderFlowCue(model.byKey.get(state.key),data);
  requestAnimationFrame(()=>{if(state.view==='network'&&!$('#explorer').hidden){network.render(data);$('#graph-status').textContent=data.truncated?`${data.nodes.length} / ${data.total} 节点`:`${data.nodes.length} 节点`;}});
}
function setView(view){
  state.view=view;
  for(const b of $$('.view-switch button')){const active=b.id===`view-${view}`;b.classList.toggle('active',active);b.setAttribute('aria-selected',active);}
  renderCenter();
  if(state.tab==='textbooks')renderDetail();
}
function orderedChapterMap(chapters,bookId){
  return new Map(orderChapters(chapters??[],bookId).map(c=>[c.chapter_id,c]));
}
async function renderDetail(){
  const n=model.byKey.get(state.key),r=entry(),token=state.request;
  const requirement=n.stage==='university'?'教学大纲':'课标';
  for(const b of $$('#detail-tabs button')){const active=b.dataset.tab===state.tab;b.classList.toggle('active',active);b.setAttribute('aria-selected',active);}
  if(!currentResources)return;
  let html='';
  if(n.node_kind==='topic'){
    const kids=(model.graph.children.get(n.key)??[]).map(k=>model.byKey.get(k));
    html=`<div class="section-mini">包含知识点 · ${kids.length}</div>${kids.map(c=>nodeLink(c.key,c.name,'related-link')).join('')}`;
  }else if(state.tab==='keypoints'){
    const kind={definition:'定义',property:'性质',formula:'公式',method:'方法',pitfall:'易错点',example:'示例'};
    html=r.keypoints.map(k=>`<article class="resource-card"><div class="card-label"><i></i>${esc(kind[k.kind]??k.kind)}</div><h3>${renderRichText(k.title)}</h3><p>${renderRichText(k.body)}</p></article>`).join('');
    if(!r.keypoints.length)html=`<div class="empty-state"><strong>暂无独立讲解</strong>可查看所属主题${r.standards.length?'或'+requirement+'要求':''}。${r.standards.length?`<br><button class="text-button" data-open-standards>查看${requirement} →</button>`:''}</div>`;
    const direct=model.graph.successors.get(n.key)??[];
    if(direct.length)html+=`<div class="section-mini">继续学习 · ${direct.length}</div>${direct.map(e=>nodeLink(e.to,model.byKey.get(e.to)?.name??e.to,'related-link')).join('')}`;
  }else if(state.tab==='exercises'){
    const kinds={single_choice:'单选题',multi_choice:'多选题',fill_blank:'填空题',short_answer:'简答题',calculation:'计算题',proof:'证明题',open_ended:'开放题'};
    html=r.exercises.map((e,i)=>`<article class="resource-card"><div class="card-label"><i></i>例题 ${String(i+1).padStart(2,'0')} · ${esc(kinds[e.question_kind]??e.question_kind)}</div><h3>${renderRichText(e.stem)}</h3>${(e.choices??[]).map(c=>`<div class="exercise-choice">${typeof c==='string'?renderRichText(c):`${esc(c.label)}. ${renderRichText(c.text)}`}</div>`).join('')}<details class="exercise-solution"><summary>查看答案与解析</summary><p><strong>答案：</strong>${renderRichText(typeof e.answer==='object'?JSON.stringify(e.answer):e.answer)}</p><p>${renderRichText(e.explanation)}</p></details></article>`).join('')||'<div class="empty-state">暂无例题，可先查看讲解与关联知识。</div>';
  }else if(state.tab==='textbooks'){
    loadCovers();
    await loadCatalogLabels();if(token!==state.request||state.tab!=='textbooks')return;
    const books=booksForConcept();
    if(state.view==='textbooks'&&books.length){
      const byPub=new Map();
      for(const item of books){const pub=publisherLabel(item.book);if(!byPub.has(pub))byPub.set(pub,[]);byPub.get(pub).push(item);}
      for(const [pub,items]of byPub){
        html+=`<div class="locator-group"><div class="locator-pub">${esc(pub)}</div>`;
        html+=items.map(item=>{
          const selected=catalogForDetail(item,n.id),{book}=selected;
          const ordered=orderedChapterMap(selected.chapters,book.textbook_id);
          const hit=[...ordered.values()].find(c=>(selected.chapterConcepts[c.chapter_id]??[]).some(x=>x.id===n.id));
          const ch=hit??null;
          const unitStr=ch?chapterTitleText(ch):'';
          const sub=yearLabel(book);
          const srcAttr=selected.source?.source_id?`data-source-id="${esc(selected.source.source_id)}"`:'data-source-id="canonical"';
          return`<button class="shelf-locator-row" data-book="${esc(item.book.textbook_id)}" ${ch?`data-chapter="${esc(ch.chapter_id)}"`:''} ${srcAttr}><span><strong>${esc(volumeLabel(book))}</strong>${sub?`<small>${esc(sub)}</small>`:''}</span><span class="book-position-arrow">${esc(unitStr?`${unitStr} →`:'查看 →')}</span></button>`;
        }).join('');
        html+='</div>';
      }
    }else{
      html+=books.map(item=>{
        const selected=catalogForDetail(item,n.id),{book}=selected;
        const ordered=orderedChapterMap(selected.chapters,book.textbook_id);
        const hits=[...ordered.values()].filter(c=>(selected.chapterConcepts[c.chapter_id]??[]).some(x=>x.id===n.id));
        const srcId=selected.source?.source_id??'canonical';
        const chapterRows=hits.slice(0,4).map(ch=>{
          const raw=selected.chapterConcepts[ch.chapter_id]??[];
          const curHit=raw.find(x=>x.id===n.id);
          const concepts=raw.map(x=>{const node=model.nodes[x.id];return node?{...x,key:node.key,name:node.name}:null;}).filter(Boolean);
          const meta=chapterCoverMeta(ch,book,concepts,{currentKey:state.key,isCurrent:true,roleLabel:roleName(curHit?.role),subjectLabel:SUBJECTS[book.subject]??''});
          const details=[roleName(curHit?.role),meta.pageLabel,concepts.length>1?`${concepts.length} 个概念`:null].filter(Boolean).join(' · ');
          return`<button class="book-position chapter-mini-row" data-book="${esc(item.book.textbook_id)}" data-chapter="${esc(ch.chapter_id)}" data-source-id="${esc(srcId)}">${renderChapterCover(meta,{compact:true})}<span class="book-position-copy"><strong>${esc(chapterTitleText(ch,meta))}</strong>${details?`<small>${esc(details)}</small>`:''}</span><span class="book-position-arrow" aria-hidden="true">→</span></button>`;
        }).join('');
        const subMeta=[yearLabel(book),SUBJECTS[book.subject]].filter(Boolean).join(' · ');
        return`<article class="resource-card textbook-mini"><div class="book-overview">${bookCover(book,'detail')}<div class="book-meta"><h3 class="publisher-name">${esc(publisherLabel(book))}</h3><p>${esc(volumeLabel(book))}</p>${subMeta?`<p class="book-edition">${esc(subMeta)}</p>`:''}</div></div>${chapterRows}<button class="button quiet compact" data-book="${esc(item.book.textbook_id)}" data-source-id="${esc(srcId)}">查看教材编排 →</button></article>`;
      }).join('');
    }
    if(!books.length)html+='<div class="empty-state">暂无对应教材，可从其他知识点查看教材编排。</div>';
  }else if(state.tab==='standards'){
    $('#detail-content').innerHTML=`<div class="loading-inline">正在读取${requirement}…</div>`;
    try{if(!standardsPromise)standardsPromise=fetchJson('data/standards.json').then(rows=>new Map(rows.map(s=>[s.id,s]))).catch(e=>{standardsPromise=null;throw e;});const all=await standardsPromise;if(token!==state.request||state.tab!=='standards')return;
      html=r.standards.map(link=>{const s=all.get(link.from);if(!s)return'';const metaParts=[s.education_phase||'',s.school_stage||STAGES[s.applicable_stage]||'',s.grade_band?`${s.grade_band} 年级`:''].filter(Boolean).join(' · ');return`<article class="resource-card standard-card"><div class="card-label">${esc(standardLabel(s,n.stage))}</div>${metaParts?`<div class="standard-meta">${esc(metaParts)}</div>`:''}<p>${renderRichText(s.text)}</p></article>`;}).join('')||`<div class="empty-state">暂无独立${requirement}条目，可查看所属主题与知识关系。</div>`;
    }catch(e){html=`<div class="empty-state">${esc(e.message)}<br><button id="retry-standard" class="retry-button">重试</button></div>`;}
  }
  if(token!==state.request)return;$('#detail-content').innerHTML=html;$('#detail-content').scrollTop=0;
  const openStandards=$('[data-open-standards]');if(openStandards)openStandards.onclick=()=>{state.tab='standards';renderDetail();};
  if($('#retry-standard'))$('#retry-standard').onclick=renderDetail;
}
function roleName(role){return({primary:'主讲',review:'复习',mentioned:'提及'})[role]??'';}
function booksForConcept(){
  return groupTextbooks(currentResources,entry());
}
function catalogSelector(group,selected){
  const hasCanon=!(group.sourceOnly||group.canonicalAvailable===false);
  const totalOpts=(hasCanon?1:0)+group.sources.length;
  if(totalOpts<=1)return'';
  const active=selected.source?.source_id??'canonical';
  return`<label class="catalog-selector">目录<select data-catalog-book="${esc(group.book.textbook_id)}" aria-label="${esc(publisherLabel(group.book)+' '+volumeLabel(group.book))}的目录">${hasCanon?`<option value="canonical" ${active==='canonical'?'selected':''}>标准目录</option>`:''}${group.sources.map((s,i)=>`<option value="${esc(s.source_id)}" ${active===s.source_id?'selected':''}>参考目录${group.sources.length>1?` ${i+1}`:''}${s.textbook.edition?` · ${esc(s.textbook.edition)} 年版`:''}</option>`).join('')}</select></label>`;
}
function catalogTrack(selected){
  const chapters=orderChapters(selected.chapters,selected.book.textbook_id);
  if(!chapters.length)return{html:'<div class="catalog-empty">此册暂未收录章节目录，可切换其他目录查看。</div>',total:0,currentIdx:-1};
  const focusId=model.byKey.get(state.key)?.id;
  const outline=catalogOutline(selected,focusId);
  const outlineById=new Map(outline.nodes.map(x=>[x.chapter_id,x]));
  let currentIdx=-1;
  const cards=chapters.map((c,idx)=>{
    const outlined=outlineById.get(c.chapter_id);
    const raw=outlined?.concepts?.length?outlined.concepts:(selected.chapterConcepts[c.chapter_id]??[]);
    const concepts=raw.map(x=>{const n=model.nodes[x.id];return n?{...x,key:n.key,name:n.name}:null;}).filter(Boolean);
    const meta=chapterCoverMeta(c,selected.book,concepts,{currentKey:state.key,isCurrent:Boolean(outlined?.directCurrent||outlined?.containsCurrent),subjectLabel:SUBJECTS[selected.book.subject]??''});
    if(meta.isCurrent&&currentIdx===-1)currentIdx=idx;
    const ordered=concepts.slice().sort((a,b)=>(a.key===state.key?-1:b.key===state.key?1:0));
    const head=ordered.slice(0,2),rest=ordered.slice(2);
    const renderBtn=x=>`<button data-key="${esc(x.key)}" class="${x.key===state.key?'current':''}" title="${esc(x.name)}${roleName(x.role)?' · '+esc(roleName(x.role)):''}">${x.key===state.key?'<i class="concept-dot" aria-hidden="true"></i>':''}<span>${esc(x.name)}${x.role==='review'?' · 复习':''}</span></button>`;
    const restHtml=rest.length?`<details class="chapter-more"><summary>其余 ${rest.length} 个概念</summary>${rest.map(renderBtn).join('')}</details>`:'';
    return`<div class="chapter-stop ${meta.isCurrent?'current':''}" data-chapter="${esc(c.chapter_id)}" data-idx="${idx}">${renderChapterCover(meta)}<div class="chapter-stop-body">${head.length?head.map(renderBtn).join('')+restHtml:'<span class="no-mapping">暂无关联知识点</span>'}</div></div>`;
  }).join('');
  return{html:`<div class="catalog-track-wrap"><div class="catalog-track">${cards}</div></div>`,total:chapters.length,currentIdx};
}
function renderVolumeRowHtml(item){
  const selected=selectedCatalog(item),{book}=selected,url=sourceUrl(selected.source);
  const track=catalogTrack(selected);
  const year=yearLabel(selected.book);
  const sourceLink=selected.source&&url?`<a class="source-inline-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">原书参考 ↗</a>`:'';
  const navHtml=track.total>1?`<div class="shelf-pager"><span class="shelf-range">${track.currentIdx>=0?`第 ${track.currentIdx+1} / ${track.total} 单元`:`${track.total} 个单元`}</span>${track.currentIdx>=0?`<button type="button" class="pager-btn" data-shelf-home>定位当前</button>`:''}<button type="button" class="pager-btn icon" data-shelf-step="-1" aria-label="上一组章节">‹</button><button type="button" class="pager-btn icon" data-shelf-step="1" aria-label="下一组章节">›</button></div>`:'';
  const toolbar=catalogSelector(item,selected)||navHtml||sourceLink?`<div class="shelf-bar">${catalogSelector(item,selected)}${sourceLink}${navHtml}</div>`:'';
  return`<div class="volume-aside">${bookCover(book,'shelf')}<div class="volume-heading"><strong>${esc(volumeLabel(book))}</strong>${year?`<small>${esc(year)}</small>`:''}</div></div><div class="volume-shelf">${toolbar}${track.html}</div>`;
}
function alignTrackToIndex(track,startIndex,smooth=false){
  const cards=[...track.querySelectorAll('.chapter-stop')];
  if(!cards.length)return;
  const maxLeft=Math.max(0,track.scrollWidth-track.clientWidth);
  let idx=Math.max(0,Math.min(startIndex,cards.length-1));
  while(idx>0&&cards[idx].offsetLeft-track.offsetLeft-2>maxLeft+2)idx--;
  const target=Math.max(0,cards[idx].offsetLeft-track.offsetLeft-2);
  track.scrollTo({left:target,behavior:smooth&&!reducedMotion()?'smooth':'auto'});
  updateShelfPager(track);
}
function revealWholeCard(track,targetIndex,smooth=false){
  const cards=[...track.querySelectorAll('.chapter-stop')];
  if(!cards.length)return;
  const cardStep=cards.length>1?(cards[1].offsetLeft-cards[0].offsetLeft):174;
  const visible=Math.max(1,Math.floor((track.clientWidth+12)/Math.max(cardStep,1)));
  const maxStart=Math.max(0,cards.length-visible);
  const desired=Math.max(0,Math.min(maxStart,targetIndex-(visible>=3?2:visible===2?1:0)));
  alignTrackToIndex(track,desired,smooth);
}
function updateShelfPager(track){
  const row=track.closest('.volume-row');if(!row)return;
  const prevBtn=row.querySelector('[data-shelf-step="-1"]'),nextBtn=row.querySelector('[data-shelf-step="1"]');
  const maxLeft=Math.max(0,track.scrollWidth-track.clientWidth);
  if(prevBtn)prevBtn.disabled=track.scrollLeft<=4;
  if(nextBtn)nextBtn.disabled=track.scrollLeft>=maxLeft-4;
  track.closest('.catalog-track-wrap')?.classList.toggle('has-more-right',track.scrollLeft<maxLeft-6);
  track.closest('.catalog-track-wrap')?.classList.toggle('has-more-left',track.scrollLeft>6);
}
function renderTextbookView(){
  if(!currentResources){$('#textbook-stage').innerHTML='<div class="loading-inline">正在加载教材编排…</div>';return;}
  if(!catalogLabels){$('#textbook-stage').innerHTML='<div class="loading-inline">正在读取教材目录…</div>';loadCatalogLabels().then(()=>{if(state.view==='textbooks')renderTextbookView();});return;}
  loadCovers();
  const books=booksForConcept(),publishers=new Map();for(const b of books){const label=publisherLabel(b.book);if(!publishers.has(label))publishers.set(label,[]);publishers.get(label).push(b);}
  let html='';
  if(publishers.size>1){
    html+='<nav class="publisher-bar" aria-label="按出版社跳转">';
    let idx=0;
    for(const [publisher,group]of publishers){
      html+=`<button type="button" class="pub-pill${idx===0?' active':''}" data-jump-pub="${esc(publisher)}">${esc(publisher)}<span>${group.length}</span></button>`;
      idx++;
    }
    html+='</nav>';
  }
  for(const [publisher,group]of publishers){
    html+=`<section class="publisher-group" data-publisher="${esc(publisher)}"><div class="publisher-header"><h3>${esc(publisher)}</h3><small>${group.length} 册</small></div>`;
    for(const item of group)html+=`<div class="volume-row" data-volume="${esc(item.book.textbook_id)}">${renderVolumeRowHtml(item)}</div>`;
    html+='</section>';
  }
  if(!books.length)html+='<div class="empty-state"><strong>暂无对应教材</strong>可从其他知识点探索教材编排。</div>';
  else html+='<footer class="shelf-foot"><details class="shelf-disclosure"><summary>封面与章节索引说明</summary><p>教材参考封面版权归相应出版社及权利人所有，<a href="assets/covers/NOTICE.txt" target="_blank" rel="noopener noreferrer">查看封面来源 ↗</a>。章节封面按教材单元顺位与关联知识点排布，供快速索引，非原书插图。</p></details></footer>';
  $('#textbook-stage').innerHTML=html;
  requestAnimationFrame(()=>{
    for(const track of $$('.catalog-track')){
      const current=track.querySelector('.chapter-stop.current');
      if(current)revealWholeCard(track,Number(current.dataset.idx??0),false);
      else updateShelfPager(track);
      track.addEventListener('scroll',()=>updateShelfPager(track),{passive:true});
    }
  });
}
function renderPath(){
  const n=model.byKey.get(state.key);if(!n||n.node_kind==='topic')return;
  $('#path-title').textContent=`学会「${n.name}」`;
  const evidence=pathEvidence(model,n.key);
  $('#path-description').textContent='按先修依赖排列的一条推荐学习顺序，点击任意步骤可直接跳转探索。';
  $('#path-footnote').textContent=evidence.hasPrerequisites?'按先修依赖排列的学习顺序；不同教材的具体编排可在「教材编排」中对比。':'暂无前置知识。';
  if(!evidence.hasPrerequisites){
    $('#path-content').innerHTML='<div class="empty-state"><strong>暂无前置知识</strong>可直接从当前知识点开始，或查看课标与教材编排。</div>';
    return;
  }
  try{const plan=model.graph.learningPath([n.key],[],{maxLength:500});
    $('#path-content').innerHTML=plan.sequence.map((step,i)=>{const node=model.byKey.get(step.key);const why=step.reason==='目标知识点'?'目标知识点':step.reason.replace(/(\S+) 的前置/,(_,key)=>`「${model.byKey.get(key)?.name??key}」的前置`);return`<div class="path-step"><span class="step-number">${i+1}</span><div>${nodeLink(node.key,node.name,'step-name')}<small>${esc(STAGES[node.stage])} · ${esc(why)}</small></div></div>`;}).join('');
    if(plan.total_length>plan.sequence.length)$('#path-content').insertAdjacentHTML('beforeend',`<p class="query-note">已显示 ${plan.sequence.length} / ${plan.total_length} 项。</p>`);
  }catch(e){$('#path-content').innerHTML=`<div class="empty-state">${esc(e.message)}</div>`;}
}
function populateAbout(){
  const c=manifest.counts,subjectCount=new Set(manifest.scopes.map(s=>s.subject)).size,stageCount=new Set(manifest.scopes.map(s=>s.stage)).size;
  const sv=manifest.sourceViews??{},vi=manifest.volumeIndex??{},ca=manifest.chapterAlignment??{},cs=manifest.coverStats??{};
  const ext=sv.externalSupplement??{},ext2022=ext.byStandardYear?.['2022']??0;
  const totalSources=sv.counts?.source_views??c.textbooks;
  $('#sidebar-stat').textContent=`${num(c.knowledge_points)} 个知识点 · ${subjectCount} 学科`;
  $('#header-stat').textContent=`${num(c.knowledge_points)} 知识点 · ${subjectCount} 学科`;
  $('#hero-stats').innerHTML=`<p class="hero-ledger">收录 <strong>${num(c.knowledge_points)}</strong> 个知识点 · <strong>${subjectCount}</strong> 个学科 · <strong>${stageCount}</strong> 个学段 · <strong>${num(totalSources)}</strong> 个多版本教材来源${ext.books?`（含国家平台 <strong>${num(ext.books)}</strong> 册新版）`:''}</p>`;
  renderHero($('#hero-network'),model);
  $('#about-stats').innerHTML=[[c.knowledge_points,'知识点'],[c.topic_nodes,'主题'],[c.prerequisite_edges,'先修关系'],[c.keypoints,'知识讲解'],[c.exercises,'精选例题'],[vi.groups??c.textbooks,'教材卷册组']].map(([value,label])=>`<div><strong>${num(value)}</strong><span>${label}</span></div>`).join('');
  const libEl=$('#about-library');
  if(libEl){
    const relSources=sv.releaseCounts?.source_views??0;
    const extBooks=ext.books??0;
    const extChapters=ext.chapters??0;
    const extIsbn=ext.withIsbn??0;
    const regBooks=sv.regionalSupplement?.books??0;
    const autoAligned=ca.automatic??0;
    const quickBooks=[
      ['#/subject/mathematics/primary/books','小学数学 · 人教/苏教 2024'],
      ['#/subject/mathematics/junior/books','初中数学 · 人教 2024'],
      ['#/subject/chinese/junior/books','初中语文 · 统编 2024'],
      ['#/subject/physics/junior/books','初中物理 · 人教 2024'],
      ['#/subject/chemistry/junior/books','初中化学 · 人教 2024'],
      ['#/subject/biology/junior/books','初中生物 · 苏教 2024'],
      ['#/subject/science/primary/books','小学科学 · 苏教/教科 2024'],
      ['#/subject/fine-arts/primary/books','小学美术 · 人美 2024'],
      ['#/subject/music/junior/books','初中音乐 · 人音 2024'],
    ];
    libEl.innerHTML=`
      <div class="about-lib-head">
        <div>
          <div class="eyebrow">在线增强教材库 · BUILD-TIME SUPPLEMENT</div>
          <h2>多版本教材与 2022 新课标数据看板</h2>
          <p>下载区提供 SHA-256 校验的 <code>v${esc(manifest.version??'')}</code> 不可变核心数据包；在线站点在构建期持续叠加国家中小学智慧教育平台核验的新版教材目录、地方通用教材目录、官方 ISBN 与封面预览。</p>
        </div>
      </div>
      <div class="about-lib-grid">
        <div class="about-lib-card">
          <strong>${num(totalSources)}</strong>
          <span>在线教材来源</span>
          <small>${num(relSources)} ChinaTextbook + ${num(extBooks)} 国家平台新版${regBooks?` + ${num(regBooks)} 地方目录补充`:''}${extIsbn?`（${num(extIsbn)} 册含 ISBN）`:''}</small>
        </div>
        <div class="about-lib-card">
          <strong>${num(vi.volumes??0)}</strong>
          <span>独立版本册次</span>
          <small>归并为 ${num(vi.groups??0)} 个卷册组 · ${num(vi.multiEditionGroups??0)} 组多版本可切换</small>
        </div>
        <div class="about-lib-card">
          <strong>${num(ca.chapters??0)}</strong>
          <span>教材目录条目</span>
          <small>含国家平台 ${num(extChapters)} 条原书目录${ext2022?`（${num(ext2022)} 册 2022 课标）`:''}${autoAligned?` · ${num(autoAligned)} 条自动精确对齐`:''}</small>
        </div>
        <div class="about-lib-card">
          <strong>${num(cs.total??0)}</strong>
          <span>实拍教材封面</span>
          <small>含 ${num(cs.smartedu??0)} 张国家平台新版代表封面</small>
        </div>
      </div>
      <div class="about-lib-links">
        <span>直达 2022 课标新版书架：</span>
        ${quickBooks.map(([href,label])=>`<a class="hub-chip sm" href="${href}">${esc(label)} ↗</a>`).join('')}
      </div>
    `;
  }
  for(const id of ['#download-about','#download-card','#download-top']){$(id).href=download.file;$(id).setAttribute('download','');}
  $('#download-description').textContent=`${(download.bytes/1048576).toFixed(1)} MB · JSONL 开放数据包`;
  $('#checksum-link').href=download.file+'.sha256';
}
async function loadHeroResources(){
  if(heroLoaded)return;
  try{const data=await resources(model.byKey.get(manifest.defaultKey));renderHero($('#hero-network'),model,data);heroLoaded=true;}catch{}
}
function bind(){
  document.addEventListener('change',event=>{
    const selector=event.target.closest?.('[data-catalog-book]');if(!selector)return;
    const bookId=selector.dataset.catalogBook;
    selectedCatalogs.set(bookId,selector.value);
    const item=booksForConcept().find(b=>b.book.textbook_id===bookId);
    const row=selector.closest('.volume-row');
    if(item&&row){
      row.innerHTML=renderVolumeRowHtml(item);
      requestAnimationFrame(()=>{
        const track=row.querySelector('.catalog-track');
        if(track){
          const current=track.querySelector('.chapter-stop.current');
          if(current)revealWholeCard(track,Number(current.dataset.idx??0),false);
          else updateShelfPager(track);
          track.addEventListener('scroll',()=>updateShelfPager(track),{passive:true});
        }
      });
    }else renderTextbookView();
    if(state.tab==='textbooks')renderDetail();
  });
  document.addEventListener('error',event=>{if(event.target instanceof HTMLImageElement&&event.target.classList.contains('textbook-cover')){event.target.hidden=true;event.target.closest('.cover-wrap')?.classList.add('cover-unavailable');}},true);
  $('#toggle-tray').onclick=()=>{if(!state.trayOpen)renderResults();setTray(!state.trayOpen);};
  $('#search').addEventListener('focus',()=>{ensureSearchIndex();renderResults();setTray(true);});
  $('#search').addEventListener('input',()=>{ensureSearchIndex();state.resultLimit=60;if(state.browse==='tree')setBrowse('results',true);else{renderResults();setTray(true);}});
  for(const select of ['#subject','#stage'])$(select).onchange=()=>{state.resultLimit=60;renderResults();setTray(true);};
  $('#browse-results').onclick=()=>setBrowse('results',true);$('#browse-tree').onclick=()=>setBrowse('tree',true);
  function setBrowse(mode,openTray=false){state.browse=mode;for(const b of $$('.sidebar-tabs button')){const active=b.id===`browse-${mode}`;b.classList.toggle('active',active);b.setAttribute('aria-selected',active);}renderResults();if(openTray)setTray(true);}
  $('#depth').onchange=()=>{state.depth=Number($('#depth').value);renderCenter();};
  $('#toggle-focus').onclick=()=>setFocusMode(!state.focusMode);
  for(const b of $$('[data-direction]'))b.onclick=()=>{state.direction=b.dataset.direction;for(const x of $$('[data-direction]')){const active=x===b;x.classList.toggle('active',active);x.setAttribute('aria-pressed',active);}renderCenter();};
  $('#view-network').onclick=()=>setView('network');$('#view-textbooks').onclick=()=>setView('textbooks');
  for(const b of $$('#detail-tabs button'))b.onclick=()=>{state.tab=b.dataset.tab;renderDetail();};
  $('#back-concept').onclick=()=>{const target=state.history.pop();if(target)navigate(target,{fromHistory:true});};
  document.addEventListener('click',e=>{
    if(state.trayOpen&&!e.target.closest('.search-panel'))setTray(false);
    const stepBtn=e.target.closest('[data-shelf-step]');
    if(stepBtn){
      const track=stepBtn.closest('.volume-row')?.querySelector('.catalog-track');
      if(track){
        const cards=[...track.querySelectorAll('.chapter-stop')];
        const step=cards.length>1?(cards[1].offsetLeft-cards[0].offsetLeft):174;
        const vis=Math.max(1,Math.floor((track.clientWidth+12)/Math.max(step,1)));
        const curIdx=Math.round(track.scrollLeft/Math.max(step,1));
        const delta=Number(stepBtn.dataset.shelfStep)*Math.max(1,vis-1);
        alignTrackToIndex(track,Math.max(0,Math.min(cards.length-vis,curIdx+delta)),true);
      }
      return;
    }
    const homeBtn=e.target.closest('[data-shelf-home]');
    if(homeBtn){
      const track=homeBtn.closest('.volume-row')?.querySelector('.catalog-track');
      const current=track?.querySelector('.chapter-stop.current');
      if(track&&current)revealWholeCard(track,Number(current.dataset.idx??0),true);
      return;
    }
    const heroLink=e.target.closest('[data-hero-tab]');
    if(heroLink){
      e.preventDefault();
      if(state.focusMode)setFocusMode(false);
      state.view='network';state.tab=heroLink.dataset.heroTab;
      const same=state.key===heroLink.dataset.key;
      navigate(heroLink.dataset.key);
      if(same){setView('network');renderDetail();}
      return;
    }
    const jumpDir=e.target.closest('[data-jump-dir]');
    if(jumpDir){
      state.direction=jumpDir.dataset.jumpDir;state.depth=1;$('#depth').value='1';
      for(const x of $$('[data-direction]')){const active=x.dataset.direction===state.direction;x.classList.toggle('active',active);x.setAttribute('aria-pressed',active);}
      setView('network');return;
    }
    const jumpTab=e.target.closest('[data-jump-tab]');if(jumpTab){state.tab=jumpTab.dataset.jumpTab;renderDetail();return;}
    const link=e.target.closest('[data-key]');if(link){if($('#path-dialog').open)$('#path-dialog').close();navigate(link.dataset.key);return;}
    const jumpPub=e.target.closest('[data-jump-pub]');
    if(jumpPub){
      const sec=$$('[data-publisher]').find(el=>el.dataset.publisher===jumpPub.dataset.jumpPub);
      for(const b of $$('.pub-pill'))b.classList.toggle('active',b===jumpPub);
      sec?.scrollIntoView({behavior:reducedMotion()?'auto':'smooth',block:'start'});
      return;
    }
    const book=e.target.closest('[data-book]');
    if(book){
      if(book.dataset.sourceId)selectedCatalogs.set(book.dataset.book,book.dataset.sourceId);
      setView('textbooks');
      requestAnimationFrame(()=>{
        const row=$$('[data-volume]').find(el=>el.dataset.volume===book.dataset.book);
        row?.scrollIntoView({behavior:reducedMotion()?'auto':'smooth',block:'nearest'});
        if(row&&book.dataset.chapter){
          const track=row.querySelector('.catalog-track');
          const stop=[...row.querySelectorAll('[data-chapter]')].find(el=>el.dataset.chapter===book.dataset.chapter);
          if(stop&&track)revealWholeCard(track,Number(stop.dataset.idx??0),true);
        }
      });
    }
  });
  $('#zoom-in').onclick=()=>network.scale(1.2);$('#zoom-out').onclick=()=>network.scale(1/1.2);$('#zoom-fit').onclick=()=>network.fit();
  const mobileJump=$('#mobile-jump-detail');
  if(mobileJump)mobileJump.onclick=()=>$('#detail-heading')?.scrollIntoView({behavior:reducedMotion()?'auto':'smooth',block:'start'});
  $('#open-path').onclick=()=>{renderPath();$('#path-dialog').showModal();};$('#close-path').onclick=()=>$('#path-dialog').close();
  $('#path-dialog').addEventListener('click',e=>{if(e.target===$('#path-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
  $('#copy-link').onclick=async()=>{const url=new URL(location.href);url.hash=`/concept/${encodeURIComponent(state.key)}`;try{await navigator.clipboard.writeText(url.href);toast('链接已复制');}catch{toast('请复制地址栏中的链接');location.hash=url.hash;}};
  document.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    const typing=['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);
    if(e.key==='Escape'){
      if($('#path-dialog').open)$('#path-dialog').close();
      else if(state.trayOpen){setTray(false);$('#toggle-tray')?.focus();}
      return;
    }
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(!$('#atlas-shell').hidden&&e.key==='/'&&!typing&&!$('#path-dialog').open){e.preventDefault();overview?.focusSearch();return;}
    if($('#explorer').hidden)return;
    if((e.key==='f'||e.key==='F')&&!typing&&!$('#path-dialog').open&&window.innerWidth>950){e.preventDefault();setFocusMode(!state.focusMode);}
  });
  window.addEventListener('hashchange',()=>route());
  window.addEventListener('resize',()=>{if(state.focusMode&&window.innerWidth<=950)setFocusMode(false);});
  let resizeTimer;new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(state.view==='network')renderCenter();},150);}).observe($('#network-stage'));
}
try{
  const[data,meta,dl]=await Promise.all([fetchJson('data/graph.json'),fetchJson('data/manifest.json'),fetchJson('data/download.json')]);
  $('#loading-text').textContent='正在准备知识网络…';model=createModel(data,null);manifest=meta;download=dl;
  const availableSubjects=new Set(manifest.scopes.map(s=>s.subject));
  for(const [key,label]of Object.entries(SUBJECTS))if(availableSubjects.has(key))$('#subject').insertAdjacentHTML('beforeend',`<option value="${key}">${label}</option>`);
  if(window.innerWidth<=950)$('#atlas-shell').classList.add('spine-collapsed');
  const closeSpineOnMobile=()=>{if(window.innerWidth<=950)$('#atlas-shell').classList.add('spine-collapsed');};
  overview=createOverviewController({
    spineEl:$('#atlas-spine'),
    zoomBarEl:$('#atlas-zoom-bar'),
    stageEl:$('#atlas-stage'),
    model,
    manifest,
    getResources:(su,st)=>resourcesByScope(su,st),
    getCoverCatalog:()=>loadCovers(),
    getCatalogLabels:()=>loadCatalogLabels(),
    ensureSearchIndex:()=>ensureSearchIndex(),
    onOpenConcept:key=>{closeSpineOnMobile();navigate(key);},
    onOpenSubject:(su,st)=>{closeSpineOnMobile();location.hash=st?`/subject/${encodeURIComponent(su)}/${encodeURIComponent(st)}`:`/subject/${encodeURIComponent(su)}`;},
    onOpenTopic:key=>{closeSpineOnMobile();location.hash=`/topic/${encodeURIComponent(key)}`;},
    onOpenOverview:()=>{closeSpineOnMobile();location.hash='/overview';},
    onToggleSpine:()=>{
      $('#atlas-shell').classList.toggle('spine-collapsed');
      if(!$('#explorer').hidden&&state.view==='network')requestAnimationFrame(renderCenter);
    }
  });
  populateAbout();bind();$('#loading').hidden=true;await route();scheduleSearchPreload();
}catch(error){$('#loading').innerHTML=`<h1>暂时无法打开 EduGraph</h1><p>${esc(error.message)}</p><p style="margin-top:12px">请通过本地预览服务或 GitHub Pages 访问，而非直接双击 HTML 文件。</p><button class="button secondary" style="margin-top:20px" onclick="location.reload()">重试</button>`;console.error(error);}
