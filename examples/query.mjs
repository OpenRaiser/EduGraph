import { openRelease } from '../scripts/edugraph.mjs';

// Run directly from the repository root with zero npm install and no website build:
//   node examples/query.mjs
const eg = await openRelease();

const hits = eg.search('二次函数', { subject: 'mathematics', stage: 'junior', limit: 3 });
const target = hits.results[0];
const pathResult = eg.learningPath(target.key);
const res = await eg.resources(target.key);

console.log(JSON.stringify({
  version: eg.version,
  archive_sha256: eg.archiveSha256,
  concept: { key: target.key, name: target.name, stage: target.stage },
  learning_path_steps: pathResult.steps.map(s => ({ step: s.step, key: s.key, name: s.name, stage: s.stage })),
  counts: {
    keypoints: res.keypoints.length,
    exercises: res.exercises.length,
    standards: res.standards.length,
    textbooks: res.textbooks.length
  },
  sample_standard: res.standards[0] ? { id: res.standards[0].id, review_status: res.standards[0].review_status } : null
}, null, 2));
