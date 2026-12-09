#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { openRelease } from './edugraph.mjs';

const USAGE = `EduGraph zero-dependency query CLI

Usage:
  npm run query -- stats
  npm run query -- search <query> [--subject <name>] [--stage <stage>] [--kind <kind>] [--limit <n>]
  npm run query -- lookup <concept_key>
  npm run query -- prereqs <concept_key> [--depth <n>] [--limit <n>]
  npm run query -- path <concept_key> [--known <k1,k2,...>] [--limit <n>]
  npm run query -- resources <concept_key>
  npm run query -- gaps <k1,k2,...> [--known <k1,k2,...>] [--depth <n>] [--limit <n>]
  npm run query -- scope <current_concept_key> --question <text> [--target <concept_key>]
`;

function splitCsv(value) {
  return typeof value === 'string' && value.trim() ? value.split(',').map(s => s.trim()).filter(Boolean) : [];
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      subject: { type: 'string' },
      stage: { type: 'string' },
      kind: { type: 'string' },
      depth: { type: 'string' },
      limit: { type: 'string' },
      known: { type: 'string' },
      question: { type: 'string' },
      target: { type: 'string' },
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
    output = eg.search(rest.join(' '), {
      subject: values.subject,
      stage: values.stage,
      kind: values.kind,
      limit: values.limit ? Number(values.limit) : 10
    });
  } else if (cmd === 'lookup') {
    if (!rest[0]) throw new Error('lookup requires a <concept_key>');
    output = eg.lookup(rest[0]);
  } else if (cmd === 'prereqs') {
    if (!rest[0]) throw new Error('prereqs requires a <concept_key>');
    output = eg.prerequisites(rest[0], {
      maxDepth: values.depth ? Number(values.depth) : 4,
      limit: values.limit ? Number(values.limit) : 100
    });
  } else if (cmd === 'path') {
    if (!rest[0]) throw new Error('path requires a <concept_key>');
    output = eg.learningPath(rest[0], {
      known: splitCsv(values.known),
      limit: values.limit ? Number(values.limit) : 200
    });
  } else if (cmd === 'resources') {
    if (!rest[0]) throw new Error('resources requires a <concept_key>');
    output = await eg.resources(rest[0]);
  } else if (cmd === 'gaps') {
    const missed = splitCsv(rest.join(','));
    if (!missed.length) throw new Error('gaps requires one or more comma-separated concept keys');
    output = eg.diagnoseGaps(missed, {
      known: splitCsv(values.known),
      maxDepth: values.depth ? Number(values.depth) : 3,
      limit: values.limit ? Number(values.limit) : 10
    });
  } else if (cmd === 'scope') {
    if (!rest[0]) throw new Error('scope requires a <current_concept_key>');
    if (!values.question && !values.target) throw new Error('scope requires --question <text> or --target <concept_key>');
    output = await eg.checkScope({
      currentKey: rest[0],
      question: values.question,
      targetKey: values.target
    });
  } else {
    throw new Error(`Unknown command "${cmd}". Run with --help for usage.`);
  }
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
}

main().catch(err => {
  process.stderr.write(`Error: ${err.message}\n`);
  process.exitCode = 1;
});
