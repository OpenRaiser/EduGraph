#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { openRelease } from './edugraph.mjs';

const USAGE = `EduGraph zero-dependency query CLI

Usage:
  npm run query -- stats
  npm run query -- search [query] [--subject <name>] [--stage <stage>] [--kind <kind>] [--grade <expr>] [--publisher <name>] [--system <6-3|5-4>] [--limit <n>]
  npm run query -- lookup <concept_key>
  npm run query -- prereqs <concept_key> [--depth <n>] [--limit <n>]
  npm run query -- path <concept_key> [--known <k1,k2,...>] [--limit <n>]
  npm run query -- resources <concept_key>
  npm run query -- gaps <k1,k2,...> [--known <k1,k2,...>] [--depth <n>] [--limit <n>]
  npm run query -- scope <current_concept_key> --question <text> [--target <concept_key>] [--system <6-3|5-4>] [--textbook <textbook_id>] [--chapter <chapter_id>] [--progress-evidence <auto|candidate>]
  npm run query -- standards <query> [--family <name>] [--subject <name>] [--stage <stage>] [--alignable <true|false|all>] [--limit <n>]
  npm run query -- std-progression <standard_id> [--direction <both|upstream|downstream>] [--depth <n>] [--limit <n>]
`;

function splitCsv(value) {
  return typeof value === 'string' && value.trim() ? value.split(',').map(s => s.trim()).filter(Boolean) : [];
}

function parsePositiveInt(raw, flagName, fallback) {
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new Error(`Flag --${flagName} must be a positive integer (got "${raw}").`);
  return n;
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      subject: { type: 'string' },
      stage: { type: 'string' },
      kind: { type: 'string' },
      grade: { type: 'string' },
      publisher: { type: 'string' },
      system: { type: 'string' },
      'school-system': { type: 'string' },
      textbook: { type: 'string' },
      chapter: { type: 'string' },
      'progress-evidence': { type: 'string' },
      depth: { type: 'string' },
      limit: { type: 'string' },
      known: { type: 'string' },
      question: { type: 'string' },
      target: { type: 'string' },
      family: { type: 'string' },
      alignable: { type: 'string' },
      direction: { type: 'string' },
      help: { type: 'boolean', short: 'h' }
    }
  });
  const [cmd, ...rest] = positionals;
  if (values.help || !cmd) {
    process.stdout.write(USAGE);
    return;
  }
  const eg = await openRelease();
  let output;
  if (cmd === 'stats') {
    output = eg.stats();
  } else if (cmd === 'search') {
    output = await eg.fuzzySearch(rest.join(' '), {
      subject: values.subject,
      stage: values.stage,
      kind: values.kind,
      grade: values.grade,
      publisher: values.publisher,
      schoolSystem: values.system ?? values['school-system'],
      limit: parsePositiveInt(values.limit, 'limit', 10)
    });
  } else if (cmd === 'lookup') {
    if (!rest[0]) throw new Error('lookup requires a <concept_key>');
    output = eg.lookup(rest[0]);
  } else if (cmd === 'prereqs') {
    if (!rest[0]) throw new Error('prereqs requires a <concept_key>');
    output = eg.prerequisites(rest[0], {
      maxDepth: parsePositiveInt(values.depth, 'depth', 4),
      limit: parsePositiveInt(values.limit, 'limit', 100)
    });
  } else if (cmd === 'path') {
    if (!rest[0]) throw new Error('path requires a <concept_key>');
    output = eg.learningPath(rest[0], {
      known: splitCsv(values.known),
      limit: parsePositiveInt(values.limit, 'limit', 200)
    });
  } else if (cmd === 'resources') {
    if (!rest[0]) throw new Error('resources requires a <concept_key>');
    output = await eg.resources(rest[0]);
  } else if (cmd === 'gaps') {
    const missed = splitCsv(rest.join(','));
    if (!missed.length) throw new Error('gaps requires one or more comma-separated concept keys');
    output = eg.diagnoseGaps(missed, {
      known: splitCsv(values.known),
      maxDepth: parsePositiveInt(values.depth, 'depth', 3),
      limit: parsePositiveInt(values.limit, 'limit', 10)
    });
  } else if (cmd === 'scope') {
    if (!rest[0]) throw new Error('scope requires a <current_concept_key>');
    const cleanQ = typeof values.question === 'string' ? values.question.trim() : '';
    const cleanT = typeof values.target === 'string' ? values.target.trim() : '';
    if (!cleanQ && !cleanT) throw new Error('scope requires a non-empty --question <text> or --target <concept_key>');
    const sysFlag = values.system ?? values['school-system'];
    if (sysFlag !== undefined && !['6-3', '5-4'].includes(sysFlag)) {
      throw new Error(`Flag --system must be "6-3" or "5-4" (got "${sysFlag}").`);
    }
    const evFlag = values['progress-evidence'];
    if (evFlag !== undefined && !['auto', 'candidate'].includes(evFlag)) {
      throw new Error(`Flag --progress-evidence must be "auto" or "candidate" (got "${evFlag}").`);
    }
    output = await eg.checkScope({
      currentKey: rest[0],
      question: cleanQ || undefined,
      targetKey: cleanT || undefined,
      schoolSystem: sysFlag,
      textbookId: typeof values.textbook === 'string' && values.textbook.trim() ? values.textbook.trim() : undefined,
      chapterId: typeof values.chapter === 'string' && values.chapter.trim() ? values.chapter.trim() : undefined,
      progressEvidence: evFlag,
    });
  } else if (cmd === 'standards') {
    let alignOpt = true;
    if (values.alignable !== undefined) {
      if (values.alignable === 'true') alignOpt = true;
      else if (values.alignable === 'false') alignOpt = false;
      else if (values.alignable === 'all') alignOpt = 'all';
      else throw new Error(`Flag --alignable must be true, false, or all (got "${values.alignable}").`);
    }
    output = await eg.searchStandards(rest.join(' '), {
      family: values.family,
      subject: values.subject,
      stage: values.stage,
      alignable: alignOpt,
      limit: parsePositiveInt(values.limit, 'limit', 10)
    });
  } else if (cmd === 'std-progression') {
    if (!rest[0]) throw new Error('std-progression requires a <standard_id>');
    if (values.direction !== undefined && !['both', 'upstream', 'downstream'].includes(values.direction)) {
      throw new Error(`Flag --direction must be both, upstream, or downstream (got "${values.direction}").`);
    }
    output = await eg.standardProgression(rest[0], {
      direction: values.direction,
      maxDepth: parsePositiveInt(values.depth, 'depth', 2),
      limit: parsePositiveInt(values.limit, 'limit', 20)
    });
  } else {
    throw new Error(`Unknown command "${cmd}". Run with --help for usage.`);
  }
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
}

process.once('SIGTERM', () => process.exit(143));
process.once('SIGINT', () => process.exit(130));

main().catch(err => {
  process.stderr.write(`Error: ${err.message}\n`);
  process.exitCode = 1;
});
