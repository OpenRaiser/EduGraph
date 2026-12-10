const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const SYMBOLS={
  alpha:'α',beta:'β',gamma:'γ',delta:'δ',epsilon:'ε',varepsilon:'ε',zeta:'ζ',eta:'η',
  theta:'θ',vartheta:'ϑ',iota:'ι',kappa:'κ',lambda:'λ',mu:'μ',nu:'ν',xi:'ξ',
  pi:'π',varpi:'ϖ',rho:'ρ',varrho:'ϱ',sigma:'σ',varsigma:'ς',tau:'τ',upsilon:'υ',
  phi:'φ',varphi:'φ',chi:'χ',psi:'ψ',omega:'ω',
  Gamma:'Γ',Delta:'Δ',Theta:'Θ',Lambda:'Λ',Xi:'Ξ',Pi:'Π',Sigma:'Σ',Upsilon:'Υ',
  Phi:'Φ',Psi:'Ψ',Omega:'Ω',
  infty:'∞',partial:'∂',nabla:'∇',varnothing:'∅',emptyset:'∅',ell:'ℓ',hbar:'ℏ',
  forall:'∀',exists:'∃',neg:'¬',lnot:'¬',land:'∧',wedge:'∧',lor:'∨',vee:'∨',
  in:'∈',notin:'∉',ni:'∋',subset:'⊂',subseteq:'⊆',supset:'⊃',supseteq:'⊇',
  cup:'∪',cap:'∩',setminus:'∖',
  to:'→',rightarrow:'→',leftarrow:'←',leftrightarrow:'↔',
  Rightarrow:'⇒',Leftarrow:'⇐',Leftrightarrow:'⇔',implies:'⇒',iff:'⇔',mapsto:'↦',
  times:'×',cdot:'·',div:'÷',pm:'±',mp:'∓',ast:'∗',star:'⋆',circ:'∘',bullet:'•',oplus:'⊕',otimes:'⊗',
  le:'≤',leq:'≤',leqslant:'≤',ge:'≥',geq:'≥',geqslant:'≥',ne:'≠',neq:'≠',
  approx:'≈',equiv:'≡',sim:'∼',simeq:'≃',cong:'≅',propto:'∝',ll:'≪',gg:'≫',
  ldots:'…',dots:'…',cdots:'⋯',vdots:'⋮',ddots:'⋱',
  angle:'∠',triangle:'△',perp:'⊥',parallel:'∥',degree:'°',prime:'′',therefore:'∴',because:'∵'
};

const BLACKBOARD={A:'𝔸',B:'𝔹',C:'ℂ',D:'𝔻',E:'𝔼',F:'𝔽',G:'𝔾',H:'ℍ',I:'𝕀',J:'𝕁',K:'𝕂',L:'𝕃',M:'𝕄',N:'ℕ',O:'𝕆',P:'ℙ',Q:'ℚ',R:'ℝ',S:'𝕊',T:'𝕋',U:'𝕌',V:'𝕍',W:'𝕎',X:'𝕏',Y:'𝕐',Z:'ℤ'};

const FUNCTIONS=new Set([
  'sin','cos','tan','cot','sec','csc','arcsin','arccos','arctan','sinh','cosh','tanh',
  'ln','log','lg','exp','det','dim','ker','rank','tr','diag','gcd','lcm','mod','bmod','pmod',
  'arg','deg','hom','Re','Im','sgn','adj'
]);

const BIG_OPS={
  lim:{text:'lim',limits:true,kind:'word'},
  limsup:{text:'lim sup',limits:true,kind:'word'},
  liminf:{text:'lim inf',limits:true,kind:'word'},
  max:{text:'max',limits:true,kind:'word'},
  min:{text:'min',limits:true,kind:'word'},
  sup:{text:'sup',limits:true,kind:'word'},
  inf:{text:'inf',limits:true,kind:'word'},
  sum:{text:'∑',limits:true,kind:'sym'},
  prod:{text:'∏',limits:true,kind:'sym'},
  bigcup:{text:'⋃',limits:true,kind:'sym'},
  bigcap:{text:'⋂',limits:true,kind:'sym'},
  int:{text:'∫',limits:false,kind:'int'},
  iint:{text:'∬',limits:false,kind:'int'},
  iiint:{text:'∭',limits:false,kind:'int'},
  oint:{text:'∮',limits:false,kind:'int'}
};

const RELATION_OPS=new Set(['=','<','>','≤','≥','≠','≈','≡','∼','≃','≅','∝','∈','∉','∋','⊂','⊆','⊃','⊇','→','←','↔','⇒','⇐','⇔','↦','≪','≫','∥','⊥']);
const BINARY_OPS=new Set(['+','−','×','·','÷','±','∓','∪','∩','∧','∨','∖','⊕','⊗','∘','∗']);
const SPACE_CMDS={',':'0.17em',':':'0.22em',';':'0.27em',' ':'0.25em','!':'-0.12em',quad:'0.95em',qquad:'1.8em',enspace:'0.5em',thinspace:'0.17em'};

