#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openRelease } from './edugraph.mjs';
import { SUBJECTS, STAGES } from '../web/model.mjs';
import {
  MBTI_TYPES,
  normalizeMbti,
  getMbtiProfile,
  buildStudentSystemPrompt,
} from '../web/student-engine.mjs';

const REPO_ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const SUPPORTED_PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const MBTI_CODES = MBTI_TYPES.map(t => t.code);

const TOOLS = [
  {
    name: 'edugraph_search',
    description: 'Search verified K-12 & university curriculum concepts and topics across 18 subjects and 4 stages. Use this first to resolve natural-language names to durable ConceptKey IDs.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keywords in Chinese or English (e.g. "分数", "一元一次方程", "attributive clause").' },
        subject: { type: 'string', description: 'Optional subject slug filter (e.g. "mathematics", "chinese", "english", "physics").' },
        stage: { type: 'string', enum: ['primary', 'junior', 'senior', 'university'], description: 'Optional education stage filter.' },
        kind: { type: 'string', enum: ['knowledge_point', 'topic'], description: 'Optional node kind filter.' },
        limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Maximum results to return (default 10).' },
      },
      required: ['query'],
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
    description: 'Retrieve verified teaching resources for a ConceptKey: explanations (keypoints), practice exercises, national curriculum standards, and multi-publisher textbook & independent catalog chapter alignments.',
    inputSchema: {
      type: 'object',
      properties: {
        concept_key: { type: 'string', description: 'Durable ConceptKey to inspect.' },
        max_exercises: { type: 'integer', minimum: 0, maximum: 50, description: 'Cap returned exercises (default 10).' },
        max_textbooks: { type: 'integer', minimum: 0, maximum: 50, description: 'Cap returned canonical textbooks and source catalogs each (default 20).' },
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
      },
      required: ['current_concept_key', 'question'],
    },
  },
];

const RESOURCES = [
  {
    uri: 'edugraph://release/stats',
    name: 'EduGraph Release Stats & Integrity Identity',
    description: 'Verified v0.33.0 dataset counts, review status breakdown, errata, and immutable archive SHA-256.',
    mimeType: 'application/json',
  },
  {
    uri: 'edugraph://release/data-card',
    name: 'EduGraph Data Card',
    description: 'Full dataset contract, provenance table, layout, and programmatic query guarantees.',
    mimeType: 'text/markdown',
  },
];

