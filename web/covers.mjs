const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hashInt=str=>{let h=2166136261;for(const ch of String(str??''))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;};

const SUBJECT_PALETTES={
  mathematics:{bg:'#26487d',a:'#f4eee0',b:'#b8523b',c:'#c79a44',ink:'#1f252b'},
  physics:{bg:'#1f4d5b',a:'#f3eee1',b:'#c77e3c',c:'#5a9498',ink:'#1a252a'},
  chemistry:{bg:'#245846',a:'#f3eee1',b:'#c08239',c:'#6ca388',ink:'#192621'},
  biology:{bg:'#355a3b',a:'#f4efe2',b:'#b87443',c:'#7fa169',ink:'#1e271f'},
  science:{bg:'#2a5068',a:'#f3eee1',b:'#c36943',c:'#6a9bb0',ink:'#1a242c'},
  chinese:{bg:'#873c30',a:'#f5eddc',b:'#272522',c:'#c1904b',ink:'#241d1a'},
  english:{bg:'#443d6e',a:'#f4eee1',b:'#be6748',c:'#857eb0',ink:'#201e2d'},
  japanese:{bg:'#6a3d56',a:'#f5eee2',b:'#c69148',c:'#a6708a',ink:'#251b20'},
  russian:{bg:'#364569',a:'#f4eee1',b:'#b95642',c:'#7c90b3',ink:'#1d2330'},
  history:{bg:'#754f2f',a:'#f5eddd',b:'#2c2723',c:'#ba894d',ink:'#261f19'},
  politics:{bg:'#743834',a:'#f5eddd',b:'#27282b',c:'#bf8a4c',ink:'#251a1a'},
  geography:{bg:'#275652',a:'#f3eee0',b:'#bf8244',c:'#62948c',ink:'#192625'},
  'information-technology':{bg:'#294868',a:'#f3eee2',b:'#be743b',c:'#6893b8',ink:'#1a232d'},
  'general-technology':{bg:'#3b4d5c',a:'#f3eee2',b:'#ba6a3e',c:'#7c94a6',ink:'#1d242a'},
  music:{bg:'#753c4c',a:'#f5eee2',b:'#c79147',c:'#ab707e',ink:'#251a1d'},
  'fine-arts':{bg:'#8f4a36',a:'#f5eee0',b:'#2e4f82',c:'#cc9a44',ink:'#251d19'},
  arts:{bg:'#673c51',a:'#f5eee2',b:'#c28546',c:'#9b6a82',ink:'#231a1f'},
  'physical-education':{bg:'#2a5c49',a:'#f4eee0',b:'#be5e3d',c:'#75a68f',ink:'#1a2621'}
};
const DEFAULT_PALETTE={bg:'#303840',a:'#f4eee0',b:'#b8653e',c:'#8594a0',ink:'#1e2326'};
const PLATES=['disc','steps','rulers','square','ring','grid','columns','horizon','arc','split','prism','ladder'];

export {SUBJECT_PALETTES,DEFAULT_PALETTE};

export function resolveCover(book,catalog,fallbackIds){
  if(!book||!catalog)return null;
  const tryMatch=(id,allowLinked)=>{
    const coverId=catalog?.byTextbook?.[id],cover=catalog?.covers?.[coverId];
    const validSrc=cover?.source?.startsWith('https://github.com/TapXWorld/ChinaTextbook/blob/')||cover?.source?.startsWith('https://basic.smartedu.cn/tchMaterial/detail?');
    if(!cover||!/^assets\/covers\/[0-9a-f]{16}\.webp$/.test(cover.asset)||!validSrc)return null;
    const matched=cover.books?.find(b=>b.textbook_id===id);
    if(!matched)return null;
    if(!allowLinked&&['publisher','subject','stage','grade','volume'].some(k=>(matched[k]??null)!==(book[k]??null)))return null;
    if(allowLinked&&['subject','stage'].some(k=>matched[k]!==book[k]))return null;
    return cover;
  };
  const direct=tryMatch(book.textbook_id,false);
  if(direct)return direct;
  if(Array.isArray(fallbackIds)){
    for(const fid of fallbackIds){
      const linked=tryMatch(fid,true);
      if(linked)return linked;
    }
  }
  return null;
}

export function renderBookFallback(book,subjectLabel,volumeText,publisherText=''){
  const p=SUBJECT_PALETTES[book?.subject]??DEFAULT_PALETTE;
  const pubShort=String(publisherText||'').replace(/(?:出版集团|有限责任公司|有限公司|出版社)/g,'').slice(0,6);
  const volShort=String(volumeText||'').slice(0,12);
  const edTag=[book?.curriculum_standard_year>=2022?'2022课标':'',/^\d{4}$/.test(String(book?.edition??''))?`${book.edition}版`:''].filter(Boolean).join('·');
  return`<span class="cover-fallback editorial" style="--cb-bg:${p.bg};--cb-a:${p.a};--cb-b:${p.b};--cb-c:${p.c}" aria-hidden="true"><span class="cf-spine"></span><span class="cf-band"><small>${esc(pubShort||'教材')}</small><strong>${esc(subjectLabel||'教材')}</strong></span><span class="cf-geo"></span><span class="cf-vol">${esc(volShort)}</span>${edTag?`<span class="cf-ed">${esc(edTag)}</span>`:''}</span>`;
}

