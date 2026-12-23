import test from 'node:test';import assert from 'node:assert/strict';
import {groupTextbooks,catalogForGroup,editionLabel,publisherLabel,volumeLabel,sourceUrl} from '../web/textbook-views.mjs';
const book={textbook_id:'book-a',publisher:'人民教育出版社',grade:'grade3',volume:'vol1'};
const chapter={chapter_id:'main-1',textbook_id:'book-a',order:1};
const source={source_id:'source-a',textbook:{...book,textbook_id:'source-book'},existing_textbook_ids:['book-a'],preferred_textbook_id:'book-a',
  chapters:[{chapter_id:'source-2',textbook_id:'source-book',order:2},{chapter_id:'source-1',textbook_id:'source-book',order:1}],chapterConcepts:{'source-2':[{id:3}]}};
const resources={textbooks:[book],chapters:[chapter],chapterConcepts:{'main-1':[{id:1}]},sourceViews:[source]};
test('a newly covered source with no canonical counterpart remains browsable',()=>{
  const independent={...source,existing_textbook_ids:[],preferred_textbook_id:null};
  const input={textbooks:[],chapters:[],chapterConcepts:{},sourceViews:[independent]};
  const [group]=groupTextbooks(input,{sourceTeaches:[{source_id:'source-a',from:'source-2'}]});
  assert(group);assert.equal(group.sourceOnly,true);assert.equal(group.book.textbook_id,'source-book');
  assert.equal(group.sources.length,1);assert.strictEqual(catalogForGroup(input,group).chapters,source.chapters);
  assert.equal(catalogForGroup(input,group,'canonical').source.source_id,'source-a');
});
test('a Concept can find a source linked to a textbook in another subject',()=>{
  const input={...resources,textbooks:[],linkedTextbooks:[book]};
  const [group]=groupTextbooks(input,{sourceTeaches:[{source_id:'source-a',from:'source-2'}]});
  assert.equal(group.book.textbook_id,'book-a');assert.equal(group.sourceOnly,false);
  assert.equal(group.canonicalAvailable,false);
  assert.equal(catalogForGroup(input,group).source.source_id,'source-a');
  assert.equal(catalogForGroup(input,group,'canonical').source.source_id,'source-a');
});
test('a concept with only source mappings reaches an existing book and opens that source',()=>{
  const groups=groupTextbooks(resources,{teaches:[],sourceTeaches:[{source_id:'source-a',from:'source-2'}]});
  assert.equal(groups.length,1);assert.equal(groups[0].book.textbook_id,'book-a');
  const selected=catalogForGroup(resources,groups[0]);assert.equal(selected.source.source_id,'source-a');
  assert.strictEqual(selected.chapters,source.chapters);assert.deepEqual(selected.chapterConcepts,source.chapterConcepts);
  assert.strictEqual(catalogForGroup(resources,groups[0],'canonical').chapters,resources.chapters);
});
test('a source is not counted as another book and its chapter order is not mixed into the main catalog',()=>{
  const before=JSON.stringify(resources),groups=groupTextbooks(resources,{teaches:[{from:'main-1'}],sourceTeaches:[{source_id:'source-a',from:'source-2'}]});
  assert.equal(groups.length,1);assert.equal(groups[0].sources.length,1);
  assert.strictEqual(catalogForGroup(resources,groups[0]).chapters,resources.chapters);
  assert.strictEqual(catalogForGroup(resources,groups[0],'source-a').chapters,source.chapters);
  assert.equal(JSON.stringify(resources),before);
});
test('a series linked to multiple edition records is represented once for a source-only concept',()=>{
  const second={...book,textbook_id:'book-b'},ambiguous={...source,existing_textbook_ids:['book-a','book-b'],preferred_textbook_id:null};
  const groups=groupTextbooks({...resources,textbooks:[book,second],sourceViews:[ambiguous]},{sourceTeaches:[{source_id:'source-a',from:'source-2'}]});
  assert.equal(groups.length,1);assert.deepEqual(groups[0].sources[0].existing_textbook_ids,['book-a','book-b']);
});
test('unknown editions and source URLs are displayed without invented metadata',()=>{
  assert.equal(editionLabel(book),'版次未确认');assert.equal(editionLabel({...book,edition:'2013'}),'目录版本 2013');
  assert.equal(sourceUrl({source_url:'javascript:alert(1)'}),null);
  assert.equal(sourceUrl({source_url:'https://example.com/ChinaTextbook/book'}),null);
  assert.equal(sourceUrl({source_url:'https://github.com/TapXWorld/ChinaTextbook/blob/hash/book.pdf'}),'https://github.com/TapXWorld/ChinaTextbook/blob/hash/book.pdf');
  assert.equal(sourceUrl({source_url:'https://www.renjiaoshe.com/jiaocai/2092.html'}),'https://www.renjiaoshe.com/jiaocai/2092.html');
  assert.equal(sourceUrl({source_url:'https://www.seph.com.cn/'}),'https://www.seph.com.cn/');
});
test('module textbooks do not invent a grade when none is specified',()=>{
  assert.equal(volumeLabel({grade:null,volume:'m1',volume_label:'必修1 数据与计算'}),'必修1 数据与计算');
  assert.equal(volumeLabel({grade:null,volume:'m1'}),'m1');
  assert.equal(volumeLabel({grade:'grade3',volume:'vol1'}),'3 年级 · vol1');
  assert.equal(volumeLabel({}),'册次待确认');
});
test('sources with an unconfirmed publisher remain browsable without altering metadata',()=>{
  const unknown={...source,source_id:'unknown',textbook:{textbook_id:'unconfirmed'},existing_textbook_ids:[],preferred_textbook_id:null};
  const input={...resources,sourceViews:[source,unknown]},before=JSON.stringify(input);
  const groups=groupTextbooks(input,{sourceTeaches:[{source_id:'unknown',from:'source-2'},{source_id:'source-a',from:'source-2'}]});
  assert.equal(groups.length,2);assert.equal(groups[0].book.textbook_id,'book-a');
  assert.equal(publisherLabel(groups[1].book),'出版社待确认');assert.equal(publisherLabel({publisher:'   '}),'出版社待确认');
  assert.equal(publisherLabel(book),'人民教育出版社');assert.equal(catalogForGroup(input,groups[1]).source.source_id,'unknown');
  assert.equal(JSON.stringify(input),before);
});
test('unmatched sourceTeaches and partial or null inputs do not create phantom groups or throw',()=>{
  assert.deepEqual(groupTextbooks(null,null),[]);
  assert.deepEqual(groupTextbooks(resources,null),[]);
  assert.deepEqual(groupTextbooks({},{}),[]);
  assert.deepEqual(groupTextbooks(resources,{sourceTeaches:[{source_id:'source-a',from:'missing-chapter'}]}),[]);
});