const KNOWN_CMDS=new Set([
  ...Object.keys(SYMBOLS),...FUNCTIONS,...Object.keys(BIG_OPS),...Object.keys(SPACE_CMDS),
  'frac','dfrac','tfrac','binom','sqrt','begin','end','left','right',
  'xrightarrow','xleftarrow','overrightarrow','overleftarrow','vec','bar','overline','hat','widehat','tilde','widetilde','underline',
  'mathbf','boldsymbol','bm','mathbb','mathrm','text','textrm','textbf','textit','mathsf','mathtt','mathcal','mathit','operatorname',
  'displaystyle','textstyle','scriptstyle','limits','nolimits','not','tag'
]);

const DELIM_SVG={
  '(':'<svg class="m-delim-svg" viewBox="0 0 10 40" preserveAspectRatio="none" aria-hidden="true"><path d="M8.5 1.2 C2.6 8.5 2.6 31.5 8.5 38.8" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>',
  ')':'<svg class="m-delim-svg" viewBox="0 0 10 40" preserveAspectRatio="none" aria-hidden="true"><path d="M1.5 1.2 C7.4 8.5 7.4 31.5 1.5 38.8" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>',
  '[':'<svg class="m-delim-svg" viewBox="0 0 9 40" preserveAspectRatio="none" aria-hidden="true"><path d="M7.5 1.2 H2.4 V38.8 H7.5" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="square"/></svg>',
  ']':'<svg class="m-delim-svg" viewBox="0 0 9 40" preserveAspectRatio="none" aria-hidden="true"><path d="M1.5 1.2 H6.6 V38.8 H1.5" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="square"/></svg>',
  '|':'<svg class="m-delim-svg m-delim-bar" viewBox="0 0 6 40" preserveAspectRatio="none" aria-hidden="true"><path d="M3 1.2 V38.8" fill="none" stroke="currentColor" stroke-width="1.35"/></svg>',
  '‖':'<svg class="m-delim-svg m-delim-dbar" viewBox="0 0 9 40" preserveAspectRatio="none" aria-hidden="true"><path d="M2.5 1.2 V38.8 M6.5 1.2 V38.8" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  '{':'<svg class="m-delim-svg m-delim-brace" viewBox="0 0 12 40" preserveAspectRatio="none" aria-hidden="true"><path d="M10.5 1.2 C6.5 1.2 6.2 4.5 6.2 8.5 V15.5 C6.2 18.2 4.6 19.6 1.8 20 C4.6 20.4 6.2 21.8 6.2 24.5 V31.5 C6.2 35.5 6.5 38.8 10.5 38.8" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>',
  '}':'<svg class="m-delim-svg m-delim-brace" viewBox="0 0 12 40" preserveAspectRatio="none" aria-hidden="true"><path d="M1.5 1.2 C5.5 1.2 5.8 4.5 5.8 8.5 V15.5 C5.8 18.2 7.4 19.6 10.2 20 C7.4 20.4 5.8 21.8 5.8 24.5 V31.5 C5.8 35.5 5.5 38.8 1.5 38.8" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>'
};

const SQRT_SVG='<svg class="m-sqrt-svg" viewBox="0 0 14 28" preserveAspectRatio="none" aria-hidden="true"><path d="M1 16.5 L4 14.8 L7.4 26.2 L13.4 1.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function renderDelim(ch,tall=true){
  if(!ch||ch==='.')return'';
  if(tall&&Object.hasOwn(DELIM_SVG,ch))return`<span class="m-delim" aria-hidden="true">${DELIM_SVG[ch]}</span>`;
  return`<span class="m-punct">${esc(ch)}</span>`;
}

function normalizeDelim(tok){
  if(!tok)return'';
  if(tok.t==='cmd'){
    if(tok.v==='{'||tok.v==='lbrace')return'{';
    if(tok.v==='}'||tok.v==='rbrace')return'}';
    if(tok.v==='|'||tok.v==='Vert')return'‖';
    if(tok.v==='lvert'||tok.v==='rvert'||tok.v==='vert')return'|';
    if(tok.v==='langle')return'⟨';
    if(tok.v==='rangle')return'⟩';
    return SYMBOLS[tok.v]??tok.v;
  }
  return tok.v??'';
}

