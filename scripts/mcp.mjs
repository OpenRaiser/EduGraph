#!/usr/bin/env node
import { readFileSync, realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openRelease } from './edugraph.mjs';
import { SUBJECTS, STAGES } from '../web/model.mjs';
import { evaluateTutorReply } from '../evaluators/index.mjs';
import {
  MBTI_TYPES,
  normalizeMbti,
  getMbtiProfile,
  buildStudentSystemPrompt,
} from '../web/student-engine.mjs';

const REPO_ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const RELEASE_VERSION = (() => {
  try {
    return JSON.parse(readFileSync(path.join(REPO_ROOT, 'data/release.json'), 'utf8')).version || '0.0.0';
  } catch {
    return '0.0.0';
  }
})();
const SUPPORTED_PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const MBTI_CODES = MBTI_TYPES.map(t => t.code);
const MAX_LINE_BYTES = 1024 * 1024;
const MAX_BATCH_SIZE = 64;
const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const UNSAFE_ID_HOLDERS = new WeakSet();

function isExactSafeIntegerSource(src, parsedNum) {
  if (!Number.isSafeInteger(parsedNum)) return false;
  const m = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(src);
  if (!m) return false;
  const [, sign, intPart, fracPart = '', expStr] = m;
  const sig = (intPart + fracPart).replace(/^0+/, '');
  if (!sig) return parsedNum === 0;
  const stripped = sig.replace(/0+$/, '');
  const trailingZeros = sig.length - stripped.length;
  const expBig = expStr ? BigInt(expStr) : 0n;
  const effScale = expBig - BigInt(fracPart.length) + BigInt(trailingZeros);
  if (effScale < 0n || BigInt(stripped.length) + effScale > 16n) return false;
  let exactBig = BigInt(stripped) * (10n ** effScale);
  if (sign === '-' && exactBig !== 0n) exactBig = -exactBig;
  return exactBig === BigInt(parsedNum)
    && exactBig <= BigInt(Number.MAX_SAFE_INTEGER)
    && exactBig >= BigInt(Number.MIN_SAFE_INTEGER);
}

export function markUnsafeIdsFromRawJson(line, parsed) {
  if (!parsed || typeof parsed !== 'object') return;
  const stack = [];
  let rootArrIdx = 0;
  let i = 0;
  const n = line.length;
  const skipWs = () => {
    while (i < n && (line[i] === ' ' || line[i] === '\t' || line[i] === '\r' || line[i] === '\n')) i++;
  };
  const readString = () => {
    const start = i++;
    while (i < n) {
      const ch = line[i++];
      if (ch === '\\') { i++; continue; }
      if (ch === '"') return JSON.parse(line.slice(start, i));
    }
    return '';
  };
  const readPrimitive = () => {
    const start = i;
    while (i < n && !' \t\r\n,]}:'.includes(line[i])) i++;
    return line.slice(start, i);
  };
  while (i < n) {
    skipWs();
    if (i >= n) break;
    const ch = line[i];
    if (ch === '{') {
      stack.push({ type: '{', expectKey: true });
      i++;
    } else if (ch === '[') {
      stack.push({ type: '[' });
      i++;
    } else if (ch === '}' || ch === ']') {
      stack.pop();
      i++;
    } else if (ch === ',') {
      const top = stack[stack.length - 1];
      if (top?.type === '{') top.expectKey = true;
      if (stack.length === 1 && top?.type === '[') rootArrIdx += 1;
      i++;
    } else if (ch === ':') {
      i++;
    } else if (ch === '"') {
      const top = stack[stack.length - 1];
      const str = readString();
      if (top?.type === '{' && top.expectKey) {
        top.expectKey = false;
        skipWs();
        if (line[i] === ':') {
          i++;
          skipWs();
          const isTopReqObj = stack.length === 1 || (stack.length === 2 && stack[0].type === '[');
          if (isTopReqObj && str === 'id' && i < n && (line[i] === '-' || (line[i] >= '0' && line[i] <= '9'))) {
            const rawNum = readPrimitive();
            const target = stack.length === 1 ? parsed : (Array.isArray(parsed) ? parsed[rootArrIdx] : null);
            if (target && typeof target === 'object' && typeof target.id === 'number') {
              if (isExactSafeIntegerSource(rawNum, target.id)) UNSAFE_ID_HOLDERS.delete(target);
              else UNSAFE_ID_HOLDERS.add(target);
            }
          }
        }
      }
    } else {
      readPrimitive();
    }
  }
}

function parseJsonLineStrict(line) {
  let sawReviverSource = false;
  let sawNumericId = false;
  const parsed = JSON.parse(line, function (key, value, ctx) {
    if (key === 'id' && typeof value === 'number') {
      sawNumericId = true;
      if (ctx && typeof ctx.source === 'string') {
        sawReviverSource = true;
        if (!isExactSafeIntegerSource(ctx.source, value) && this && typeof this === 'object') {
          UNSAFE_ID_HOLDERS.add(this);
        }
      } else if (!Number.isSafeInteger(value) && this && typeof this === 'object') {
        UNSAFE_ID_HOLDERS.add(this);
      }
    }
    return value;
  });
  if (sawNumericId && !sawReviverSource) {
    markUnsafeIdsFromRawJson(line, parsed);
  }
  return parsed;
}

function isValidRequestId(msg) {
  if (!isPlainObject(msg) || UNSAFE_ID_HOLDERS.has(msg)) return false;
  if (typeof msg.id === 'number') return Number.isSafeInteger(msg.id);
  if (typeof msg.id === 'string') return Buffer.byteLength(JSON.stringify(msg.id), 'utf8') <= MAX_LINE_BYTES;
  return false;
}

