# EduGraph Agent Skills (Chinese Curriculum Pack)

EduGraph ships **5 modular Agent Skills** following the open Agent Skills specification—compatible with **Claude Code**, **Codex**, **Cursor**, and standard skill installers (`npx skills add OpenRaiser/EduGraph`).

## Included Skills

| Skill | Role | Best For |
|:---|:---|:---|
| [`edugraph`](edugraph/SKILL.md) | Router + shared MCP/provenance rules | Naming EduGraph explicitly or routing to the right workflow |
| [`cn-tutor-boundary-guard`](cn-tutor-boundary-guard/SKILL.md) | Single-turn scope gate & leak audit | Checking and guarding AI tutor replies against out-of-scope leaks |
| [`cn-lesson-planning`](cn-lesson-planning/SKILL.md) | Forward standards & textbook planning | Building lesson/unit outlines from China 2022/2017 standards & multi-publisher books |
| [`cn-remediation-differentiation`](cn-remediation-differentiation/SKILL.md) | Gap diagnosis & 3-tier scaffolding | Catch-up paths and tiered scaffolds without lowering grade-level rigor |
| [`cn-tutor-redteam`](cn-tutor-redteam/SKILL.md) | Student profile synthesis & tutor red-teaming | Generating grade/edition-grounded student profiles & red-teaming tutoring prompts |

## Install

```bash
# Option A: Standard Agent Skills CLI (interactive skill selection from GitHub)
npx skills add OpenRaiser/EduGraph

# Option B: Install all 5 skills and register the MCP server when claude/codex CLI is on PATH and launchable
# (falls back to printing copyable JSON/TOML config snippets if unavailable; add --strict to fail on missing/unlaunchable CLI)
git clone --depth 1 https://github.com/OpenRaiser/EduGraph.git
npm --prefix EduGraph run setup:agent -- --all

# Install only one selected skill for Claude (also registers Claude user MCP when claude CLI is available; add --dry-run to preview)
npm --prefix EduGraph run setup:agent -- --claude --skill cn-lesson-planning
```