export function createMcpHandler(options = {}) {
  const opts = options ?? {};
  const root = path.resolve(opts.root ?? REPO_ROOT);
  let releasePromise = null;
  let serverVersion = '0.33.0';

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
    const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};
    const eg = await getRelease();

    if (name === 'edugraph_search') {
      const q = String(args.query ?? '').trim();
      if (!q) return { isError: true, data: { error: 'Parameter "query" must be a non-empty string.' } };
      const data = eg.search(q, {
        subject: args.subject,
        stage: args.stage,
        kind: args.kind,
        limit: Math.min(50, Math.max(1, Number(args.limit) || 10)),
      });
      return { isError: false, data };
    }

    if (name === 'edugraph_check_scope') {
      if (!args.current_concept_key) {
        return { isError: true, data: { error: 'Parameter "current_concept_key" is required.' } };
      }
      if (!args.question && !args.target_concept_key) {
        return { isError: true, data: { error: 'Provide either "question" or "target_concept_key".' } };
      }
      const data = await eg.checkScope({
        currentKey: args.current_concept_key,
        question: args.question,
        targetKey: args.target_concept_key,
        subjectBookmarks: args.subject_bookmarks,
        extraLearned: args.extra_learned_keys,
        restrictSubject: args.restrict_subject,
        splitCompound: args.split_compound,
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
        return { isError: false, data: raw };
      }
      const maxEx = args.max_exercises === 0 ? 0 : Math.min(50, Math.max(0, Number(args.max_exercises) || 10));
      const maxTb = args.max_textbooks === 0 ? 0 : Math.min(50, Math.max(0, Number(args.max_textbooks) || 20));
      const data = {
        ...raw,
        counts: {
          keypoints: raw.keypoints.length,
          exercises: raw.exercises.length,
          standards: raw.standards.length,
          textbooks: raw.textbooks.length,
          source_catalogs: raw.source_catalogs.length,
        },
        exercises: raw.exercises.slice(0, maxEx),
        textbooks: raw.textbooks.slice(0, maxTb),
        source_catalogs: raw.source_catalogs.slice(0, maxTb),
      };
      return { isError: false, data };
    }

    if (name === 'edugraph_simulate_student') {
      if (!args.current_concept_key || !args.question) {
        return { isError: true, data: { error: 'Parameters "current_concept_key" and "question" are required.' } };
      }
      const scope = await eg.checkScope({
        currentKey: args.current_concept_key,
        question: args.question,
        subjectBookmarks: args.subject_bookmarks,
        extraLearned: args.extra_learned_keys,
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

    return { isError: true, data: { error: `Unknown tool: ${name}` } };
  }

  async function handleMessage(msg) {
    if (!msg || typeof msg !== 'object') {
      return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
    }
    const { id, method, params } = msg;
    const isNotification = id === undefined || id === null;

    try {
      if (method === 'initialize') {
        const clientProto = typeof params?.protocolVersion === 'string' ? params.protocolVersion : '';
        const negotiated = SUPPORTED_PROTOCOLS.includes(clientProto) ? clientProto : '2024-11-05';
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: negotiated,
            capabilities: { tools: {}, resources: {} },
            serverInfo: { name: 'edugraph', version: serverVersion },
            instructions: 'EduGraph is a verified K-12 & university curriculum knowledge graph (18 subjects, 9,242 concepts, 6,674 prerequisites, 1,161 textbooks). Use edugraph_search to resolve ConceptKeys, edugraph_check_scope to enforce out-of-scope tutoring boundaries, edugraph_learning_path and edugraph_diagnose_gaps for remediation planning, edugraph_resources for explanations/exercises/textbooks, and edugraph_simulate_student to red-team tutor prompts.',
          },
        };
      }

      if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
        return null;
      }

      if (method === 'ping') {
        return isNotification ? null : { jsonrpc: '2.0', id, result: {} };
      }

      if (method === 'tools/list') {
        return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
      }

      if (method === 'tools/call') {
        const toolName = String(params?.name ?? '');
        if (!TOOLS.some(t => t.name === toolName)) {
          return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown tool: ${toolName}` } };
        }
        const out = await callTool(toolName, params?.arguments);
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
        return { jsonrpc: '2.0', id, result: { resources: RESOURCES } };
      }

      if (method === 'resources/read') {
        const uri = String(params?.uri ?? '');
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
        return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown resource URI: ${uri}` } };
      }

      if (isNotification) return null;
      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
    } catch (err) {
      if (isNotification) return null;
      return { jsonrpc: '2.0', id, error: { code: -32603, message: err?.message ?? 'Internal server error' } };
    }
  }

  return { handleMessage, tools: TOOLS, resources: RESOURCES };
}

async function runStdioServer() {
  const handler = createMcpHandler();
  let buffer = '';
  let chain = Promise.resolve();

  const writeResponse = resp => {
    if (resp) process.stdout.write(`${JSON.stringify(resp)}\n`);
  };

  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => {
    buffer += chunk;
    let newlineIdx;
    while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newlineIdx).trim();
      buffer = buffer.slice(newlineIdx + 1);
      if (!line) continue;
      let parsed;
      try {
        parsed = JSON.parse(line);
      } catch {
        writeResponse({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
        continue;
      }
      chain = chain
        .then(() => handler.handleMessage(parsed))
        .then(writeResponse)
        .catch(err => {
          process.stderr.write(`[edugraph-mcp] ${err?.message ?? err}\n`);
        });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runStdioServer();
}
