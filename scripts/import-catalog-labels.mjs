import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Private catalog inputs are read explicitly. Only verified public chapter IDs
// and short display labels are written; evidence, paths and audit notes stay private.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const numeric = '[0-9０-９一二三四五六七八九十百零〇两壹贰叁肆伍陆柒捌玖拾IVXivx]+';

export function printedNumber(chapter) {
  const sources = [chapter.title, chapter.evidence?.text];
  for (const value of sources) {
    if (typeof value !== 'string') continue;
    const compact = value.trim().replace(/\s+/gu, '');
    for (const pattern of [
      new RegExp(`^第(${numeric})(单元|部分|章|节|课|篇|单元)`, 'u'),
      new RegExp(`^(课题|单元|专题|模块|项目|任务)(${numeric})`, 'u'),
      /^§([0-9]+(?:\.[0-9]+)*)/u,
      /^(?:Chapter|Unit|Lesson|Section)(\d+)/iu,
    ]) {
      const match = compact.match(pattern);
      if (match) return match[0];
    }
    // Decimal section labels require a separator in the original text, so a
    // title beginning with a numerical quantity is not mistaken for its number.
    const decimal = value.trim().match(/^(\d{1,3}(?:\s*\.\s*\d{1,3}){1,3})(?:\s|[、:：])/u);
    if (decimal) return decimal[1].replace(/\s+/gu, '');
  }
  // A standalone source_number may be an OCR page number. Require an actual
  // printed chapter/section prefix above instead of inventing one from metadata.
  return undefined;
}

function records(document) {
  return Array.isArray(document) ? document : Array.isArray(document.records) ? document.records : [document];
}

function cleanTitle(value) {
  if (typeof value !== 'string') return null;
  const title = value.normalize('NFC').trim()
    // Some structured catalog titles still retain TOC leaders and page columns.
    // Removing that suffix preserves the title, without interpreting OCR prose.
    .replace(/(?:[.．·•…!！_—\-�]\s*){3,}.*$/u, '')
    .trim().replace(/\s+/gu, ' ').replace(/\s*[（(]\s*[）)]\s*$/u, '').trim();
  if (!title || title.length > 240 || /[\u0000-\u001f\u007f�]|(?:data\/internal|[A-Z]:[\\/]|https?:\/\/)/iu.test(title)) return null;
  const latinWords = title.match(/[A-Za-z]+/gu) ?? [];
  const fragments = latinWords.filter(word => word.length === 1).length;
  if (fragments >= 6 && fragments / latinWords.length >= 0.25) return null;
  return title;
}

export function collectCatalogLabels(documents, publicChapters, sourceLinks = []) {
  const known = new Map(publicChapters.map(chapter => [chapter.chapter_id, chapter]));
  const sourceByBook = new Map(sourceLinks.map(link => [link.source_textbook_id, link.source_id]));
  const candidates = new Map();
  const stats = { scanned: 0, unknown: 0, identityMismatch: 0, structureMismatch: 0, invalidTitle: 0, conflicts: 0, exported: 0, numbered: 0 };
  for (const document of documents) {
    for (const record of records(document)) {
      const textbookId = record.book?.textbook_id ?? record.textbook_id ?? record.textbook?.textbook_id;
      const sourceId = record.book?.source_id ?? record.source_id;
      const chapters = record.hierarchy?.chapters ?? record.chapters ?? [];
      if (!Array.isArray(chapters)) continue;
      for (const chapter of chapters) {
        stats.scanned++;
        const published = known.get(chapter.chapter_id);
        if (!published) { stats.unknown++; continue; }
        const expectedSource = sourceByBook.get(published.textbook_id);
        if (textbookId !== published.textbook_id || (chapter.textbook_id && chapter.textbook_id !== published.textbook_id) || (expectedSource && sourceId !== expectedSource)) {
          stats.identityMismatch++;
          continue;
        }
        if ((chapter.parent_id ?? null) !== (published.parent_id ?? null) || chapter.level !== published.level || chapter.order !== published.order) {
          stats.structureMismatch++;
          continue;
        }
        const title = cleanTitle(chapter.title);
        if (!title) { stats.invalidTitle++; continue; }
        const number = printedNumber(chapter);
        const label = number ? { title, number } : { title };
        const current = candidates.get(chapter.chapter_id);
        if (!current) candidates.set(chapter.chapter_id, [label]);
        else current.push(label);
      }
    }
  }
  const labels = {};
  for (const [id, variants] of [...candidates].sort(([a], [b]) => a.localeCompare(b, 'en'))) {
    // An unchanged structural ID may have conflicting labels across snapshots.
    // Keep only agreement; never overwrite one source's name with another.
    const titles = new Set(variants.map(label => label.title.replace(/\s+/gu, '')));
    if (titles.size !== 1) { stats.conflicts++; continue; }
    const label = { title: variants.at(-1).title };
    const numbers = [...new Set(variants.map(item => item.number).filter(Boolean))];
    // Prefer the complete printed prefix over a bare, agreeing number.
    const longest = numbers.sort((a, b) => b.length - a.length)[0];
    if (longest && numbers.every(number => number === longest || longest.includes(number))) label.number = longest;
    labels[id] = label;
  }
  stats.exported = Object.keys(labels).length;
  stats.numbered = Object.values(labels).filter(label => label.number).length;
  return { asset: { schema: 1, chapters: labels }, stats };
}

async function jsonl(filename) {
  return (await fs.readFile(filename, 'utf8')).split(/\r?\n/u).filter(line => line.trim()).map(line => JSON.parse(line));
}

async function chapterFiles(directory) {
  const files = [];
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await chapterFiles(filename));
    else if (entry.name === 'chapters.jsonl') files.push(filename);
  }
  return files;
}

async function main(argv) {
  const inputs = [];
  let output = path.join(root, 'web/assets/catalog-labels.json');
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--input' && argv[i + 1]) inputs.push(path.resolve(argv[++i]));
    else if (argv[i] === '--output' && argv[i + 1]) output = path.resolve(argv[++i]);
    else throw new Error('Usage: node scripts/import-catalog-labels.mjs --input structured-catalog.json [--input another.json] [--output labels.json]');
  }
  if (!inputs.length) throw new Error('At least one explicit --input structured catalog file is required.');
  const release = JSON.parse(await fs.readFile(path.join(root, 'data/release.json'), 'utf8'));
  const canonicalFiles = await chapterFiles(path.join(root, 'data/open', `v${release.version}`, 'textbook-alignment'));
  const canonical = (await Promise.all(canonicalFiles.map(jsonl))).flat();
  const source = await jsonl(path.join(root, 'data', release.sourceViews, 'chapters.jsonl'));
  const sourceLinks = await jsonl(path.join(root, 'data', release.sourceViews, 'source-links.jsonl'));
  const documents = await Promise.all(inputs.map(async filename => JSON.parse(await fs.readFile(filename, 'utf8'))));
  const { asset, stats } = collectCatalogLabels(documents, [...canonical, ...source], sourceLinks);
  await fs.mkdir(path.dirname(output), { recursive: true });
  await fs.writeFile(output, `${JSON.stringify(asset, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ ...stats, canonical: { labeled: canonical.filter(row => asset.chapters[row.chapter_id]).length, total: canonical.length }, source: { labeled: source.filter(row => asset.chapters[row.chapter_id]).length, total: source.length } }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}
