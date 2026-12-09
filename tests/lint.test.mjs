import test from 'node:test';
import assert from 'node:assert/strict';
import {
  runLint,
  lintPackageConfig,
  lintModuleImportsAndBoundaries,
  lintDurableKeysAndTypes,
  lintNoStaleReferences,
  lintPublishSafety,
  lintSmokeTestCopy,
  lintWebAllowlist,
  lintRuntimePitfalls,
  lintDocDataSync,
} from '../scripts/lint.mjs';

test('Repository passes all mechanical lint checks', async () => {
  const result = await runLint();
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
});

test('Lint rules catch architectural, dependency, persistence, selector-drift, and doc-sync violations', () => {
  assert.ok(lintPackageConfig({ type: 'module', engines: { node: '>=20.11' }, dependencies: { lodash: '^4.0.0' } }, 'dist/\ndata/open/\n.preview/\nnode_modules/\n').some(e => e.includes('Zero-npm-dependency')));

  const boundaryErrors = lintModuleImportsAndBoundaries({
    'web/bad.mjs': "import fs from 'node:fs';\nimport pkg from 'left-pad';\nimport './helper';",
    'web/core/leak.mjs': "import { orderChapters } from '../model.mjs';\nexport const x = document.title;",
    'student-agent/scripts/bad.mjs': "import chalk from 'chalk';",
  });
  assert.equal(boundaryErrors.length, 7);

  const keyErrors = lintDurableKeysAndTypes({
    'web/model.mjs': 'export const x = 1;',
    'student-agent/scripts/verify.mjs': 'export const y = 1;',
    'web/app.mjs': "localStorage.setItem('k', node.id);\nlocation.hash = `#/concept/${encodeURIComponent(node.id)}`;",
  });
  assert.ok(keyErrors.some(e => e.includes('ConceptKey')));
  assert.ok(keyErrors.some(e => e.includes('ResponseMode')));
  assert.ok(keyErrors.some(e => e.includes('localStorage')));
  assert.ok(keyErrors.some(e => e.includes('deep links')));

  assert.ok(lintNoStaleReferences({ 'web/core/graph.mjs': '// see validate.mjs' }).length > 0);
  assert.ok(lintPublishSafety("if(process.env.GITHUB_ACTIONS!=='true')throw 1; git('push','--force');").length > 0);
  assert.ok(lintSmokeTestCopy(
    '<div>本节点无教材关联记录</div>',
    "await page.locator('#x .empty-state').waitFor();\nassert.match(await page.locator('#x').innerText(),/尚无公开教材映射/);\nawait page.locator('.centered-label').textContent();",
    '<div id="x" class="empty-state node-label"></div>'
  ).length === 2);
  assert.ok(lintWebAllowlist(['unlisted.mjs'], "new Set(['index.html'])").length > 0);
  assert.equal(lintRuntimePitfalls({
    'web/bad.mjs': 'export function q(m, { a = 1 } = {}) { if (d > MAX_HOPS * 4) return a; }',
    'student-agent/scripts/bad.mjs': 'export function r(x, { k = 1 } = {}) { return RESPONSE_MODE_PASS[k]; }',
  }).length, 4);
  const docErrors = lintDocDataSync({
    release: { version: '0.33.0', sourceViews: 'source-views-v0.33.0' },
    sourceViewsIndex: { version: '0.33.0', counts: {} },
    coverCatalog: { sourceRevision: 'e2b3f62213c77bb8c33c5be355f97625ea1b8b61' },
    sourceManifest: null,
    graphKeys: null,
    studentSummary: { aggregate: { ability: { within_mastery_range: 17, student_subject_groups: 24 }, boundary: { confirmed_pass: 394, questions: 480 }, style: { conforms: 1486, observations: 1512 } }, by_student: [] },
    docsMap: {
      'docs/SOURCES.md': '[bad](http://insecure.example.com/doc.pdf)',
      'student-agent/README.md': '**16 / 24 个学生—学科组合** [missing](nope.md)',
    },
    existingPaths: new Set(['docs/SOURCES.md', 'student-agent/README.md']),
  });
  assert.ok(docErrors.some(e => e.includes('HTTPS')));
  assert.ok(docErrors.some(e => e.includes('within_mastery_range')));
  assert.ok(docErrors.some(e => e.includes('broken relative link')));

  // Multiline browser imports (even after LF/CR block comments) are caught, while template examples after regexes are ignored
  assert.equal(
    lintModuleImportsAndBoundaries({
      'web/repro1.mjs': "const hasBacktick = /`/;\nconst example = `\nimport {\n  readFile\n} from 'node:fs/promises';\n`;\n",
      'web/repro1b.mjs': "if (true) /`/.test('x');\nconst example = `\nimport { readFile } from 'node:fs/promises';\n`;\n",
    }).length,
    0
  );
  assert.ok(
    lintModuleImportsAndBoundaries({
      'web/repro2.mjs': "const label = 'demo' /*\n*/import {\n  readFile\n} from 'node:fs/promises';\n",
    }).some(e => e.includes('node:fs/promises'))
  );
  assert.ok(
    lintModuleImportsAndBoundaries({
      'web/repro3.mjs': "const label = 'demo' /*\r*/import {\n  readFile\n} from 'node:fs/promises';\n",
    }).some(e => e.includes('node:fs/promises'))
  );
  assert.ok(
    lintModuleImportsAndBoundaries({
      'web/repro4.mjs': 'if (text.includes("(")) /`/.test(text) && flagMarkdown();\nimport "node:fs";\n',
    }).some(e => e.includes('node:fs'))
  );
});
