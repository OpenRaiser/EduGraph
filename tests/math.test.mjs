import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {renderTeX,renderRichText} from '../web/math.mjs';

test('renderTeX handles fractions, binomials, roots, limits, matrices, arrays, cases, and arrows',()=>{
  const frac=renderTeX('\\frac{\\sin(5x)}{2x}');
  assert.match(frac,/class="m-frac"/);
  assert.match(frac,/class="m-fn">sin/);
  assert.doesNotMatch(frac,/\\frac|\\sin/);

  const shortFrac=renderTeX('\\frac12');
  assert.match(shortFrac,/m-num[^>]*>.*1.*<\/span><span class="m-den">.*2/);

  const lim=renderTeX('\\displaystyle \\lim_{x\\to 0}(1-3x)^{2/x}');
  assert.match(lim,/class="m-op-stack"/);
  assert.match(lim,/→/);
  assert.match(lim,/<sup class="m-sup">/);

  const binom=renderTeX('P(X=k)=\\binom{n}{k}p^k(1-p)^{n-k}');
  assert.match(binom,/class="m-binom"/);
  assert.doesNotMatch(binom,/\\binom/);

  const mat=renderTeX('A=\\begin{pmatrix}1&2\\\\0&1\\end{pmatrix}');
  assert.match(mat,/class="m-mat"/);
  assert.match(mat,/m-delim-svg/);
  assert.doesNotMatch(mat,/\\begin|\\end|<table/);

  const aug=renderTeX('\\left[\\begin{array}{ccc|c}1&1&1&2\\\\2&3&1&5\\end{array}\\right]');
  assert.match(aug,/m-td-bar/);
  assert.doesNotMatch(aug,/\\begin|\\left|\\right/);

  const cases=renderTeX('\\begin{cases}x+2,&x<1,\\\\x^2,&x\\ge 1.\\end{cases}',{display:true});
  assert.match(cases,/class="math-block"/);
  assert.match(cases,/m-cases/);
  assert.match(cases,/≥/);

  const root=renderTeX('\\sqrt{(x_1-x_2)^2+(y_1-y_2)^2}');
  assert.match(root,/class="m-sqrt"/);
  assert.match(root,/m-sqrt-svg/);

  const arrow=renderTeX('\\xrightarrow{点燃}');
  assert.match(arrow,/class="m-xarrow"/);
  assert.match(arrow,/点燃/);

  const bb=renderTeX('\\mathbb{R},\\mathbf a,\\bar X,\\overrightarrow{AB}');
  assert.match(bb,/ℝ/);
  assert.match(bb,/class="m-bf"/);
  assert.match(bb,/class="m-overbar"/);
  assert.match(bb,/class="m-vec"/);
});

