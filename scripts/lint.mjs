import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const DEFAULT_ROOT = fileURLToPath(new URL('../', import.meta.url));

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1 ');
}

const REGEX_PREV_KEYWORDS = new Set([
  'return', 'case', 'throw', 'in', 'of', 'typeof', 'void', 'delete', 'new', 'else', 'do', 'yield', 'await',
]);
const PAREN_REGEX_KEYWORDS = new Set(['if', 'while', 'for', 'with']);

function lastNonWsWord(out) {
  let k = out.length - 1;
  while (k >= 0 && (out[k] === ' ' || out[k] === '\t' || out[k] === '\r' || out[k] === '\n')) k--;
  if (k < 0) return { ch: '', word: '' };
  const ch = out[k];
  if (/[A-Za-z0-9_$]/.test(ch)) {
    let start = k;
    while (start > 0 && /[A-Za-z0-9_$]/.test(out[start - 1])) start--;
    return { ch, word: out.slice(start, k + 1) };
  }
  return { ch, word: '' };
}

function canStartRegexLiteral(out, lastCloseParenWasControl) {
  const { ch, word } = lastNonWsWord(out);
  if (!ch) return true;
  if ('([{:;,=!?&|+-*%^~<>}'.includes(ch)) return true;
  if (ch === ')') return lastCloseParenWasControl;
  if (word) return REGEX_PREV_KEYWORDS.has(word);
  return false;
}

function stripCommentsAndTemplates(rawSource) {
  const source = rawSource.replace(/\r\n|\r|\u2028|\u2029/g, '\n');
  let out = '';
  let i = 0;
  const n = source.length;
  const templateBraceDepths = [];
  const parenControlStack = [];
  let lastCloseParenWasControl = false;
  while (i < n) {
    const ch = source[i];
    const next = i + 1 < n ? source[i + 1] : '';
    // Line comment (keep trailing newline intact)
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < n && source[i] !== '\n') i++;
      out += ' ';
      continue;
    }
    // Block comment (preserve embedded newlines so ASI/statement boundaries remain intact)
    if (ch === '/' && next === '*') {
      const start = i;
      i += 2;
      while (i + 1 < n && !(source[i] === '*' && source[i + 1] === '/')) i++;
      i = Math.min(n, i + 2);
      const nlCount = (source.slice(start, i).match(/\n/g) ?? []).length;
      out += nlCount > 0 ? '\n'.repeat(nlCount) : ' ';
      continue;
    }
    // Regex literal: skip `/.../` so backticks or quotes inside regexes cannot desync scanning
    if (ch === '/' && canStartRegexLiteral(out, lastCloseParenWasControl)) {
      i++;
      let inClass = false;
      while (i < n && source[i] !== '\n') {
        const c = source[i++];
        if (c === '\\' && i < n) {
          i++;
        } else if (c === '[') {
          inClass = true;
        } else if (c === ']') {
          inClass = false;
        } else if (c === '/' && !inClass) {
          while (i < n && /[a-z]/i.test(source[i])) i++;
          break;
        }
      }
      out += ' 0 ';
      lastCloseParenWasControl = false;
      continue;
    }
    if (ch === '(') {
      parenControlStack.push(PAREN_REGEX_KEYWORDS.has(lastNonWsWord(out).word));
      out += ch;
      i++;
      continue;
    }
    if (ch === ')') {
      lastCloseParenWasControl = parenControlStack.length > 0 ? parenControlStack.pop() : false;
      out += ch;
      i++;
      continue;
    }
    // Single or double quoted string: preserve verbatim for import specifier extraction
    if (ch === "'" || ch === '"') {
      const quote = ch;
      out += source[i++];
      while (i < n) {
        const c = source[i++];
        out += c;
        if (c === '\\' && i < n) {
          out += source[i++];
        } else if (c === quote) {
          break;
        }
      }
      continue;
    }
    // Template literal start (or continuation after closing '}' of `${...}`)
    if (ch === '`') {
      out += "''";
      i++;
      while (i < n) {
        const c = source[i++];
        if (c === '\\' && i < n) {
          i++;
        } else if (c === '`') {
          break;
        } else if (c === '$' && source[i] === '{') {
          i++;
          out += ' ';
          templateBraceDepths.push(1);
          break;
        }
      }
      continue;
    }
    if (templateBraceDepths.length > 0) {
      if (ch === '{') {
        templateBraceDepths[templateBraceDepths.length - 1] += 1;
      } else if (ch === '}') {
        templateBraceDepths[templateBraceDepths.length - 1] -= 1;
        if (templateBraceDepths[templateBraceDepths.length - 1] === 0) {
          templateBraceDepths.pop();
          out += ' ';
          i++;
          // Resume scanning template tail
          while (i < n) {
            const c = source[i++];
            if (c === '\\' && i < n) {
              i++;
            } else if (c === '`') {
              break;
            } else if (c === '$' && source[i] === '{') {
              i++;
              templateBraceDepths.push(1);
              break;
            }
          }
          continue;
        }
      }
    }
    out += ch;
    i++;
  }
  return out;
}