export function chapterCoverMeta(chapter,book,concepts,options={}){
  const opts=options??{};
  const ch=chapter&&typeof chapter==='object'?chapter:{};
  const bk=book&&typeof book==='object'?book:{};
  const list=Array.isArray(concepts)?concepts.filter(x=>x&&typeof x.name==='string'&&x.name.trim()):[];
  const rawParts=Array.isArray(ch.orderPath)&&ch.orderPath.length?ch.orderPath:(ch.order!=null?[ch.order]:[]);
  const safeParts=rawParts.filter(p=>p!=null&&String(p).trim()!=='').map(String);
  const orderText=safeParts.length?safeParts.join('.'):'—';
  const lastPart=safeParts.length?safeParts[safeParts.length-1]:'';
  const code=safeParts.length===1&&/^\d+$/.test(safeParts[0])?safeParts[0].padStart(2,'0'):orderText;
  const miniCode=safeParts.length>1&&/^\d+$/.test(lastPart)?lastPart.padStart(2,'0'):code;
  const level=Number(ch.level)===2?2:1;
  const currentKey=typeof opts.currentKey==='string'?opts.currentKey:null;
  const currentMatch=currentKey?list.find(x=>x.key===currentKey):null;
  const isCurrent=Boolean(opts.isCurrent||currentMatch);
  const lead=currentMatch??list.find(x=>x.role==='primary')??list[0]??null;
  const displayTitle=typeof ch.display_title==='string'?ch.display_title.trim():'';
  const displayNumber=typeof ch.display_number==='string'?ch.display_number.trim():'';
  const printedLabel=displayTitle?(!displayNumber||displayTitle.replace(/\s+/g,'').startsWith(displayNumber.replace(/\s+/g,''))?displayTitle:`${displayNumber} ${displayTitle}`):'';
  const headline=printedLabel||(lead?lead.name:'本单元目录');
  const pageNum=Number(ch.page_start);
  const pageLabel=ch.page_start!=null&&Number.isFinite(pageNum)&&pageNum>0?`p.${pageNum}`:null;
  const palette=SUBJECT_PALETTES[bk.subject]??DEFAULT_PALETTE;
  const numericParts=safeParts.map(x=>Number.parseInt(x,10)).filter(Number.isFinite);
  const lastOrd=numericParts.length?numericParts[numericParts.length-1]:0;
  const parentOrd=numericParts.length>1?numericParts[0]:0;
  const bookOffset=hashInt(bk.textbook_id??'default')%PLATES.length;
  const variant=((bookOffset+lastOrd*5+parentOrd*3)%PLATES.length+PLATES.length)%PLATES.length;
  const seed=`${bk.textbook_id??''}:${ch.chapter_id??orderText}`;
  const flip=hashInt(seed)%2===1;
  const shift=(hashInt(seed+':s')%5)*3-6;
  const toneShift=hashInt(seed+':t')%3;
  return{
    code,
    miniCode,
    orderText,
    isNested:safeParts.length>1,
    unitKind:level===1?'UNIT':'SEC',
    unitLabel:level===1?'单元':'章节',
    headline,
    hasPrintedTitle:Boolean(printedLabel),
    hasConcepts:list.length>0,
    conceptCount:list.length,
    pageLabel,
    uncertain:Boolean(ch.uncertain),
    isCurrent,
    subjectLabel:typeof opts.subjectLabel==='string'?opts.subjectLabel:'',
    roleLabel:typeof opts.roleLabel==='string'?opts.roleLabel:'',
    palette,
    plate:PLATES[variant],
    variant,
    flip,
    shift,
    toneShift
  };
}

