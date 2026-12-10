# Contributing to EduGraph

EduGraph is a **zero-npm-dependency** open educational knowledge graph, static explorer, and reproducible Student Agent benchmark.

## Verification Command

Before opening a pull request, run the canonical check suite (requires **Node.js ≥ 20.11** and `tar`; no `npm install` needed):

```bash
npm run check
```

This runs:
1. `npm run build` — verifies the Git-pinned release archive SHA-256, builds `dist/`, copies the byte-exact release download, and checks the public-site allowlist.
2. `npm run lint` — checks architecture boundaries, zero-dependency policy, durable key persistence, and bilingual README/citation sync.
3. `npm test` — runs all Node unit & integration tests (graph invariants, schema contract, CLI/Python query recipes, offline math, textbook catalogs, student simulator).
4. `npm run eval -- --self-check` — verifies all 3 deterministic evaluators (tutor reply, student reply, curriculum alignment) against their built-in gold cases.
5. `node student-agent/scripts/verify.mjs` — verifies SHA-256 digests and verbatim evidence across the published Student Agent benchmark.

To preview changes locally after editing `web/`:

```bash
npm run build && npm run dev
```

## Reporting a Data or Mapping Issue

When reporting an incorrect prerequisite, textbook mapping, standard link, or exercise:
- Include the **release version** (from `data/release.json`, e.g. `0.34.0`).
- Include the durable **`ConceptKey`** (e.g. `mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions`), never a build-local numeric `id`.
- For textbook issues, include `textbook_id` and `chapter_id`.

## Core Repository Rules

1. **Zero npm dependencies**: keep `package.json` free of external `dependencies` / `devDependencies`. Use standard Node.js built-ins and native browser ES modules.
2. **Public-site allowlist**: every file added under `web/` must be explicitly registered in `scripts/verify-public-site.mjs` and `scripts/verify-deployment.mjs`, with corresponding coverage in `tests/publication.test.mjs`. Never publish raw manuscripts, local credentials, or unapproved data.
3. **Immutable releases & benchmark hashes**: never overwrite an already published `data/edugraph-v<version>.tar.gz` or modify hash-pinned files listed in `student-agent/data-manifest.json`. `main` tracks the latest pinned release archive (earlier releases remain immutable in Git history/tags), and data updates ship under a new versioned release.
4. **Durable keys only**: always persist `concept.key` (never numeric `concept.id`) in exports, bookmarks, URLs, and `localStorage`.