function tokenizeTeX(src){
  const toks=[];
  let i=0,n=src.length;
  while(i<n){
    const ch=src[i];
    if(/\s/.test(ch)){
      while(i<n&&/\s/.test(src[i]))i++;
      toks.push({t:'ws',v:' '});
      continue;
    }
    if(ch==='\\'){
      if(i+1<n&&/[A-Za-z]/.test(src[i+1])){
        let j=i+1;
        while(j<n&&/[A-Za-z]/.test(src[j]))j++;
        toks.push({t:'cmd',v:src.slice(i+1,j)});
        i=j;
      }else if(i+1<n){
        const nxt=src[i+1];
        toks.push({t:'cmd',v:nxt});
        i+=2;
      }else{
        i++;
      }
      continue;
    }
    if(ch==='{'||ch==='}'||ch==='^'||ch==='_'||ch==='&'){
      toks.push({t:ch,v:ch});
      i++;
      continue;
    }
    if(ch==='\''||ch==='′'){
      let j=i;
      while(j<n&&(src[j]==='\''||src[j]==='′'))j++;
      toks.push({t:'prime',v:'′'.repeat(j-i)});
      i=j;
      continue;
    }
    if(/[0-9]/.test(ch)){
      let j=i;
      while(j<n&&(/[0-9]/.test(src[j])||(src[j]==='.'&&j+1<n&&/[0-9]/.test(src[j+1]))))j++;
      toks.push({t:'num',v:src.slice(i,j)});
      i=j;
      continue;
    }
    if(/[A-Za-z]/.test(ch)){
      toks.push({t:'id',v:ch});
      i++;
      continue;
    }
    toks.push({t:'sym',v:ch});
    i++;
  }
  return toks;
}