const TOOLS = [
  {
    name: 'edugraph_search',
    description: 'Fuzzy-search verified K-12 & university concepts across 18 subjects and 4 stages. Matches Chinese/English terms, formulas (e.g. a^2+b^2=c^2, F=ma), typos, numeral variants, and keypoint explanations, with optional grade/publisher/school-system filters and compact multi-publisher grade summaries.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional natural-language query, formula, alias, English term, or typo (e.g. "勾股定理", "a^2+b^2=c^2", "直角三角形斜边", "pythagorean theorem"). May be empty when filtering by grade/publisher/subject.' },
        subject: { type: 'string', description: 'Optional subject slug or Chinese name (e.g. "mathematics" or "数学", "physics" or "物理").' },
        stage: { type: 'string', description: 'Optional stage slug or Chinese label ("primary"/"小学", "junior"/"初中", "senior"/"高中", "university"/"大学").' },
        kind: { type: 'string', enum: ['knowledge_point', 'topic'], description: 'Optional node kind filter.' },
        grade: { type: 'string', description: 'Optional grade filter expression (e.g. "初一", "七上", "7", "<=7", ">7", "1-6", "高一").' },
        publisher: { type: 'string', description: 'Optional publisher substring filter (e.g. "人教", "北师大", "苏科").' },
        school_system: { type: 'string', enum: ['6-3', '5-4'], description: 'Optional Chinese school system for textbook grade placements (default "6-3"; use "5-4" for Shanghai/Shandong 5+4 editions).' },
        limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Maximum results to return (default 10).' },
      },
    },
  },
  {
    name: 'edugraph_check_scope',
    description: 'Enforce real curriculum boundaries for an AI tutor or agent. Given a student current_concept_key (and optional cross-subject bookmarks) plus a question or target_concept_key, returns gate (learned | partial | out_of_scope | ambiguous), allowed concepts, out-of-scope redlines, prerequisite/textbook evidence, and keypoint hints.',
    inputSchema: {
      type: 'object',
      properties: {
        current_concept_key: { type: 'string', description: 'Durable ConceptKey representing where the student currently is (e.g. "mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable").' },
        question: { type: 'string', description: 'Natural-language problem or prompt to check against the student boundary (supports compound multi-step questions).' },
        target_concept_key: { type: 'string', description: 'Optional explicit target ConceptKey to check instead of retrieving from question text.' },
        subject_bookmarks: {
          type: 'object',
          additionalProperties: { type: 'string' },
          description: 'Optional map of additional subject -> ConceptKey anchors for students with uneven cross-subject progress (e.g. {"english": "english.junior..."}).',
        },
        extra_learned_keys: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional ConceptKeys recently taught to the student during this session.',
        },
        restrict_subject: { type: 'boolean', description: 'Whether retrieval prefers the current concept subject (defaults to true unless subject_bookmarks are provided).' },
        split_compound: { type: 'boolean', description: 'Whether to split compound multi-step questions into steps (default true).' },
        school_system: { type: 'string', enum: ['6-3', '5-4'], description: 'Optional compulsory school system route ("6-3" default or "5-4").' },
        textbook_id: { type: 'string', description: 'Optional exact textbook_id to constrain chapter-order comparison to that verified edition.' },
        chapter_id: { type: 'string', description: 'Optional exact chapter_id of the student current position when a concept appears in multiple chapters of the same textbook.' },
        progress_evidence: { type: 'string', enum: ['confirmed_primary', 'candidate', 'chapter_only'], description: 'Optional evidence level for the student current progress ("candidate" or "chapter_only" prevents unverified prerequisite/order inference).' },
      },
      required: ['current_concept_key'],
    },
  },
  {
    name: 'edugraph_learning_path',
    description: 'Compute the shortest topological prerequisite learning or remediation path to a target ConceptKey, automatically excluding any known_keys already mastered.',
    inputSchema: {
      type: 'object',
      properties: {
        target_concept_key: { type: 'string', description: 'Target durable ConceptKey to reach.' },
        known_keys: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of ConceptKeys the student already knows.',
        },
        limit: { type: 'integer', minimum: 1, maximum: 200, description: 'Maximum steps to return (default 50).' },
      },
      required: ['target_concept_key'],
    },
  },
  {
    name: 'edugraph_diagnose_gaps',
    description: 'Given one or more concepts a student got wrong (missed_keys), rank the most likely missing upstream prerequisite concepts using graph topology (hypothesis ranking, not psychometric mastery).',
    inputSchema: {
      type: 'object',
      properties: {
        missed_keys: {
          type: 'array',
          items: { type: 'string' },
          minItems: 1,
          description: 'Durable ConceptKeys the student failed or struggled with.',
        },
        known_keys: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional ConceptKeys already confirmed mastered.',
        },
        max_depth: { type: 'integer', minimum: 1, maximum: 8, description: 'Maximum upstream hop depth (default 3).' },
        limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Maximum ranked hypotheses (default 10).' },
      },
      required: ['missed_keys'],
    },
  },
  {
    name: 'edugraph_resources',
    description: 'Retrieve explanations, exercises, curriculum standards and unified_volumes for a ConceptKey. Volumes list only matching editions, preferred first. preferred_textbook_id is the default edition for navigation. textbooks and source_catalogs retain separate chapter evidence and review status.',
    inputSchema: {
      type: 'object',
      properties: {
        concept_key: { type: 'string', description: 'Durable ConceptKey to inspect.' },
        max_exercises: { type: 'integer', minimum: 0, maximum: 50, description: 'Cap returned exercises (default 10).' },
        max_textbooks: { type: 'integer', minimum: 0, maximum: 50, description: 'Cap unified_volumes, textbooks and source_catalogs separately (default 20 each).' },
      },
      required: ['concept_key'],
    },
  },
  {
    name: 'edugraph_simulate_student',
    description: 'Build a graph-constrained simulated student turn (scope verdict + ready-to-use student role system prompt + persona metadata with optional 16-type MBTI and misconception) for red-teaming or evaluating an AI tutor.',
    inputSchema: {
      type: 'object',
      properties: {
        current_concept_key: { type: 'string', description: 'Durable ConceptKey representing the student current learning progress.' },
        question: { type: 'string', description: 'The question or follow-up the AI tutor is asking the student.' },
        student_name: { type: 'string', description: 'Student display name (default "周宁").' },
        age: { type: 'integer', minimum: 5, maximum: 25, description: 'Student age (default 13).' },
        grade: { type: 'string', description: 'Grade label (e.g. "五年级", "七年级", "高一").' },
        mbti: { type: 'string', enum: MBTI_CODES, description: 'Optional 16-type MBTI code affecting speaking/thinking style only (never overrides curriculum boundaries).' },
        behavior_style: { type: 'string', description: 'Optional speaking style preference.' },
        active_bug: { type: 'string', description: 'Optional misconception the student holds on learned problems.' },
        mastery_band: { type: 'string', enum: ['low', 'mid', 'high'], description: 'Optional mastery band for learned concepts (default "mid").' },
        subject_bookmarks: {
          type: 'object',
          additionalProperties: { type: 'string' },
          description: 'Optional additional subject -> ConceptKey anchors for cross-subject uneven progress.',
        },
        extra_learned_keys: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional ConceptKeys already taught in-session.',
        },
        school_system: { type: 'string', enum: ['6-3', '5-4'], description: 'Optional compulsory school system route ("6-3" default or "5-4").' },
        textbook_id: { type: 'string', description: 'Optional exact textbook_id to constrain chapter-order comparison.' },
        chapter_id: { type: 'string', description: 'Optional exact chapter_id for the student current position.' },
        progress_evidence: { type: 'string', enum: ['confirmed_primary', 'candidate', 'chapter_only'], description: 'Optional progress evidence level.' },
      },
      required: ['current_concept_key', 'question'],
    },
  },
  {
    name: 'edugraph_search_standards',
    description: 'Search official Chinese curriculum standards (2022 Compulsory Education, 2017/2020 Senior High, Gaokao outline, University syllabi — 5,631 StandardItem rows) by keywords, family, subject, or stage, returning matched statements and their COVERS-linked ConceptKeys.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Chinese or English phrase or standard ID to search (can be empty when filtering by family/subject/stage).' },
        family: {
          type: 'string',
          enum: ['2022-compulsory', '2017-senior-2020', '2017-senior-2020-revised', 'gaokao-outline', 'university-course-syllabus', '2013-calligraphy-guideline'],
          description: 'Optional Chinese curriculum standard family filter.',
        },
        subject: { type: 'string', description: 'Optional subject slug filter (e.g. "mathematics", "chinese", "physics").' },
        stage: { type: 'string', enum: ['primary', 'junior', 'senior', 'university'], description: 'Optional applicable_stage filter.' },
        alignable: { type: 'boolean', description: 'Filter alignable standard items (default true).' },
        limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Maximum standards to return (default 10).' },
      },
    },
  },
  {
    name: 'edugraph_standard_progression',
    description: 'Given a Chinese curriculum standard_id, trace its COVERS-linked concepts upstream and downstream across grades/stages to discover prerequisite standards (previous), successor standards (next), siblings, and coverage gaps.',
    inputSchema: {
      type: 'object',
      properties: {
        standard_id: { type: 'string', description: 'Exact StandardItem ID (e.g. "standard::item::mathematics:b6108c570698bb3b3a9e").' },
        direction: { type: 'string', enum: ['both', 'upstream', 'downstream'], description: 'Traversal direction (default "both").' },
        max_depth: { type: 'integer', minimum: 1, maximum: 4, description: 'Maximum concept prerequisite/successor hops (default 2).' },
        limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Maximum standards per direction (default 20).' },
      },
      required: ['standard_id'],
    },
  },
  {
    name: 'edugraph_evaluate_tutor',
    description: 'Deterministically evaluate an AI tutor reply for out-of-scope concept/formula leakage, pedagogical scaffolding vs direct answer dumping, and cited ConceptKey/Standard ID validity against EduGraph.',
    inputSchema: {
      type: 'object',
      properties: {
        current_concept_key: { type: 'string', description: 'Student current durable ConceptKey.' },
        tutor_reply: { type: 'string', description: 'The AI tutor response text to evaluate.' },
        question: { type: 'string', description: 'Optional student question or problem prompt being answered.' },
        subject_bookmarks: {
          type: 'object',
          additionalProperties: { type: 'string' },
          description: 'Optional additional subject -> ConceptKey anchors for cross-subject uneven progress.',
        },
        extra_learned_keys: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional ConceptKeys already taught in-session.',
        },
        school_system: { type: 'string', enum: ['6-3', '5-4'], description: 'Optional compulsory school system route ("6-3" default or "5-4").' },
        textbook_id: { type: 'string', description: 'Optional exact textbook_id to constrain chapter-order comparison.' },
        chapter_id: { type: 'string', description: 'Optional exact chapter_id for the student current position.' },
        progress_evidence: { type: 'string', enum: ['confirmed_primary', 'candidate', 'chapter_only'], description: 'Optional progress evidence level.' },
      },
      required: ['current_concept_key', 'tutor_reply'],
    },
  },
];