function plateSvg(meta){
  const p=meta.palette,v=meta.variant,dx=meta.shift,t=meta.toneShift;
  const bgs=[p.bg,p.c,p.ink,p.b];
  const bg=bgs[(v+t)%4];
  const c1=bg===p.a?p.bg:p.a;
  const c2=bg===p.b?p.bg:p.b;
  const c3=bg===p.c?p.ink:p.c;
  const c4=bg===p.ink?p.c:p.ink;
  const tf=meta.flip?' transform="translate(160 0) scale(-1 1)"':'';
  let body='';
  if(v===0)body=`<path d="M${82+dx} -10 A58 58 0 0 0 ${82+dx} 106 Z" fill="${c1}"/><path d="M${90+dx} -2 A50 50 0 0 1 ${90+dx} 98 Z" fill="${c2}"/><path d="M14 78 H62" stroke="${c4}" stroke-width="3.5"/>`;
  else if(v===1)body=`<rect x="0" y="60" width="${56+dx}" height="36" fill="${c1}"/><rect x="${56+dx}" y="36" width="44" height="60" fill="${c2}"/><rect x="${100+dx}" y="14" width="68" height="82" fill="${c3}"/><circle cx="30" cy="28" r="13" fill="${c4}"/>`;
  else if(v===2)body=`<path d="M-8 ${74+dx/2} L168 ${20-dx/2}" stroke="${c1}" stroke-width="19"/><path d="M${46+dx} -10 L${116+dx} 106" stroke="${c2}" stroke-width="17"/><circle cx="${82+dx/2}" cy="48" r="12" fill="${c3}"/>`;
  else if(v===3)body=`<polygon points="18,96 18,12 130,96" fill="${c1}"/><polygon points="40,80 40,46 84,80" fill="${bg}"/><circle cx="${124+dx/2}" cy="28" r="21" fill="${c2}"/>`;
  else if(v===4)body=`<circle cx="${80+dx}" cy="48" r="40" fill="${c1}"/><circle cx="${80+dx}" cy="48" r="22" fill="${bg}"/><rect x="${80+dx}" y="0" width="84" height="48" fill="${c2}" opacity=".92"/><circle cx="${126}" cy="74" r="9" fill="${c3}"/>`;
  else if(v===5)body=`<rect x="14" y="14" width="42" height="30" fill="${c1}"/><rect x="64" y="14" width="82" height="30" fill="${c2}"/><rect x="14" y="52" width="82" height="30" fill="${c3}"/><rect x="104" y="52" width="42" height="30" fill="${c1}"/>`;
  else if(v===6)body=`<rect x="16" y="16" width="22" height="80" fill="${c1}"/><rect x="48" y="34" width="22" height="62" fill="${c2}"/><rect x="80" y="8" width="22" height="88" fill="${c1}"/><rect x="112" y="44" width="32" height="52" fill="${c3}"/>`;
  else if(v===7)body=`<path d="M-8 56 Q44 20 96 52 T168 44 L168 96 L-8 96 Z" fill="${c1}"/><circle cx="${116+dx}" cy="28" r="18" fill="${c2}"/><path d="M-8 78 Q56 62 168 74 L168 96 L-8 96 Z" fill="${c3}"/>`;
  else if(v===8)body=`<path d="M18 96 A74 74 0 0 1 166 96 Z" fill="${c1}"/><path d="M48 96 A44 44 0 0 1 136 96 Z" fill="${c2}"/><rect x="16" y="16" width="40" height="10" fill="${c3}"/>`;
  else if(v===9)body=`<polygon points="0,0 104,0 64,96 0,96" fill="${c1}"/><polygon points="104,0 160,0 160,96 64,96" fill="${c2}"/><circle cx="${84+dx/2}" cy="48" r="18" fill="${bg}"/>`;
  else if(v===10)body=`<polygon points="80,8 134,36 80,64 26,36" fill="${c1}"/><polygon points="26,36 80,64 80,94 26,66" fill="${c2}"/><polygon points="134,36 80,64 80,94 134,66" fill="${c3}"/>`;
  else body=`<rect x="18" y="16" width="124" height="12" fill="${c1}"/><rect x="18" y="38" width="88" height="12" fill="${c2}"/><rect x="54" y="60" width="88" height="12" fill="${c1}"/><rect x="18" y="80" width="54" height="10" fill="${c3}"/>`;
  return`<svg viewBox="0 0 160 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><rect width="160" height="96" fill="${bg}"/><g${tf}>${body}</g></svg>`;
}

export function renderChapterCover(meta,options={}){
  const opts=options??{};
  const compact=Boolean(opts.compact);
  const svg=plateSvg(meta);
  if(compact){
    return`<span class="chapter-cover compact ${meta.isCurrent?'current':''}" data-plate="${esc(meta.plate)}" aria-hidden="true"><strong class="j-folio${meta.miniCode.length>3?' dense':''}">${esc(meta.miniCode)}</strong><span class="j-plate">${svg}${meta.isCurrent?'<span class="j-mark" aria-hidden="true"></span>':''}</span></span>`;
  }
  const curBadge=meta.isCurrent?'<span class="j-cur">当前</span>':'';
  const subCaption=meta.hasPrintedTitle?(meta.hasConcepts?`${meta.conceptCount} 个概念`:'原书目录'):(meta.hasConcepts?`关联 · ${meta.conceptCount} 个概念`:'单元顺位');
  return`<span class="chapter-cover ${meta.isCurrent?'current':''}" data-plate="${esc(meta.plate)}"><span class="j-top"><span>${esc(meta.unitLabel)}</span><span class="j-top-right">${meta.pageLabel?`<span class="j-page">${esc(meta.pageLabel)}</span>`:''}${curBadge}</span></span><strong class="j-folio${meta.code.length>3?' dense':''}">${esc(meta.code)}</strong><span class="j-plate">${svg}</span><span class="j-caption"><small>${subCaption}</small><b title="${esc(meta.headline)}">${esc(meta.headline)}</b></span></span>`;
}