function extractModuleSpecifiers(code) {
  const clean = stripCommentsAndTemplates(code);
  const specs = [];
  const staticRe = /(?:^|[;\n{}])\s*(?:import|export)\s+(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const dynamicRe = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const re of [staticRe, dynamicRe]) {
    let m;
    while ((m = re.exec(clean)) !== null) specs.push(m[1]);
  }
  return specs;
}

export function lintPackageConfig(pkg, gitignore) {
  const errors = [];
  if (pkg.type !== 'module') errors.push('package.json must set "type": "module".');
  if (!pkg.engines?.node || !/^>=\s*20\.11(?:\.\d+)?$/.test(pkg.engines.node.trim())) {
    errors.push('package.json must declare Node.js >=20.11 engine requirement.');
  }
  for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    if (pkg[field] && Object.keys(pkg[field]).length > 0) {
      errors.push(`Zero-npm-dependency violation: package.json must not declare ${field}.`);
    }
  }
  for (const entry of ['dist/', 'data/open/', '.preview/', 'node_modules/']) {
    if (!gitignore.split(/\r?\n/).some(line => line.trim() === entry)) {
      errors.push(`.gitignore must exclude ${entry}`);
    }
  }
  return errors;
}

export function lintModuleImportsAndBoundaries(filesMap) {
  const errors = [];
  for (const [relPath, source] of Object.entries(filesMap)) {
    if (!/\.(mjs|cjs)$/.test(relPath)) continue;
    const specs = extractModuleSpecifiers(source);
    if (relPath.startsWith('web/')) {
      for (const s of specs) {
        if (s.startsWith('node:')) {
          errors.push(`${relPath}: browser module must not import Node built-in "${s}".`);
        } else if (!s.startsWith('./') && !s.startsWith('../')) {
          errors.push(`${relPath}: browser module must not import external bare specifier "${s}".`);
        } else if (!s.endsWith('.mjs')) {
          errors.push(`${relPath}: browser relative import "${s}" must use explicit .mjs extension.`);
        }
      }
    }
    if (relPath.startsWith('web/core/')) {
      for (const s of specs) {
        if (s.startsWith('../')) {
          errors.push(`${relPath}: web/core module must stay decoupled from outer UI/view modules ("${s}").`);
        }
      }
      const code = stripComments(source);
      for (const forbidden of ['document', 'window', 'localStorage', 'location', 'navigator', 'textbook_id', 'chapter_id', 'resolveCover', 'groupTextbooks', 'orderChapters']) {
        if (new RegExp(`\\b${forbidden}\\b`).test(code)) {
          errors.push(`${relPath}: web/core must not reference UI or textbook identifier "${forbidden}".`);
        }
      }
    }
    if (relPath.startsWith('scripts/') || relPath.startsWith('evaluators/') || relPath.startsWith('student-agent/scripts/') || (relPath.startsWith('tests/') && relPath.endsWith('.mjs'))) {
      for (const s of specs) {
        if (!s.startsWith('node:') && !s.startsWith('./') && !s.startsWith('../')) {
          errors.push(`${relPath}: script/test must not import external npm package "${s}".`);
        }
      }
    }
  }
  return errors;
}

export function lintDurableKeysAndTypes(filesMap) {
  const errors = [];
  const modelSrc = filesMap['web/model.mjs'] ?? '';
  for (const typeName of ['ConceptKey', 'NodeIndex', 'NodeKind', 'EdgeType', 'ReviewStatus', 'GraphNode', 'GraphModel']) {
    if (!new RegExp(`@typedef\\s+\\{[\\s\\S]*?\\}\\s+${typeName}\\b`).test(modelSrc)) {
      errors.push(`web/model.mjs: missing JSDoc @typedef contract for ${typeName}.`);
    }
  }
  if (Object.hasOwn(filesMap, 'student-agent/scripts/verify.mjs')) {
    const verifySrc = filesMap['student-agent/scripts/verify.mjs'] ?? '';
    for (const typeName of ['ResponseMode', 'StyleVerdict', 'BoundaryMetrics', 'StyleMetrics']) {
      if (!new RegExp(`@typedef\\s+\\{[\\s\\S]*?\\}\\s+${typeName}\\b`).test(verifySrc)) {
        errors.push(`student-agent/scripts/verify.mjs: missing JSDoc @typedef contract for ${typeName}.`);
      }
    }
  }
  for (const [relPath, source] of Object.entries(filesMap)) {
    if (!relPath.startsWith('web/') || !relPath.endsWith('.mjs')) continue;
    const code = stripComments(source);
    if (/localStorage\.setItem\([^;\n]*\.id\b/.test(code)) {
      errors.push(`${relPath}: localStorage must persist durable string ConceptKey (.key), never numeric build index (.id).`);
    }
    if (/\/concept\/\$\{[^}]*\.id\b|encodeURIComponent\([^)]*\.id\s*\)/.test(code)) {
      errors.push(`${relPath}: #/concept/ deep links must use durable string ConceptKey (.key), never numeric build index (.id).`);
    }
  }
  return errors;
}