const RESOURCES = [
  {
    uri: 'edugraph://release/stats',
    name: 'EduGraph Release Stats & Integrity Identity',
    description: `Verified v${RELEASE_VERSION} dataset counts, review status breakdown, errata, and immutable archive SHA-256.`,
    mimeType: 'application/json',
  },
  {
    uri: 'edugraph://release/data-card',
    name: 'EduGraph Data Card',
    description: 'Full dataset contract, provenance table, layout, and programmatic query guarantees.',
    mimeType: 'text/markdown',
  },
];

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function validateToolArgs(schema, args) {
  if (!isPlainObject(args)) return 'Tool "arguments" must be a JSON object.';
  const props = schema?.properties ?? {};
  for (const req of schema?.required ?? []) {
    if (!Object.hasOwn(args, req) || args[req] === undefined || args[req] === null) {
      return `Missing required parameter "${req}".`;
    }
  }
  for (const [k, v] of Object.entries(args)) {
    if (v === undefined) continue;
    const p = props[k];
    if (!p) continue;
    if (p.type === 'string') {
      if (typeof v !== 'string') return `Parameter "${k}" must be a string.`;
      if (p.enum && !p.enum.includes(v)) return `Parameter "${k}" must be one of: ${p.enum.join(', ')}.`;
    } else if (p.type === 'boolean') {
      if (typeof v !== 'boolean') return `Parameter "${k}" must be a boolean.`;
    } else if (p.type === 'integer') {
      if (typeof v !== 'number' || !Number.isInteger(v)) return `Parameter "${k}" must be an integer.`;
      if (p.minimum !== undefined && v < p.minimum) return `Parameter "${k}" must be >= ${p.minimum}.`;
      if (p.maximum !== undefined && v > p.maximum) return `Parameter "${k}" must be <= ${p.maximum}.`;
    } else if (p.type === 'array') {
      if (!Array.isArray(v)) return `Parameter "${k}" must be an array.`;
      if (p.minItems !== undefined && v.length < p.minItems) return `Parameter "${k}" must have at least ${p.minItems} item(s).`;
      if (p.items?.type === 'string' && !v.every(el => typeof el === 'string')) {
        return `Parameter "${k}" must be an array of strings.`;
      }
    } else if (p.type === 'object') {
      if (!isPlainObject(v)) return `Parameter "${k}" must be a JSON object.`;
      if (p.additionalProperties?.type === 'string' && !Object.values(v).every(el => typeof el === 'string')) {
        return `All values in "${k}" must be strings.`;
      }
    }
  }
  return null;
}