test('renderRichText handles delimited, bare LaTeX, plain scripts, ANSI chemistry, newlines, and safe boundaries',()=>{
  // Primary math bare fractions
  const primary=renderRichText('计算：1.2＋\\frac{3}{4}×（2.4－\\frac{1}{2}）。');
  assert.match(primary,/m-frac/);
  assert.doesNotMatch(primary,/\\frac/);

  // University inline \(...\) and display \[...\] and $...$ and $$...$$
  const mixed=renderRichText('设 \\(f(x)=\\frac{1}{x}\\)，且 $A\\cup B$，求：\\[\\begin{cases}2x+3y=7,\\\\x-y=1.\\end{cases}\\]');
  assert.match(mixed,/math-inline/);
  assert.match(mixed,/math-block/);
  assert.match(mixed,/∪/);
  assert.doesNotMatch(mixed,/\\\(|\\\)|\\\[|\\\]|\\begin|\\frac|\\cup/);

  // Plain ASCII superscripts & subscripts vs snake_case identifiers
  const chem=renderRichText('稀释液 10^-5，浓度 8.6×10^7，公式 n=N/N_A=V/V_m，变量 total_score 和 student_count。');
  assert.match(chem,/10<sup class="m-sup">−5<\/sup>/);
  assert.match(chem,/10<sup class="m-sup">7<\/sup>/);
  assert.match(chem,/N<sub class="m-sub">A<\/sub>/);
  assert.match(chem,/V<sub class="m-sub">m<\/sub>/);
  assert.ok(chem.includes('total_score')&&chem.includes('student_count'));

  // Set difference A\B and A\(B∪C) must NOT break
  const setDiff=renderRichText('证明集合等式：A\\(B∪C)=(A\\B)∩(A\\C)。');
  assert.ok(setDiff.includes('A\\(B∪C)=(A\\B)∩(A\\C)'));

  // Stray ANSI escapes in chemistry equations become clean reaction arrows
  const ansi1=renderRichText('CH₄＋Cl₂  \u001b[32m光照\u001b[0m→CH₃Cl＋HCl');
  assert.match(ansi1,/m-xarrow/);
  assert.match(ansi1,/光照/);
  assert.doesNotMatch(ansi1,/\u001b/);

  const ansi2=renderRichText('2H₂O₂  \u001b[MnO₂]\u001b[加热] 2H₂O＋O₂↑');
  assert.match(ansi2,/m-xarrow-top">.*MnO.*₂/);
  assert.match(ansi2,/m-xarrow-bot">加热/);

  // Literal \n becomes <br> while \neq stays ≠
  const nl=renderRichText('（1）第一问。\\n（2）且 \\(x\\neq 0\\)。');
  assert.match(nl,/<br>/);
  assert.match(nl,/≠/);
  assert.doesNotMatch(nl,/\\n/);

  // Null/XSS safety
  assert.equal(renderRichText(null),'');
  assert.equal(renderTeX(undefined,null),'');
  const xss=renderRichText('<img src=x onerror=alert(1)> \\(x<1\\)');
  assert.doesNotMatch(xss,/<img/i);
  assert.match(xss,/&lt;img/);
  for(const malformed of [
    '\\begin{pmatrix} a} & b \\end{pmatrix}',
    '\\begin{cases} x \\right) & y \\end{cases}',
    '\\begin{bmatrix} 1 & 2 \\\\ } \\right.',
    '\\left( a + b }',
    '\\frac{1}{\\begin{array}{c} x} \\end{array}}'
  ]){
    const out=renderTeX(malformed);
    assert.equal(typeof out,'string');
    assert.ok(out.length>0);
  }
});

test('Full dataset sweep leaves zero unrendered LaTeX commands or ANSI escapes across all built shards and standards',async()=>{
  const manifest=JSON.parse(await readFile(new URL('../dist/data/manifest.json',import.meta.url),'utf8'));
  const standards=JSON.parse(await readFile(new URL('../dist/data/standards.json',import.meta.url),'utf8'));
  const leaked=[];
  const badRe=/\\(?:frac|dfrac|tfrac|binom|sqrt|begin|end|left|right|lim|sum|int|sin|cos|tan|ln|log|xrightarrow|overrightarrow|bar|mathbf|mathbb|mathrm|mathsf|operatorname|alpha|beta|gamma|lambda|pi|sigma|Delta|Omega|cup|cap|subset|in|to|ge|le|geq|leq|geqslant|leqslant|ne|neq|times|cdot|quad|infty|partial|varnothing)\b|\u001b/;

  const check=(loc,raw)=>{
    if(!raw||typeof raw!=='string')return;
    const html=renderRichText(raw);
    const m=badRe.exec(html);
    if(m&&leaked.length<10)leaked.push({loc,match:m[0],snippet:raw.slice(0,140)});
  };

  for(const s of standards)check(`standard:${s.id}`,s.text);
  for(const scope of manifest.scopes){
    const shard=JSON.parse(await readFile(new URL(`../dist/data/resources/${scope.subject}/${scope.stage}.json`,import.meta.url),'utf8'));
    for(const [cid,entry]of Object.entries(shard.concepts)){
      for(const k of entry.keypoints??[]){check(`${scope.subject}/${scope.stage}:${cid}:kp`,k.title);check(`${scope.subject}/${scope.stage}:${cid}:kp`,k.body);}
      for(const e of entry.exercises??[]){
        check(`${scope.subject}/${scope.stage}:${cid}:ex`,e.stem);
        check(`${scope.subject}/${scope.stage}:${cid}:ex`,e.explanation);
        if(typeof e.answer==='string')check(`${scope.subject}/${scope.stage}:${cid}:ex`,e.answer);
        for(const c of e.choices??[])check(`${scope.subject}/${scope.stage}:${cid}:ex`,typeof c==='string'?c:c.text);
      }
    }
  }
  assert.deepEqual(leaked,[]);
});

test('mathcal, mathit, mathtt, and bare bm render cleanly without leaking LaTeX backslashes',()=>{
  const cal=renderRichText('$\\mathcal{F}(x) + \\mathit{diff} + \\mathtt{code}$');
  assert.doesNotMatch(cal,/\\(?:mathcal|mathit|mathtt)/);
  assert.match(cal,/class="m-cal"/);
  assert.match(cal,/class="m-it"/);
  assert.match(cal,/class="m-tt"/);
  const bareBm=renderRichText('设向量 \\bm{x} 满足 \\mathcal{L}(x)=0');
  assert.doesNotMatch(bareBm,/\\(?:bm|mathcal)/);
  assert.match(bareBm,/class="m-bf"/);
  assert.match(bareBm,/class="m-cal"/);
});
