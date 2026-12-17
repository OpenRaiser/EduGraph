import test from 'node:test';
import assert from 'node:assert/strict';
import { openRelease } from '../scripts/edugraph.mjs';
import { createMcpHandler } from '../scripts/mcp.mjs';

const numbers = 'mathematics.primary.number-and-algebra.number-and-operations.whole-numbers.numbers-up-to-10000';
const coordinates = 'mathematics.junior.geometry.shapes-and-coordinates.one-to-one-point-coordinate-correspondence';
const equation = 'mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable';
const older = 'renjiao-2013.mathematics.junior.g7-vol1';
const latest = 'renjiao-2022.mathematics.junior.g7-vol1';
const release = await openRelease();

test('resources merges repeated matches for a volume without rewriting chapter evidence', async () => {
  const id = 'beijing-ctfd7fabc5.mathematics.primary.g2-vol2';
  const source = 'chinatextbook-source-7f4764ce20a4add41008';
  const result = await release.resources(numbers);
  const books = result.unified_volumes.filter(v => v.textbook_id === id);
  assert.equal(books.length, 1);
  assert.equal(books[0].has_canonical_match, true);
  assert.deepEqual(books[0].matched_source_ids, [source]);
  assert.equal(result.textbooks.filter(t => t.textbook_id === id && !t.method?.startsWith('chapter-')).length, 2);
  const sourceRows = result.source_catalogs.filter(t => t.source_id === source && !t.method?.startsWith('chapter-'));
  assert.equal(sourceRows.length, 2);
  assert.ok(sourceRows.every(t => t.uncertain && t.textbook_id !== id));
});

test('edition preference never transfers an older textbook hit to the newest edition', async () => {
  const both = (await release.resources(equation)).unified_volumes;
  const current = both.findIndex(v => v.textbook_id === latest);
  assert.ok(current >= 0 && both[current].preferred);
  assert.ok(current < both.findIndex(v => v.textbook_id === older));
  const onlyOld = (await release.resources(coordinates)).unified_volumes;
  const hit = onlyOld.find(v => v.textbook_id === older);
  assert.equal(hit.preferred, false);
  assert.equal(hit.preferred_textbook_id, latest);
  assert.ok(!onlyOld.some(v => v.textbook_id === latest));
});

test('source-only evidence stays distinguishable in the unified catalog', async () => {
  const result = await release.resources('fine-arts.primary.fine-arts.everyday-beauty.beauty-of-color');
  const id = 'chinatextbook-source-f855e9cfda09371bf0ca';
  const hit = result.unified_volumes.find(v => v.matched_source_ids.includes(id));
  assert.equal(hit.has_canonical_match, false);
  assert.equal(hit.volume_label, '一年级上册');
  assert.equal(result.source_catalogs.find(t => t.source_id === id).volume_label, hit.volume_label);
});

test('MCP caps edition results and each evidence list independently, including zero', async () => {
  const handler = createMcpHandler();
  const full = await release.resources(numbers);
  for (const limit of [0, 2]) {
    const call = await handler.handleMessage({
      id: limit + 1, jsonrpc: '2.0', method: 'tools/call',
      params: { name: 'edugraph_resources', arguments: { concept_key: numbers, max_textbooks: limit } },
    });
    const result = JSON.parse(call.result.content[0].text);
    for (const field of ['unified_volumes', 'textbooks', 'source_catalogs']) {
      assert.equal(result.counts[field], full[field].length);
      assert.deepEqual(result[field], full[field].slice(0, limit));
    }
  }
});