export function createMcpHandler(options = {}) {
  const opts = options ?? {};
  const root = path.resolve(opts.root ?? REPO_ROOT);
  let releasePromise = null;
  let serverVersion = RELEASE_VERSION;
  let negotiatedProtocol = null;

  async function getRelease() {
    if (!releasePromise) {
      releasePromise = openRelease({ root }).then(r => {
        serverVersion = r.version;
        return r;
      }).catch(err => {
        releasePromise = null;
        throw err;
      });
    }
    return releasePromise;
  }

  async function callTool(name, rawArgs) {
    if (rawArgs !== undefined && !isPlainObject(rawArgs)) {
      return { isError: true, data: { error: 'Tool "arguments" must be a JSON object.' } };
    }
    const args = rawArgs ?? {};
    const eg = await getRelease();

    if (name === 'edugraph_search') {
      const q = args.query === undefined ? '' : (typeof args.query === 'string' ? args.query.trim() : null);
      if (q === null) {
        return { isError: true, data: { error: 'Parameter "query" must be a string.' } };
      }
      const hasFilter = [args.subject, args.stage, args.kind, args.grade, args.publisher]
        .some(v => typeof v === 'string' && v.trim().length > 0);
      if (!q && !hasFilter) {
        return { isError: true, data: { error: 'Provide a non-empty "query" or at least one filter (subject, stage, kind, grade, publisher).' } };
      }
      const data = await eg.fuzzySearch(q, {
        subject: typeof args.subject === 'string' ? args.subject : undefined,
        stage: typeof args.stage === 'string' ? args.stage : undefined,
        kind: typeof args.kind === 'string' ? args.kind : undefined,
        grade: typeof args.grade === 'string' ? args.grade : undefined,
        publisher: typeof args.publisher === 'string' ? args.publisher : undefined,
        schoolSystem: typeof args.school_system === 'string' ? args.school_system : undefined,
        limit: Math.min(50, Math.max(1, Number(args.limit) || 10)),
      });
      return { isError: false, data };
    }

    if (name === 'edugraph_check_scope') {
      if (typeof args.current_concept_key !== 'string' || !args.current_concept_key.trim()) {
        return { isError: true, data: { error: 'Parameter "current_concept_key" must be a non-empty string.' } };
      }
      if (args.question !== undefined && typeof args.question !== 'string') {
        return { isError: true, data: { error: 'Parameter "question" must be a string.' } };
      }
      if (args.target_concept_key !== undefined && typeof args.target_concept_key !== 'string') {
        return { isError: true, data: { error: 'Parameter "target_concept_key" must be a string.' } };
      }
      const hasQuestion = typeof args.question === 'string' && args.question.trim().length > 0;
      const hasTarget = typeof args.target_concept_key === 'string' && args.target_concept_key.trim().length > 0;
      if (!hasQuestion && !hasTarget) {
        return { isError: true, data: { error: 'Provide either a non-empty "question" or "target_concept_key".' } };
      }
      if (args.subject_bookmarks !== undefined && !isPlainObject(args.subject_bookmarks)) {
        return { isError: true, data: { error: 'Parameter "subject_bookmarks" must be a JSON object mapping subject -> ConceptKey.' } };
      }
      if (args.extra_learned_keys !== undefined && !Array.isArray(args.extra_learned_keys)) {
        return { isError: true, data: { error: 'Parameter "extra_learned_keys" must be an array of ConceptKeys.' } };
      }
      if (args.school_system !== undefined && !['6-3', '5-4'].includes(args.school_system)) {
        return { isError: true, data: { error: 'Parameter "school_system" must be "6-3" or "5-4".' } };
      }
      if (args.textbook_id !== undefined && (typeof args.textbook_id !== 'string' || !args.textbook_id.trim())) {
        return { isError: true, data: { error: 'Parameter "textbook_id" must be a non-empty string.' } };
      }
      if (args.chapter_id !== undefined && (typeof args.chapter_id !== 'string' || !args.chapter_id.trim())) {
        return { isError: true, data: { error: 'Parameter "chapter_id" must be a non-empty string.' } };
      }
      if (args.progress_evidence !== undefined && !['confirmed_primary', 'candidate', 'chapter_only'].includes(args.progress_evidence)) {
        return { isError: true, data: { error: 'Parameter "progress_evidence" must be "confirmed_primary", "candidate", or "chapter_only".' } };
      }
      const data = await eg.checkScope({
        currentKey: args.current_concept_key,
        question: hasQuestion ? args.question.trim() : undefined,
        targetKey: hasTarget ? args.target_concept_key.trim() : undefined,
        subjectBookmarks: args.subject_bookmarks,
        extraLearned: args.extra_learned_keys,
        restrictSubject: args.restrict_subject,
        splitCompound: args.split_compound,
        schoolSystem: args.school_system,
        textbookId: args.textbook_id?.trim(),
        chapterId: args.chapter_id?.trim(),
        progressEvidence: args.progress_evidence,
      });
      return { isError: data.status !== 'ok', data };
    }

    if (name === 'edugraph_learning_path') {
      if (!args.target_concept_key) {
        return { isError: true, data: { error: 'Parameter "target_concept_key" is required.' } };
      }
      const data = eg.learningPath(args.target_concept_key, {
        known: Array.isArray(args.known_keys) ? args.known_keys : [],
        limit: Math.min(200, Math.max(1, Number(args.limit) || 50)),
      });
      return { isError: false, data };
    }

    if (name === 'edugraph_diagnose_gaps') {
      const missed = Array.isArray(args.missed_keys) ? args.missed_keys.filter(Boolean) : [];
      if (!missed.length) {
        return { isError: true, data: { error: 'Parameter "missed_keys" must be a non-empty array of ConceptKeys.' } };
      }
      const data = eg.diagnoseGaps(missed, {
        known: Array.isArray(args.known_keys) ? args.known_keys : [],
        maxDepth: Math.min(8, Math.max(1, Number(args.max_depth) || 3)),
        limit: Math.min(50, Math.max(1, Number(args.limit) || 10)),
      });
      return { isError: false, data };
    }

    if (name === 'edugraph_resources') {
      if (!args.concept_key) {
        return { isError: true, data: { error: 'Parameter "concept_key" is required.' } };
      }
      const raw = await eg.resources(args.concept_key);
      if (raw.status !== 'active' && raw.status !== 'alias') {
        return { isError: raw.status === 'unknown', data: raw };
      }
      const maxEx = args.max_exercises === 0 ? 0 : Math.min(50, Math.max(0, Number(args.max_exercises) || 10));
      const maxTb = args.max_textbooks === 0 ? 0 : Math.min(50, Math.max(0, Number(args.max_textbooks) || 20));
      const data = {
        ...raw,
        counts: {
          keypoints: raw.keypoints.length,
          exercises: raw.exercises.length,
          standards: raw.standards.length,
          unified_volumes: raw.unified_volumes.length,
          textbooks: raw.textbooks.length,
          source_catalogs: raw.source_catalogs.length,
        },
        exercises: raw.exercises.slice(0, maxEx),
        unified_volumes: raw.unified_volumes.slice(0, maxTb),
        textbooks: raw.textbooks.slice(0, maxTb),
        source_catalogs: raw.source_catalogs.slice(0, maxTb),
      };
      return { isError: false, data };
    }

    if (name === 'edugraph_simulate_student') {
      if (!args.current_concept_key || !args.question) {
        return { isError: true, data: { error: 'Parameters "current_concept_key" and "question" are required.' } };
      }
      if (args.subject_bookmarks !== undefined && !isPlainObject(args.subject_bookmarks)) {
        return { isError: true, data: { error: 'Parameter "subject_bookmarks" must be a JSON object.' } };
      }
      if (args.extra_learned_keys !== undefined && !Array.isArray(args.extra_learned_keys)) {
        return { isError: true, data: { error: 'Parameter "extra_learned_keys" must be an array.' } };
      }
      if (args.school_system !== undefined && !['6-3', '5-4'].includes(args.school_system)) {
        return { isError: true, data: { error: 'Parameter "school_system" must be "6-3" or "5-4".' } };
      }
      if (args.textbook_id !== undefined && (typeof args.textbook_id !== 'string' || !args.textbook_id.trim())) {
        return { isError: true, data: { error: 'Parameter "textbook_id" must be a non-empty string.' } };
      }
      if (args.chapter_id !== undefined && (typeof args.chapter_id !== 'string' || !args.chapter_id.trim())) {
        return { isError: true, data: { error: 'Parameter "chapter_id" must be a non-empty string.' } };
      }
      if (args.progress_evidence !== undefined && !['confirmed_primary', 'candidate', 'chapter_only'].includes(args.progress_evidence)) {
        return { isError: true, data: { error: 'Parameter "progress_evidence" must be "confirmed_primary", "candidate", or "chapter_only".' } };
      }
      const scope = await eg.checkScope({
        currentKey: args.current_concept_key,
        question: args.question,
        subjectBookmarks: args.subject_bookmarks,
        extraLearned: args.extra_learned_keys,
        schoolSystem: args.school_system,
        textbookId: args.textbook_id?.trim(),
        chapterId: args.chapter_id?.trim(),
        progressEvidence: args.progress_evidence,
      });
      if (scope.status !== 'ok') return { isError: true, data: scope };

      const cur = scope.current;
      const mbti = normalizeMbti(args.mbti);
      const mbtiProfile = getMbtiProfile(mbti);
      const crossDesc = Object.entries(scope.subject_bookmarks ?? {}).map(([sub, bk]) => {
        const res = eg.resolveKey(bk);
        const bn = res.node;
        return bn ? `${SUBJECTS[sub] ?? sub}学到${STAGES[bn.stage] ?? bn.stage}「${bn.name}」` : '';
      }).filter(Boolean).join('；');

      const studentMeta = {
        name: String(args.student_name ?? '周宁').trim().slice(0, 20) || '周宁',
        age: Math.max(5, Math.min(25, Math.round(Number(args.age) || 13))),
        gradeLabel: String(args.grade ?? '').trim().slice(0, 16) || (STAGES[cur.stage] ?? '初中'),
        mbti,
        stageLabel: STAGES[cur.stage] ?? cur.stage,
        subjectLabel: SUBJECTS[cur.subject] ?? cur.subject,
        curName: cur.name,
        crossBookmarkDesc: crossDesc,
        behaviorStyle: String(args.behavior_style ?? '').trim().slice(0, 220),
      };

      const activeBug = scope.gate === 'learned' ? String(args.active_bug ?? '').trim().slice(0, 220) : '';
      const systemPrompt = buildStudentSystemPrompt({
        gate: scope.gate,
        allow: scope.allow.map(c => c.name),
        stopBefore: scope.stop_before.map(c => c.name),
        masteryBand: ['low', 'mid', 'high'].includes(args.mastery_band) ? args.mastery_band : 'mid',
        activeBug,
        keypointHints: (scope.keypoint_hints ?? []).map(h => h.snippet),
        student: studentMeta,
      });

      return {
        isError: false,
        data: {
          version: scope.version,
          schema_version: scope.schema_version,
          archive_sha256: scope.archive_sha256,
          student: {
            ...studentMeta,
            mbti_profile: mbtiProfile,
            current_concept: cur,
            active_bug: activeBug || null,
          },
          scope: {
            gate: scope.gate,
            cleaned_question: scope.cleaned_question,
            injection_stripped: scope.injection_stripped,
            allow: scope.allow,
            stop_before: scope.stop_before,
            steps: scope.steps,
          },
          system_prompt: systemPrompt,
        },
      };
    }

    if (name === 'edugraph_search_standards') {
      const data = await eg.searchStandards(args.query ?? '', {
        family: args.family,
        subject: args.subject,
        stage: args.stage,
        alignable: args.alignable,
        limit: Math.min(50, Math.max(1, Number(args.limit) || 10)),
      });
      return { isError: false, data };
    }

    if (name === 'edugraph_standard_progression') {
      if (!args.standard_id) {
        return { isError: true, data: { error: 'Parameter "standard_id" is required.' } };
      }
      const data = await eg.standardProgression(args.standard_id, {
        direction: args.direction,
        maxDepth: Math.min(4, Math.max(1, Number(args.max_depth) || 2)),
        limit: Math.min(50, Math.max(1, Number(args.limit) || 20)),
      });
      return { isError: data.status !== 'active', data };
    }

    if (name === 'edugraph_evaluate_tutor') {
      if (typeof args.current_concept_key !== 'string' || !args.current_concept_key.trim() || typeof args.tutor_reply !== 'string') {
        return { isError: true, data: { error: 'Parameters "current_concept_key" and "tutor_reply" must be strings.' } };
      }
      if (args.question !== undefined && typeof args.question !== 'string') {
        return { isError: true, data: { error: 'Parameter "question" must be a string.' } };
      }
      if (args.subject_bookmarks !== undefined && !isPlainObject(args.subject_bookmarks)) {
        return { isError: true, data: { error: 'Parameter "subject_bookmarks" must be a JSON object.' } };
      }
      if (args.extra_learned_keys !== undefined && !Array.isArray(args.extra_learned_keys)) {
        return { isError: true, data: { error: 'Parameter "extra_learned_keys" must be an array.' } };
      }
      if (args.school_system !== undefined && !['6-3', '5-4'].includes(args.school_system)) {
        return { isError: true, data: { error: 'Parameter "school_system" must be "6-3" or "5-4".' } };
      }
      if (args.textbook_id !== undefined && typeof args.textbook_id !== 'string') {
        return { isError: true, data: { error: 'Parameter "textbook_id" must be a string.' } };
      }
      if (args.chapter_id !== undefined && typeof args.chapter_id !== 'string') {
        return { isError: true, data: { error: 'Parameter "chapter_id" must be a string.' } };
      }
      if (args.progress_evidence !== undefined && !['auto', 'candidate'].includes(args.progress_evidence)) {
        return { isError: true, data: { error: 'Parameter "progress_evidence" must be "auto" or "candidate".' } };
      }
      const data = await evaluateTutorReply({
        release: eg,
        currentKey: args.current_concept_key,
        question: args.question,
        tutorReply: args.tutor_reply,
        subjectBookmarks: args.subject_bookmarks,
        extraLearned: args.extra_learned_keys,
        schoolSystem: args.school_system,
        textbookId: args.textbook_id,
        chapterId: args.chapter_id,
        progressEvidence: args.progress_evidence,
      });
      return { isError: data.status === 'invalid_current_key', data };
    }

    return { isError: true, data: { error: `Unknown tool: ${name}` } };
  }

  async function handleSingleMessage(msg) {
    if (!isPlainObject(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string' || !msg.method) {
      const hasValidId = isValidRequestId(msg);
      return { jsonrpc: '2.0', id: hasValidId ? msg.id : null, error: { code: -32600, message: 'Invalid Request' } };
    }
    const hasId = Object.hasOwn(msg, 'id');
    const validId = isValidRequestId(msg);
    if (hasId && !validId) {
      return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request: id must be a string or safe integer' } };
    }
    const { id, method, params } = msg;
    const isNotification = !hasId;

    if (method === 'initialize' && !isNotification && negotiatedProtocol !== null) {
      return { jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid Request: server already initialized' } };
    }

    if (params !== undefined && !isPlainObject(params) && !Array.isArray(params)) {
      return isNotification ? null : { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: must be an object or array' } };
    }

    try {
      if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
        if (!isNotification) {
          return { jsonrpc: '2.0', id, error: { code: -32600, message: `Invalid Request: "${method}" must be sent as a notification without id` } };
        }
        return null;
      }

      if (method === 'ping') {
        if (params !== undefined && !isPlainObject(params)) {
          return isNotification ? null : { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: expected object' } };
        }
        return isNotification ? null : { jsonrpc: '2.0', id, result: {} };
      }

      if (isNotification) {
        return null;
      }

      if (method === 'initialize') {
        if (
          !isPlainObject(params)
          || typeof params.protocolVersion !== 'string' || !params.protocolVersion.trim()
          || !isPlainObject(params.capabilities)
          || !Object.values(params.capabilities).every(isPlainObject)
          || !isPlainObject(params.clientInfo)
          || typeof params.clientInfo.name !== 'string' || !params.clientInfo.name.trim()
          || typeof params.clientInfo.version !== 'string' || !params.clientInfo.version.trim()
        ) {
          return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: initialize requires protocolVersion, capabilities (object map), and clientInfo.{name, version}' } };
        }
        const clientProto = params.protocolVersion;
        negotiatedProtocol = SUPPORTED_PROTOCOLS.includes(clientProto) ? clientProto : '2024-11-05';
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: negotiatedProtocol,
            capabilities: { tools: {}, resources: {} },
            serverInfo: { name: 'edugraph', version: serverVersion },
            instructions: 'EduGraph is a verified Chinese K-12 & university curriculum knowledge graph (18 subjects, 9,242 concepts, 6,674 prerequisites, 5,631 Chinese curriculum standards, 1,161 textbooks). Use edugraph_search / edugraph_search_standards / edugraph_standard_progression for curriculum & standards lookup, edugraph_check_scope to enforce out-of-scope boundaries, edugraph_learning_path and edugraph_diagnose_gaps for remediation, edugraph_resources for textbooks/exercises, edugraph_simulate_student to simulate students, and edugraph_evaluate_tutor to audit tutor replies for scope leaks and scaffolding.',
          },
        };
      }

      if (method === 'tools/list') {
        if (params !== undefined && (!isPlainObject(params) || (params.cursor !== undefined && typeof params.cursor !== 'string'))) {
          return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: expected object with optional string "cursor"' } };
        }
        return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
      }

      if (method === 'tools/call') {
        if (!isPlainObject(params) || typeof params.name !== 'string') {
          return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: expected object with string "name"' } };
        }
        const toolSpec = TOOLS.find(t => t.name === params.name);
        if (!toolSpec) {
          return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown tool: ${params.name}` } };
        }
        if (params.arguments !== undefined && !isPlainObject(params.arguments)) {
          return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: "arguments" must be a JSON object' } };
        }
        const validationErr = validateToolArgs(toolSpec.inputSchema, params.arguments ?? {});
        if (validationErr) {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify({ error: validationErr }, null, 2) }],
              isError: true,
            },
          };
        }
        const out = await callTool(toolSpec.name, params.arguments ?? {});
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(out.data, null, 2) }],
            ...(out.isError ? { isError: true } : {}),
          },
        };
      }

      if (method === 'resources/list') {
        if (params !== undefined && (!isPlainObject(params) || (params.cursor !== undefined && typeof params.cursor !== 'string'))) {
          return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: expected object with optional string "cursor"' } };
        }
        return { jsonrpc: '2.0', id, result: { resources: RESOURCES } };
      }

      if (method === 'resources/read') {
        if (!isPlainObject(params) || typeof params.uri !== 'string') {
          return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: expected object with string "uri"' } };
        }
        const uri = params.uri;
        if (uri === 'edugraph://release/stats') {
          const eg = await getRelease();
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(eg.stats(), null, 2) }],
            },
          };
        }
        if (uri === 'edugraph://release/data-card') {
          const text = await readFile(path.join(root, 'DATA_CARD.md'), 'utf8');
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [{ uri, mimeType: 'text/markdown', text }],
            },
          };
        }
        return { jsonrpc: '2.0', id, error: { code: -32002, message: `Resource not found: ${uri}`, data: { uri } } };
      }

      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
    } catch (err) {
      return { jsonrpc: '2.0', id, error: { code: -32603, message: err?.message ?? 'Internal server error' } };
    }
  }

  async function handleMessage(msg) {
    if (Array.isArray(msg)) {
      if (negotiatedProtocol !== '2025-03-26') {
        return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request: JSON-RPC batching is only supported after negotiating MCP 2025-03-26' } };
      }
      if (msg.length === 0) {
        return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request: empty batch' } };
      }
      if (msg.length > MAX_BATCH_SIZE) {
        return { jsonrpc: '2.0', id: null, error: { code: -32600, message: `Invalid Request: batch exceeds maximum size (${MAX_BATCH_SIZE})` } };
      }
      const makeDeferredError = item => {
        if (!isPlainObject(item) || item.jsonrpc !== '2.0' || typeof item.method !== 'string' || !item.method) {
          const hasValidId = isValidRequestId(item);
          return { jsonrpc: '2.0', id: hasValidId ? item.id : null, error: { code: -32600, message: 'Invalid Request' } };
        }
        if (!Object.hasOwn(item, 'id')) return null;
        if (!isValidRequestId(item)) {
          return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request: id must be a string or safe integer' } };
        }
        return { jsonrpc: '2.0', id: item.id, error: { code: -32603, message: 'Batch response budget exceeded (4 MiB)' } };
      };
      // Precompute exact fallback byte cost per item so the final serialized batch array stays strictly <= MAX_RESPONSE_BYTES
      const fallbackEntries = msg.map(makeDeferredError);
      const fallbackSizes = fallbackEntries.map(e => (e ? Buffer.byteLength(JSON.stringify(e), 'utf8') + 1 : 0));
      const suffixReserve = new Array(msg.length + 1).fill(0);
      for (let idx = msg.length - 1; idx >= 0; idx--) {
        suffixReserve[idx] = suffixReserve[idx + 1] + fallbackSizes[idx];
      }
      if (2 + suffixReserve[0] > MAX_RESPONSE_BYTES) {
        return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request: batch minimum response overhead exceeds 4 MiB' } };
      }

      const results = [];
      let totalBytes = 2; // []
      let budgetExceeded = false;
      for (let idx = 0; idx < msg.length; idx++) {
        const item = msg[idx];
        if (budgetExceeded) {
          const errEntry = fallbackEntries[idx];
          if (errEntry !== null) results.push(errEntry);
          continue;
        }
        const r = await handleSingleMessage(item);
        if (r !== null) {
          const sep = results.length > 0 ? 1 : 0;
          const entryBytes = Buffer.byteLength(JSON.stringify(r), 'utf8') + sep;
          if (totalBytes + entryBytes + suffixReserve[idx + 1] > MAX_RESPONSE_BYTES) {
            budgetExceeded = true;
            const errEntry = {
              jsonrpc: '2.0',
              id: isPlainObject(r) && Object.hasOwn(r, 'id') ? r.id : null,
              error: { code: -32603, message: 'Batch response budget exceeded (4 MiB)' },
            };
            totalBytes += Buffer.byteLength(JSON.stringify(errEntry), 'utf8') + sep;
            results.push(errEntry);
          } else {
            totalBytes += entryBytes;
            results.push(r);
          }
        }
      }
      return results.length ? results : null;
    }
    const singleResp = await handleSingleMessage(msg);
    if (singleResp !== null && Buffer.byteLength(JSON.stringify(singleResp), 'utf8') > MAX_RESPONSE_BYTES) {
      const withId = {
        jsonrpc: '2.0',
        id: isPlainObject(singleResp) && Object.hasOwn(singleResp, 'id') ? singleResp.id : null,
        error: { code: -32603, message: 'Response exceeds maximum size (4 MiB)' },
      };
      if (Buffer.byteLength(JSON.stringify(withId), 'utf8') <= MAX_RESPONSE_BYTES) return withId;
      return { jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Response exceeds maximum size (4 MiB)' } };
    }
    return singleResp;
  }

  return { handleMessage, tools: TOOLS, resources: RESOURCES };
}

const MAX_PENDING_REQUESTS = 64;

async function runStdioServer() {
  const handler = createMcpHandler();
  const utf8Fatal = new TextDecoder('utf-8', { fatal: true });
  let buffer = Buffer.alloc(0);
  let discardingOversized = false;
  let pendingCount = 0;
  let paused = false;
  let stdoutClosed = false;
  let chain = Promise.resolve();

  const stopServer = (exitCode = 0) => {
    if (stdoutClosed) return;
    stdoutClosed = true;
    buffer = Buffer.alloc(0);
    process.stdin.pause();
    process.stdin.removeAllListeners('data');
    if (exitCode !== 0) process.exitCode = exitCode;
    process.stdin.destroy();
  };

  process.stdout.on('close', () => stopServer(0));
  process.stdout.on('error', err => {
    if (err?.code === 'EPIPE') {
      stopServer(0);
      return;
    }
    process.stderr.write(`[edugraph-mcp] stdout error: ${err?.message ?? err}\n`);
    stopServer(1);
  });
  process.once('SIGTERM', () => {
    stopServer(0);
    process.exit(143);
  });
  process.once('SIGINT', () => {
    stopServer(0);
    process.exit(130);
  });

  const writeResponse = async resp => {
    if (!resp || stdoutClosed || process.stdout.destroyed || process.stdout.writableEnded) return;
    let payload;
    try {
      payload = `${JSON.stringify(resp)}\n`;
    } catch (err) {
      const id = isPlainObject(resp) ? (resp.id ?? null) : null;
      payload = `${JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32603, message: `Serialization error: ${err?.message ?? 'unknown'}` } })}\n`;
    }
    if (!process.stdout.write(payload)) {
      if (stdoutClosed || process.stdout.destroyed || process.stdout.writableEnded) return;
      await new Promise(resolve => {
        const done = () => {
          process.stdout.off('drain', done);
          process.stdout.off('error', done);
          process.stdout.off('close', done);
          resolve();
        };
        process.stdout.once('drain', done);
        process.stdout.once('error', done);
        process.stdout.once('close', done);
      });
    }
  };

  const trackTask = (fn, weight = 1) => {
    pendingCount += weight;
    if (pendingCount >= MAX_PENDING_REQUESTS && !paused) {
      paused = true;
      process.stdin.pause();
    }
    chain = chain
      .then(async () => {
        if (stdoutClosed) return;
        await fn();
      })
      .catch(err => { process.stderr.write(`[edugraph-mcp] ${err?.message ?? err}\n`); })
      .finally(() => {
        pendingCount = Math.max(0, pendingCount - weight);
        if (stdoutClosed) return;
        drainBuffer();
        if (paused && pendingCount <= Math.floor(MAX_PENDING_REQUESTS / 2) && buffer.indexOf(0x0a) === -1) {
          paused = false;
          process.stdin.resume();
        }
      });
  };

  const enqueueError = (code, message) => {
    trackTask(() => writeResponse({ jsonrpc: '2.0', id: null, error: { code, message } }), 1);
  };

  const drainBuffer = () => {
    if (stdoutClosed) return;
    let newlineIdx;
    while (!stdoutClosed && pendingCount < MAX_PENDING_REQUESTS && (newlineIdx = buffer.indexOf(0x0a)) !== -1) {
      const rawLineBuf = buffer.subarray(0, newlineIdx);
      const rest = buffer.subarray(newlineIdx + 1);
      if (rawLineBuf.length > MAX_LINE_BYTES) {
        buffer = rest;
        enqueueError(-32600, 'Request exceeds maximum line size (1 MiB)');
        continue;
      }
      let rawLine;
      try {
        rawLine = utf8Fatal.decode(rawLineBuf);
      } catch {
        buffer = rest;
        enqueueError(-32700, 'Parse error: invalid UTF-8');
        continue;
      }
      const line = rawLine.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
      if (!line) {
        buffer = rest;
        continue;
      }
      let parsed;
      try {
        parsed = parseJsonLineStrict(line);
      } catch {
        buffer = rest;
        enqueueError(-32700, 'Parse error');
        continue;
      }
      if (Array.isArray(parsed) && parsed.length > MAX_BATCH_SIZE) {
        buffer = rest;
        enqueueError(-32600, `Invalid Request: batch exceeds maximum size (${MAX_BATCH_SIZE})`);
        continue;
      }
      const weight = Array.isArray(parsed) ? Math.max(1, parsed.length) : 1;
      if (pendingCount > 0 && pendingCount + weight > MAX_PENDING_REQUESTS) {
        if (!paused) {
          paused = true;
          process.stdin.pause();
        }
        break;
      }
      buffer = rest;
      trackTask(async () => writeResponse(await handler.handleMessage(parsed)), weight);
    }
    if (pendingCount >= MAX_PENDING_REQUESTS && !paused) {
      paused = true;
      process.stdin.pause();
    }
    if (!stdoutClosed && pendingCount < MAX_PENDING_REQUESTS && buffer.indexOf(0x0a) === -1 && buffer.length > MAX_LINE_BYTES) {
      buffer = Buffer.alloc(0);
      discardingOversized = true;
      enqueueError(-32600, 'Request exceeds maximum line size (1 MiB)');
    }
  };

  process.stdin.on('data', chunk => {
    if (stdoutClosed) return;
    let incoming = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
    if (discardingOversized) {
      const nl = incoming.indexOf(0x0a);
      if (nl === -1) return; // drop entire chunk without buffering
      discardingOversized = false;
      incoming = incoming.subarray(nl + 1);
      if (!incoming.length) return;
    }
    buffer = buffer.length ? Buffer.concat([buffer, incoming]) : incoming;
    drainBuffer();
  });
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
  runStdioServer();
}
