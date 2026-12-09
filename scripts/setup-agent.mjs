#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { accessSync, constants as fsConstants, realpathSync, statSync } from 'node:fs';
import { copyFile, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const REPO_ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const MCP_ENTRY = path.join(REPO_ROOT, 'scripts', 'mcp.mjs');
const SKILLS_DIR = path.join(REPO_ROOT, 'skills');

const USAGE = `EduGraph agent setup helper (Claude Code & Codex)

Usage:
  npm run setup:agent -- --claude            Install skills + register MCP in Claude Code (when claude CLI is available)
  npm run setup:agent -- --codex             Install skills + register MCP in Codex (when codex CLI is available)
  npm run setup:agent -- --all               Run both --claude and --codex
  npm run setup:agent -- --project           Merge edugraph into project-local .mcp.json (Claude Code project config)
  npm run setup:agent -- --print-config      Print copy-paste setup commands & configs (no writes)

Options:
  --claude        Install skills into ~/.claude/skills/ and register MCP via claude CLI
  --codex         Install skills into ~/.agents/skills/ and register MCP via codex CLI
  --all           Run both --claude and --codex
  --skill <names> Optional comma-separated skill names (default: all bundled skills)
  --project       Merge edugraph into project-local .mcp.json (Claude Code project MCP file)
  --print-config  Print copy-pasteable commands and raw JSON/TOML snippets without modifying files (add --json for machine JSON)
  --json          Output structured JSON (especially with --print-config)
  --dry-run       Preview planned file writes and CLI commands without executing them
  --strict        Exit non-zero if requested MCP CLI registration fails or CLI is absent
  --home <dir>    Override home directory (also passed as HOME to CLI subprocesses)
  -h, --help      Show this help message
`;

const LAUNCHABLE_WIN_EXTS = new Set(['.EXE', '.CMD', '.BAT', '.COM']);

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function findExecutable(bin) {
  const rawPath = process.env.PATH;
  const exts = process.platform === 'win32'
    ? (() => {
        const filtered = (process.env.PATHEXT || '.EXE;.CMD;.BAT')
          .split(';')
          .map(e => e.trim())
          .filter(e => e && LAUNCHABLE_WIN_EXTS.has(e.toUpperCase()));
        return filtered.length ? filtered : ['.EXE', '.CMD', '.BAT'];
      })()
    : [''];
  let dirs;
  if (rawPath === undefined) {
    dirs = [];
  } else if (process.platform === 'win32') {
    dirs = rawPath.split(path.delimiter).filter(Boolean);
  } else {
    dirs = rawPath === '' ? ['.'] : rawPath.split(path.delimiter).map(d => (d === '' ? '.' : d));
  }
  for (const dir of dirs) {
    for (const ext of exts) {
      const full = path.join(dir, `${bin}${ext}`);
      try {
        if (!statSync(full).isFile()) continue;
        accessSync(full, process.platform === 'win32' ? fsConstants.F_OK : fsConstants.X_OK);
        return full;
      } catch {
        // continue searching PATH
      }
    }
  }
  return null;
}

function quoteWindowsCmdArg(arg) {
  return `"${String(arg).replace(/"/g, '""')}"`;
}

function spawnAgentCli(binPath, args, env) {
  if (process.platform === 'win32' && /\.(?:cmd|bat)$/i.test(binPath)) {
    const unsafe = [binPath, ...args].some(a => /[%!"\r\n]/.test(String(a)));
    if (unsafe) {
      return {
        status: 1,
        error: new Error('Windows .cmd/.bat launcher cannot safely preserve literal %, !, quotes, or newlines; register MCP manually using the JSON/TOML snippet.'),
        stdout: '',
        stderr: '',
      };
    }
    const cmdLine = `"${[binPath, ...args].map(quoteWindowsCmdArg).join(' ')}"`;
    return spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', cmdLine], {
      encoding: 'utf8',
      env,
      windowsVerbatimArguments: true,
    });
  }
  return spawnSync(binPath, args, { encoding: 'utf8', env });
}

function shellQuote(arg) {
  return `'${String(arg).replace(/'/g, `'\\''`)}'`;
}

function tomlString(s) {
  let out = '"';
  for (const ch of String(s)) {
    const code = ch.codePointAt(0);
    if (ch === '\\') out += '\\\\';
    else if (ch === '"') out += '\\"';
    else if (ch === '\b') out += '\\b';
    else if (ch === '\t') out += '\\t';
    else if (ch === '\n') out += '\\n';
    else if (ch === '\f') out += '\\f';
    else if (ch === '\r') out += '\\r';
    else if (code < 0x20 || code === 0x7f) out += `\\u${code.toString(16).padStart(4, '0')}`;
    else out += ch;
  }
  return `${out}"`;
}

export async function discoverSkills(skillsRoot = SKILLS_DIR) {
  const entries = await readdir(skillsRoot, { withFileTypes: true });
  const found = [];
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!e.isDirectory()) continue;
    const skillFile = path.join(skillsRoot, e.name, 'SKILL.md');
    try {
      const s = await stat(skillFile);
      if (s.isFile()) found.push({ name: e.name, src: skillFile });
    } catch {
      // skip directories without SKILL.md
    }
  }
  return found;
}