class TeXParser{
  constructor(src,display=false){
    this.toks=tokenizeTeX(src);
    this.pos=0;
    this.display=display;
    this.tall=false;
  }
  peek(off=0){return this.toks[this.pos+off]??null;}
  skipWs(){while(this.peek()?.t==='ws')this.pos++;}
  next(){return this.toks[this.pos++]??null;}
  peekNonWs(){
    let k=0;
    while(this.toks[this.pos+k]?.t==='ws')k++;
    return this.toks[this.pos+k]??null;
  }
  readBracedRaw(){
    this.skipWs();
    if(this.peek()?.t!=='{')return'';
    this.next();
    let depth=1,out='';
    while(this.pos<this.toks.length&&depth>0){
      const tk=this.next();
      if(tk.t==='{'){depth++;out+='{';}
      else if(tk.t==='}'){depth--;if(depth>0)out+='}';}
      else if(tk.t==='cmd')out+='\\'+tk.v;
      else out+=tk.v;
    }
    return out.trim();
  }
  readOptArg(){
    const save=this.pos;
    this.skipWs();
    if(this.peek()?.t==='sym'&&this.peek().v==='['){
      this.next();
      const html=this.parseSeq({stop:tk=>tk.t==='sym'&&tk.v===']'});
      if(this.peek()?.t==='sym'&&this.peek().v===']')this.next();
      return html;
    }
    this.pos=save;
    return null;
  }
  parseArg(opts={}){
    this.skipWs();
    const tk=this.peek();
    if(!tk)return'';
    if(tk.t==='{'){
      this.next();
      const inner=this.parseSeq({stop:t=>t.t==='}',...opts});
      if(this.peek()?.t==='}')this.next();
      return inner;
    }
    if(tk.t==='num'&&tk.v.length>1){
      const ch=tk.v[0];
      tk.v=tk.v.slice(1);
      return`<span class="m-num-lit">${esc(ch)}</span>`;
    }
    return this.parseAtom(opts);
  }
  parseTextArg(){
    this.skipWs();
    if(this.peek()?.t!=='{'){
      const tk=this.next();
      return tk?esc(tk.t==='cmd'?(SYMBOLS[tk.v]??tk.v):tk.v):'';
    }
    this.next();
    let depth=1,out='';
    while(this.pos<this.toks.length&&depth>0){
      const tk=this.next();
      if(tk.t==='{'){depth++;}
      else if(tk.t==='}'){depth--;}
      else if(tk.t==='cmd'){
        if(Object.hasOwn(SPACE_CMDS,tk.v))out+=`<span class="m-sp" style="width:${SPACE_CMDS[tk.v]}"></span>`;
        else out+=esc(SYMBOLS[tk.v]??tk.v);
      }else{
        out+=esc(tk.v);
      }
    }
    return out;
  }
  parseSeq(opts={}){
    const stop=opts.stop??null;
    const style=opts.style??null;
    const parts=[];
    let prevKind='start';
    while(this.pos<this.toks.length){
      const tk=this.peek();
      if(!tk)break;
      if(stop&&stop(tk))break;
      if(tk.t==='ws'){this.next();continue;}
      if(tk.t==='}')break;
      if(tk.t==='cmd'&&tk.v==='end')break;
      if(tk.t==='cmd'&&tk.v==='right')break;
      const before=this.pos;
      const item=this.parseScripted({style,prevKind});
      if(this.pos===before){
        const fallback=this.next();
        if(fallback)parts.push(`<span class="m-rm">${esc(fallback.t==='cmd'?'\\'+fallback.v:fallback.v)}</span>`);
        continue;
      }
      if(item.html){
        parts.push(item.html);
        prevKind=item.kind;
      }
    }
    return parts.join('');
  }
  parseScripted(opts={}){
    const base=this.parseAtomWithKind(opts);
    if(!base.html&&!base.skipScripts)return base;
    let sub=null,sup=null,primes='';
    while(true){
      const nx=this.peekNonWs();
      if(!nx)break;
      if(nx.t==='prime'){
        this.skipWs();
        primes+=this.next().v;
      }else if(nx.t==='_'&&sub===null){
        this.skipWs();this.next();
        sub=this.parseArg();
      }else if(nx.t==='^'&&sup===null){
        this.skipWs();this.next();
        sup=this.parseArg();
      }else break;
    }
    if(primes){
      const pHtml=`<span class="m-prime">${primes}</span>`;
      sup=sup?pHtml+sup:pHtml;
    }
    if(sub===null&&sup===null)return base;
    if(base.bigOp&&base.limits){
      const topHtml=sup!==null?`<span class="m-lim-top">${sup}</span>`:'';
      const botHtml=sub!==null?`<span class="m-lim-bot">${sub}</span>`:'';
      if(this.display||base.opKind==='word'||(sub!==null&&sup!==null&&base.opKind==='sym')){
        this.tall=true;
        return{html:`<span class="m-op-stack${base.opKind==='sym'?' is-sym':''}">${topHtml}<span class="m-op-core">${base.html}</span>${botHtml}</span>`,kind:'op'};
      }
    }
    if(sub!==null&&sup!==null){
      return{html:`<span class="m-scripted">${base.html}<span class="m-supsub"><span class="m-sup">${sup}</span><span class="m-sub">${sub}</span></span></span>`,kind:base.kind};
    }
    if(sup!==null)return{html:`${base.html}<sup class="m-sup">${sup}</sup>`,kind:base.kind};
    return{html:`${base.html}<sub class="m-sub">${sub}</sub>`,kind:base.kind};
  }
  parseAtom(opts={}){return this.parseAtomWithKind(opts).html;}
  parseAtomWithKind(opts={}){
    this.skipWs();
    const tk=this.peek();
    if(!tk)return{html:'',kind:'ord'};
    if(tk.t==='{'){
      this.next();
      const inner=this.parseSeq({stop:t=>t.t==='}',style:opts.style});
      if(this.peek()?.t==='}')this.next();
      return{html:inner,kind:'ord'};
    }
    if(tk.t==='num'){
      this.next();
      return{html:`<span class="m-num-lit">${esc(tk.v)}</span>`,kind:'ord'};
    }
    if(tk.t==='id'){
      // Check for multi-letter standard function words written without backslash (e.g. det, rank, adj, exp, sin, cos, ln)
      if(!opts.style){
        let word='',k=0;
        while(this.toks[this.pos+k]?.t==='id'){word+=this.toks[this.pos+k].v;k++;}
        if(k>=2&&FUNCTIONS.has(word)){
          this.pos+=k;
          return{html:`<span class="m-fn">${esc(word)}</span>`,kind:'op'};
        }
      }
      if(opts.style==='rm'||opts.style==='bf'||opts.style==='sf'||opts.style==='cal'||opts.style==='it'||opts.style==='tt'){
        let word='';
        while(this.peek()?.t==='id')word+=this.next().v;
        return{html:`<span class="m-${opts.style}">${esc(word)}</span>`,kind:'ord'};
      }
      this.next();
      if(opts.style==='bb')return{html:`<span class="m-bb">${esc(BLACKBOARD[tk.v]??tk.v)}</span>`,kind:'ord'};
      return{html:`<var class="m-var">${esc(tk.v)}</var>`,kind:'ord'};
    }
    if(tk.t==='prime'){
      this.next();
      return{html:`<span class="m-prime">${tk.v}</span>`,kind:'ord'};
    }
    if(tk.t==='sym'){
      this.next();
      const ch=tk.v;
      if(ch==='-'){
        const unary=opts.prevKind==='start'||opts.prevKind==='open'||opts.prevKind==='rel'||opts.prevKind==='bin'||opts.prevKind==='punct';
        return{html:`<span class="${unary?'m-unary':'m-bin'}">−</span>`,kind:'bin'};
      }
      if(ch==='+'||BINARY_OPS.has(ch)){
        const unary=ch==='+'&&(opts.prevKind==='start'||opts.prevKind==='open'||opts.prevKind==='rel'||opts.prevKind==='punct');
        return{html:`<span class="${unary?'m-unary':'m-bin'}">${esc(ch)}</span>`,kind:'bin'};
      }
      if(RELATION_OPS.has(ch))return{html:`<span class="m-rel">${esc(ch)}</span>`,kind:'rel'};
      if(ch==='('||ch==='['||ch==='（'||ch==='【')return{html:`<span class="m-open">${esc(ch)}</span>`,kind:'open'};
      if(ch===')'||ch===']'||ch==='）'||ch==='】')return{html:`<span class="m-close">${esc(ch)}</span>`,kind:'close'};
      if(ch===','||ch===';'||ch==='，'||ch==='；'||ch===':')return{html:`<span class="m-punct">${esc(ch)}</span>`,kind:'punct'};
      return{html:esc(ch),kind:'ord'};
    }
    if(tk.t==='cmd'){
      this.next();
      return this.parseCommand(tk.v,opts);
    }
    this.next();
    return{html:esc(tk.v),kind:'ord'};
  }
  parseCommand(cmd,opts={}){
    if(cmd==='displaystyle'){this.display=true;return{html:'',kind:opts.prevKind??'start',skipScripts:true};}
    if(cmd==='textstyle'||cmd==='scriptstyle'||cmd==='limits'||cmd==='nolimits')return{html:'',kind:opts.prevKind??'start',skipScripts:true};
    if(Object.hasOwn(SPACE_CMDS,cmd))return{html:`<span class="m-sp" style="width:${SPACE_CMDS[cmd]}"></span>`,kind:opts.prevKind??'ord'};
    if(cmd==='{'||cmd==='}')return{html:`<span class="m-punct">${cmd}</span>`,kind:cmd==='{'?'open':'close'};
    if(cmd==='|')return{html:'<span class="m-punct">‖</span>',kind:'ord'};
    if(cmd==='%'||cmd==='$'||cmd==='_'||cmd==='&'||cmd==='#')return{html:esc(cmd),kind:'ord'};
    if(cmd==='\\')return{html:'<br>',kind:'start'};

    if(cmd==='not'){
      const nx=this.peekNonWs();
      if(nx?.t==='cmd'&&nx.v==='in'){this.skipWs();this.next();return{html:'<span class="m-rel">∉</span>',kind:'rel'};}
      if(nx?.t==='sym'&&nx.v==='='){this.skipWs();this.next();return{html:'<span class="m-rel">≠</span>',kind:'rel'};}
      return{html:'<span class="m-rel"≯</span>',kind:'ord'};
    }

    if(cmd==='frac'||cmd==='dfrac'||cmd==='tfrac'){
      this.tall=true;
      const num=this.parseArg();
      const den=this.parseArg();
      return{html:`<span class="m-frac"><span class="m-num">${num}</span><span class="m-den">${den}</span></span>`,kind:'ord'};
    }
    if(cmd==='binom'){
      this.tall=true;
      const top=this.parseArg();
      const bot=this.parseArg();
      return{html:`<span class="m-fenced">${renderDelim('(',true)}<span class="m-binom"><span class="m-btop">${top}</span><span class="m-bbot">${bot}</span></span>${renderDelim(')',true)}</span>`,kind:'ord'};
    }
    if(cmd==='sqrt'){
      const idx=this.readOptArg();
      const body=this.parseArg();
      const idxHtml=idx!==null?`<sup class="m-sqrt-idx">${idx}</sup>`:'';
      return{html:`<span class="m-sqrt">${idxHtml}<span class="m-sqrt-rad" aria-hidden="true">${SQRT_SVG}</span><span class="m-sqrt-body">${body}</span></span>`,kind:'ord'};
    }
    if(cmd==='xrightarrow'||cmd==='xleftarrow'){
      const below=this.readOptArg();
      const above=this.parseArg({style:'rm'});
      const isLeft=cmd==='xleftarrow';
      return{html:`<span class="m-xarrow${isLeft?' is-left':''}"><span class="m-xarrow-top">${above}</span><span class="m-xarrow-line" aria-hidden="true"></span>${below!==null?`<span class="m-xarrow-bot">${below}</span>`:''}</span>`,kind:'rel'};
    }
    if(cmd==='bar'||cmd==='overline'){
      const body=this.parseArg();
      return{html:`<span class="m-overbar">${body}</span>`,kind:'ord'};
    }
    if(cmd==='underline'){
      const body=this.parseArg();
      return{html:`<span class="m-underline">${body}</span>`,kind:'ord'};
    }
    if(cmd==='overrightarrow'||cmd==='vec'){
      const body=this.parseArg();
      return{html:`<span class="m-vec"><span class="m-vec-arrow" aria-hidden="true">→</span><span class="m-vec-body">${body}</span></span>`,kind:'ord'};
    }
    if(cmd==='hat'||cmd==='widehat'){
      const body=this.parseArg();
      return{html:`<span class="m-accent" data-acc="^">${body}</span>`,kind:'ord'};
    }
    if(cmd==='tilde'||cmd==='widetilde'){
      const body=this.parseArg();
      return{html:`<span class="m-accent" data-acc="~">${body}</span>`,kind:'ord'};
    }
    if(cmd==='mathbf'||cmd==='boldsymbol'||cmd==='bm')return{html:`<span class="m-bf">${this.parseArg({style:'bf'})}</span>`,kind:'ord'};
    if(cmd==='mathbb')return{html:this.parseArg({style:'bb'}),kind:'ord'};
    if(cmd==='mathrm'||cmd==='textrm'||cmd==='operatorname')return{html:`<span class="m-rm">${this.parseArg({style:'rm'})}</span>`,kind:'ord'};
    if(cmd==='mathsf')return{html:`<span class="m-sf">${this.parseArg({style:'sf'})}</span>`,kind:'ord'};
    if(cmd==='mathcal')return{html:`<span class="m-cal">${this.parseArg({style:'cal'})}</span>`,kind:'ord'};
    if(cmd==='mathit')return{html:`<span class="m-it">${this.parseArg({style:'it'})}</span>`,kind:'ord'};
    if(cmd==='mathtt')return{html:`<span class="m-tt">${this.parseArg({style:'tt'})}</span>`,kind:'ord'};
    if(cmd==='text'||cmd==='textbf'||cmd==='textit')return{html:`<span class="m-text">${this.parseTextArg()}</span>`,kind:'ord'};
    if(cmd==='tag')return{html:`<span class="m-tag">(${this.parseTextArg()})</span>`,kind:'ord'};

    if(cmd==='left'){
      this.skipWs();
      const openDelim=normalizeDelim(this.next());
      const prevTall=this.tall;
      this.tall=false;
      const inner=this.parseSeq({stop:t=>t.t==='cmd'&&t.v==='right'});
      let closeDelim='';
      if(this.peek()?.t==='cmd'&&this.peek().v==='right'){
        this.next();this.skipWs();
        closeDelim=normalizeDelim(this.next());
      }
      const isTall=this.tall||/m-frac|m-mat|m-cases|m-binom|m-op-stack/.test(inner);
      this.tall=prevTall||isTall;
      return{html:`<span class="m-fenced${isTall?' is-tall':''}">${renderDelim(openDelim,isTall)}<span class="m-fenced-body">${inner}</span>${renderDelim(closeDelim,isTall)}</span>`,kind:'ord'};
    }
    if(cmd==='begin')return this.parseEnv();

    if(Object.hasOwn(BIG_OPS,cmd)){
      const op=BIG_OPS[cmd];
      const cls=op.kind==='int'?'m-big-int':op.kind==='sym'?'m-big-sym':'m-fn';
      return{html:`<span class="${cls}">${op.text}</span>`,kind:'op',bigOp:true,limits:op.limits,opKind:op.kind};
    }
    if(FUNCTIONS.has(cmd)){
      const pad=cmd==='bmod'?' m-bmod':'';
      return{html:`<span class="m-fn${pad}">${cmd==='bmod'?'mod':esc(cmd)}</span>`,kind:'op'};
    }
    if(Object.hasOwn(SYMBOLS,cmd)){
      const ch=SYMBOLS[cmd];
      if(RELATION_OPS.has(ch))return{html:`<span class="m-rel">${ch}</span>`,kind:'rel'};
      if(BINARY_OPS.has(ch))return{html:`<span class="m-bin">${ch}</span>`,kind:'bin'};
      return{html:`<span class="m-sym">${ch}</span>`,kind:'ord'};
    }
    return{html:`<span class="m-rm">\\${esc(cmd)}</span>`,kind:'ord'};
  }
  parseEnv(){
    const env=this.readBracedRaw();
    let colSpec='';
    if(env==='array')colSpec=this.readBracedRaw();
    this.tall=true;
    const rows=[[]];
    while(this.pos<this.toks.length){
      const tk=this.peek();
      if(tk?.t==='cmd'&&tk.v==='end'){
        this.next();
        this.readBracedRaw();
        break;
      }
      if(tk?.t==='&'){
        this.next();
        rows[rows.length-1].push('');
        continue;
      }
      if(tk?.t==='cmd'&&tk.v==='\\'){
        this.next();
        this.readOptArg();
        rows.push([]);
        continue;
      }
      const before=this.pos;
      const cell=this.parseSeq({stop:t=>t.t==='&'||(t.t==='cmd'&&(t.v==='\\'||t.v==='end'))});
      const row=rows[rows.length-1];
      if(this.pos===before){
        const stuck=this.next();
        const plain=stuck?`<span class="m-rm">${esc(stuck.t==='cmd'?'\\'+stuck.v:stuck.v)}</span>`:'';
        if(row.length===0)row.push(plain);
        else row[row.length-1]+=plain;
        continue;
      }
      if(row.length===0)row.push(cell);
      else row[row.length-1]+=cell;
    }
    while(rows.length>1&&rows[rows.length-1].every(c=>!c.trim()))rows.pop();
    const aligns=[],bars=new Set();
    if(colSpec){
      let col=0;
      for(const ch of colSpec){
        if(ch==='|')bars.add(col);
        else if(ch==='l'||ch==='c'||ch==='r'){aligns.push(ch);col++;}
      }
    }
    const isCases=env==='cases';
    const tbody=rows.map(cells=>`<span class="m-tr">${cells.map((c,idx)=>{
      const al=isCases?'l':(aligns[idx]??'c');
      const cls=`m-td m-td-${al}${bars.has(idx)?' m-td-bar':''}`;
      return`<span class="${cls}">${c}</span>`;
    }).join('')}</span>`).join('');
    const table=`<span class="m-mat${isCases?' m-cases':''}" role="presentation">${tbody}</span>`;
    const delims={pmatrix:['(',')'],bmatrix:['[',']'],vmatrix:['|','|'],Bmatrix:['{','}'],Vmatrix:['‖','‖'],cases:['{','']}[env]??['',''];
    return{html:`<span class="m-fenced is-tall">${renderDelim(delims[0],true)}${table}${renderDelim(delims[1],true)}</span>`,kind:'ord'};
  }
}

