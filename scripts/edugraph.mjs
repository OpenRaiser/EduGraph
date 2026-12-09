import { readdir, readFile, lstat, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { DependencyGraph } from '../web/core/graph.mjs';
import { InvertedIndex, search as bm25Search } from '../web/core/bm25.mjs';
import { verifyReleaseArchive } from './verify-public-site.mjs';

const DEFAULT_ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));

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

export async function ensureVerifiedRelease(root = DEFAULT_ROOT) {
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
  const sourceViewsDir = path.join(root, 'data', release.sourceViews);
  const svStat = await lstat(sourceViewsDir);
  if (svStat.isSymbolicLink() || !svStat.isDirectory()) {
    throw new Error(`Source-views path must be a regular directory: ${sourceViewsDir}`);
  }
  for (const name of ['index.json', 'textbooks.jsonl', 'chapters.jsonl', 'teaches.jsonl', 'source-links.jsonl']) {
    const memberKey = `${release.sourceViews}/${name}`;
    const filePath = path.join(sourceViewsDir, name);
    const fStat = await lstat(filePath);
    if (fStat.isSymbolicLink() || !fStat.isFile()) {
      throw new Error(`Source-views entry must be a regular file: ${filePath}`);
    }
    const localHash = createHash('sha256').update(await readFile(filePath)).digest('hex');
    if (localHash !== memberHashes.get(memberKey)) {
      throw new Error(`Working-tree ${memberKey} differs from pinned release archive`);
    }
  }

  const versionPrefix = `v${release.version}/`;
  const expectedFiles = {};
  for (const [member, hash] of memberHashes.entries()) {
    if (member.startsWith(versionPrefix)) expectedFiles[member.slice(versionPrefix.length)] = hash;
  }
  const expectedKeys = Object.keys(expectedFiles).sort();

  const sourceDir = path.join(root, `data/open/v${release.version}`);
  let needsExtract = false;
  try {
    const actual = await collectTreeHashes(sourceDir);
    const actualKeys = Object.keys(actual).sort();
    if (expectedKeys.length !== actualKeys.length || expectedKeys.some((k, i) => k !== actualKeys[i] || expectedFiles[k] !== actual[k])) {
      needsExtract = true;
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    needsExtract = true;
  }
  if (needsExtract) {
    await rm(sourceDir, { recursive: true, force: true });
    await mkdir(path.dirname(sourceDir), { recursive: true });
    execFileSync('tar', ['-xzf', archive, '-C', path.dirname(sourceDir), `v${release.version}`], { stdio: 'pipe' });
  }
  return { release, archive, archiveBytes, archiveSha256: expectedSha, sourceDir, sourceViewsDir, verifiedRelPaths: expectedKeys };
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

  let standardsCache = null;
  let sourceViewsCache = null;
  let catalogLabelsCache = null;
  const scopeCache = new Map();

  async function loadStandards() {
    if (!standardsCache) {
      const [stdRows, coverRows] = await Promise.all([
        readJsonl(path.join(sourceDir, 'standards/nodes.jsonl')),
        readJsonl(path.join(sourceDir, 'standards-alignment/covers.jsonl'))
      ]);
      const byId = new Map(stdRows.map(s => [s.id, s]));
      const byConcept = new Map();
      for (const c of coverRows) {
        if (!byConcept.has(c.to)) byConcept.set(c.to, []);
        byConcept.get(c.to).push(c);
      }
      standardsCache = { byId, byConcept };
    }
    return standardsCache;
  }

  async function loadSourceViews() {
    if (!sourceViewsCache) {
      const [books, chapters, teaches, links] = await Promise.all(
        ['textbooks', 'chapters', 'teaches', 'source-links'].map(f => readJsonl(path.join(sourceViewsDir, `${f}.jsonl`)))
      );
      const bookById = new Map(books.map(b => [b.textbook_id, b]));
      const chapterById = new Map(chapters.map(c => [c.chapter_id, c]));
      const linkByBook = new Map(links.map(l => [l.source_textbook_id, l]));
      const teachesByConcept = new Map();
      for (const t of teaches) {
        if (!teachesByConcept.has(t.to)) teachesByConcept.set(t.to, []);
        teachesByConcept.get(t.to).push(t);
      }
      sourceViewsCache = { bookById, chapterById, linkByBook, teachesByConcept };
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
    let matches;
    if (!q) {
      matches = nodes.map(n => ({ node: n, score: 0 }));
    } else {
      const hits = bm25Search(index, q, { limit: nodes.length }).items;
      matches = hits.map(h => ({ node: byKey.get(h.key), score: Number(h.score.toFixed(4)) })).filter(x => x.node);
    }
    const filtered = matches.filter(({ node }) => {
      if (sOpts.subject && node.subject !== sOpts.subject) return false;
      if (sOpts.stage && node.stage !== sOpts.stage) return false;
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
    const [scopeData, stdData, svData, labels] = await Promise.all([
      loadScope(n.subject, n.stage),
      loadStandards(),
      loadSourceViews(),
      loadCatalogLabels()
    ]);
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
    const canonicalTextbooks = scopeData.teaches
      .filter(t => t.to === n.key)
      .map(t => {
        const ch = scopeData.chapterById.get(t.from);
        const bk = ch ? scopeData.bookById.get(ch.textbook_id) : null;
        const lbl = ch ? labels[ch.chapter_id] : null;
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
          confidence: t.confidence ?? null,
          method: t.method ?? null,
          review_status: t.review_status ?? null,
          review_meta: t.review_meta ?? null,
          uncertain: Boolean(t.uncertain || ch?.uncertain),
          evidence_type: 'canonical_textbook'
        };
      });
    const sourceCatalogs = (svData.teachesByConcept.get(n.key) ?? []).map(t => {
      const ch = svData.chapterById.get(t.from);
      const bk = ch ? svData.bookById.get(ch.textbook_id) : null;
      const link = bk ? svData.linkByBook.get(bk.textbook_id) : null;
      const lbl = ch ? labels[ch.chapter_id] : null;
      return {
        source_id: link?.source_id ?? null,
        source_url: link?.source_url ?? null,
        textbook_id: bk?.textbook_id ?? ch?.textbook_id ?? null,
        publisher: bk?.publisher ?? null,
        edition: bk?.edition ?? null,
        volume_label: bk?.volume_label ?? null,
        chapter_id: t.from,
        chapter_order: ch?.order ?? null,
        page_start: ch?.page_start ?? null,
        printed_title: lbl?.title ?? null,
        printed_number: lbl?.number ?? null,
        role: t.role,
        method: t.method ?? null,
        review_status: t.review_status ?? null,
        review_meta: t.review_meta ?? null,
        uncertain: Boolean(t.uncertain || ch?.uncertain),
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

  function stats() {
    return {
      ...baseEnvelope(),
      counts: manifest.counts,
      review_status: manifest.review_status,
      errata: [
        {
          partition: 'english/senior',
          summary: 'standards/nodes.jsonl and standards-alignment/covers.jsonl contain 209/223 covered senior-English standard items; manifest.coverage.standards_corpus_gaps contains a stale legacy gap note.'
        }
      ]
    };
  }

  return {
    version: release.version,
    schemaVersion: manifest.schema_version,
    archiveSha256,
    resolveKey,
    search,
    lookup,
    prerequisites,
    learningPath,
    resources,
    diagnoseGaps,
    stats
  };
}