export function buildConfigSnippets(mcpPath = MCP_ENTRY, selectedSkillNames = null, homeOverride = null) {
  const claudeEnvPrefix = homeOverride ? `HOME=${shellQuote(homeOverride)} CLAUDE_CONFIG_DIR=${shellQuote(path.join(homeOverride, '.claude'))} ` : '';
  const codexEnvPrefix = homeOverride ? `HOME=${shellQuote(homeOverride)} CODEX_HOME=${shellQuote(path.join(homeOverride, '.codex'))} ` : '';
  const claudeCmd = `${claudeEnvPrefix}claude mcp add --scope user edugraph -- node ${shellQuote(mcpPath)}`;
  const codexCmd = `${codexEnvPrefix}codex mcp add edugraph -- node ${shellQuote(mcpPath)}`;
  const homeFlag = homeOverride ? ` --home ${shellQuote(homeOverride)}` : '';
  const skillFlag = selectedSkillNames && selectedSkillNames.length ? ` --skill ${selectedSkillNames.join(',')}` : '';
  const skillsCmd = (homeOverride || skillFlag)
    ? `npm --prefix ${shellQuote(REPO_ROOT)} run setup:agent -- --all${skillFlag}${homeFlag}`
    : 'npx skills add OpenRaiser/EduGraph';
  const mcpJson = {
    mcpServers: {
      edugraph: {
        command: 'node',
        args: [mcpPath],
      },
    },
  };
  const codexToml = `[mcp_servers.edugraph]\ncommand = "node"\nargs = [${tomlString(mcpPath)}]`;
  return {
    shell: 'posix',
    shellNote: 'CLI commands use POSIX shell syntax; on Windows CMD/PowerShell, register via mcpJson / codexToml or run claude/codex directly without POSIX VAR=... prefixes.',
    mcpPath,
    claudeCmd,
    codexCmd,
    skillsCmd,
    mcpJson,
    codexToml,
  };
}

