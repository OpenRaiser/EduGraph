import { access, readdir, readFile, rename, lstat, mkdir, rm } from 'node:fs/promises';
import { constants as fsConstants, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { DependencyGraph } from '../web/core/graph.mjs';
import { InvertedIndex, search as bm25Search } from '../web/core/bm25.mjs';
import {
  normalizeSubjectFilter,
  normalizeStageFilter,
  normalizeSchoolSystem,
  parseGradeFilter,
  detectFiveFourTextbooks,
  summarizeConceptPlacements,
  matchesCurriculumFilters,
} from './curriculum-filters.mjs';
import { isLongQuery, normalize } from '../web/core/tokenize.mjs';
import { orderChapters } from '../web/model.mjs';
import { hydrateCatalog } from '../web/textbook-views.mjs';
import {
  buildAdjacency,
  extractPlacements,
  classifyIntent,
  splitCompoundStepsDetailed,
  smartRetrieve,
  compareNodeToStudent,
  aggregateGate,
} from '../web/student-engine.mjs';
import { verifyReleaseArchive } from './verify-public-site.mjs';
import { resolveVolumes } from './volume-index.mjs';
import { compileExternalSupplements, compileRegionalSupplements } from './catalog-supplements.mjs';

const DEFAULT_ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const ACTIVE_TEMP_DIRS = new Set();
let tempExitHookInstalled = false;

function registerTempCleanup(dir) {
  const absDir = path.resolve(dir);
  ACTIVE_TEMP_DIRS.add(absDir);
  if (!tempExitHookInstalled) {
    tempExitHookInstalled = true;
    process.once('exit', () => {
      for (const d of ACTIVE_TEMP_DIRS) {
        try { rmSync(d, { recursive: true, force: true }); } catch {}
      }
      ACTIVE_TEMP_DIRS.clear();
    });
  }
  return absDir;
}

async function cleanupTempDir(dir) {
  const absDir = path.resolve(dir);
  try {
    await rm(absDir, { recursive: true, force: true });
  } catch {
    // keep registered so exit hook retries
    return;
  }
  ACTIVE_TEMP_DIRS.delete(absDir);
}

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

async function readJsonl(file) {
  const raw = await readFile(file, 'utf8');
  return raw.split(/\r?\n/).filter(Boolean).map(JSON.parse);
}

async function collectTreeHashes(dir, baseDir = dir) {
  const rootStat = await lstat(dir);
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
    throw new Error(`Extracted release directory must be a regular directory: ${dir}`);
  }
  const map = {};
  for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Unexpected symlink in extracted release: ${full}`);
    if (entry.isDirectory()) Object.assign(map, await collectTreeHashes(full, baseDir));
    else if (entry.isFile()) {
      const rel = path.relative(baseDir, full).split(path.sep).join('/');
      map[rel] = createHash('sha256').update(await readFile(full)).digest('hex');
    } else {
      throw new Error(`Unexpected non-regular entry in extracted release: ${full}`);
    }
  }
  return map;
}

function tarMemberHashes(tarGzBytes) {
  const buf = gunzipSync(tarGzBytes);
  const hashes = new Map();
  let offset = 0;
  let paxPath = null;
  let gnuLongName = null;
  while (offset + 512 <= buf.length) {
    const header = buf.subarray(offset, offset + 512);
    if (header.every(b => b === 0)) break;
    const rawName = header.subarray(0, 100).toString('utf8').replace(/\0.*$/, '');
    const prefix = header.subarray(345, 500).toString('utf8').replace(/\0.*$/, '');
    const sizeOct = header.subarray(124, 136).toString('utf8').replace(/\0.*$/, '').trim();
    const size = sizeOct ? parseInt(sizeOct, 8) : 0;
    const typeFlag = String.fromCharCode(header[156] || 48);
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    const nextOffset = dataStart + Math.ceil(size / 512) * 512;
    if (typeFlag === 'x') {
      const pax = buf.subarray(dataStart, dataEnd).toString('utf8');
      const m = pax.match(/\d+ path=([^\n]+)\n/);
      if (m) paxPath = m[1];
    } else if (typeFlag === 'L') {
      gnuLongName = buf.subarray(dataStart, dataEnd).toString('utf8').replace(/\0.*$/, '');
    } else {
      const fullName = (paxPath ?? gnuLongName ?? (prefix ? `${prefix}/${rawName}` : rawName)).replace(/^\.\//, '');
      paxPath = null;
      gnuLongName = null;
      if (typeFlag === '0' || typeFlag === '\0') {
        hashes.set(fullName, createHash('sha256').update(buf.subarray(dataStart, dataEnd)).digest('hex'));
      }
    }
    offset = nextOffset;
  }
  return hashes;
}

export async function ensureVerifiedRelease(rawRoot = DEFAULT_ROOT) {
  const root = path.resolve(rawRoot);
  const release = await readJson(path.join(root, 'data/release.json'));
  if (!/^\d+\.\d+\.\d+$/.test(release.version) || release.sourceViews !== `source-views-v${release.version}`) {
    throw new Error('Invalid release configuration in data/release.json');
  }
  const archive = path.join(root, `data/edugraph-v${release.version}.tar.gz`);
  const expectedSha = (await readFile(`${archive}.sha256`, 'utf8')).trim().split(/\s+/)[0];
  const archiveBytes = await readFile(archive);
  if (!/^[0-9a-f]{64}$/.test(expectedSha) || createHash('sha256').update(archiveBytes).digest('hex') !== expectedSha) {
    throw new Error('Pinned release archive checksum mismatch');
  }
  verifyReleaseArchive(archive, release.version);

  const memberHashes = tarMemberHashes(archiveBytes);
  const svPrefix = `${release.sourceViews}/`;
  const svExpectedFiles = {};
  for (const name of ['index.json', 'textbooks.jsonl', 'chapters.jsonl', 'teaches.jsonl', 'source-links.jsonl']) {
    const memberKey = `${svPrefix}${name}`;
    if (!memberHashes.has(memberKey)) {
      throw new Error(`Pinned release archive is missing ${memberKey}`);
    }
    svExpectedFiles[name] = memberHashes.get(memberKey);
  }
  const svExpectedKeys = Object.keys(svExpectedFiles).sort();

  const versionPrefix = `v${release.version}/`;
  const expectedFiles = {};
  for (const [member, hash] of memberHashes.entries()) {
    if (member.startsWith(versionPrefix)) expectedFiles[member.slice(versionPrefix.length)] = hash;
  }
  const expectedKeys = Object.keys(expectedFiles).sort();

  const isValidTreeFor = async (dir, filesMap, keysList) => {
    try {
      const actual = await collectTreeHashes(dir);
      const actualKeys = Object.keys(actual).sort();
      return keysList.length === actualKeys.length
        && keysList.every((k, i) => k === actualKeys[i] && filesMap[k] === actual[k]);
    } catch (err) {
      if (err.code === 'ENOENT') return false;
      throw err;
    }
  };

  const verifyOrExtractTree = async (targetDir, memberDir, filesMap, keysList, lockTag) => {
    if (await isValidTreeFor(targetDir, filesMap, keysList)) return targetDir;
    const parentDir = path.dirname(targetDir);
    await mkdir(parentDir, { recursive: true });
    await access(parentDir, fsConstants.W_OK);
    // Extract into a private sibling staging directory; publish into targetDir only under an exclusive
    // lock when targetDir does not already exist (never replacing an existing empty or mismatched dir).
    const lockDir = path.resolve(parentDir, `.edugraph-lock-${lockTag}`);
    let ownsLock = false;
    try {
      mkdirSync(lockDir);
      ownsLock = true;
      registerTempCleanup(lockDir);
    } catch (lockErr) {
      if (lockErr.code !== 'EEXIST') throw lockErr;
      if (await isValidTreeFor(targetDir, filesMap, keysList)) return targetDir;
    }

    let stageDir = null;
    let keepStage = false;
    try {
      if (ownsLock && await isValidTreeFor(targetDir, filesMap, keysList)) return targetDir;
      stageDir = registerTempCleanup(mkdtempSync(path.join(parentDir, '.edugraph-stage-')));
      const stagedTarget = path.join(stageDir, memberDir);
      execFileSync('tar', ['-xzf', archive, '-C', stageDir, memberDir], { stdio: 'pipe' });
      if (!ownsLock) {
        if (await isValidTreeFor(targetDir, filesMap, keysList)) return targetDir;
        keepStage = true;
        return stagedTarget;
      }
      let targetExists = true;
      try {
        await lstat(targetDir);
      } catch (stErr) {
        if (stErr.code === 'ENOENT') targetExists = false;
        else throw stErr;
      }
      if (targetExists) {
        if (await isValidTreeFor(targetDir, filesMap, keysList)) return targetDir;
        keepStage = true;
        return stagedTarget;
      }
      try {
        await rename(stagedTarget, targetDir);
        return targetDir;
      } catch (renErr) {
        if (renErr.code !== 'EEXIST' && renErr.code !== 'ENOTEMPTY' && renErr.code !== 'EPERM') throw renErr;
        if (await isValidTreeFor(targetDir, filesMap, keysList)) return targetDir;
        keepStage = true;
        return stagedTarget;
      }
    } finally {
      if (stageDir && !keepStage) await cleanupTempDir(stageDir);
      if (ownsLock) await cleanupTempDir(lockDir);
    }
  };

  const isPermErr = e => e.code === 'EACCES'
    || e.code === 'EPERM'
    || e.code === 'EROFS'
    || (e.status != null && /permission denied|read-only file system|cannot mkdir|cannot open/i.test(String(e.stderr ?? '')));

  const extractWithFallback = async (preferredDir, memberDir, filesMap, keysList, lockTag) => {
    try {
      return await verifyOrExtractTree(preferredDir, memberDir, filesMap, keysList, lockTag);
    } catch (err) {
      if (!isPermErr(err)) throw err;
      const uidTag = typeof process.getuid === 'function'
        ? `uid-${process.getuid()}`
        : (process.env.USERNAME || process.env.USER || 'user').replace(/[^a-zA-Z0-9_-]/g, '_');
      const userCacheDir = path.join(os.tmpdir(), `edugraph-release-cache-${uidTag}`, expectedSha.slice(0, 16), memberDir);
      try {
        return await verifyOrExtractTree(userCacheDir, memberDir, filesMap, keysList, lockTag);
      } catch (err2) {
        if (!isPermErr(err2)) throw err2;
        const privateRoot = registerTempCleanup(mkdtempSync(path.join(os.tmpdir(), 'edugraph-release-')));
        return await verifyOrExtractTree(path.join(privateRoot, memberDir), memberDir, filesMap, keysList, lockTag);
      }
    }
  };

  const sourceDir = await extractWithFallback(
    path.join(root, `data/open/v${release.version}`),
    `v${release.version}`,
    expectedFiles,
    expectedKeys,
    `v${release.version}`,
  );

  // Use legacy data/source-views-vX.Y.Z when present and verified; otherwise extract from the pinned tarball into gitignored data/open/.
  const legacySvDir = path.join(root, 'data', release.sourceViews);
  let sourceViewsDir;
  let legacySvExists = false;
  try {
    const svStat = await lstat(legacySvDir);
    legacySvExists = !svStat.isSymbolicLink() && svStat.isDirectory();
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  if (legacySvExists) {
    if (!await isValidTreeFor(legacySvDir, svExpectedFiles, svExpectedKeys)) {
      throw new Error(`Working-tree ${release.sourceViews} differs from pinned release archive`);
    }
    sourceViewsDir = legacySvDir;
  } else {
    sourceViewsDir = await extractWithFallback(
      path.join(root, 'data/open', release.sourceViews),
      release.sourceViews,
      svExpectedFiles,
      svExpectedKeys,
      release.sourceViews,
    );
  }
  return { release, archive, archiveBytes, archiveSha256: expectedSha, sourceDir, sourceViewsDir, verifiedRelPaths: expectedKeys };
}

// A preferred edition is a navigation choice. Only report editions with a
// matching chapter in this query, keeping the original evidence rows separate.
function matchedVolumes(textbooks, sourceCatalogs, { bookById, volumeById, volumeBySource }) {
  const hits = new Map();
  function hit(volume) {
    const { bookId, groupId, preferred } = volume;
    if (!hits.has(bookId)) {
      const book = bookById.get(bookId);
      hits.set(bookId, {
        textbook_id: bookId,
        preferred_textbook_id: groupId,
        preferred,
        subject: book.subject,
        stage: book.stage,
        publisher: book.publisher ?? null,
        edition: book.edition ?? null,
        variant: book.variant ?? null,
        grade: book.grade ?? null,
        volume_label: book.volume_label ?? null,
        has_canonical_match: false,
        matched_source_ids: [],
      });
    }
    return hits.get(bookId);
  }
  for (const row of textbooks) hit(volumeById.get(row.textbook_id)).has_canonical_match = true;
  for (const row of sourceCatalogs) {
    const ids = hit(volumeBySource.get(row.source_id)).matched_source_ids;
    if (!ids.includes(row.source_id)) ids.push(row.source_id);
  }
  return [...hits.values()].sort((a, b) => Number(b.preferred) - Number(a.preferred)
    || a.preferred_textbook_id.localeCompare(b.preferred_textbook_id)
    || a.textbook_id.localeCompare(b.textbook_id));
}

// Keep the release's full evidence and review metadata when an edge occurs
// in both sources. A chapter may only appear once per queried concept.
function chapterEvidence(releaseEdges, builtEdges) {
  const rows = new Map();
  for (const edge of releaseEdges) rows.set(edge.from, edge);
  for (const edge of builtEdges ?? []) {
    if (!rows.has(edge.from)) rows.set(edge.from, edge);
  }
  return [...rows.values()];
}

function chapterReview(edge, chapter) {
  // A supplemental outline can still be provisional even if the match
  // against its printed title is confident. Keep these signals separate.
  const derived = edge.method?.startsWith('chapter-');
  return {
    confidence: edge.confidence ?? null,
    method: edge.method ?? null,
    reason: edge.reason ?? null,
    review_status: edge.review_status ?? null,
    review_meta: edge.review_meta ?? null,
    chapter_uncertain: Boolean(chapter?.uncertain),
    uncertain: Boolean(edge.review_status === 'candidate' || edge.uncertain || (!derived && chapter?.uncertain)),
  };
}

function summarizeNode(n) {
  return {
    key: n.key,
    name: n.name,
    subject: n.subject,
    stage: n.stage,
    node_kind: n.node_kind,
    grade_band: n.grade_band ?? null,
    level_path: n.level_path ?? [],
    aliases: n.aliases ?? [],
    review_status: n.review_status ?? null,
    authored_by: n.authored_by ?? null
  };
}

/**
 * Open a verified EduGraph release directly from the repository (no website build required).
 * Returns a durable-ConceptKey query handle with provenance and alias/tombstone resolution.
 */
export async function openRelease(options = {}) {
  const opts = options ?? {};
  const root = path.resolve(opts.root ?? DEFAULT_ROOT);
  const { release, archiveSha256, sourceDir, sourceViewsDir, verifiedRelPaths } = await ensureVerifiedRelease(root);
  const manifest = await readJson(path.join(sourceDir, 'manifest.json'));
  const nodeFiles = verifiedRelPaths.filter(rel => rel.startsWith('knowledge-points/') && rel.endsWith('/nodes.jsonl')).map(rel => path.join(sourceDir, rel));
  const edgeFiles = verifiedRelPaths.filter(rel => rel.startsWith('knowledge-points/') && rel.endsWith('/edges.jsonl')).map(rel => path.join(sourceDir, rel));
  const [aliasesRows, tombstoneRows] = await Promise.all([
    readJsonl(path.join(sourceDir, 'keys/aliases.jsonl')).catch(() => []),
    readJsonl(path.join(sourceDir, 'keys/tombstones.jsonl')).catch(() => [])
  ]);
  const nodes = (await Promise.all(nodeFiles.map(readJsonl))).flat();
  const edges = (await Promise.all(edgeFiles.map(readJsonl))).flat();

  const byKey = new Map(nodes.map(n => [n.key, n]));
  const aliasMap = new Map(aliasesRows.map(a => [a.alias_key, a]));
  const tombstoneMap = new Map(tombstoneRows.map(t => [t.key, t]));

  const graph = new DependencyGraph();
  for (const n of nodes) graph.addNode(n);
  for (const e of edges) {
    if (e.type === 'PREREQUISITE') {
      graph.addPrerequisite({
        from: e.from,
        to: e.to,
        confidence: e.confidence ?? 1,
        status: e.review_status ?? null,
        rationale: e.rationale,
        source_signal: e.source_signal
      });
    } else if (e.type === 'REFINES') {
      graph.addRefines(e.from, e.to);
    } else if (e.type === 'RELATED') {
      graph.addRelated(e.from, e.to);
    }
  }

  const index = new InvertedIndex();
  for (const n of nodes) index.addDoc({ key: n.key, name: n.name, aliases: n.aliases, levelPath: n.level_path });

  let standardsPromise = null;
  let richSearchPromise = null;
  let sourceViewsCache = null;
  let catalogLabelsCache = null;
  const scopeCache = new Map();
  const builtScopes = new Map();
  let builtKeys;

  // The web build numbers concepts by its own graph order. Resolve offsets
  // through that graph, never by implicitly assuming the release file order.
  // Only resources() reads this overlay. Student placements stay release-only.
  async function readBuiltKeys() {
    const dir = path.join(root, 'dist', 'data');
    const download = await readJson(path.join(dir, 'download.json'));
    if (download.sha256 !== archiveSha256) return null;
    const meta = await readJson(path.join(dir, 'manifest.json'));
    if (meta.version !== release.version || !meta.chapterAlignment) return null;
    const graphData = await readJson(path.join(dir, 'graph.json'));
    const keys = graphData.nodes.map(n => n.key);
    if (keys.length !== byKey.size || new Set(keys).size !== byKey.size || keys.some(k => !byKey.has(k))) return null;
    return keys;
  }

  async function readBuiltScope(scope) {
    try {
      const keys = await (builtKeys ??= readBuiltKeys());
      if (!keys) return null;
      const data = hydrateCatalog(await readJson(path.join(root, 'dist', 'data', 'resources', scope + '.json')));
      const canonical = new Map(), source = new Map(), sourceChapters = new Map();
      const derived = t => t.method?.startsWith('chapter-');
      for (const [id, entry] of Object.entries(data.concepts)) {
        const extra = (entry.teaches ?? []).filter(derived);
        if (extra.length) canonical.set(keys[id], extra);
      }
      // One view may occur in several subject shards, e.g. arts and music.
      // Read the edge once, from the queried scope, not also sourceTeaches.
      for (const view of data.sourceViews ?? []) {
        for (const chapter of view.chapters) sourceChapters.set(chapter.chapter_id, chapter);
        for (const t of view.teaches) {
          if (!derived(t)) continue;
          if (!source.has(t.to)) source.set(t.to, []);
          source.get(t.to).push(t);
        }
      }
      return {canonical, source, sourceChapters, labels: data.catalogLabels, rawShard: data};
    } catch (err) {
      // A fresh checkout or an in-progress build has no complete overlay.
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  }

  function builtScope(subject, stage) {
    const scope = subject + '/' + stage;
    if (!builtScopes.has(scope)) builtScopes.set(scope, readBuiltScope(scope));
    return builtScopes.get(scope);
  }

  async function ensureRichSearch() {
    if (!richSearchPromise) {
      richSearchPromise = (async () => {
        const richIndex = new InvertedIndex();
        const nodeIdByKey = new Map();
        nodes.forEach((n, idx) => {
          nodeIdByKey.set(n.key, idx);
          richIndex.addDoc({ key: n.key, name: n.name, aliases: n.aliases, levelPath: n.level_path });
        });

        const kpFiles = verifiedRelPaths
          .filter(rel => rel.startsWith('keypoints/') && rel.endsWith('/keypoints.jsonl'))
          .map(rel => path.join(sourceDir, rel));
        const tbScopes = [...new Set(
          verifiedRelPaths
            .filter(rel => rel.startsWith('textbook-alignment/') && rel.endsWith('/textbooks.jsonl'))
            .map(rel => rel.slice('textbook-alignment/'.length, -'/textbooks.jsonl'.length))
        )].sort();

        const [kpBatches, tbBatches] = await Promise.all([
          Promise.all(kpFiles.map(readJsonl)),
          Promise.all(tbScopes.map(async scope => {
            const readOpt = async name => {
              try { return await readJsonl(path.join(sourceDir, 'textbook-alignment', scope, `${name}.jsonl`)); }
              catch (err) { if (err.code === 'ENOENT') return []; throw err; }
            };
            const [textbooks, chapters, teaches] = await Promise.all([
              readOpt('textbooks'),
              readOpt('chapters'),
              readOpt('teaches'),
            ]);
            return { textbooks, chapters, teaches };
          })),
        ]);

        for (const batch of kpBatches) {
          for (const kp of batch) {
            const title = String(kp.title ?? '').trim();
            const body = String(kp.body ?? kp.summary ?? '').trim();
            // Weight keypoint titles slightly higher than body prose
            const text = `${title} ${title} ${body}`.trim();
            if (text) richIndex.addBody(kp.kp_key, text, { title, body });
          }
        }

        const allTextbooks = [];
        const placementsByKey = new Map();
        for (const { textbooks, chapters, teaches } of tbBatches) {
          if (!textbooks.length) continue;
          allTextbooks.push(...textbooks);
          const concepts = {};
          for (const t of teaches) {
            const id = nodeIdByKey.get(t.to);
            if (id == null) continue;
            if (!concepts[id]) concepts[id] = { teaches: [] };
            concepts[id].teaches.push(t);
          }
          const byId = extractPlacements({ textbooks, chapters, concepts }, orderChapters);
          for (const [id, list] of byId.entries()) {
            const k = nodes[id]?.key;
            if (!k) continue;
            const prev = placementsByKey.get(k);
            if (prev) prev.push(...list);
            else placementsByKey.set(k, list);
          }
        }
        const fiveFourIds = detectFiveFourTextbooks(allTextbooks);
        return { richIndex, placementsByKey, fiveFourIds };
      })().catch(err => {
        richSearchPromise = null;
        throw err;
      });
    }
    return richSearchPromise;
  }

  async function loadStandards() {
    if (!standardsPromise) {
      standardsPromise = (async () => {
        const [stdRows, coverRows] = await Promise.all([
          readJsonl(path.join(sourceDir, 'standards/nodes.jsonl')),
          readJsonl(path.join(sourceDir, 'standards-alignment/covers.jsonl'))
        ]);
        const byId = new Map(stdRows.map(s => [s.id, s]));
        const byConcept = new Map();
        const byStandard = new Map();
        const itemsByTheme = new Map();
        const itemsBySubtheme = new Map();
        const familiesSet = new Set();
        const subjectsSet = new Set();
        const stagesSet = new Set();
        for (const c of coverRows) {
          if (!byConcept.has(c.to)) byConcept.set(c.to, []);
          byConcept.get(c.to).push(c);
          if (!byStandard.has(c.from)) byStandard.set(c.from, []);
          byStandard.get(c.from).push(c);
        }
        const stdIndex = new InvertedIndex();
        for (const s of stdRows) {
          if (s.type === 'StandardItem') {
            if (s.standard_family) familiesSet.add(s.standard_family);
            if (s.subject) subjectsSet.add(s.subject);
            if (s.applicable_stage) stagesSet.add(s.applicable_stage);
            if (s.theme_id) {
              if (!itemsByTheme.has(s.theme_id)) itemsByTheme.set(s.theme_id, []);
              itemsByTheme.get(s.theme_id).push(s.id);
            }
            if (s.subtheme_id) {
              if (!itemsBySubtheme.has(s.subtheme_id)) itemsBySubtheme.set(s.subtheme_id, []);
              itemsBySubtheme.get(s.subtheme_id).push(s.id);
            }
            const themeName = s.theme_id ? (byId.get(s.theme_id)?.name ?? '') : '';
            const subName = s.subtheme_id ? (byId.get(s.subtheme_id)?.name ?? '') : '';
            const aliases = [s.statement_code, s.local_number, s.cognitive_level, s.exam_scope].filter(Boolean);
            const levelPath = [themeName, subName].filter(Boolean);
            stdIndex.addDoc({ key: s.id, name: s.text ?? '', aliases, levelPath });
          }
        }
        return { rows: stdRows, byId, byConcept, byStandard, itemsByTheme, itemsBySubtheme, familiesSet, subjectsSet, stagesSet, stdIndex };
      })().catch(err => {
        standardsPromise = null;
        throw err;
      });
    }
    return standardsPromise;
  }

  async function loadSourceViews() {
    if (!sourceViewsCache) {
      const bookFiles = verifiedRelPaths.filter(rel => rel.startsWith('textbook-alignment/') && rel.endsWith('/textbooks.jsonl'));
      const [books, chapters, teaches, links, batches, externalRaw, regionalRaw] = await Promise.all([
        ...['textbooks', 'chapters', 'teaches', 'source-links'].map(f => readJsonl(path.join(sourceViewsDir, `${f}.jsonl`))),
        Promise.all(bookFiles.map(rel => readJsonl(path.join(sourceDir, rel)))),
        readJson(path.join(root, 'catalog-supplements/smartedu-textbooks.json')).catch(() => null),
        readJson(path.join(root, 'catalog-supplements/regional-textbooks.json')).catch(() => null),
      ]);
      const external = externalRaw ? compileExternalSupplements(externalRaw) : { sourceBooks: [], sourceLinks: [], chapters: [] };
      const regional = regionalRaw ? compileRegionalSupplements(regionalRaw) : { sourceBooks: [], sourceLinks: [], chapters: [] };
      const textbooks = batches.flat();
      const allSourceChapters = [...chapters, ...external.chapters, ...regional.chapters];
      const { sourceBooks, sourceLinks, volumes } = resolveVolumes({
        textbooks,
        sourceBooks: [...books, ...external.sourceBooks, ...regional.sourceBooks],
        sourceLinks: [...links, ...external.sourceLinks, ...regional.sourceLinks],
      });
      const bookById = new Map([...textbooks, ...sourceBooks].map(b => [b.textbook_id, b]));
      const volumeById = new Map(volumes.map(v => [v.bookId, v]));
      const volumeBySource = new Map();
      for (const v of volumes) {
        for (const sourceId of v.sourceIds) volumeBySource.set(sourceId, v);
      }
      const chapterById = new Map(allSourceChapters.map(c => [c.chapter_id, c]));
      const linkByBook = new Map(sourceLinks.map(l => [l.source_textbook_id, l]));
      const teachesByConcept = new Map();
      for (const t of teaches) {
        if (!teachesByConcept.has(t.to)) teachesByConcept.set(t.to, []);
        teachesByConcept.get(t.to).push(t);
      }
      sourceViewsCache = { bookById, chapterById, linkByBook, teachesByConcept, volumeById, volumeBySource };
    }
    return sourceViewsCache;
  }

  async function loadCatalogLabels() {
    if (!catalogLabelsCache) {
      try {
        const data = await readJson(path.join(root, 'web/assets/catalog-labels.json'));
        catalogLabelsCache = data?.chapters ?? {};
      } catch {
        catalogLabelsCache = {};
      }
    }
    return catalogLabelsCache;
  }

  async function loadScope(subject, stage) {
    const scope = `${subject}/${stage}`;
    if (scopeCache.has(scope)) return scopeCache.get(scope);
    const readOptional = async file => {
      try { return await readJsonl(file); }
      catch (err) { if (err.code === 'ENOENT') return []; throw err; }
    };
    const [keypoints, exercises, textbooks, chapters, teaches] = await Promise.all([
      readOptional(path.join(sourceDir, 'keypoints', scope, 'keypoints.jsonl')),
      readOptional(path.join(sourceDir, 'exercises', scope, 'exercises.jsonl')),
      readOptional(path.join(sourceDir, 'textbook-alignment', scope, 'textbooks.jsonl')),
      readOptional(path.join(sourceDir, 'textbook-alignment', scope, 'chapters.jsonl')),
      readOptional(path.join(sourceDir, 'textbook-alignment', scope, 'teaches.jsonl'))
    ]);
    const entry = {
      keypoints,
      exercises,
      bookById: new Map(textbooks.map(b => [b.textbook_id, b])),
      chapterById: new Map(chapters.map(c => [c.chapter_id, c])),
      teaches
    };
    scopeCache.set(scope, entry);
    return entry;
  }

  function resolveKey(rawKey) {
    const env = baseEnvelope();
    const requested = String(rawKey ?? '').trim();
    if (!requested) return { ...env, status: 'unknown', requested_key: requested };
    if (byKey.has(requested)) {
      return { ...env, status: 'active', requested_key: requested, key: requested, node: byKey.get(requested) };
    }
    let cursor = requested;
    const chain = [];
    const seen = new Set([cursor]);
    while (aliasMap.has(cursor) && chain.length < 16) {
      const a = aliasMap.get(cursor);
      chain.push({ from: a.alias_key, to: a.target_key, reason: a.reason, since: a.since });
      cursor = a.target_key;
      if (byKey.has(cursor)) {
        return {
          ...env,
          status: 'alias',
          requested_key: requested,
          key: cursor,
          reason: a.reason,
          since: a.since,
          alias_chain: chain,
          node: byKey.get(cursor)
        };
      }
      if (seen.has(cursor)) break;
      seen.add(cursor);
    }
    if (tombstoneMap.has(cursor)) {
      const t = tombstoneMap.get(cursor);
      const successors = (t.successors ?? []).filter(k => byKey.has(k));
      return {
        ...env,
        status: 'tombstone',
        requested_key: requested,
        action: t.action,
        reason: t.reason,
        since: t.since,
        ...(chain.length ? { alias_chain: chain } : {}),
        successors,
        nodes: successors.map(k => byKey.get(k))
      };
    }
    return { ...env, status: 'unknown', requested_key: requested };
  }

  function baseEnvelope() {
    return {
      version: release.version,
      schema_version: manifest.schema_version,
      archive_sha256: archiveSha256
    };
  }

  function search(query, searchOptions = {}) {
    const sOpts = searchOptions ?? {};
    const limit = Math.max(1, Math.min(200, Number(sOpts.limit) || 20));
    const q = String(query ?? '').trim();
    const subject = normalizeSubjectFilter(sOpts.subject);
    const stage = normalizeStageFilter(sOpts.stage);
    let matches;
    if (!q) {
      matches = nodes.map(n => ({ node: n, score: 0 }));
    } else {
      const hits = bm25Search(index, q, { limit: nodes.length }).items;
      matches = hits.map(h => ({ node: byKey.get(h.key), score: Number(h.score.toFixed(4)) })).filter(x => x.node);
    }
    const filtered = matches.filter(({ node }) => {
      if (subject && node.subject !== subject) return false;
      if (stage && node.stage !== stage) return false;
      if (sOpts.kind && node.node_kind !== sOpts.kind) return false;
      return true;
    });
    return {
      ...baseEnvelope(),
      query: q,
      total: filtered.length,
      truncated: filtered.length > limit,
      results: filtered.slice(0, limit).map(({ node, score }) => ({ ...summarizeNode(node), score }))
    };
  }

  async function fuzzySearch(query, searchOptions = {}) {
    const sOpts = searchOptions ?? {};
    const limit = Math.max(1, Math.min(200, Number(sOpts.limit) || 20));
    const q = String(query ?? '').trim();
    const subject = normalizeSubjectFilter(sOpts.subject);
    const stage = normalizeStageFilter(sOpts.stage);
    const kind = sOpts.kind;
    const publisher = typeof sOpts.publisher === 'string' && sOpts.publisher.trim() ? sOpts.publisher.trim() : undefined;
    const schoolSystem = normalizeSchoolSystem(sOpts.schoolSystem ?? sOpts.school_system);
    const hasGradeInput = sOpts.grade !== undefined && String(sOpts.grade).trim() !== '';
    const gradeFilter = hasGradeInput ? parseGradeFilter(sOpts.grade) : null;
    const warnings = [];
    if (hasGradeInput && !gradeFilter) {
      warnings.push({
        code: 'invalid_grade_filter',
        detail: `Unrecognized grade filter "${sOpts.grade}". Examples: "初一", "七上", "7", "<=7", ">7", "1-6", "高一".`
      });
      return {
        ...baseEnvelope(),
        query: q,
        filters: { subject: subject ?? null, stage: stage ?? null, kind: kind ?? null, grade: String(sOpts.grade), publisher: publisher ?? null, school_system: schoolSystem },
        total: 0,
        truncated: false,
        warnings,
        results: []
      };
    }

    const { richIndex, placementsByKey, fiveFourIds } = await ensureRichSearch();
    let matches;
    if (!q) {
      matches = nodes.map(n => ({ node: n, score: 0, match_kinds: [] }));
    } else {
      const hits = bm25Search(richIndex, q, { limit: nodes.length }).items;
      matches = hits.map(h => ({
        node: byKey.get(h.key),
        score: Number(h.score.toFixed(4)),
        match_kinds: h.match_kinds ?? []
      })).filter(x => x.node);
    }

    const filtered = matches.filter(({ node }) => {
      if (subject && node.subject !== subject) return false;
      if (stage && node.stage !== stage) return false;
      if (kind && node.node_kind !== kind) return false;
      if (gradeFilter || publisher) {
        if (node.node_kind !== 'knowledge_point') return false;
        const ok = matchesCurriculumFilters({
          node,
          placements: placementsByKey.get(node.key),
          fiveFourIds,
          gradeFilter,
          publisher,
          schoolSystem,
        });
        if (!ok) return false;
      }
      return true;
    });

    const results = filtered.slice(0, limit).map(({ node, score, match_kinds }) => {
      const snippet = q && (match_kinds.includes('body_bm25') || match_kinds.includes('formula_exact'))
        ? richIndex.bestBodySnippet(node.key, q)
        : null;
      const gradeSummary = summarizeConceptPlacements(placementsByKey.get(node.key), fiveFourIds, schoolSystem);
      return {
        ...summarizeNode(node),
        score,
        ...(match_kinds.length ? { match_kinds } : {}),
        ...(snippet ? { matched_snippet: snippet } : {}),
        ...(gradeSummary ? { grade_summary: gradeSummary } : {}),
      };
    });

    return {
      ...baseEnvelope(),
      query: q,
      filters: {
        subject: subject ?? null,
        stage: stage ?? null,
        kind: kind ?? null,
        grade: hasGradeInput ? String(sOpts.grade).trim() : null,
        publisher: publisher ?? null,
        school_system: schoolSystem,
      },
      total: filtered.length,
      truncated: filtered.length > limit,
      ...(warnings.length ? { warnings } : {}),
      results,
    };
  }

  function lookup(rawKey) {
    const res = resolveKey(rawKey);
    if (res.status === 'unknown') {
      return { ...baseEnvelope(), status: 'unknown', requested_key: res.requested_key };
    }
    if (res.status === 'tombstone') {
      return {
        ...baseEnvelope(),
        status: 'tombstone',
        requested_key: res.requested_key,
        action: res.action,
        since: res.since,
        reason: res.reason,
        successors: res.nodes.map(summarizeNode)
      };
    }
    const n = res.node;
    const directPrereqs = (graph.prerequisites.get(n.key) ?? []).map(e => ({
      key: e.to,
      name: byKey.get(e.to)?.name ?? e.to,
      subject: byKey.get(e.to)?.subject ?? null,
      stage: byKey.get(e.to)?.stage ?? null,
      evidence_type: 'graph_prerequisite',
      confidence: e.confidence ?? null,
      review_status: e.status ?? null,
      source_signal: e.source_signal ?? null,
      rationale: e.rationale ?? null
    }));
    const directSuccessors = (graph.successors.get(n.key) ?? []).map(e => ({
      key: e.to,
      name: byKey.get(e.to)?.name ?? e.to,
      subject: byKey.get(e.to)?.subject ?? null,
      stage: byKey.get(e.to)?.stage ?? null,
      evidence_type: 'graph_prerequisite',
      confidence: e.confidence ?? null,
      review_status: e.status ?? null,
      source_signal: e.source_signal ?? null,
      rationale: e.rationale ?? null
    }));
    const topics = [];
    let parentKey = graph.parent.get(n.key);
    while (parentKey && topics.length < 10) {
      const p = byKey.get(parentKey);
      if (!p) break;
      topics.unshift({ key: p.key, name: p.name, node_kind: p.node_kind });
      parentKey = graph.parent.get(parentKey);
    }
    return {
      ...baseEnvelope(),
      status: res.status,
      requested_key: res.requested_key,
      ...(res.status === 'alias' ? { alias_reason: res.reason, alias_since: res.since, alias_chain: res.alias_chain } : {}),
      concept: summarizeNode(n),
      topics,
      prerequisites: directPrereqs,
      successors: directSuccessors
    };
  }

  function prerequisites(rawKey, prereqOptions = {}) {
    const pOpts = prereqOptions ?? {};
    const res = resolveKey(rawKey);
    if (res.status !== 'active' && res.status !== 'alias') {
      return { ...baseEnvelope(), ...lookup(rawKey), items: [] };
    }
    const maxDepth = Math.max(1, Math.min(10, Number(pOpts.maxDepth) || 4));
    const limit = Math.max(1, Math.min(200, Number(pOpts.limit) || 100));
    const layers = graph.traverse(res.key, 'prerequisites', { k: maxDepth, limit });
    const flat = [];
    for (const layer of layers) {
      for (const item of layer.nodes) {
        const node = byKey.get(item.key);
        if (!node) continue;
        flat.push({
          ...summarizeNode(node),
          depth: layer.depth,
          path_confidence: Number((item.confidence ?? 1).toFixed(4)),
          via: item.via ?? [],
          evidence_type: 'graph_prerequisite'
        });
      }
    }
    return {
      ...baseEnvelope(),
      status: res.status,
      requested_key: res.requested_key,
      key: res.key,
      max_depth: maxDepth,
      truncated: layers.some(l => l.truncated) || flat.length > limit,
      items: flat.slice(0, limit)
    };
  }

  function learningPath(rawKey, pathOptions = {}) {
    const pOpts = pathOptions ?? {};
    const res = resolveKey(rawKey);
    if (res.status !== 'active' && res.status !== 'alias') {
      return { ...baseEnvelope(), ...lookup(rawKey), steps: [] };
    }
    const knownInput = Array.isArray(pOpts.known) ? pOpts.known : [];
    const resolvedKnown = [];
    const unresolvedKnown = [];
    const ambiguousSplitKnown = [];
    for (const k of knownInput) {
      const r = resolveKey(k);
      if (r.status === 'active' || r.status === 'alias') resolvedKnown.push(r.key);
      else if (r.status === 'tombstone') {
        ambiguousSplitKnown.push({ requested_key: k, action: r.action, successors: r.successors });
      } else unresolvedKnown.push(k);
    }
    const limit = Math.max(1, Math.min(500, Number(pOpts.limit) || 200));
    const result = graph.learningPath([res.key], resolvedKnown, { maxLength: limit });
    const ordered = result.sequence ?? [];
    return {
      ...baseEnvelope(),
      status: res.status,
      requested_key: res.requested_key,
      target: summarizeNode(res.node),
      known_applied: resolvedKnown,
      known_ambiguous_split: ambiguousSplitKnown,
      known_unknown: unresolvedKnown,
      total_steps: result.total_length ?? ordered.length,
      truncated: (result.total_length ?? ordered.length) > limit,
      steps: ordered.map((item, idx) => ({
        step: idx + 1,
        ...summarizeNode(byKey.get(item.key)),
        reason: item.reason,
        evidence_type: item.key === res.key ? 'target' : 'graph_prerequisite'
      }))
    };
  }

  async function resources(rawKey) {
    const res = resolveKey(rawKey);
    if (res.status !== 'active' && res.status !== 'alias') {
      return { ...baseEnvelope(), ...lookup(rawKey) };
    }
    const n = res.node;
    const [scopeData, stdData, svData, labels, built] = await Promise.all([
      loadScope(n.subject, n.stage),
      loadStandards(),
      loadSourceViews(),
      loadCatalogLabels(),
      builtScope(n.subject, n.stage),
    ]);
    const labelOf = id => built?.labels?.[id] ?? labels[id];
    const keypoints = scopeData.keypoints
      .filter(k => k.kp_key === n.key)
      .map(k => ({
        key: k.key,
        kind: k.kind,
        title: k.title,
        body: k.body,
        derived_from: k.derived_from ?? [],
        authored_by: k.authored_by ?? null,
        review_status: k.review_status ?? null,
        review_meta: k.review_meta ?? null,
        evidence_type: 'keypoint'
      }));
    const exercises = scopeData.exercises
      .filter(e => (e.kp_keys ?? []).includes(n.key))
      .map(e => ({
        key: e.key,
        question_kind: e.question_kind,
        stem: e.stem,
        choices: e.choices ?? null,
        answer: e.answer,
        explanation: e.explanation ?? null,
        difficulty: e.difficulty ?? null,
        cognitive_level: e.cognitive_level ?? null,
        authored_by: e.authored_by ?? null,
        review_status: e.review_status ?? null,
        review_meta: e.review_meta ?? null,
        evidence_type: 'exercise'
      }));
    const standards = (stdData.byConcept.get(n.key) ?? []).map(c => {
      const s = stdData.byId.get(c.from);
      return {
        id: c.from,
        text: s?.text ?? null,
        standard_family: s?.standard_family ?? null,
        education_phase: s?.education_phase ?? null,
        school_stage: s?.school_stage ?? null,
        grade_band: s?.grade_band ?? null,
        score: c.score ?? null,
        method: c.method ?? null,
        review_status: c.review_status ?? null,
        evidence_type: 'curriculum_standard'
      };
    });
    const canonicalTextbooks = chapterEvidence(scopeData.teaches.filter(t => t.to === n.key), built?.canonical.get(n.key))
      .map(t => {
        const ch = scopeData.chapterById.get(t.from);
        const bk = ch ? scopeData.bookById.get(ch.textbook_id) : null;
        const lbl = ch ? labelOf(ch.chapter_id) : null;
        return {
          textbook_id: bk?.textbook_id ?? ch?.textbook_id ?? null,
          publisher: bk?.publisher ?? null,
          edition: bk?.edition ?? null,
          volume_label: bk?.volume_label ?? null,
          chapter_id: t.from,
          chapter_order: ch?.order ?? null,
          chapter_level: ch?.level ?? null,
          page_start: ch?.page_start ?? null,
          printed_title: lbl?.title ?? null,
          printed_number: lbl?.number ?? null,
          role: t.role,
          ...chapterReview(t, ch),
          evidence_type: 'canonical_textbook'
        };
      });
    const sourceCatalogs = chapterEvidence(svData.teachesByConcept.get(n.key) ?? [], built?.source.get(n.key)).map(t => {
      const ch = svData.chapterById.get(t.from) ?? built?.sourceChapters.get(t.from);
      const bk = ch ? svData.bookById.get(ch.textbook_id) : null;
      const link = bk ? svData.linkByBook.get(bk.textbook_id) : null;
      const lbl = ch ? labelOf(ch.chapter_id) : null;
      return {
        source_id: link?.source_id ?? null,
        source_url: link?.source_url ?? null,
        textbook_id: bk?.textbook_id ?? ch?.textbook_id ?? null,
        publisher: bk?.publisher ?? null,
        edition: bk?.edition ?? null,
        volume_label: bk?.volume_label ?? null,
        chapter_id: t.from,
        chapter_order: ch?.order ?? null,
        chapter_level: ch?.level ?? null,
        page_start: ch?.page_start ?? null,
        printed_title: lbl?.title ?? null,
        printed_number: lbl?.number ?? null,
        role: t.role,
        ...chapterReview(t, ch),
        evidence_type: 'source_catalog_view'
      };
    });
    return {
      ...baseEnvelope(),
      status: res.status,
      requested_key: res.requested_key,
      concept: summarizeNode(n),
      keypoints,
      exercises,
      standards,
      unified_volumes: matchedVolumes(canonicalTextbooks, sourceCatalogs, svData),
      textbooks: canonicalTextbooks,
      source_catalogs: sourceCatalogs
    };
  }

  function diagnoseGaps(missedKeys, gapOptions = {}) {
    const gOpts = gapOptions ?? {};
    const missed = [];
    const unknown = [];
    for (const k of missedKeys ?? []) {
      const r = resolveKey(k);
      if (r.status === 'active' || r.status === 'alias') missed.push(r.key);
      else if (r.status === 'tombstone') missed.push(...r.successors);
      else unknown.push(k);
    }
    const knownSet = new Set();
    const ambiguousSplitKnown = [];
    for (const k of gOpts.known ?? []) {
      const r = resolveKey(k);
      if (r.status === 'active' || r.status === 'alias') knownSet.add(r.key);
      else if (r.status === 'tombstone') ambiguousSplitKnown.push({ requested_key: k, action: r.action, successors: r.successors });
    }
    const limit = Math.max(1, Math.min(100, Number(gOpts.limit) || 10));
    const maxDepth = Math.max(1, Math.min(8, Number(gOpts.maxDepth) || 3));
    const raw = missed.length ? graph.diagnoseGaps(missed, { known: knownSet, k: maxDepth, limit }) : { candidates: [], total: 0 };
    return {
      ...baseEnvelope(),
      evidence_type: 'prerequisite_hypothesis_ranking',
      note: 'Topological prerequisite hypothesis ranking from EduGraph; not a psychometrically calibrated mastery score.',
      missed_resolved: missed,
      missed_unknown: unknown,
      known_ambiguous_split: ambiguousSplitKnown,
      total_candidates: raw.total ?? raw.candidates.length,
      hypotheses: (raw.candidates ?? []).map(h => ({
        ...summarizeNode(byKey.get(h.key)),
        score: Number(h.score.toFixed(4)),
        min_depth: h.min_depth,
        supports_missed: h.supported_by ?? []
      }))
    };
  }

  const hasEnglishSeniorErratum = (manifest.coverage?.standards_corpus_gaps?.partitions ?? [])
    .some(p => p?.partition === 'english/senior');

  function stats() {
    return {
      ...baseEnvelope(),
      counts: manifest.counts,
      review_status: manifest.review_status,
      errata: hasEnglishSeniorErratum
        ? [
            {
              partition: 'english/senior',
              summary: 'standards/nodes.jsonl and standards-alignment/covers.jsonl contain 209/223 covered senior-English standard items; manifest.coverage.standards_corpus_gaps contains a stale legacy gap note.'
            }
          ]
        : []
    };
  }

  let studentCtxCache = null;
  const placementCache = new Map();
  const placementPending = new Map();

  function getStudentContext() {
    if (!studentCtxCache) {
      const indexedNodes = nodes.map((n, id) => ({ ...n, id }));
      const indexedByKey = new Map(indexedNodes.map(n => [n.key, n]));
      const indexedEdges = [];
      for (const e of edges) {
        const fromNode = indexedByKey.get(e.from);
        const toNode = indexedByKey.get(e.to);
        if (!fromNode || !toNode) continue;
        indexedEdges.push({ type: e.type, from: fromNode.id, to: toNode.id });
      }
      const studentModel = { nodes: indexedNodes, edges: indexedEdges, byKey: indexedByKey, index };
      const adj = buildAdjacency(studentModel);
      studentCtxCache = { model: studentModel, adj };
    }
    return studentCtxCache;
  }

  async function ensurePlacements(subject, stage) {
    const scopeKey = `${subject}/${stage}`;
    if (placementCache.has(scopeKey)) return placementCache.get(scopeKey);
    if (placementPending.has(scopeKey)) return placementPending.get(scopeKey);
    const p = (async () => {
      const { model: studentModel } = getStudentContext();
      const scopeData = await loadScope(subject, stage);
      const concepts = {};
      for (const t of scopeData.teaches) {
        const node = studentModel.byKey.get(t.to);
        if (!node) continue;
        if (!concepts[node.id]) concepts[node.id] = { teaches: [] };
        concepts[node.id].teaches.push(t);
      }
      const placements = extractPlacements({
        textbooks: [...scopeData.bookById.values()],
        chapters: [...scopeData.chapterById.values()],
        concepts,
      }, orderChapters);
      // Merge verified/auto-matched placements from the built resource shard so
      // CLI/MCP checkScope shares the same edition-verified evidence as Web.
      const built = await builtScope(subject, stage);
      if (built?.rawShard) {
        const extraPlacements = extractPlacements(built.rawShard, orderChapters);
        for (const [nodeId, extraList] of extraPlacements.entries()) {
          const existing = placements.get(nodeId) ?? [];
          const seen = new Set(existing.map(p => `${p.textbookId}:${p.chapterIndex}`));
          for (const p of extraList) {
            if (!seen.has(`${p.textbookId}:${p.chapterIndex}`)) {
              existing.push(p);
              seen.add(`${p.textbookId}:${p.chapterIndex}`);
            }
          }
          if (existing.length) placements.set(nodeId, existing);
        }
      }
      const kpSnippetByKey = new Map();
      for (const kp of scopeData.keypoints) {
        if (!kpSnippetByKey.has(kp.kp_key)) {
          const txt = String(kp.body || kp.summary || kp.title || '').trim();
          if (txt) kpSnippetByKey.set(kp.kp_key, txt.slice(0, 180));
        }
      }
      const entry = { placements, kpSnippetByKey };
      placementCache.set(scopeKey, entry);
      return entry;
    })().finally(() => {
      placementPending.delete(scopeKey);
    });
    placementPending.set(scopeKey, p);
    return p;
  }

  async function checkScope(scopeOptions = {}) {
    const sOpts = scopeOptions ?? {};
    const curRes = resolveKey(sOpts.currentKey);
    if ((curRes.status !== 'active' && curRes.status !== 'alias') || curRes.node?.node_kind !== 'knowledge_point') {
      return {
        ...baseEnvelope(),
        status: 'invalid_current_key',
        requested_key: String(sOpts.currentKey ?? ''),
        error: 'currentKey must resolve to a valid knowledge_point ConceptKey.',
        suggestions: search(String(sOpts.currentKey ?? ''), { kind: 'knowledge_point', limit: 3 }).results,
      };
    }

    const { model: studentModel, adj } = getStudentContext();
    const curNode = studentModel.byKey.get(curRes.key);
    const rawBookmarks = sOpts.subjectBookmarks && typeof sOpts.subjectBookmarks === 'object' && !Array.isArray(sOpts.subjectBookmarks)
      ? sOpts.subjectBookmarks
      : {};
    const subjectBookmarks = {};
    for (const [sub, rawBk] of Object.entries(rawBookmarks)) {
      if (sub === curNode.subject) continue;
      const r = resolveKey(rawBk);
      if (
        (r.status === 'active' || r.status === 'alias')
        && r.node?.node_kind === 'knowledge_point'
        && r.node.subject !== curNode.subject
        && r.node.subject === sub
      ) {
        subjectBookmarks[r.node.subject] = r.key;
      }
    }
    const extraLearned = new Set();
    for (const rawEx of Array.isArray(sOpts.extraLearned) ? sOpts.extraLearned : []) {
      const r = resolveKey(rawEx);
      if (r.status === 'active' || r.status === 'alias') extraLearned.add(r.key);
    }

    const restrictSubject = sOpts.restrictSubject !== undefined
      ? Boolean(sOpts.restrictSubject)
      : Object.keys(subjectBookmarks).length === 0;
    const splitCompound = sOpts.splitCompound !== false;
    const deps = { search: bm25Search, isLongQuery, normalize };

    let injectionStripped = false;
    let cleanedQuestion = '';
    const pickedSteps = [];
    let unmatchedClauses = 0;
    let forceMode = false;

    if (sOpts.targetKey) {
      forceMode = true;
      const tRes = resolveKey(sOpts.targetKey);
      if ((tRes.status !== 'active' && tRes.status !== 'alias') || tRes.node?.node_kind !== 'knowledge_point') {
        return {
          ...baseEnvelope(),
          status: 'invalid_target_key',
          requested_key: String(sOpts.targetKey ?? ''),
          error: 'targetKey must resolve to a valid knowledge_point ConceptKey.',
          suggestions: search(String(sOpts.targetKey ?? ''), { kind: 'knowledge_point', limit: 3 }).results,
        };
      }
      const targetNode = studentModel.byKey.get(tRes.key);
      pickedSteps.push({ clause: targetNode.name, key: targetNode.key, node: targetNode, score: 999 });
    } else {
      const rawQuestion = String(sOpts.question ?? '').trim();
      const intentInfo = classifyIntent(rawQuestion, false);
      injectionStripped = Boolean(intentInfo.injectionStripped);
      cleanedQuestion = intentInfo.cleaned ?? '';
      if (intentInfo.intent === 'empty' || !cleanedQuestion) {
        return {
          ...baseEnvelope(),
          status: 'ok',
          gate: 'empty',
          injection_stripped: injectionStripped,
          current: summarizeNode(curNode),
          subject_bookmarks: subjectBookmarks,
          allow: [],
          stop_before: [],
          steps: [],
          keypoint_hints: [],
        };
      }
      const subjHint = restrictSubject ? curNode.subject : '';
      const { richIndex } = await ensureRichSearch();
      const retrieveModel = { ...studentModel, index: richIndex };
      const mainRet = smartRetrieve(retrieveModel, cleanedQuestion, deps, { subject: subjHint, limit: 8 });
      const splitInfo = splitCompound
        ? splitCompoundStepsDetailed(cleanedQuestion)
        : { steps: [cleanedQuestion], totalRaw: 1, dropped: 0 };
      const seenKeys = new Set();
      unmatchedClauses = splitInfo.dropped;
      if (splitInfo.steps.length > 1) {
        for (const st of splitInfo.steps) {
          const top = smartRetrieve(retrieveModel, st, deps, { subject: subjHint, limit: 3 }).items[0];
          if (top && top.score >= 12) {
            if (!seenKeys.has(top.key)) {
              seenKeys.add(top.key);
              pickedSteps.push({ clause: st, key: top.key, node: top.node, score: top.score });
            }
          } else {
            unmatchedClauses += 1;
          }
        }
      }
      if (!pickedSteps.length && mainRet.items[0]) {
        pickedSteps.push({ clause: cleanedQuestion, key: mainRet.items[0].key, node: mainRet.items[0].node, score: mainRet.items[0].score });
      }
    }

    const scopesToLoad = new Set([`${curNode.subject}/${curNode.stage}`]);
    for (const bk of Object.values(subjectBookmarks)) {
      const bn = studentModel.byKey.get(bk);
      if (bn) scopesToLoad.add(`${bn.subject}/${bn.stage}`);
    }
    for (const ps of pickedSteps) scopesToLoad.add(`${ps.node.subject}/${ps.node.stage}`);
    await Promise.all([...scopesToLoad].map(pair => {
      const [s, st] = pair.split('/');
      return ensurePlacements(s, st);
    }));
    const rawSys = sOpts.schoolSystem ?? sOpts.school_system;
    const textbookFilter = typeof (sOpts.textbookId ?? sOpts.textbook_id) === 'string' && (sOpts.textbookId ?? sOpts.textbook_id).trim()
      ? (sOpts.textbookId ?? sOpts.textbook_id).trim() : null;
    const chapterFilter = typeof (sOpts.chapterId ?? sOpts.chapter_id) === 'string' && (sOpts.chapterId ?? sOpts.chapter_id).trim()
      ? (sOpts.chapterId ?? sOpts.chapter_id).trim() : null;
    const rawEvidence = sOpts.progressEvidence ?? sOpts.progress_evidence;
    const progressEvidence = ['confirmed_primary', 'candidate', 'chapter_only'].includes(rawEvidence) ? rawEvidence : null;
    const inferred54 = !rawSys && textbookFilter && /(?:-ff\b|54-|五[·•・]?四)/.test(textbookFilter);
    const schoolSystem = rawSys === '5-4' || inferred54 ? '5-4' : '6-3';
    const getPlacementsSync = node => {
      const list = node ? (placementCache.get(`${node.subject}/${node.stage}`)?.placements?.get(node.id) ?? null) : null;
      if (!list || (!textbookFilter && !chapterFilter)) return list;
      if (chapterFilter && node.key === curNode.key) {
        const byChap = list.filter(p => p.chapterId === chapterFilter && (!textbookFilter || p.textbookId === textbookFilter));
        return byChap.length ? byChap : null;
      }
      if (!textbookFilter) return list;
      // Match exact textbook_id or same (publisher, series, edition, isFiveFour) family across semesters
      const exact = list.filter(p => p.textbookId === textbookFilter);
      if (exact.length) return exact;
      const curList = placementCache.get(`${curNode.subject}/${curNode.stage}`)?.placements?.get(curNode.id) ?? [];
      const anchorBook = curList.find(p => p.textbookId === textbookFilter && (!chapterFilter || p.chapterId === chapterFilter))
        ?? curList.find(p => p.textbookId === textbookFilter);
      if (!anchorBook) return null;
      const family = list.filter(p => p.publisher === anchorBook.publisher && p.seriesKey === anchorBook.seriesKey
        && p.edition === anchorBook.edition && Boolean(p.isFiveFour) === Boolean(anchorBook.isFiveFour));
      return family.length ? family : null;
    };

    const evaluated = pickedSteps.map(ps => {
      if ((progressEvidence === 'candidate' || progressEvidence === 'chapter_only') && ps.key !== curNode.key && !extraLearned.has(ps.key)) {
        return {
          ...ps,
          cmp: {
            status: 'ambiguous',
            relation: 'candidate_progress',
            anchorKey: curNode.key,
            usedCrossSubjectBookmark: false,
            reason: '当前进度来自未核验的章节候选关联，不用于推断其他知识点的掌握或超纲情况，请先确认具体知识点。',
            path: null,
            bookCompare: null,
            distance: null,
          },
        };
      }
      const cmp = compareNodeToStudent({
        model: studentModel,
        adj,
        curKey: curNode.key,
        targetKey: ps.key,
        extraLearned,
        getPlacements: getPlacementsSync,
        subjectBookmarks,
        schoolSystem,
      });
      return { ...ps, cmp };
    });

    const weakTop = !forceMode && (!evaluated.length || (evaluated.length === 1 && evaluated[0].score < 8));
    let gate = weakTop ? 'ambiguous' : aggregateGate(evaluated.map(e => e.cmp));
    if (!forceMode && unmatchedClauses > 0 && gate === 'learned') gate = 'ambiguous';

    const allow = evaluated.filter(e => e.cmp.status === 'learned').map(e => summarizeNode(e.node));
    const stopBefore = evaluated.filter(e => e.cmp.status === 'out_of_scope').map(e => summarizeNode(e.node));
    const keypointHints = evaluated
      .filter(e => e.cmp.status === 'learned')
      .map(e => {
        const snippet = placementCache.get(`${e.node.subject}/${e.node.stage}`)?.kpSnippetByKey?.get(e.key);
        return snippet ? { key: e.key, name: e.node.name, snippet } : null;
      })
      .filter(Boolean)
      .slice(0, 3);

    return {
      ...baseEnvelope(),
      status: 'ok',
      gate,
      injection_stripped: injectionStripped,
      cleaned_question: cleanedQuestion || null,
      current: summarizeNode(curNode),
      school_system: schoolSystem,
      ...(textbookFilter ? { textbook_id: textbookFilter } : {}),
      ...(chapterFilter ? { chapter_id: chapterFilter } : {}),
      ...(progressEvidence ? { progress_evidence: progressEvidence } : {}),
      subject_bookmarks: subjectBookmarks,
      allow,
      stop_before: stopBefore,
      steps: evaluated.map(ev => ({
        clause: ev.clause,
        concept: summarizeNode(ev.node),
        status: ev.cmp.status,
        relation: ev.cmp.relation,
        reason: ev.cmp.reason,
        anchor_key: ev.cmp.anchorKey ?? curNode.key,
        path: ev.cmp.path ?? null,
        book_compare: ev.cmp.bookCompare ?? null,
        evidence_type: ev.cmp.bookCompare ? 'textbook_order' : 'graph_scope_gate',
      })),
      keypoint_hints: keypointHints,
    };
  }

  function formatStandardItem(s, stdData, opts = {}) {
    const warnings = [];
    const resolveFolder = folderId => {
      if (!folderId) return null;
      const folder = stdData.byId.get(folderId);
      if (!folder) {
        warnings.push({ code: 'theme_unresolved', standard_id: s.id, detail: `Referenced folder "${folderId}" not found.` });
        return { id: folderId, name: null, resolved: false };
      }
      return { id: folder.id, name: folder.name ?? null, resolved: true };
    };
    const theme = resolveFolder(s.theme_id);
    const subtheme = resolveFolder(s.subtheme_id);
    const covers = s.alignable === false ? [] : (stdData.byStandard.get(s.id) ?? []);
    const allConcepts = [];
    for (const c of covers) {
      const n = byKey.get(c.to);
      if (!n) {
        warnings.push({ code: 'dangling_covers_edge', standard_id: s.id, detail: `COVERS target "${c.to}" not found in graph nodes.` });
        continue;
      }
      allConcepts.push({
        key: n.key,
        name: n.name,
        subject: n.subject,
        stage: n.stage,
        score: c.score ?? null,
        method: c.method ?? null,
        review_status: c.review_status ?? null,
      });
    }
    const conceptMode = opts.includeConcepts ?? 'summary';
    const maxConcepts = conceptMode === 'full' ? allConcepts.length : conceptMode === 'none' ? 0 : 8;
    const item = {
      id: s.id,
      type: s.type,
      text: s.text ?? s.name ?? '',
      subject: s.subject ?? null,
      standard_family: s.standard_family ?? null,
      education_phase: s.education_phase ?? null,
      school_stage: s.school_stage ?? null,
      grade_band: s.grade_band ?? null,
      applicable_stage: s.applicable_stage ?? null,
      local_number: s.local_number ?? null,
      statement_code: s.statement_code ?? null,
      section: s.section ?? null,
      theme,
      subtheme,
      cognitive_level: s.cognitive_level ?? null,
      cognitive_level_scheme: s.cognitive_level_scheme ?? null,
      exam_scope: s.exam_scope ?? null,
      track: s.track ?? null,
      alignable: s.alignable ?? null,
      alignment_status: s.alignable === false ? 'non_alignable' : (allConcepts.length ? 'aligned' : 'unaligned'),
      is_compound: Boolean(s.is_compound),
      structural: s.type !== 'StandardItem' || (s.local_number == null && s.alignable === false),
      concept_total: allConcepts.length,
      concepts: allConcepts.slice(0, maxConcepts),
      evidence_type: 'curriculum_standard',
    };
    return { item, warnings, allConcepts };
  }

  async function getStandard(standardId, opts = {}) {
    const stdData = await loadStandards();
    const id = String(standardId ?? '').trim();
    const raw = stdData.byId.get(id);
    if (!raw) {
      return { ...baseEnvelope(), status: 'unknown', requested_id: id, standard: null };
    }
    const { item, warnings } = formatStandardItem(raw, stdData, { includeConcepts: opts?.includeConcepts ?? 'full' });
    if (hasEnglishSeniorErratum && raw.subject === 'english' && raw.applicable_stage === 'senior') {
      warnings.push({
        code: 'manifest_erratum_english_senior',
        standard_id: raw.id,
        detail: `standards/nodes.jsonl and covers.jsonl are authoritative (209/223 senior English items covered); ignore stale gap text in v${release.version} manifest.json.`,
      });
    }
    const childItems = raw.type === 'ContentTheme'
      ? (stdData.itemsByTheme.get(raw.id) ?? []).slice(0, 50).map(cid => {
          const cs = stdData.byId.get(cid);
          return cs ? { id: cs.id, text: cs.text, local_number: cs.local_number ?? null, alignable: cs.alignable } : null;
        }).filter(Boolean)
      : undefined;
    return {
      ...baseEnvelope(),
      status: 'active',
      requested_id: id,
      standard: item,
      ...(childItems ? { theme_items: childItems, theme_item_total: (stdData.itemsByTheme.get(raw.id) ?? []).length } : {}),
      warnings,
    };
  }

  async function searchStandards(query, searchOptions = {}) {
    const sOpts = searchOptions ?? {};
    const stdData = await loadStandards();
    const q = String(query ?? '').trim();
    const families = Array.isArray(sOpts.family)
      ? new Set(sOpts.family.filter(Boolean))
      : (typeof sOpts.family === 'string' && sOpts.family.trim() ? new Set([sOpts.family.trim()]) : null);
    const subjectFilter = normalizeSubjectFilter(sOpts.subject) ?? null;
    const stageFilter = normalizeStageFilter(sOpts.stage) ?? null;
    const themeFilter = typeof sOpts.themeId === 'string' && sOpts.themeId.trim() ? sOpts.themeId.trim() : null;
    const subthemeFilter = typeof sOpts.subthemeId === 'string' && sOpts.subthemeId.trim() ? sOpts.subthemeId.trim() : null;
    const alignableOpt = sOpts.alignable === undefined ? true : sOpts.alignable; // true | false | 'all'
    const hasConceptsOpt = typeof sOpts.hasConcepts === 'boolean' ? sOpts.hasConcepts : null;
    const limit = Math.max(1, Math.min(50, Number(sOpts.limit) || 10));
    const offset = Math.max(0, Number(sOpts.offset) || 0);

    const matchesFilter = s => {
      if (s.type !== 'StandardItem') return false;
      if (families && !families.has(s.standard_family)) return false;
      if (subjectFilter && s.subject !== subjectFilter) return false;
      if (stageFilter && s.applicable_stage !== stageFilter) return false;
      if (themeFilter && s.theme_id !== themeFilter) return false;
      if (subthemeFilter && s.subtheme_id !== subthemeFilter) return false;
      if (alignableOpt === true && s.alignable === false) return false;
      if (alignableOpt === false && s.alignable !== false) return false;
      if (hasConceptsOpt !== null) {
        const validCount = s.alignable === false
          ? 0
          : (stdData.byStandard.get(s.id) ?? []).filter(c => byKey.has(c.to)).length;
        if (hasConceptsOpt && validCount === 0) return false;
        if (!hasConceptsOpt && validCount > 0) return false;
      }
      return true;
    };

    const warnings = [];
    if (families) {
      for (const f of families) {
        if (!stdData.familiesSet.has(f)) {
          warnings.push({ code: 'unknown_filter_value', detail: `Unknown standard_family "${f}". Known families: ${[...stdData.familiesSet].sort().join(', ')}` });
        }
      }
    }
    if (subjectFilter && !stdData.subjectsSet.has(subjectFilter)) {
      warnings.push({ code: 'unknown_filter_value', detail: `Unknown standards subject "${subjectFilter}".` });
    }
    if (stageFilter && !stdData.stagesSet.has(stageFilter)) {
      warnings.push({ code: 'unknown_filter_value', detail: `Unknown applicable_stage "${stageFilter}". Known stages: ${[...stdData.stagesSet].sort().join(', ')}` });
    }

    let scored = [];
    if (!q) {
      scored = stdData.rows.filter(matchesFilter).map(s => ({ s, score: 1 }));
    } else if (stdData.byId.has(q)) {
      const exact = stdData.byId.get(q);
      if (exact.type === 'StandardItem') {
        scored = matchesFilter(exact) ? [{ s: exact, score: 1000 }] : [];
      } else if (exact.type === 'ContentTheme') {
        scored = (stdData.itemsByTheme.get(exact.id) ?? [])
          .map(cid => stdData.byId.get(cid))
          .filter(s => s && matchesFilter(s))
          .map(s => ({ s, score: 500 }));
      } else if (exact.type === 'ContentSubTheme') {
        scored = (stdData.itemsBySubtheme.get(exact.id) ?? [])
          .map(cid => stdData.byId.get(cid))
          .filter(s => s && matchesFilter(s))
          .map(s => ({ s, score: 500 }));
      }
    } else {
      const rawHits = bm25Search(stdData.stdIndex, q, { limit: stdData.rows.length }).items;
      const seen = new Set();
      for (const hit of rawHits) {
        const s = stdData.byId.get(hit.key);
        if (!s || !matchesFilter(s)) continue;
        seen.add(s.id);
        scored.push({ s, score: hit.score });
      }
      // Always merge substring matches before pagination so total & facets never depend on limit/offset
      const qLower = q.toLowerCase();
      for (const s of stdData.rows) {
        if (seen.has(s.id) || !matchesFilter(s)) continue;
        const hay = `${s.text ?? ''} ${s.statement_code ?? ''} ${s.local_number ?? ''}`.toLowerCase();
        if (hay.includes(qLower)) {
          seen.add(s.id);
          scored.push({ s, score: 0.5 });
        }
      }
    }

    const facets = { family: {}, subject: {}, stage: {}, alignable: { true: 0, false: 0 } };
    for (const { s } of scored) {
      if (s.standard_family) facets.family[s.standard_family] = (facets.family[s.standard_family] ?? 0) + 1;
      if (s.subject) facets.subject[s.subject] = (facets.subject[s.subject] ?? 0) + 1;
      const st = s.applicable_stage ?? 'unspecified';
      facets.stage[st] = (facets.stage[st] ?? 0) + 1;
      facets.alignable[s.alignable === false ? 'false' : 'true'] += 1;
    }

    const slice = scored.slice(offset, offset + limit);
    const items = slice.map(({ s, score }) => {
      const { item, warnings: w } = formatStandardItem(s, stdData, { includeConcepts: sOpts.includeConcepts ?? 'summary' });
      warnings.push(...w);
      return { ...item, score: Number(score.toFixed(4)) };
    });

    if (hasEnglishSeniorErratum && (items.some(it => it.subject === 'english' && it.applicable_stage === 'senior') || (subjectFilter === 'english' && stageFilter === 'senior'))) {
      warnings.push({
        code: 'manifest_erratum_english_senior',
        detail: `standards/nodes.jsonl and covers.jsonl are authoritative (209/223 senior English items covered); ignore stale gap entry in v${release.version} manifest.json.`,
      });
    }

    return {
      ...baseEnvelope(),
      query: q,
      total: scored.length,
      returned: items.length,
      offset,
      facets,
      items,
      warnings,
    };
  }

  async function standardProgression(standardId, progOptions = {}) {
    const pOpts = progOptions ?? {};
    const stdData = await loadStandards();
    const id = String(standardId ?? '').trim();
    const raw = stdData.byId.get(id);
    const emptyMeta = {
      previous: [],
      previous_total: 0,
      previous_truncated: false,
      next: [],
      next_total: 0,
      next_truncated: false,
      siblings: [],
      siblings_total: 0,
      siblings_truncated: false,
      gaps: [],
      gaps_total: 0,
      gaps_truncated: false,
    };
    if (!raw) {
      return { ...baseEnvelope(), status: 'unknown', requested_id: id, standard: null, concepts: [], ...emptyMeta, warnings: [] };
    }
    const { item: formatted, warnings, allConcepts } = formatStandardItem(raw, stdData, { includeConcepts: 'full' });
    if (raw.type !== 'StandardItem' || raw.alignable === false) {
      warnings.push({
        code: raw.type !== 'StandardItem' ? 'structural_folder' : 'non_alignable_standard',
        standard_id: raw.id,
        detail: 'Progression requires an alignable StandardItem with COVERS concept edges.',
      });
      return {
        ...baseEnvelope(),
        status: 'active',
        requested_id: id,
        standard: formatted,
        concepts: allConcepts,
        ...emptyMeta,
        warnings,
      };
    }

    const direction = ['both', 'upstream', 'downstream'].includes(pOpts.direction) ? pOpts.direction : 'both';
    const maxDepth = Math.max(1, Math.min(4, Number(pOpts.maxDepth) || 2));
    const limit = Math.max(1, Math.min(50, Number(pOpts.limit) || 20));
    const crossSubject = Boolean(pOpts.crossSubject);
    const familyFilter = Array.isArray(pOpts.families) && pOpts.families.length ? new Set(pOpts.families) : null;

    const seedKeys = allConcepts.map(c => c.key);
    const gaps = [];
    if (!seedKeys.length) {
      gaps.push({ concept: null, reason: 'no_covered_concepts' });
    }

    const seedSet = new Set(seedKeys);
    const collectDirection = dir => {
      if (!seedKeys.length) return { items: [], total: 0, truncated: false };
      const layers = graph.traverseFrom(seedKeys, dir, { k: maxDepth, limit: 200 });
      const byStdBest = new Map();
      const relation = dir === 'prerequisites' ? 'prerequisite' : 'successor';
      let graphTruncated = false;
      for (const layer of layers) {
        if (layer.truncated) graphTruncated = true;
        if (layer.depth <= 0) continue;
        for (const entry of layer.nodes ?? []) {
          if (seedSet.has(entry.key)) continue;
          const cNode = byKey.get(entry.key);
          if (!cNode) continue;
          if (!crossSubject && raw.subject && cNode.subject !== raw.subject) continue;
          const covering = stdData.byConcept.get(entry.key) ?? [];
          let hasAnyValidStd = false;
          for (const cov of covering) {
            if (cov.from === raw.id) {
              hasAnyValidStd = true;
              continue;
            }
            const targetStd = stdData.byId.get(cov.from);
            if (!targetStd || targetStd.type !== 'StandardItem' || targetStd.alignable === false) continue;
            hasAnyValidStd = true;
            if (familyFilter && !familyFilter.has(targetStd.standard_family)) continue;
            const prevBest = byStdBest.get(targetStd.id);
            if (!prevBest || layer.depth < prevBest.distance) {
              byStdBest.set(targetStd.id, {
                standard_id: targetStd.id,
                text: targetStd.text,
                standard_family: targetStd.standard_family ?? null,
                subject: targetStd.subject ?? null,
                applicable_stage: targetStd.applicable_stage ?? null,
                grade_band: targetStd.grade_band ?? null,
                via_concept: { key: cNode.key, name: cNode.name, stage: cNode.stage },
                relation,
                distance: layer.depth,
                evidence_type: 'standard_progression',
              });
            }
          }
          if (!hasAnyValidStd) {
            gaps.push({
              concept: { key: cNode.key, name: cNode.name, subject: cNode.subject, stage: cNode.stage },
              relation,
              distance: layer.depth,
              reason: 'no_standard',
            });
          }
        }
      }
      const sorted = [...byStdBest.values()]
        .sort((a, b) => a.distance - b.distance || a.standard_id.localeCompare(b.standard_id));
      return {
        items: sorted.slice(0, limit),
        total: sorted.length,
        truncated: graphTruncated || sorted.length > limit,
      };
    };

    const prevRes = (direction === 'both' || direction === 'upstream') ? collectDirection('prerequisites') : { items: [], total: 0, truncated: false };
    const nextRes = (direction === 'both' || direction === 'downstream') ? collectDirection('successors') : { items: [], total: 0, truncated: false };
    const previous = prevRes.items;
    const next = nextRes.items;

    // Siblings: share a covered concept or same theme
    const siblingMap = new Map();
    for (const c of allConcepts) {
      for (const cov of stdData.byConcept.get(c.key) ?? []) {
        if (cov.from === raw.id || siblingMap.has(cov.from)) continue;
        const ts = stdData.byId.get(cov.from);
        if (ts && ts.type === 'StandardItem' && ts.alignable !== false) {
          siblingMap.set(ts.id, {
            standard_id: ts.id,
            text: ts.text,
            standard_family: ts.standard_family ?? null,
            applicable_stage: ts.applicable_stage ?? null,
            relation: 'same-concept',
            via_concept: { key: c.key, name: c.name },
          });
        }
      }
    }
    let siblingsTruncated = false;
    let totalThemeSiblings = 0;
    if (raw.theme_id) {
      for (const tid of stdData.itemsByTheme.get(raw.theme_id) ?? []) {
        if (tid === raw.id || siblingMap.has(tid)) continue;
        const ts = stdData.byId.get(tid);
        if (ts && ts.type === 'StandardItem' && ts.alignable !== false) {
          totalThemeSiblings += 1;
          if (siblingMap.size >= limit) {
            siblingsTruncated = true;
            continue;
          }
          siblingMap.set(ts.id, {
            standard_id: ts.id,
            text: ts.text,
            standard_family: ts.standard_family ?? null,
            applicable_stage: ts.applicable_stage ?? null,
            relation: 'same-theme',
            via_concept: null,
          });
        }
      }
    }
    const siblingsTotal = siblingMap.size + Math.max(0, totalThemeSiblings - [...siblingMap.values()].filter(s => s.relation === 'same-theme').length);
    if (siblingsTotal > limit) siblingsTruncated = true;

    if (hasEnglishSeniorErratum && raw.subject === 'english' && raw.applicable_stage === 'senior') {
      warnings.push({
        code: 'manifest_erratum_english_senior',
        standard_id: raw.id,
        detail: `standards/nodes.jsonl and covers.jsonl are authoritative (209/223 senior English items covered); ignore stale gap entry in v${release.version} manifest.json.`,
      });
    }

    return {
      ...baseEnvelope(),
      status: 'active',
      requested_id: id,
      standard: formatted,
      concepts: allConcepts,
      previous,
      previous_total: prevRes.total,
      previous_truncated: prevRes.truncated,
      next,
      next_total: nextRes.total,
      next_truncated: nextRes.truncated,
      siblings: [...siblingMap.values()].slice(0, limit),
      siblings_total: siblingsTotal,
      siblings_truncated: siblingsTruncated,
      gaps: gaps.slice(0, 20),
      gaps_total: gaps.length,
      gaps_truncated: gaps.length > 20,
      warnings,
    };
  }

  function successors(rawKey, sucOptions = {}) {
    const pOpts = sucOptions ?? {};
    const res = resolveKey(rawKey);
    if (res.status !== 'active' && res.status !== 'alias') {
      return { ...baseEnvelope(), ...lookup(rawKey), items: [] };
    }
    const maxDepth = Math.max(1, Math.min(10, Number(pOpts.maxDepth) || 3));
    const limit = Math.max(1, Math.min(200, Number(pOpts.limit) || 100));
    const layers = graph.traverse(res.key, 'successors', { k: maxDepth, limit });
    const flat = [];
    for (const layer of layers) {
      for (const item of layer.nodes) {
        const node = byKey.get(item.key);
        if (!node) continue;
        flat.push({
          ...summarizeNode(node),
          depth: layer.depth,
          path_confidence: Number((item.confidence ?? 1).toFixed(4)),
          via: item.via ?? [],
          evidence_type: 'graph_successor'
        });
      }
    }
    const items = flat.slice(0, limit);
    const truncated = layers.some(l => l.truncated) || flat.length > limit;
    return {
      ...baseEnvelope(),
      status: res.status,
      requested_key: res.requested_key,
      key: res.key,
      target: summarizeNode(res.node),
      max_depth: maxDepth,
      returned: items.length,
      truncated,
      items
    };
  }

  return {
    version: release.version,
    schemaVersion: manifest.schema_version,
    archiveSha256,
    resolveKey,
    search,
    fuzzySearch,
    lookup,
    prerequisites,
    successors,
    learningPath,
    resources,
    diagnoseGaps,
    checkScope,
    getStandard,
    searchStandards,
    standardProgression,
    stats
  };
}
