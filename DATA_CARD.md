# EduGraph Data Card

EduGraph is an open educational knowledge graph connecting curriculum standards, Concepts, Topics, prerequisites, textbook catalogs, explanations, and exercises across **18 subjects** and **4 stages** (`primary`, `junior`, `senior`, `university`).

## Contents and scope

| Knowledge and relations | Count | Teaching resources | Count |
|---|---:|---|---:|
| Concepts | 9,242 | KeyPoints | 20,215 |
| Topics | 1,717 | Exercises | 11,099 |
| PREREQUISITE edges | 6,674 | StandardItems | 5,631 |
| REFINES edges | 10,644 | Textbook volumes | 1,161 |
| COVERS edges | 13,956 | Textbook chapters | 12,607 |
| TEACHES edges | 23,411 | Subjects / stages | 18 / 4 |

Manifest `standard_items` (6,617) includes `5,631` requirement `StandardItem` records plus `261` `ContentTheme` and `725` `ContentSubTheme` organizational nodes. Independent textbook catalog views are tracked separately:

| Source-view resource | Count |
|---|---:|
| Independent catalog views | 1,217 |
| Views with catalog structure | 1,006 |
| Catalog chapter nodes | 11,738 |
| Chapter-to-Concept mappings | 3,198 |

## Data layout

Each `.jsonl` file contains one UTF-8 JSON record per nonempty line:

- `knowledge-points/<subject>/<stage>/{nodes,edges}.jsonl` — Concepts (`node_kind: "knowledge_point"`), Topics (`"topic"`), `REFINES` and `PREREQUISITE` edges.
- `keypoints/` and `exercises/` — Learning resources linked via `kp_key` / `kp_keys`.
- `standards/nodes.jsonl` and `standards-alignment/covers.jsonl` — Curriculum requirements and `COVERS` edges.
- `textbook-alignment/` — Textbook metadata, chapter trees, and `TEACHES` mappings (`primary`, `review`, `mentioned`).
- `source-views-v<version>/` — Independent publisher catalog trees (`textbooks.jsonl`, `chapters.jsonl`, `teaches.jsonl`, `source-links.jsonl`, `index.json`).
- `manifest.json` — Release counts, partition coverage, and snapshot identity.

## Identifiers, relations, and review fields

- **Durable ID**: Always persist `concept.key`; numeric `concept.id` is build-local.
- **Relations**: `REFINES` (child → parent Topic), `PREREQUISITE` (prerequisite → successor Concept, acyclic across stages), `COVERS` (StandardItem → Concept), `TEACHES` (TextbookChapter → Concept). Textbook teaching order and graph prerequisites are kept distinct.
- **Review metadata**: Records carry provenance and status values (`reviewed`, `human_reviewed`, `machine_reviewed`, `spot_checked`, `auto_matched`, `draft`, `candidate`, `uncertain`). Automated/model review is distinct from teacher assessment.

## License and attribution

- Structured public data: **Creative Commons Attribution-ShareAlike 4.0 International** ([LICENSE-DATA](LICENSE-DATA)).
- Source attribution: [docs/SOURCES.md](docs/SOURCES.md).
- Explorer code: **Apache 2.0** ([LICENSE](LICENSE)).
- Textbook body content and cover artwork remain the property of their respective publishers and rights holders ([web/assets/covers/NOTICE.txt](web/assets/covers/NOTICE.txt)).
