#!/usr/bin/env node
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const TESTS_DIR = path.join(ROOT, 'tests');

function collectTestFiles(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...collectTestFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.test.mjs')) found.push(full);
  }
  return found;
}

const files = collectTestFiles(TESTS_DIR);

if (files.length === 0) {
  process.stderr.write(`No *.test.mjs files found in ${TESTS_DIR}\n`);
  process.exitCode = 1;
} else {
  const res = spawnSync(process.execPath, ['--test', ...process.argv.slice(2), ...files], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  if (res.error) {
    process.stderr.write(`${res.error.message}\n`);
    process.exitCode = 1;
  } else if (res.signal) {
    process.stderr.write(`Test runner terminated by signal ${res.signal}\n`);
    process.exitCode = 1;
  } else {
    process.exitCode = res.status ?? 1;
  }
}
