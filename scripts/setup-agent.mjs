#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const REPO_ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const MCP_ENTRY = path.join(REPO_ROOT, 'scripts', 'mcp.mjs');
const SKILL_SRC = path.join(REPO_ROOT, 'skills', 'edugraph', 'SKILL.md');

const USAGE = `EduGraph one-command agent installer (Claude Code & Codex)

Usage:
  npm run setup:agent -- --claude            Install skill + register MCP in Claude Code
  npm run setup:agent -- --codex             Install skill + register MCP in Codex
  npm run setup:agent -- --all               Install for both Claude Code and Codex
  npm run setup:agent -- --print-config      Print copy-paste setup commands & configs (no writes)

Options:
  --claude        Install ~/.claude/skills/edugraph/SKILL.md and register MCP via claude CLI (or print fallback)
  --codex         Install ~/.agents/skills/edugraph/SKILL.md and register MCP via codex CLI (or print fallback)
  --all           Run both --claude and --codex
  --project       Write a project-local .mcp.json in the current directory for Claude Code / Cursor
  --print-config  Print exact commands and JSON/TOML snippets without modifying any files
  --dry-run       Preview planned file writes and CLI commands without executing them
  --home <dir>    Override home directory (primarily for testing)
  -h, --help      Show this help message
`;

function hasBinary(bin) {
  const res = spawnSync(process.platform === 'win32' ? 'where' : 'which', [bin], { stdio: 'ignore' });
  return res.status === 0;
}

export function buildConfigSnippets(mcpPath = MCP_ENTRY) {
  const claudeCmd = `claude mcp add --scope user edugraph -- node "${mcpPath}"`;
  const codexCmd = `codex mcp add edugraph -- node "${mcpPath}"`;
  const mcpJson = {
    mcpServers: {
      edugraph: {
        command: 'node',
        args: [mcpPath],
      },
    },
  };
  const codexToml = `[mcp_servers.edugraph]\ncommand = "node"\nargs = [${JSON.stringify(mcpPath)}]`;
  return { mcpPath, claudeCmd, codexCmd, mcpJson, codexToml };
}

export async function runSetup(options = {}) {
  const opts = options ?? {};
  const homeDir = path.resolve(opts.home ?? os.homedir());
  const dryRun = Boolean(opts.dryRun);
  const actions = [];
  const snippets = buildConfigSnippets(MCP_ENTRY);

  if (opts.printConfig) {
    return {
      ok: true,
      mode: 'print-config',
      ...snippets,
      skillSource: SKILL_SRC,
    };
  }

  const doClaude = Boolean(opts.all || opts.claude);
  const doCodex = Boolean(opts.all || opts.codex);
  const doProject = Boolean(opts.project);

  if (!doClaude && !doCodex && !doProject) {
    return { ok: false, error: 'Specify --claude, --codex, --all, --project, or --print-config.' };
  }

  async function installSkill(targetDir, agentName) {
    const destFile = path.join(targetDir, 'SKILL.md');
    if (!dryRun) {
      await mkdir(targetDir, { recursive: true });
      await copyFile(SKILL_SRC, destFile);
    }
    actions.push({ agent: agentName, step: 'skill', path: destFile, status: dryRun ? 'dry_run' : 'installed' });
  }

  if (doClaude) {
    await installSkill(path.join(homeDir, '.claude', 'skills', 'edugraph'), 'claude');
    if (dryRun) {
      actions.push({ agent: 'claude', step: 'mcp', command: snippets.claudeCmd, status: 'dry_run' });
    } else if (hasBinary('claude')) {
      const r = spawnSync('claude', ['mcp', 'add', '--scope', 'user', 'edugraph', '--', 'node', MCP_ENTRY], { encoding: 'utf8' });
      actions.push({
        agent: 'claude',
        step: 'mcp',
        command: snippets.claudeCmd,
        status: r.status === 0 ? 'registered' : 'manual_needed',
        detail: (r.stdout || r.stderr || '').trim() || undefined,
      });
    } else {
      actions.push({
        agent: 'claude',
        step: 'mcp',
        command: snippets.claudeCmd,
        status: 'cli_not_found',
        detail: 'Claude CLI not found on PATH; run the command above once installed or add the JSON snippet to ~/.claude.json.',
      });
    }
  }

  if (doCodex) {
    await installSkill(path.join(homeDir, '.agents', 'skills', 'edugraph'), 'codex');
    if (dryRun) {
      actions.push({ agent: 'codex', step: 'mcp', command: snippets.codexCmd, status: 'dry_run' });
    } else if (hasBinary('codex')) {
      const r = spawnSync('codex', ['mcp', 'add', 'edugraph', '--', 'node', MCP_ENTRY], { encoding: 'utf8' });
      actions.push({
        agent: 'codex',
        step: 'mcp',
        command: snippets.codexCmd,
        status: r.status === 0 ? 'registered' : 'manual_needed',
        detail: (r.stdout || r.stderr || '').trim() || undefined,
      });
    } else {
      actions.push({
        agent: 'codex',
        step: 'mcp',
        command: snippets.codexCmd,
        status: 'cli_not_found',
        detail: 'Codex CLI not found on PATH; run the command above or append the TOML block to ~/.codex/config.toml.',
      });
    }
  }

  if (doProject) {
    const projectMcp = path.resolve(opts.cwd ?? process.env.INIT_CWD ?? process.cwd(), '.mcp.json');
    if (dryRun) {
      actions.push({ agent: 'project', step: 'mcp_json', path: projectMcp, status: 'dry_run' });
    } else {
      let existing = {};
      try {
        existing = JSON.parse(await readFile(projectMcp, 'utf8'));
      } catch (err) {
        if (err.code !== 'ENOENT') throw err;
      }
      const merged = {
        ...existing,
        mcpServers: {
          ...(existing.mcpServers ?? {}),
          edugraph: snippets.mcpJson.mcpServers.edugraph,
        },
      };
      await writeFile(projectMcp, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
      actions.push({ agent: 'project', step: 'mcp_json', path: projectMcp, status: 'written' });
    }
  }

  return { ok: true, dryRun, actions, snippets };
}

async function main() {
  const { values } = parseArgs({
    options: {
      claude: { type: 'boolean' },
      codex: { type: 'boolean' },
      all: { type: 'boolean' },
      project: { type: 'boolean' },
      'print-config': { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      home: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    process.stdout.write(USAGE);
    return;
  }
  const result = await runSetup({
    claude: values.claude,
    codex: values.codex,
    all: values.all,
    project: values.project,
    printConfig: values['print-config'],
    dryRun: values['dry-run'],
    home: values.home,
  });
  if (!result.ok) {
    process.stderr.write(`${result.error}\n\n${USAGE}`);
    process.exit(1);
  }
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(err => {
    process.stderr.write(`${err.message}\n`);
    process.exit(1);
  });
}