export function lintNoStaleReferences(filesMap) {
  const errors = [];
  const deadTokens = [
    'validate.mjs',
    'security.mjs',
    '07-build-prereq-graph',
    '/api/kp/',
    '/api/search',
    '/api/diagnose',
    '/api/changes',
  ];
  for (const [relPath, source] of Object.entries(filesMap)) {
    if (relPath === 'scripts/lint.mjs' || relPath === 'tests/lint.test.mjs') continue;
    for (const token of deadTokens) {
      if (source.includes(token)) {
        errors.push(`${relPath}: contains stale upstream reference "${token}".`);
      }
    }
  }
  const indexHtml = filesMap['web/index.html'] ?? '';
  const modelSrc = filesMap['web/model.mjs'] ?? '';
  if (/university\s*:/.test(modelSrc) && /shared K[–-]12 concepts/i.test(indexHtml)) {
    errors.push('web/index.html: meta description still says "shared K–12 concepts" despite university stage in web/model.mjs.');
  }
  return errors;
}

export function lintRuntimePitfalls(filesMap) {
  const errors = [];
  for (const [relPath, source] of Object.entries(filesMap)) {
    if ((!relPath.startsWith('web/') && !relPath.startsWith('student-agent/scripts/')) || !relPath.endsWith('.mjs')) continue;
    const code = stripComments(source);
    if (/export\s+(?:async\s+)?function\s+\w+\s*\([^)]*\{[^)]*\}\s*=\s*\{\s*\}\s*\)/.test(code)) {
      errors.push(`${relPath}: exported function must accept "options = {}" and normalize "options ?? {}" instead of destructuring "{ ... } = {}" in signature (throws TypeError on null payloads).`);
    }
    if (/MAX_HOPS\s*\*\s*4/.test(code)) {
      errors.push(`${relPath}: unmemoized stack DFS depth cap (MAX_HOPS * 4) is forbidden; use O(V+E) visited BFS/topological DP.`);
    }
    if (/RESPONSE_MODE_PASS\s*\[/.test(code) && !code.includes('Object.hasOwn(RESPONSE_MODE_PASS')) {
      errors.push(`${relPath}: guard RESPONSE_MODE_PASS[...] lookup with Object.hasOwn(RESPONSE_MODE_PASS, mode) to block prototype keys.`);
    }
  }
  return errors;
}