export async function runSetup(options = {}) {
  const opts = options ?? {};
  if (opts.home !== undefined && !String(opts.home).trim()) {
    return { ok: false, error: 'Flag --home cannot be empty.' };
  }
  const hasHomeOverride = opts.home !== undefined;
  const homeDir = path.resolve(hasHomeOverride ? String(opts.home) : os.homedir());
  const envClaudeDir = !hasHomeOverride && process.env.CLAUDE_CONFIG_DIR && process.env.CLAUDE_CONFIG_DIR.trim()
    ? path.resolve(process.env.CLAUDE_CONFIG_DIR)
    : null;
  const envCodexHome = !hasHomeOverride && process.env.CODEX_HOME && process.env.CODEX_HOME.trim()
    ? path.resolve(process.env.CODEX_HOME)
    : null;
  const claudeConfigDir = hasHomeOverride
    ? path.join(homeDir, '.claude')
    : (envClaudeDir ?? path.join(homeDir, '.claude'));
  const codexHomeDir = hasHomeOverride
    ? path.join(homeDir, '.codex')
    : (envCodexHome ?? path.join(homeDir, '.codex'));
  const dryRun = Boolean(opts.dryRun);
  const strict = Boolean(opts.strict);
  const actions = [];
  const allSkills = await discoverSkills(SKILLS_DIR);
  if (allSkills.length === 0) {
    return { ok: false, error: `No bundled skills found under ${SKILLS_DIR}.` };
  }

  let selectedSkills = allSkills;
  let filteredNames = null;
  if (opts.skill !== undefined) {
    const rawList = Array.isArray(opts.skill)
      ? opts.skill
      : (typeof opts.skill === 'string' ? opts.skill.split(',') : []);
    const requestedSkills = rawList.map(s => String(s).trim()).filter(Boolean);
    if (requestedSkills.length === 0) {
      return { ok: false, error: `Flag --skill cannot be empty. Available: ${allSkills.map(s => s.name).join(', ')}` };
    }
    const reqSet = new Set(requestedSkills);
    selectedSkills = allSkills.filter(s => reqSet.has(s.name));
    const missing = requestedSkills.filter(n => !allSkills.some(s => s.name === n));
    if (missing.length) {
      return {
        ok: false,
        error: `Unknown skill(s): ${missing.join(', ')}. Available: ${allSkills.map(s => s.name).join(', ')}`,
      };
    }
    filteredNames = selectedSkills.map(s => s.name);
  }

  const snippets = buildConfigSnippets(MCP_ENTRY, filteredNames, hasHomeOverride ? homeDir : null);

  if (opts.printConfig) {
    return {
      ok: true,
      mode: 'print-config',
      ...snippets,
      skills: selectedSkills.map(s => ({ name: s.name, source: s.src })),
    };
  }

  const doClaude = Boolean(opts.all || opts.claude);
  const doCodex = Boolean(opts.all || opts.codex);
  const doProject = Boolean(opts.project);

  if (!doClaude && !doCodex && !doProject) {
    return { ok: false, error: 'Specify --claude, --codex, --all, --project, or --print-config.' };
  }

  const copiedSkills = new Set();
  const plannedSkills = new Set();
  const subEnv = hasHomeOverride
    ? {
        ...process.env,
        HOME: homeDir,
        USERPROFILE: homeDir,
        CLAUDE_CONFIG_DIR: claudeConfigDir,
        CODEX_HOME: codexHomeDir,
      }
    : { ...process.env };

  async function installSkillList(baseSkillsDir, agentName) {
    for (const sk of selectedSkills) {
      const targetDir = path.join(baseSkillsDir, sk.name);
      const destFile = path.join(targetDir, 'SKILL.md');
      if (!dryRun) {
        await mkdir(targetDir, { recursive: true });
        await copyFile(sk.src, destFile);
        copiedSkills.add(sk.name);
      } else {
        plannedSkills.add(sk.name);
      }
      actions.push({ agent: agentName, step: 'skill', skill: sk.name, path: destFile, status: dryRun ? 'dry_run' : 'installed' });
    }
  }

  const claudeConfigHint = (hasHomeOverride || envClaudeDir)
    ? path.join(claudeConfigDir, '.claude.json')
    : '~/.claude.json';
  const codexConfigHint = (hasHomeOverride || envCodexHome)
    ? path.join(codexHomeDir, 'config.toml')
    : '~/.codex/config.toml';

  if (doClaude) {
    await installSkillList(path.join(claudeConfigDir, 'skills'), 'claude');
    const claudeBin = dryRun ? null : findExecutable('claude');
    if (dryRun) {
      actions.push({ agent: 'claude', step: 'mcp', command: snippets.claudeCmd, status: 'dry_run' });
    } else if (claudeBin) {
      const r = spawnAgentCli(claudeBin, ['mcp', 'add', '--scope', 'user', 'edugraph', '--', 'node', MCP_ENTRY], subEnv);
      const okReg = !r.error && r.status === 0;
      const errOut = (r.stderr || '').trim();
      const stdOut = (r.stdout || '').trim();
      const rawDetail = okReg
        ? (stdOut || errOut)
        : [r.error?.message?.trim(), errOut, stdOut].filter(Boolean).join(' | ');
      const detail = okReg
        ? (rawDetail || undefined)
        : `${rawDetail ? `${rawDetail} ` : ''}Register manually using ${claudeConfigHint} or run "npm run setup:agent -- --print-config" for copy-paste JSON/TOML snippets.`;
      actions.push({
        agent: 'claude',
        step: 'mcp',
        command: snippets.claudeCmd,
        status: okReg ? 'registered' : 'manual_needed',
        detail,
      });
    } else {
      actions.push({
        agent: 'claude',
        step: 'mcp',
        command: snippets.claudeCmd,
        status: 'cli_not_found',
        detail: `Claude CLI not found on PATH; run the command above once installed, add the JSON snippet to ${claudeConfigHint}, or run "npm run setup:agent -- --print-config" for copy-paste snippets.`,
      });
    }
  }

  if (doCodex) {
    await installSkillList(path.join(homeDir, '.agents', 'skills'), 'codex');
    const codexBin = dryRun ? null : findExecutable('codex');
    if (dryRun) {
      actions.push({ agent: 'codex', step: 'mcp', command: snippets.codexCmd, status: 'dry_run' });
    } else if (codexBin) {
      const r = spawnAgentCli(codexBin, ['mcp', 'add', 'edugraph', '--', 'node', MCP_ENTRY], subEnv);
      const okReg = !r.error && r.status === 0;
      const errOut = (r.stderr || '').trim();
      const stdOut = (r.stdout || '').trim();
      const rawDetail = okReg
        ? (stdOut || errOut)
        : [r.error?.message?.trim(), errOut, stdOut].filter(Boolean).join(' | ');
      const detail = okReg
        ? (rawDetail || undefined)
        : `${rawDetail ? `${rawDetail} ` : ''}Register manually using ${codexConfigHint} or run "npm run setup:agent -- --print-config" for copy-paste JSON/TOML snippets.`;
      actions.push({
        agent: 'codex',
        step: 'mcp',
        command: snippets.codexCmd,
        status: okReg ? 'registered' : 'manual_needed',
        detail,
      });
    } else {
      actions.push({
        agent: 'codex',
        step: 'mcp',
        command: snippets.codexCmd,
        status: 'cli_not_found',
        detail: `Codex CLI not found on PATH; run the command above, append the TOML block to ${codexConfigHint}, or run "npm run setup:agent -- --print-config" for copy-paste snippets.`,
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
      if (!isPlainObject(existing) || (existing.mcpServers !== undefined && !isPlainObject(existing.mcpServers))) {
        const msg = `Existing ${projectMcp} must be a JSON object with an optional plain-object "mcpServers" map.`;
        actions.push({ agent: 'project', step: 'mcp_json', path: projectMcp, status: 'failed', detail: msg });
        return {
          ok: false,
          dryRun,
          error: msg,
          skillsInstalled: [...copiedSkills],
          actions,
          snippets,
        };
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

  const mcpActions = actions.filter(a => a.step === 'mcp');
  const mcpFailed = mcpActions.some(a => a.status === 'manual_needed' || a.status === 'cli_not_found');
  const ok = !(strict && mcpFailed);

  return {
    ok,
    dryRun,
    partial: !dryRun && mcpFailed,
    skillsInstalled: [...copiedSkills],
    ...(dryRun ? { plannedSkills: [...plannedSkills] } : {}),
    actions,
    snippets,
  };
}

function formatPrintConfigHuman(res) {
  return [
    '# EduGraph MCP & Skills Configuration (copy-paste ready)',
    `# ${res.shellNote}`,
    '',
    '# 1) Claude Code CLI (POSIX shell):',
    res.claudeCmd,
    '',
    '# 2) Codex CLI (POSIX shell):',
    res.codexCmd,
    '',
    '# 3) Skills install command:',
    res.skillsCmd,
    '',
    '# 4) Project / Claude .mcp.json snippet:',
    JSON.stringify(res.mcpJson, null, 2),
    '',
    '# 5) Codex ~/.codex/config.toml snippet:',
    res.codexToml,
    '',
  ].join('\n');
}

async function main() {
  const { values } = parseArgs({
    options: {
      claude: { type: 'boolean' },
      codex: { type: 'boolean' },
      all: { type: 'boolean' },
      skill: { type: 'string' },
      project: { type: 'boolean' },
      'print-config': { type: 'boolean' },
      json: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      strict: { type: 'boolean' },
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
    skill: values.skill,
    project: values.project,
    printConfig: values['print-config'],
    dryRun: values['dry-run'],
    strict: values.strict,
    home: values.home,
  });
  if (result.ok && values['print-config'] && !values.json) {
    process.stdout.write(formatPrintConfigHuman(result));
    return;
  }
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  if (!values.json && result.partial && result.snippets) {
    process.stderr.write(`\n${formatPrintConfigHuman(result.snippets)}`);
  }
  if (!result.ok) {
    if (result.error) process.stderr.write(`${result.error}\n\n${USAGE}`);
    process.exitCode = 1;
  }
}

function isMainEntry() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
}

if (isMainEntry()) {
  main().catch(err => {
    process.stderr.write(`${err.message}\n`);
    process.exitCode = 1;
  });
}