export function renderTeX(src,options={}){
  const opts=options??{};
  const display=Boolean(opts.display);
  const raw=String(src??'').trim();
  if(!raw)return'';
  const parser=new TeXParser(raw,display);
  const body=parser.parseSeq();
  return display?`<span class="math-block" role="math">${body}</span>`:`<span class="math-inline" role="math">${body}</span>`;
}

const KNOWN_N_CMDS=/^\\(?:ne(?:q|g)?|nu|nabla|notin|natural|newline|not(?![A-Za-z]))/;

function normalizeSource(raw){
  let s=String(raw??'');
  // 1. Clean stray ANSI terminal escapes used in chemistry reaction conditions
  if(s.includes('\u001b')){
    s=s.replace(/\u001b\[[0-9;]*m([^\u001b\n→]{1,24})\u001b\[0m\s*→?/g,(_,cond)=>`\\(\\xrightarrow{${cond.trim()}}\\)`);
    s=s.replace(/\u001b\[0m(?:\u001b\[0m)*\s*→/g,'→');
    s=s.replace(/\u001b\[([^\u001b\]\n]{1,20})\]\u001b\[([^\u001b\]\n]{1,20})\]/g,(_,top,bot)=>`\\(\\xrightarrow[${bot.trim()}]{${top.trim()}}\\)`);
    s=s.replace(/\u001b\[\?\]/g,'→');
    s=s.replace(/\u001b\[[0-9;?]*[A-Za-z]?/g,'');
  }
  // 2. Turn literal \n (two characters) into real newline unless starting a LaTeX \n* command
  s=s.replace(/\\n(?=[A-Za-z]*)/g,(m,off)=>KNOWN_N_CMDS.test(s.slice(off))?m:'\n');
  return s;
}

function findBalancedEnd(str,start,openCh,closeCh){
  let depth=0;
  for(let i=start;i<str.length;i++){
    if(str[i]==='\\'&&i+1<str.length){i++;continue;}
    if(str[i]===openCh)depth++;
    else if(str[i]===closeCh){depth--;if(depth===0)return i+1;}
  }
  return -1;
}

function consumeBareArg(str,pos){
  let i=pos;
  while(i<str.length&&str[i]===' ')i++;
  if(i>=str.length)return pos;
  if(str[i]==='{'){
    const end=findBalancedEnd(str,i,'{','}');
    return end>0?end:pos;
  }
  if(str[i]==='\\'&&i+1<str.length&&/[A-Za-z]/.test(str[i+1])){
    let j=i+1;
    while(j<str.length&&/[A-Za-z]/.test(str[j]))j++;
    return j;
  }
  return i+1;
}

function consumeBareScripts(str,pos){
  let i=pos;
  while(i<str.length){
    if(str[i]==='^'||str[i]==='_'){
      const end=consumeBareArg(str,i+1);
      if(end>i+1){i=end;continue;}
    }
    break;
  }
  return i;
}

function consumeBareLatex(str,start){
  const tail=str.slice(start);
  const envM=tail.match(/^\\begin\{([a-zA-Z*]+)\}/);
  if(envM){
    const close=`\\end{${envM[1]}}`;
    const endIdx=str.indexOf(close,start+envM[0].length);
    if(endIdx>=0)return endIdx+close.length;
  }
  if(tail.startsWith('\\left')){
    // Find matching \right<delim>
    let depth=0,i=start;
    while(i<str.length){
      if(str.startsWith('\\left',i)){depth++;i+=5;continue;}
      if(str.startsWith('\\right',i)){
        depth--;i+=6;
        if(str[i]==='\\'&&i+1<str.length)i+=2;
        else if(i<str.length)i+=1;
        if(depth===0)return consumeBareScripts(str,i);
        continue;
      }
      i++;
    }
  }
  const cmdM=tail.match(/^\\([A-Za-z]+|[,;:! ])/);
  if(!cmdM)return -1;
  const cmd=cmdM[1];
  if(!KNOWN_CMDS.has(cmd))return -1;
  let i=start+cmdM[0].length;
  if(cmd==='frac'||cmd==='dfrac'||cmd==='tfrac'||cmd==='binom'){
    i=consumeBareArg(str,i);
    i=consumeBareArg(str,i);
    return consumeBareScripts(str,i);
  }
  if(cmd==='sqrt'||cmd==='xrightarrow'||cmd==='xleftarrow'){
    let j=i;
    while(j<str.length&&str[j]===' ')j++;
    if(str[j]==='['){
      const endB=findBalancedEnd(str,j,'[',']');
      if(endB>0)i=endB;
    }
    i=consumeBareArg(str,i);
    return consumeBareScripts(str,i);
  }
  if(cmd==='bar'||cmd==='overline'||cmd==='underline'||cmd==='overrightarrow'||cmd==='vec'||cmd==='hat'||cmd==='widehat'||cmd==='tilde'||cmd==='widetilde'||cmd==='mathbf'||cmd==='boldsymbol'||cmd==='bm'||cmd==='mathbb'||cmd==='mathrm'||cmd==='textrm'||cmd==='mathsf'||cmd==='mathcal'||cmd==='mathit'||cmd==='mathtt'||cmd==='text'||cmd==='textbf'||cmd==='textit'||cmd==='operatorname'){
    i=consumeBareArg(str,i);
    return consumeBareScripts(str,i);
  }
  return consumeBareScripts(str,i);
}

function renderProseSegment(text){
  const out=[];
  let i=0,n=text.length,buf='';
  const flush=()=>{
    if(!buf)return;
    out.push(formatPlainScripts(buf));
    buf='';
  };
  while(i<n){
    if(text[i]==='\\'){
      const end=consumeBareLatex(text,i);
      if(end>i){
        flush();
        out.push(renderTeX(text.slice(i,end),{display:false}));
        i=end;
        continue;
      }
    }
    // Braced superscripts/subscripts in prose like e^{x\ln a}, A^{-1}, (AB)_{2,1}, f_{xx}, y^{-1}
    if((text[i]==='^'||text[i]==='_')&&i+1<n&&text[i+1]==='{'){
      const end=findBalancedEnd(text,i+1,'{','}');
      if(end>i+2){
        flush();
        const inner=text.slice(i+2,end-1);
        const rendered=new TeXParser(inner,false).parseSeq();
        out.push(text[i]==='^'?`<sup class="m-sup">${rendered}</sup>`:`<sub class="m-sub">${rendered}</sub>`);
        i=end;
        continue;
      }
    }
    buf+=text[i];
    i++;
  }
  flush();
  return out.join('');
}

function formatPlainScripts(text){
  let s=esc(text);
  // OCR Markdown bold **N** and italic *x* / *π* (safe symmetric tokens)
  s=s.replace(/\*\*([A-Za-z0-9α-ωΑ-Ωπ]+)\*\*/g,'<strong>$1</strong>');
  s=s.replace(/(^|[\s(（[【,，。；：+\-−=≤≥<>])\*([A-Za-zα-ωΑ-Ωπ]{1,3})\*(?=[\s)）\]】,，。；：+\-−=≤≥<>0-9]|$)/g,'$1<var class="m-var">$2</var>');
  // Plain ASCII superscripts: 10^-5, 10^23, (1/2)^2, x^2, a^x, A^*, (1-p)^2
  s=s.replace(/([A-Za-z0-9)）\]α-ωΑ-Ωλ])\^(-?\d+|[a-zA-Z*]|\([a-zA-Z0-9+\-−/]+\))/g,(_,base,exp)=>`${base}<sup class="m-sup">${exp.replace(/^-/,'−')}</sup>`);
  // Plain single-base subscripts: N_A, V_m, P_2, R_1, X_i, f_x, λ̂_ML (never matches snake_case like total_score)
  s=s.replace(/(^|[^A-Za-z0-9_])([A-Za-zλμσπ]\u0302?)_([0-9]+|[A-Za-z]{1,2})(?![A-Za-z0-9_])/g,'$1$2<sub class="m-sub">$3</sub>');
  // Paragraph breaks and single line breaks
  s=s.replace(/\n{2,}/g,'<span class="m-pbreak"></span>');
  s=s.replace(/\n/g,'<br>');
  return s;
}

export function renderRichText(raw){
  const s=normalizeSource(raw);
  if(!s)return'';
  const out=[];
  let i=0,n=s.length,proseStart=0;
  const flushProse=end=>{
    if(end>proseStart)out.push(renderProseSegment(s.slice(proseStart,end)));
  };
  while(i<n){
    if(s[i]==='\\'&&i+1<n&&(s[i+1]==='['||s[i+1]==='(')){
      const isDisplay=s[i+1]==='[';
      const close=isDisplay?'\\]':'\\)';
      const end=s.indexOf(close,i+2);
      if(end>i+2){
        flushProse(i);
        out.push(renderTeX(s.slice(i+2,end),{display:isDisplay}));
        i=end+2;
        proseStart=i;
        continue;
      }
    }
    if(s[i]==='$'&&(i===0||s[i-1]!=='\\')){
      if(s[i+1]==='$'){
        const end=s.indexOf('$$',i+2);
        if(end>i+2){
          flushProse(i);
          out.push(renderTeX(s.slice(i+2,end),{display:true}));
          i=end+2;
          proseStart=i;
          continue;
        }
      }else{
        let end=i+1;
        while(end<n){
          if(s[end]==='\\'&&end+1<n){end+=2;continue;}
          if(s[end]==='$')break;
          end++;
        }
        if(end<n&&end>i+1){
          const body=s.slice(i+1,end);
          if(!body.includes('\n')){
            flushProse(i);
            out.push(renderTeX(body,{display:false}));
            i=end+1;
            proseStart=i;
            continue;
          }
        }
      }
    }
    i++;
  }
  flushProse(n);
  return out.join('');
}
