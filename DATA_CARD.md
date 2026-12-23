# EduGraph Data Card

EduGraph is an open educational knowledge graph connecting curriculum standards, Concepts, Topics, prerequisites, textbook catalogs, explanations, and exercises across **18 subjects** and **4 stages** (`primary`, `junior`, `senior`, `university`).

## Release identity

- **Dataset version**: `0.34.0` (`schema_version: k12-graph/0.1`)
- **Immutable archive**: `edugraph-v0.34.0.tar.gz`
- **SHA-256**: `8775f24aced94602d8295a4a7993add0ee2cf43f51336963dc712248dd555fbd`
- **Formal JSON Schema**: [k12-graph-v0.1.schema.json](https://github.com/OpenRaiser/EduGraph/blob/main/docs/schemas/k12-graph-v0.1.schema.json)
- **Citation**: [CITATION.cff](https://github.com/OpenRaiser/EduGraph/blob/main/CITATION.cff)

## Contents and scope

| Knowledge and relations | Count | Teaching resources | Count |
|---|---:|---|---:|
| Concepts (`knowledge_point`) | 9,242 | KeyPoints | 20,215 |
| Topics (`topic`) | 1,717 | Exercises | 11,099 |
| `PREREQUISITE` edges (acyclic) | 6,674 | Standard nodes (5,631 `StandardItem` + 986 themes) | 6,617 |
| `REFINES` edges | 10,644 | Canonical textbook volumes | 1,161 |
| `COVERS` edges | 13,956 | Canonical textbook chapters | 12,607 |
| `TEACHES` edges | 23,411 | Subjects / stages | 18 / 4 |

Independent textbook catalog views are tracked separately under `source-views-v0.34.0/` (**100% — 2,067 / 2,067** textbook volume coverage of [TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook) commit `e2b3f622` across all 18 subjects):

| Source-view resource | Count |
|---|---:|
| Independent catalog views | 2,067 |
| Views with catalog structure | 1,405 |
| Catalog chapter nodes | 18,515 |
| Chapter-to-Concept mappings | 5,750 |

### Build-time catalog supplements (non-mutating)

Without mutating the SHA-256-pinned `v0.34.0` archive above, `npm run build` merges audited TOC supplements from [catalog-supplements/](catalog-supplements/README.md):

- **`catalog-supplements/china-textbook.json`**: restores TOCs for 499 existing `ChinaTextbook` source views (497 printed TOCs + 2 section-heading outlines, same pinned commit `e2b3f622`).
- **`catalog-supplements/smartedu-textbooks.json`**: adds **310** verified textbooks from China's National Smart Education Platform ([SmartEdu](https://basic.smartedu.cn/tchMaterial), `tch_material` snapshot `493379552`), including **309** compulsory-education 2024–2026 editions revised under the 2022 National Curriculum Standards and **1** senior English volume (**11,605** printed TOC rows, **156** verified ISBN-13s, **72** attributed covers). Senior high textbooks follow the 2017/2020 National Curriculum Standards and are verified individually rather than re-labeled as 2024–2026 compulsory revisions.
- **`catalog-supplements/regional-textbooks.json`**: adds **43** regional reference textbook catalogs and STEM TOC repairs (**976** TOC rows, marked `toc_verification: "reference"` rather than original-PDF `verified`), referencing public single-volume TOC pages from [renjiaoshe.com (教师之家)](https://www.renjiaoshe.com/) (35 volumes) and public curriculum outlines anchored to [Shanghai Education Press](https://www.seph.com.cn/) (8 volumes of 6-3 Year-1-Start Grades 1–2 English pending individual book PDFs). Unverified edition years, curriculum standard years, ISBNs, and printed page numbers are intentionally left `null`. Together with SmartEdu and ChinaTextbook, this lifts site-wide `auto_matched` chapters to **7,835** and brings the built site to **2,420** total textbook sources across **2,243** volume groups.

## Provenance and review status

EduGraph publishes review metadata transparently so downstream agents can weight evidence appropriately. **Automated or `machine_reviewed` status is distinct from human teacher review.** In addition, `uncertain: true` is an orthogonal boolean flag that may co-occur with any `review_status` (for example `review_status: "draft"` and `uncertain: true`).

| Record family | Total | Breakdown in `v0.34.0` |
|---|---:|---|
| Nodes (Concepts + Topics) | 10,959 | `4,368` `draft` · `6,591` `reviewed` (`5,269` `llm-draft` + `1,322` `derived` / topic nodes) |
| KeyPoints | 20,215 | `20,090` `machine_reviewed` · `125` `draft` · `0` `spot_checked` |
| Exercises | 11,099 | `10,952` `machine_reviewed` · `144` `spot_checked` (batch sign-off) · `3` `draft` |
| `COVERS` edges | 13,956 | `13,956` `auto_matched` |
| Canonical Textbooks | 1,161 | `800` `draft` · `361` `machine_reviewed` |
| Canonical `TEACHES` edges | 23,411 | `22,491` `draft` · `920` `machine_reviewed` |

> **Resolved in `v0.34.0`**: The stale `english/senior` entry in `manifest.json` `coverage.standards_corpus_gaps` from immutable `v0.33.0` is resolved in `v0.34.0/manifest.json` (`standards_corpus_gaps.total = 0`); `standards/nodes.jsonl` and `standards-alignment/covers.jsonl` remain authoritative across all versions.

## Data layout

Each `.jsonl` file contains one UTF-8 JSON record per nonempty line:

- `v0.34.0/knowledge-points/<subject>/<stage>/{nodes,edges}.jsonl` — Concepts (`node_kind: "knowledge_point"`), Topics (`"topic"`), `REFINES` and `PREREQUISITE` edges. Note: cross-stage edges may be stored in the upstream stage's `edges.jsonl` (e.g. a primary edge targeting a junior Concept), so loaders should read all `edges.jsonl` files for complete prerequisite queries.
- `v0.34.0/keypoints/` and `v0.34.0/exercises/` — Learning resources linked via `kp_key` / `kp_keys`.
- `v0.34.0/standards/nodes.jsonl` and `v0.34.0/standards-alignment/covers.jsonl` — Curriculum requirements and `COVERS` edges.
- `v0.34.0/textbook-alignment/` — Canonical textbook metadata, chapter trees, and `TEACHES` mappings (`primary`, `review`, `mentioned`).
- `v0.34.0/keys/{aliases,tombstones}.jsonl` — Historical key redirects (`alias_key` → `target_key`) and split records (`key` → `successors[]`).
- `source-views-v0.34.0/` — Independent publisher catalog trees (`textbooks.jsonl`, `chapters.jsonl`, `teaches.jsonl`, `source-links.jsonl`, `index.json`).
- `v0.34.0/manifest.json` — Release counts, partition coverage, review summary, and snapshot identity.

## Identifiers and relations

- **Durable ID**: Always persist `concept.key` (`ConceptKey`); numeric `concept.id` in browser projections is build-local.
- **Relations**: `REFINES` (child → parent Topic or parent Concept; 100 edges refine a Concept), `PREREQUISITE` (prerequisite → successor Concept, acyclic across stages), `COVERS` (StandardItem → Concept), `TEACHES` (TextbookChapter → Concept). Textbook teaching order and graph prerequisites are kept distinct.
- **Gap diagnosis caveat**: Graph-based gap analysis (`diagnoseGaps`) ranks candidate prerequisite weaknesses from graph topology—it is a hypothesis ranking, not a psychometrically calibrated assessment.

## Programmatic query contract

The zero-dependency CLI (`npm run query`) and `openRelease()` SDK ([scripts/edugraph.mjs](https://github.com/OpenRaiser/EduGraph/blob/main/scripts/edugraph.mjs)) verify the pinned release archive SHA-256 before loading:

- **Release identity**: Every CLI output and query result includes `version`, `schema_version`, and `archive_sha256` (the JS handle object exposes `version`, `schemaVersion`, and `archiveSha256`).
- **Key & provenance fields**: Concept and edge queries return durable `ConceptKey` IDs, `review_status`, and multi-hop alias/split-tombstone resolution.
- **Evidence & uncertainty placement**: `evidence_type` labels each prerequisite/path/resource item as well as the `gaps` ranking response. Inside `resources`, `review_meta` appears on `keypoints`, `exercises`, `textbooks`, and `source_catalogs`, while the orthogonal `uncertain` flag appears on `textbooks` and `source_catalogs`.

## License and attribution

- Structured public data: **Creative Commons Attribution-ShareAlike 4.0 International** ([LICENSE-DATA](https://github.com/OpenRaiser/EduGraph/blob/main/LICENSE-DATA)).
- Source attribution: [docs/SOURCES.md](https://github.com/OpenRaiser/EduGraph/blob/main/docs/SOURCES.md).
- Explorer & CLI code: **Apache 2.0** ([LICENSE](https://github.com/OpenRaiser/EduGraph/blob/main/LICENSE)).
- Textbook body content and cover artwork remain the property of their respective publishers and rights holders ([web/assets/covers/NOTICE.txt](https://github.com/OpenRaiser/EduGraph/blob/main/web/assets/covers/NOTICE.txt)).