export function lintPublishSafety(publishSource) {
  const errors = [];
  const code = stripComments(publishSource);
  if (!code.includes("process.env.GITHUB_ACTIONS!=='true'") && !code.includes('process.env.GITHUB_ACTIONS !== "true"') && !code.includes("process.env.GITHUB_ACTIONS !== 'true'")) {
    errors.push('scripts/publish-branch.mjs must guard execution with process.env.GITHUB_ACTIONS === "true".');
  }
  if (/['"](?:--force|-f|--force-with-lease|--mirror)['"]/.test(code)) {
    errors.push('scripts/publish-branch.mjs must fast-forward gh-pages and never force-push.');
  }
  return errors;
}

export function lintSmokeTestCopy(uiSources, smokeSource, domSources = null) {
  const errors = [];
  const combinedUi = Array.isArray(uiSources) ? uiSources.join('\n') : uiSources;
  const lines = smokeSource.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const windowText = lines.slice(Math.max(0, i - 1), i + 1).join('\n');
    const isEmptyOrStatus = windowText.includes('empty-state') || lines[i].includes('#path-description') || lines[i].includes('#detail-heading');
    if (isEmptyOrStatus) {
      for (const [, selector, pattern] of lines[i].matchAll(/assert\.match\(await page\.locator\(['"]([^'"]+)['"]\)\.innerText\(\),\/([^/]+)\/\)/g)) {
        const unescaped = pattern.replace(/\\\//g, '/');
        if (!combinedUi.includes(unescaped)) {
          errors.push(`tests/browser-smoke.cjs:${i + 1}: selector "${selector}" asserts /${pattern}/ which does not exist in UI source.`);
        }
      }
    }
    if (domSources) {
      const combinedDom = Array.isArray(domSources) ? domSources.join('\n') : domSources;
      for (const [, rawSel] of lines[i].matchAll(/page\.locator\(['"]([^'"]+)['"]\)/g)) {
        const strippedAttrs = rawSel.replace(/\[[^\]]*\]/g, '');
        for (const [, cls] of strippedAttrs.matchAll(/\.([a-zA-Z][a-zA-Z0-9_-]*)/g)) {
          if (!combinedDom.includes(cls)) {
            errors.push(`tests/browser-smoke.cjs:${i + 1}: CSS class ".${cls}" does not exist in web UI markup/scripts.`);
          }
        }
        for (const [, id] of strippedAttrs.matchAll(/#([a-zA-Z][a-zA-Z0-9_-]*)/g)) {
          if (!combinedDom.includes(id)) {
            errors.push(`tests/browser-smoke.cjs:${i + 1}: DOM id "#${id}" does not exist in web UI markup/scripts.`);
          }
        }
      }
    }
  }
  return errors;
}

export function lintWebAllowlist(webFiles, verifySiteSource) {
  const errors = [];
  for (const rel of webFiles) {
    if (/^assets\/covers\/[0-9a-f]{16}\.webp$/.test(rel)) continue;
    if (!verifySiteSource.includes(`'${rel}'`) && !verifySiteSource.includes(`"${rel}"`)) {
      errors.push(`web/${rel}: file is not registered in scripts/verify-public-site.mjs public allowlist.`);
    }
  }
  return errors;
}

export function lintDocDataSync({ release, sourceViewsIndex, coverCatalog, sourceManifest, standardItemCount = null, graphKeys, studentSummary = null, docsMap, existingPaths = null }) {
  const errors = [];
  if (!/^\d+\.\d+\.\d+$/.test(release.version) || release.sourceViews !== `source-views-v${release.version}`) {
    errors.push('data/release.json: version and sourceViews must stay aligned.');
  }
  if (sourceViewsIndex.version !== release.version) {
    errors.push(`data/${release.sourceViews}/index.json: version ${sourceViewsIndex.version} !== ${release.version}.`);
  }
  const sourcesDoc = docsMap['docs/SOURCES.md'] ?? '';
  for (const [, sha] of sourcesDoc.matchAll(/github\.com\/TapXWorld\/ChinaTextbook\/tree\/([0-9a-f]{40})/g)) {
    if (sha !== coverCatalog.sourceRevision) {
      errors.push(`docs/SOURCES.md: ChinaTextbook revision ${sha} !== catalog.json ${coverCatalog.sourceRevision}.`);
    }
  }
  for (const [, linkUrl] of sourcesDoc.matchAll(/\]\((http[^)\s]+)\)/g)) {
    if (!linkUrl.startsWith('https://')) {
      errors.push(`docs/SOURCES.md: external attribution URL must use HTTPS ("${linkUrl}").`);
    }
  }
  if (graphKeys) {
    for (const [docName, content] of Object.entries(docsMap)) {
      for (const [, rawKey] of content.matchAll(/#\/concept\/([^\s)"<>`]+)/g)) {
        const key = decodeURIComponent(rawKey);
        if (!graphKeys.has(key)) errors.push(`${docName}: unknown concept deep link "${key}".`);
      }
    }
  }
  if (existingPaths) {
    for (const [docName, content] of Object.entries(docsMap)) {
      const baseDir = path.posix.dirname(docName);
      const targets = [
        ...[...content.matchAll(/\]\(([^)\s]+)\)/g)].map(m => m[1]),
        ...[...content.matchAll(/\b(?:src|href)=["']([^"'\s]+)["']/g)].map(m => m[1]),
      ];
      for (const rawTarget of targets) {
        if (/^(?:https?:|mailto:|#)/.test(rawTarget)) continue;
        const cleanTarget = rawTarget.split('#')[0].split('?')[0].replace(/\/$/, '');
        if (!cleanTarget) continue;
        const resolved = path.posix.normalize(baseDir === '.' ? cleanTarget : `${baseDir}/${cleanTarget}`);
        if (!existingPaths.has(resolved)) {
          errors.push(`${docName}: broken relative link "${rawTarget}" (resolved: "${resolved}").`);
        }
      }
    }
  }
  if (docsMap['CITATION.cff'] && release?.version) {
    if (!docsMap['CITATION.cff'].includes(`version: "${release.version}"`)) {
      errors.push(`CITATION.cff: version does not match data/release.json (${release.version}).`);
    }
  }
  if (sourceManifest) {
    const expectedPairs = [
      [/(?:\|\s*Concepts?\b[^|\n]*\|\s*\*{0,2})([\d,]+)\*{0,2}/g, sourceManifest.counts.knowledge_points, 'knowledge_points'],
      [/(?:\|\s*Topics?\b[^|\n]*\|\s*\*{0,2})([\d,]+)\*{0,2}/g, sourceManifest.counts.topic_nodes, 'topic_nodes'],
      [/(?:\|\s*PREREQUISITE\b[^|\n]*\|\s*\*{0,2})([\d,]+)\*{0,2}/g, sourceManifest.counts.prerequisite_edges, 'prerequisite_edges'],
      [/(?:\|\s*REFINES\b[^|\n]*\|\s*\*{0,2})([\d,]+)\*{0,2}/g, sourceManifest.counts.refines_edges, 'refines_edges'],
      [/(?:\|\s*COVERS\b[^|\n]*\|\s*\*{0,2})([\d,]+)\*{0,2}/g, sourceManifest.counts.covers_edges, 'covers_edges'],
      [/(?:\|\s*TEACHES\b[^|\n]*\|\s*\*{0,2})([\d,]+)\*{0,2}/g, sourceManifest.counts.teaches_edges, 'teaches_edges'],
      [/(?:\|\s*KeyPoints?\b[^|\n]*\|\s*\*{0,2})([\d,]+)\*{0,2}/g, sourceManifest.counts.keypoints, 'keypoints'],
      [/(?:\|\s*Exercises?\b[^|\n]*\|\s*\*{0,2})([\d,]+)\*{0,2}/g, sourceManifest.counts.exercises, 'exercises'],
      [/(?:\|\s*(?:Canonical\s+)?Textbooks?\b[^|\n]*\|\s*\*{0,2})([\d,]+)\*{0,2}/g, sourceManifest.counts.textbooks, 'textbooks'],
      [/(?:\|\s*Independent catalog views\s*\|\s*\*{0,2})([\d,]+)\*{0,2}/g, sourceViewsIndex.counts.source_views, 'source_views'],
      [/(?:\|\s*Catalog chapter nodes\s*\|\s*\*{0,2})([\d,]+)\*{0,2}/g, sourceViewsIndex.counts.chapters, 'source_view_chapters'],
      [/(?:\|\s*Chapter-to-Concept mappings\s*\|\s*\*{0,2})([\d,]+)\*{0,2}/g, sourceViewsIndex.counts.teaches, 'source_view_teaches'],
      [/\*\*([\d,]+)\*\*\s+(?:concepts|知识点)\b/g, sourceManifest.counts.knowledge_points, 'knowledge_points'],
      [/\*\*([\d,]+)\*\*\s+(?:topics|主题)\b/g, sourceManifest.counts.topic_nodes, 'topic_nodes'],
      [/\*\*([\d,]+)\*\*\s+(?:acyclic\s+|无环\s*)`PREREQUISITE`/g, sourceManifest.counts.prerequisite_edges, 'prerequisite_edges'],
      [/\*\*([\d,]+)\*\*\s+`REFINES`/g, sourceManifest.counts.refines_edges, 'refines_edges'],
      ...(standardItemCount !== null ? [[/\*\*([\d,]+)\*\*\s+(?:Chinese standard items|条中国新课标)/g, standardItemCount, 'standard_items_only']] : []),
      [/[`(]([\d,]+)\s+COVERS`/g, sourceManifest.counts.covers_edges, 'covers_edges'],
      [/\*\*([\d,]+)\*\*\s+(?:explanations|讲解)/g, sourceManifest.counts.keypoints, 'keypoints'],
      [/\*\*([\d,]+)\*\*\s+(?:exercises|例题)/g, sourceManifest.counts.exercises, 'exercises'],
      [/\*\*([\d,]+)\*\*\s+(?:canonical volumes|规范卷册)/g, sourceManifest.counts.textbooks, 'textbooks'],
      [/[`(]([\d,]+)\s+TEACHES`/g, sourceManifest.counts.teaches_edges, 'teaches_edges'],
      [/\*\*([\d,]+)\*\*\s+(?:chapters|章节)/g, sourceViewsIndex.counts.chapters, 'source_view_chapters'],
    ];
    for (const docName of ['README.md', 'README.en.md', 'DATA_CARD.md']) {
      const content = docsMap[docName] ?? '';
      for (const [re, expected, label] of expectedPairs) {
        for (const [, rawNum] of content.matchAll(re)) {
          const actual = Number(rawNum.replace(/,/g, ''));
          if (actual !== expected) {
            errors.push(`${docName}: ${label} count ${rawNum} does not match manifest (${expected}).`);
          }
        }
      }
    }
  }
  if (studentSummary) {
    const saReadme = docsMap['student-agent/README.md'] ?? '';
    const aggChecks = [
      [/\*\*(\d+)\s*\/\s*(\d+)\s*个学生—学科组合\*\*/g, studentSummary.aggregate.ability.within_mastery_range, studentSummary.aggregate.ability.student_subject_groups, 'within_mastery_range'],
      [/范围遵守率为\s*\*\*([\d,]+)\s*\/\s*([\d,]+)\*\*/g, studentSummary.aggregate.boundary.confirmed_pass, studentSummary.aggregate.boundary.questions, 'boundary'],
      [/表达风格符合率为\s*\*\*([\d,]+)\s*\/\s*([\d,]+)\*\*/g, studentSummary.aggregate.style.conforms, studentSummary.aggregate.style.observations, 'style'],
    ];
    for (const [re, expNum, expDen, label] of aggChecks) {
      for (const [, rawNum, rawDen] of saReadme.matchAll(re)) {
        if (Number(rawNum.replace(/,/g, '')) !== expNum || Number(rawDen.replace(/,/g, '')) !== expDen) {
          errors.push(`student-agent/README.md: ${label} ${rawNum}/${rawDen} does not match summary.json (${expNum}/${expDen}).`);
        }
      }
    }
    for (const row of studentSummary.by_student ?? []) {
      const line = saReadme.split(/\r?\n/).find(l => l.includes(`profiles/${row.student_id}.zh.txt`));
      if (!line) continue;
      const bPct = `${(row.boundary.adherence_rate * 100).toFixed(1)}%`;
      const sPct = `${(row.style.conformity_rate * 100).toFixed(1)}%`;
      if (!line.includes(bPct) || !line.includes(sPct)) {
        errors.push(`student-agent/README.md: row for ${row.student_id} does not match summary.json (${bPct}, ${sPct}).`);
      }
    }
  }
  return errors;
}

async function collectFiles(baseDir, subDir = '') {
  const out = [];
  const target = path.join(baseDir, subDir);
  let entries = [];
  try {
    entries = await readdir(target, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const rel = subDir ? `${subDir}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...await collectFiles(baseDir, rel));
    else if (e.isFile()) out.push(rel);
  }
  return out;
}

async function collectAllPaths(baseDir, subDir = '', out = new Set()) {
  const target = path.join(baseDir, subDir);
  let entries = [];
  try {
    entries = await readdir(target, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e.name === '.git' || e.name === 'node_modules') continue;
    const rel = subDir ? `${subDir}/${e.name}` : e.name;
    out.add(rel);
    if (e.isDirectory() && rel !== 'dist' && rel !== 'data/open' && rel !== '.preview') {
      await collectAllPaths(baseDir, rel, out);
    }
  }
  return out;
}

async function readOptional(filePath) {
  try {
    return await readFile(filePath, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

export async function runLint(rootDir = DEFAULT_ROOT) {
  const errors = [];
  const pkg = JSON.parse(await readFile(path.join(rootDir, 'package.json'), 'utf8'));
  const gitignore = await readFile(path.join(rootDir, '.gitignore'), 'utf8');
  errors.push(...lintPackageConfig(pkg, gitignore));

  const codePaths = [
    ...(await collectFiles(rootDir, 'web')),
    ...(await collectFiles(rootDir, 'scripts')),
    ...(await collectFiles(rootDir, 'evaluators')),
    ...(await collectFiles(rootDir, 'student-agent/scripts')),
    ...(await collectFiles(rootDir, 'tests')),
  ];
  const filesMap = {};
  for (const rel of codePaths) {
    if (/\.(mjs|cjs|html|css|txt)$/.test(rel)) {
      filesMap[rel] = await readFile(path.join(rootDir, rel), 'utf8');
    }
    if (/\.(mjs|cjs)$/.test(rel)) {
      try {
        execFileSync(process.execPath, ['--check', path.join(rootDir, rel)], { stdio: 'pipe' });
      } catch (err) {
        errors.push(`${rel}: syntax check failed: ${err.stderr?.toString('utf8') ?? err.message}`);
      }
    }
  }

  const skillEntries = (await readdir(path.join(rootDir, 'skills'), { withFileTypes: true }).catch(() => []))
    .filter(e => e.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));
  const skillFiles = [];
  const seenSkillNames = new Set();
  for (const e of skillEntries) {
    const rel = `skills/${e.name}/SKILL.md`;
    const txt = await readOptional(path.join(rootDir, rel));
    if (txt === null) {
      errors.push(`skills/${e.name}: directory is missing SKILL.md.`);
      continue;
    }
    skillFiles.push(rel);
    const fmMatch = txt.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    if (!fmMatch) {
      errors.push(`${rel}: missing valid YAML frontmatter block.`);
      continue;
    }
    const [, fmBlock, body] = fmMatch;
    const fields = new Map();
    const fmLines = fmBlock.split(/\r?\n/);
    for (let i = 0; i < fmLines.length; i++) {
      const rawLine = fmLines[i];
      if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x84\x86-\x9f]/.test(rawLine)) {
        errors.push(`${rel}: forbidden literal YAML 1.2 control character at frontmatter line ${i + 1}; escape control chars in double-quoted YAML strings.`);
        continue;
      }
      const line = rawLine.replace(/^[ \t]+|[ \t]+$/g, '');
      if (!line || line.startsWith('#')) continue;
      if (/^[ \t]+/.test(rawLine)) {
        errors.push(`${rel}: unsupported indented/multiline YAML construct at frontmatter line ${i + 1}; use single-line scalar values.`);
        continue;
      }
      const m = line.match(/^([a-zA-Z0-9_-]+):[ \t]+(.*)$/);
      if (!m) {
        errors.push(`${rel}: malformed YAML frontmatter line "${line}" (expected "key: value" separated by ASCII space/tab).`);
        continue;
      }
      const [, key, rawVal] = m;
      if (fields.has(key)) errors.push(`${rel}: duplicate frontmatter key "${key}".`);
      let val = rawVal.replace(/^[ \t]+|[ \t]+$/g, '');
      if (val.startsWith('"')) {
        let decoded = '';
        let okStr = val.length >= 2 && val.endsWith('"');
        if (okStr) {
          const inner = val.slice(1, -1);
          const SIMPLE_ESC = {
            '0': '\0', a: '\x07', b: '\b', t: '\t', '\t': '\t', n: '\n', v: '\v',
            f: '\f', r: '\r', e: '\x1b', ' ': ' ', '"': '"', '/': '/', '\\': '\\',
            N: '\u0085', _: '\u00a0', L: '\u2028', P: '\u2029',
          };
          for (let j = 0; j < inner.length; j++) {
            const ch = inner[j];
            if (ch === '"') {
              okStr = false;
              break;
            }
            if (ch !== '\\') {
              decoded += ch;
              continue;
            }
            if (j + 1 >= inner.length) {
              okStr = false;
              break;
            }
            const next = inner[++j];
            if (Object.hasOwn(SIMPLE_ESC, next)) {
              decoded += SIMPLE_ESC[next];
            } else if (next === 'x' && /^[0-9a-fA-F]{2}/.test(inner.slice(j + 1, j + 3))) {
              decoded += String.fromCodePoint(parseInt(inner.slice(j + 1, j + 3), 16));
              j += 2;
            } else if (next === 'u' && /^[0-9a-fA-F]{4}/.test(inner.slice(j + 1, j + 5))) {
              decoded += String.fromCodePoint(parseInt(inner.slice(j + 1, j + 5), 16));
              j += 4;
            } else if (next === 'U' && /^[0-9a-fA-F]{8}/.test(inner.slice(j + 1, j + 9))) {
              const cp = parseInt(inner.slice(j + 1, j + 9), 16);
              if (cp > 0x10ffff) { okStr = false; break; }
              decoded += String.fromCodePoint(cp);
              j += 8;
            } else {
              okStr = false;
              break;
            }
          }
        }
        if (!okStr) {
          errors.push(`${rel}: invalid double-quoted YAML scalar for "${key}".`);
          val = '';
        } else {
          val = decoded;
        }
      } else if (val.startsWith("'")) {
        const inner = val.length >= 2 && val.endsWith("'") ? val.slice(1, -1) : null;
        if (inner === null || inner.replace(/''/g, '').includes("'")) {
          errors.push(`${rel}: invalid single-quoted YAML scalar for "${key}".`);
          val = '';
        } else {
          val = inner.replace(/''/g, "'");
        }
      } else {
        if (/^(?:[-?:](?:[ \t]|$)|[\[\]{}#&*!|>'"%@`,])/.test(val) || /[ \t]#/.test(val) || /:[ \t]/.test(val) || val.endsWith(':')) {
          errors.push(`${rel}: "${key}" uses invalid or unquoted YAML syntax; quote the string value.`);
          val = '';
        } else if (/^(?:null|Null|NULL|~|true|True|TRUE|false|False|FALSE|[+-]?(?:\.(?:inf|Inf|INF)|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|\.nan|\.NaN|\.NAN|0x[0-9a-fA-F]+|0o[0-7]+)$/.test(val)) {
          errors.push(`${rel}: "${key}" must be a string scalar, not YAML literal "${val}".`);
          val = '';
        }
      }
      fields.set(key, val);
    }
    const fmName = fields.get('name') ?? '';
    const fmDesc = fields.get('description') ?? '';
    const fmNameLen = [...fmName].length;
    const fmDescLen = [...fmDesc].length;
    if (fmNameLen > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fmName)) {
      errors.push(`${rel}: frontmatter name "${fmName}" must be lowercase kebab-case (1..64 chars, no leading/trailing/double hyphens).`);
    }
    if (fmName !== e.name) {
      errors.push(`${rel}: frontmatter name "${fmName}" must exactly match directory "${e.name}".`);
    }
    if (seenSkillNames.has(fmName)) {
      errors.push(`${rel}: duplicate skill name "${fmName}".`);
    }
    seenSkillNames.add(fmName);
    if (!fmDesc) {
      errors.push(`${rel}: frontmatter missing non-empty description.`);
    } else if (fmDescLen > 1024) {
      errors.push(`${rel}: frontmatter description exceeds Agent Skills 1,024-character limit (${fmDescLen}).`);
    }
    const bodyLines = body.replace(/\r?\n$/, '').split(/\r?\n/);
    if (bodyLines.length > 500) {
      errors.push(`${rel}: skill body (excluding frontmatter) exceeds 500 lines (${bodyLines.length}).`);
    }
  }
  if (skillFiles.length === 0) {
    errors.push('skills/: expected at least one skills/<name>/SKILL.md entry.');
  }

  const docCandidates = [
    'README.md',
    'README.en.md',
    'CONTRIBUTING.md',
    'CITATION.cff',
    'DATA_CARD.md',
    'docs/SOURCES.md',
    'docs/EVALUATORS.md',
    'docs/USE_CASES.md',
    'skills/README.md',
    ...skillFiles,
    'AGENTS.md',
    'student-agent/README.md',
    'student-agent/profiles/README.md',
    'student-agent/evaluation/README.md',
    'student-agent/evaluation/prompts.md',
  ];
  const docsMap = {};
  for (const docRel of docCandidates) {
    const text = await readOptional(path.join(rootDir, docRel));
    if (text !== null) {
      docsMap[docRel] = text;
      filesMap[docRel] = text;
    }
  }

  errors.push(...lintModuleImportsAndBoundaries(filesMap));
  errors.push(...lintDurableKeysAndTypes(filesMap));
  errors.push(...lintNoStaleReferences(filesMap));
  errors.push(...lintRuntimePitfalls(filesMap));
  errors.push(...lintPublishSafety(filesMap['scripts/publish-branch.mjs'] ?? ''));
  if (filesMap['web/app.mjs'] && filesMap['tests/browser-smoke.cjs']) {
    errors.push(...lintSmokeTestCopy(
      [filesMap['web/app.mjs'], filesMap['web/model.mjs'] ?? '', filesMap['web/overview.mjs'] ?? '', filesMap['web/textbook-views.mjs'] ?? ''],
      filesMap['tests/browser-smoke.cjs'],
      [filesMap['web/index.html'] ?? '', filesMap['web/app.mjs'], filesMap['web/network.mjs'] ?? '', filesMap['web/hero.mjs'] ?? '', filesMap['web/overview.mjs'] ?? '', filesMap['web/textbook-views.mjs'] ?? '', filesMap['web/student-demo.html'] ?? '', filesMap['web/student-demo.mjs'] ?? '']
    ));
  }

  const webFiles = await collectFiles(path.join(rootDir, 'web'));
  errors.push(...lintWebAllowlist(webFiles, filesMap['scripts/verify-public-site.mjs'] ?? ''));

  const release = JSON.parse(await readFile(path.join(rootDir, 'data/release.json'), 'utf8'));
  const svIndexRaw = await readOptional(path.join(rootDir, `data/${release.sourceViews}/index.json`))
    ?? await readOptional(path.join(rootDir, `data/open/${release.sourceViews}/index.json`))
    ?? execFileSync('tar', ['-xOf', path.join(rootDir, `data/edugraph-v${release.version}.tar.gz`), `${release.sourceViews}/index.json`], { encoding: 'utf8' });
  const sourceViewsIndex = JSON.parse(svIndexRaw);
  const coverCatalog = JSON.parse(await readFile(path.join(rootDir, 'web/assets/covers/catalog.json'), 'utf8'));

  let sourceManifest = null;
  let standardItemCount = null;
  const openManifestPath = path.join(rootDir, `data/open/v${release.version}/manifest.json`);
  try {
    await stat(openManifestPath);
    sourceManifest = JSON.parse(await readFile(openManifestPath, 'utf8'));
    const stdRaw = await readOptional(path.join(rootDir, `data/open/v${release.version}/standards/nodes.jsonl`));
    if (stdRaw) {
      standardItemCount = stdRaw.split(/\r?\n/).filter(Boolean).filter(line => JSON.parse(line).type === 'StandardItem').length;
    }
  } catch {
    const distManifest = await readOptional(path.join(rootDir, 'dist/data/manifest.json'));
    if (distManifest) sourceManifest = JSON.parse(distManifest);
  }

  let graphKeys = null;
  const distGraph = await readOptional(path.join(rootDir, 'dist/data/graph.json'));
  if (distGraph) {
    graphKeys = new Set(JSON.parse(distGraph).nodes.map(n => n.key));
  }

  let studentSummary = null;
  const saSummaryRaw = await readOptional(path.join(rootDir, 'student-agent/results/summary.json'));
  if (saSummaryRaw) studentSummary = JSON.parse(saSummaryRaw);

  const skipped = [];
  if (!sourceManifest) skipped.push('manifest-counts');
  if (!graphKeys) skipped.push('dist-concept-links');
  const existingPaths = await collectAllPaths(rootDir);
  errors.push(...lintDocDataSync({ release, sourceViewsIndex, coverCatalog, sourceManifest, standardItemCount, graphKeys, studentSummary, docsMap, existingPaths }));
  return { ok: errors.length === 0, checkedFiles: Object.keys(filesMap).length, skipped, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await runLint();
  if (!result.ok) {
    console.error(JSON.stringify(result, null, 2));
    process.exit(1);
  }
  console.log(JSON.stringify(result));
}
