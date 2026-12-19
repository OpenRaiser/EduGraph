import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {shelfEntries,shelfDialogHtml} from '../web/overview.mjs';
import {unifiedVolumes} from '../web/textbook-views.mjs';

const book={publisher:'人民教育出版社',subject:'mathematics',stage:'junior',grade:'grade7',volume:'vol1',volume_label:'七年级上册'};
const volume=(id,edition,groupId='g7')=>({
  book:{...book,textbook_id:id,edition},groupId,preferred:edition==='2022',sources:[],
  chapters:[{chapter_id:id,level:1}],chapterConcepts:{[id]:[{id:0}]},
});
const shelf=rows=>shelfEntries(rows,book.subject,book.stage,null);
const nodes=[{key:'rational',name:'有理数'},{key:'linear',name:'一元一次方程'}];
const labels={chapters:{main:{title:'第一章 有理数'},other:{title:'第三章 一元一次方程'}}};

test('the shelf shows one preferred card per local group and retains other editions',()=>{
  const latest={...volume('new','2022'),chapters:[]};
  const earlier=volume('old','2013');
  const different={...volume('different','2022','alternative'),book:{...book,textbook_id:'different',variant:'五四制'}};
  const foreign={...earlier,book:{...earlier.book,subject:'geography'}};
  const lower={...latest,book:{...latest.book,stage:'primary'}};
  const cards=shelf([earlier,different,foreign,latest,lower]);
  assert.equal(cards.length,2);
  assert.equal(cards[0].book.textbook_id,'new');
  assert.deepEqual(cards[0].editions.map(e=>e.book.textbook_id),['new','old']);
  assert.equal(cards[1].book.textbook_id,'different');
  assert.match(shelfDialogHtml(cards[0],labels,nodes),/暂未收录本版目录/);
  assert.doesNotMatch(shelfDialogHtml(cards[0],labels,nodes),/data-ov-concept/);
  assert.match(shelfDialogHtml(cards[0],labels,nodes,1),/data-ov-concept="rational"/);
});

test('switching directories only exposes chapters, concepts and links from the selected edition',()=>{
  const earlier=volume('old','2013');
  const latest=volume('main','2022');
  latest.alternatives=[{book:latest.book,source:{source_url:'https://github.com/TapXWorld/ChinaTextbook/blob/abc/other.pdf'},
    chapters:[{chapter_id:'other',level:1,page_start:87}],chapterConcepts:{other:[{id:1}]}}];
  const [card]=shelf([earlier,latest]);
  const main=shelfDialogHtml(card,labels,nodes);
  assert.match(main,/2022 年版（默认）/);
  assert.match(main,/data-toc-catalog/);
  assert.match(main,/第一章 有理数/);
  assert.doesNotMatch(main,/other.pdf|第三章/);
  const alternate=shelfDialogHtml(card,labels,nodes,0,1);
  assert.match(alternate,/第三章 一元一次方程/);
  assert.match(alternate,/P.87/);
  assert.match(alternate,/data-ov-concept="linear"/);
  assert.match(alternate,/other.pdf/);
  assert.match(alternate,/候选知识点关联/);
  assert.doesNotMatch(alternate,/有理数/);
  assert.doesNotMatch(shelfDialogHtml(card,labels,nodes,1),/data-toc-catalog|other.pdf|第三章/);
});

test('the published shelf separates five-four books and uses the corrected source for a fifth-grade cover',async()=>{
  const load=async path=>JSON.parse(await readFile(new URL('../dist/'+path+'.json',import.meta.url),'utf8'));
  const covers=await load('assets/covers/catalog');
  const junior=unifiedVolumes(await load('data/resources/mathematics/junior'));
  const cards=shelfEntries(junior,'mathematics','junior',covers);
  const seventh=cards.find(e=>e.book.textbook_id==='renjiao-2024.mathematics.junior.g7-vol1');
  assert.ok(seventh,'2024 revised edition should be preferred for PEP Grade 7 Math');
  assert.ok(seventh.editions.some(e=>e.book.edition==='2022'));
  assert.ok(seventh.editions.some(e=>e.book.edition==='2013'));
  assert.ok(!seventh.editions.some(e=>e.book.textbook_id.endsWith('-ff')));
  const other=cards.find(e=>e.book.textbook_id==='renjiao-2022.mathematics.junior.g7-vol1-ff');
  assert.ok(other,'five-four volume group must remain an independent default shelf card');
  assert.match(shelfDialogHtml(other,null,[]),/五四制/);
  const english=unifiedVolumes(await load('data/resources/english/primary'));
  const fifth=shelfEntries(english,'english','primary',covers)
    .find(e=>e.book.textbook_id==='chuanjiao-ct99b790ea.english.primary.g5-vol1');
  assert.equal(fifth.book.grade,'grade5');
  assert.match(decodeURIComponent(fifth.cover.source),/（三年级起点）五年级上册/);
});
