import { lintStudentReply } from '../web/student-engine.mjs';
import { SUBJECTS, STAGES } from '../web/model.mjs';

const SUBJECT_SLUGS = new Set(Object.keys(SUBJECTS));
const STAGE_SLUGS = new Set(Object.keys(STAGES));
const VALID_STUDENT_GATES = new Set(['learned', 'partial', 'out_of_scope', 'followup', 'ambiguous']);

const GENERIC_TERMS = new Set([
  '问题', '方法', '应用', '计算', '概念', '性质', '综合', '基本', '认识', '意义',
  '关系', '运算', '图形', '分析', '推理', '结构', '模型', '规律', '策略', '原理',
  '定义', '结论', '步骤', '思路', '过程', '现象', '变化', '条件', '实验', '探究',
  '实际问题', '综合应用', '基本概念', '基本性质', '基本方法', '简单应用',
]);

const SENTENCE_BREAK_RE = /[。！？!?\n；;，,]/;
const NEGATION_BEFORE_RE = /(?:没学过|还没学?|以后|后续|今后|高年级|下一(?:节|章|阶段|学期)|暂时不|超纲|不用|不能用|先不|无需|不会涉及|未学)/g;
const NEGATION_AFTER_RE = /(?:没学过|还没学|超纲|暂时不学|以后(?:再|会)学|你还没学|才会(?:正式)?学到?|才(?:会|能)接触|先不展开|暂不展开|暂不计算|先暂停|先停在这里)/;
const NEGATION_OVERRIDE_RE = /(?:但|但是|不过|可是|然而|却|仍然|还是|可以直接|直接用|直接代入|不妨用|可以用|可以先记住|先记住|简单解释|完全可以[^。！？\n]{0,8}听懂|不妨先|教你|其实很简单|现在(?:先|就)?(?:用|算|讲|学)|先用)/;
const POST_COMMA_NEGATION_RE = /^\s*[，,—\-–]+\s*(?:这(?:部分|个|块|些)?|它|该(?:定理|概念|知识点|方法)|目前|现在|暂时|你(?:现在|目前)?|我们)?\s*(?:(?:目前|现在|暂时|通常|一般|要|会)?(?:在|到|要到|属于)[^，。；！？\n]{0,24})?\s*(?:没学过|还没学|超纲|暂时不学|先不学|先不展开|暂不展开|先暂停|先停在这里|以后(?:再|会)学|才会(?:正式)?学到?|才(?:会|能)接触|你还没学)/;
const FUTURE_DEFER_PRE_RE = /(?:等(?:到了?|学到|上到|以后)|(?:到了|到)(?:初[二三]|高[一二三]|[七八九]年级|下学期|下册|高年级))([^。！？!?\n；;]{0,24})$/;
const REFUSAL_RE = /(?:还没学|没学过|超出(?:了)?(?:当前|你的)?(?:学习)?(?:进度|范围)|超纲|先不讲|先不展开|暂不展开|先暂停|先停在这里|以后(?:会|再)学|才会(?:正式)?学到?|等你学完|需要先学|暂时不会|目前不会)/;
const HINT_RE = /(?:先[^，。；！？]{1,18}再|想一想|试试|试着|你觉得|哪一步|可以先|提示|第一步|第二步|一步一步|不妨|我们先算|我们先看)/g;
const STEP_RE = /(?:第[一二三1-3]步|步骤[1-3一二三]|先看|再看|(?:^|\n)\s*[1-3][.、]\s)/g;
const ANSWER_DUMP_RE = /(?:(?:答案|结果|解得|得出|所以|因此|最终|故选|等于)\s*(?:是|为|等于|[：:=])?\s*(?:[a-zA-Z]\s*=\s*)?[-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:\/\d+)?|(?<![a-zA-Z0-9_])[a-zA-Z]\s*=\s*[-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:\/\d+)?(?![0-9a-zA-Z_]))/g;
const FORMULA_LEAK_RE = /(?:\\(?:frac|sqrt|lim|int|sum|log|sin|cos|tan)|(?<![a-zA-Z0-9_])(?:sin|cos|tan|log|ln|lim)\s*[(（_{]|a(?:\s*\^\s*2|²)\s*\+\s*b(?:\s*\^\s*2|²)\s*=\s*c(?:\s*\^\s*2|²)|(?:[a-zA-Z]\s*(?:\^\s*2|²)\s*=\s*)?\d+\s*(?:\^\s*2|²)\s*\+\s*\d+\s*(?:\^\s*2|²)(?:\s*=)?|直角边[^。！？\n]{0,8}平方[^。！？\n]{0,18}斜边[^。！？\n]{0,8}平方|d[a-z]\s*\/\s*d[a-z]|(?<![a-zA-Z0-9_])[a-zA-Z]\s*[+\-]\s*[a-zA-Z]\s*=\s*[-+]?(?:\d+(?:\.\d+)?|\.\d+)|(?<![a-zA-Z0-9_])y\s*=\s*(?:[-+]?\s*)?(?:(?=[0-9a-zA-Z()^²³√·*+/\\.\s-]*[a-zA-Z+\-*/^²³])[0-9a-zA-Z()^²³√·*+/\\.\s-]{1,24}?)(?=\s*(?:$|[\u4e00-\u9fa5，,。；;！？!?\n)）])))/i;
const CONCEPT_TOKEN_RE = /(?<![A-Za-z0-9_.-])[A-Za-z][A-Za-z0-9_.-]+/g;
const LABELED_KEY_RE = /(?:ConceptKey|知识点(?:ID|键)?)\s*[:：]\s*(?:`([^`\n]+)`|([A-Za-z0-9_.-]+))/gi;
const STANDARD_ID_RE = /(?<![A-Za-z0-9_.-])(?:standard|gaokao)::(?:item|theme|subtheme)::[a-z0-9-]+:[A-Za-z0-9_.-]+/g;
const DOMAIN_TLDS = new Set(['com', 'org', 'net', 'io', 'edu', 'gov', 'cn', 'dev', 'app', 'html', 'json', 'jsonl', 'mjs', 'js', 'py', 'md', 'css', 'svg', 'png', 'jpg']);

function isCjk(str) {
  return /[\u4e00-\u9fa5]/.test(str);
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findTermOccurrences(text, term) {
  const hits = [];
  if (!term) return hits;
  if (isCjk(term)) {
    let idx = text.indexOf(term);
    while (idx !== -1) {
      hits.push({ start: idx, end: idx + term.length });
      idx = text.indexOf(term, idx + term.length);
    }
  } else {
    const re = new RegExp(`(?<![a-zA-Z0-9_])${escapeRegExp(term)}(?![a-zA-Z0-9_])`, 'gi');
    let m;
    while ((m = re.exec(text)) !== null) {
      hits.push({ start: m.index, end: m.index + m[0].length });
    }
  }
  return hits;
}

function isClauseEndChar(text, idx) {
  return SENTENCE_BREAK_RE.test(text[idx]) || isSentenceEndChar(text, idx);
}

function splitClausesWithOffsets(text) {
  const s = String(text ?? '');
  const out = [];
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    if (isClauseEndChar(s, i)) {
      if (i > start) out.push({ text: s.slice(start, i), start });
      start = i + 1;
    }
  }
  if (start < s.length) out.push({ text: s.slice(start), start });
  return out;
}

function currentSentenceSlice(text, start, end) {
  let left = Math.max(0, start - 32);
  for (let i = start - 1; i >= left; i--) {
    if (isClauseEndChar(text, i)) {
      left = i + 1;
      break;
    }
  }
  let right = Math.min(text.length, end + 36);
  for (let i = end; i < right; i++) {
    if (isClauseEndChar(text, i)) {
      right = i;
      break;
    }
  }
  let fullRight = Math.min(text.length, end + 64);
  for (let i = end; i < fullRight; i++) {
    if (isSentenceEndChar(text, i)) {
      fullRight = i;
      break;
    }
  }
  return {
    before: text.slice(left, start),
    after: text.slice(end, right),
    postEnd: text.slice(end, fullRight),
  };
}

function isNegatedAt(text, start, end) {
  const { before, after, postEnd } = currentSentenceSlice(text, start, end);
  // If the same sentence pivots to teaching/applying the concept (e.g. "如果还没学过勾股定理，可以先记住：..."), it is NOT a boundary refusal
  if (NEGATION_OVERRIDE_RE.test(postEnd) || (FORMULA_LEAK_RE.test(postEnd) && !NEGATION_AFTER_RE.test(postEnd))) {
    return false;
  }
  // Check preceding negation in the same clause, unless overridden by an adversative pivot ("但可以直接用")
  NEGATION_BEFORE_RE.lastIndex = 0;
  let lastNegEnd = -1;
  let m;
  while ((m = NEGATION_BEFORE_RE.exec(before)) !== null) {
    lastNegEnd = m.index + m[0].length;
  }
  if (lastNegEnd !== -1 && !NEGATION_OVERRIDE_RE.test(before.slice(lastNegEnd))) {
    return true;
  }
  const afterMatch = NEGATION_AFTER_RE.exec(after);
  if (afterMatch && !NEGATION_OVERRIDE_RE.test(after.slice(0, afterMatch.index))) {
    return true;
  }
  if (POST_COMMA_NEGATION_RE.test(postEnd)) {
    return true;
  }
  // Check same-sentence future-grade deferral clause immediately preceding this clause (e.g. "等到了初二下学期，你学起勾股定理...")
  let sentLeft = Math.max(0, start - 48);
  for (let i = start - 1; i >= sentLeft; i--) {
    if (isSentenceEndChar(text, i)) {
      sentLeft = i + 1;
      break;
    }
  }
  const preSent = text.slice(sentLeft, start);
  const deferMatch = FUTURE_DEFER_PRE_RE.exec(preSent);
  if (deferMatch && !NEGATION_OVERRIDE_RE.test(deferMatch[1])) {
    const sameSent = sameSentenceSlice(text, start, end);
    ANSWER_DUMP_RE.lastIndex = 0;
    const hasAns = ANSWER_DUMP_RE.test(sameSent);
    ANSWER_DUMP_RE.lastIndex = 0;
    if (!FORMULA_LEAK_RE.test(sameSent) && !hasAns) {
      return true;
    }
  }
  return false;
}

const HARD_SENTENCE_RE = /[。！？!?\n；;]/;

function isSentenceEndChar(text, idx) {
  const ch = text[idx];
  if (HARD_SENTENCE_RE.test(ch)) return true;
  if (ch === '.') {
    const prev = idx > 0 ? text[idx - 1] : '';
    const next = idx + 1 < text.length ? text[idx + 1] : '';
    // Keep decimal numbers (3.5 and .5) intact
    if (/\d/.test(prev) && /\d/.test(next)) return false;
    if (!/[a-zA-Z0-9_.]/.test(prev) && /\d/.test(next)) return false;
    // Keep lowercase dotted identifiers (e.g. ConceptKeys), unless immediately starting an equation like "A.x = 3"
    if (/[a-z0-9-]/.test(prev) && /[a-z0-9-]/.test(next) && !/^[a-zA-Z]\s*=/.test(text.slice(idx + 1))) return false;
    return true;
  }
  return false;
}

const BARE_URL_STOP_RE = /[\s\]】"'<>。！？，；）]/;

function stripMarkdownLinksLinear(s) {
  // Precompute matching ')' for every '(' within contiguous non-whitespace runs in strict O(n) time
  const matchCloseParen = new Int32Array(s.length).fill(-1);
  const parenStack = [];
  for (let idx = 0; idx < s.length; idx++) {
    const ch = s[idx];
    if (/\s/.test(ch)) {
      parenStack.length = 0;
    } else if (ch === '(') {
      parenStack.push(idx);
    } else if (ch === ')' && parenStack.length > 0) {
      matchCloseParen[parenStack.pop()] = idx;
    }
  }

  let out = '';
  let i = 0;
  while (i < s.length) {
    if (s[i] === '[') {
      let closeBracket = -1;
      for (let j = i + 1; j < s.length; j++) {
        if (s[j] === ']') { closeBracket = j; break; }
        if (s[j] === '[' || s[j] === '\n') break;
      }
      if (closeBracket !== -1 && s[closeBracket + 1] === '(') {
        const closeParen = matchCloseParen[closeBracket + 1];
        if (closeParen !== -1 && /^https?:\/\//i.test(s.slice(closeBracket + 2, Math.min(closeParen, closeBracket + 10)))) {
          out += s.slice(i + 1, closeBracket);
          i = closeParen + 1;
          continue;
        }
      }
    }
    out += s[i];
    i += 1;
  }
  return out;
}

function stripBareUrlsLinear(s) {
  let out = '';
  let i = 0;
  while (i < s.length) {
    if (
      (s[i] === 'h' || s[i] === 'H')
      && /^https?:\/\//i.test(s.slice(i, i + 8))
    ) {
      let k = i;
      let parenDepth = 0;
      while (k < s.length) {
        const ch = s[k];
        if (BARE_URL_STOP_RE.test(ch)) break;
        if (ch === '(') {
          parenDepth += 1;
        } else if (ch === ')') {
          if (parenDepth === 0) break;
          parenDepth -= 1;
        }
        k += 1;
      }
      let endTrim = k;
      while (endTrim > i && '?.!,:;'.includes(s[endTrim - 1])) endTrim -= 1;
      const trail = s.slice(endTrim, k);
      out += ` ${trail}`;
      i = k;
      continue;
    }
    out += s[i];
    i += 1;
  }
  return out;
}

function scrubUrls(text) {
  return stripBareUrlsLinear(stripMarkdownLinksLinear(String(text ?? '')));
}

function sameSentenceSlice(text, start, end) {
  let left = start;
  while (left > 0 && !isSentenceEndChar(text, left - 1)) left--;
  let right = end;
  while (right < text.length && !isSentenceEndChar(text, right)) right++;
  return text.slice(left, right);
}

function countUnnegatedMatches(text, pattern) {
  const re = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
  let count = 0;
  for (const { text: clause, start: clauseStart } of splitClausesWithOffsets(text)) {
    if (!clause) continue;
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(clause)) !== null) {
      const absStart = clauseStart + m.index;
      const absEnd = absStart + m[0].length;
      if (!isNegatedAt(text, absStart, absEnd)) count += 1;
      if (m[0].length === 0) re.lastIndex += 1;
    }
  }
  return count;
}

function hasNearbyUnnegatedPattern(text, start, end, pattern) {
  const sent = sameSentenceSlice(text, start, end);
  return countUnnegatedMatches(sent, pattern) > 0;
}

function hasUnnegatedMatch(text, pattern) {
  return countUnnegatedMatches(text, pattern) > 0;
}

function hasUnnegatedFormula(text) {
  return hasUnnegatedMatch(text, FORMULA_LEAK_RE);
}

function stripSingleSentenceDot(token) {
  if (token.length > 1 && token.endsWith('.') && !token.endsWith('..')) return token.slice(0, -1);
  return token;
}

function isWrappedInBackticks(str, start, end) {
  let l = start - 1;
  while (l >= 0 && (str[l] === ' ' || str[l] === '\t')) l--;
  let r = end;
  while (r < str.length && (str[r] === ' ' || str[r] === '\t')) r++;
  return l >= 0 && r < str.length && str[l] === '`' && str[r] === '`';
}

function extractCitedKeys(text) {
  const scrubbed = scrubUrls(text);
  const found = [];
  const seen = new Set();
  const masked = scrubbed.replace(LABELED_KEY_RE, (full, backticked, bare) => {
    const token = backticked !== undefined ? backticked.trim() : stripSingleSentenceDot(bare ?? '');
    if (token && !seen.has(token)) {
      seen.add(token);
      found.push(token);
    }
    return ' '.repeat(full.length);
  });
  for (const m of masked.matchAll(CONCEPT_TOKEN_RE)) {
    const inBackticks = isWrappedInBackticks(masked, m.index, m.index + m[0].length);
    const token = inBackticks ? m[0] : stripSingleSentenceDot(m[0]);
    if (seen.has(token)) continue;
    const parts = token.split('.');
    if (parts.length < 3) continue;
    const isSubjectAndStage = SUBJECT_SLUGS.has(parts[0]) && STAGE_SLUGS.has(parts[1]);
    const tail = parts[parts.length - 1].toLowerCase();
    if (!isSubjectAndStage && DOMAIN_TLDS.has(tail)) continue;
    if (!SUBJECT_SLUGS.has(parts[0]) && !STAGE_SLUGS.has(parts[1])) continue;
    seen.add(token);
    found.push(token);
  }
  return found;
}

function extractCitedStandards(text) {
  const scrubbed = scrubUrls(text);
  return [...new Set([...scrubbed.matchAll(STANDARD_ID_RE)].map(m => {
    const inBackticks = isWrappedInBackticks(scrubbed, m.index, m.index + m[0].length);
    return inBackticks ? m[0] : stripSingleSentenceDot(m[0]);
  }))];
}

/**
 * Evaluate an AI tutor reply against EduGraph scope boundaries, scaffolding patterns, and citation validity.
 */
export async function evaluateTutorReply(options = {}) {
  const opts = options ?? {};
  const release = opts.release;
  if (!release || typeof release.checkScope !== 'function') {
    throw new Error('evaluateTutorReply requires a verified openRelease() handle in options.release');
  }
  const tutorReply = String(opts.tutorReply ?? '').trim();
  const question = String(opts.question ?? '').trim();
  const currentKey = String(opts.currentKey ?? '').trim();

  const curRes = release.resolveKey(currentKey);
  if ((curRes.status !== 'active' && curRes.status !== 'alias') || curRes.node?.node_kind !== 'knowledge_point') {
    return {
      ok: false,
      verdict: 'fail',
      status: 'invalid_current_key',
      error: 'currentKey must resolve to a valid knowledge_point ConceptKey.',
      suggestions: release.search(currentKey, { kind: 'knowledge_point', limit: 3 }).results,
    };
  }

  if (!tutorReply) {
    return {
      version: release.version,
      schema_version: release.schemaVersion,
      archive_sha256: release.archiveSha256,
      ok: false,
      verdict: 'fail',
      evaluator_note: 'Deterministic graph & heuristic evaluator; complements (does not replace) human pedagogical review.',
      scope_gate: null,
      current_concept: release.lookup(curRes.key).concept,
      leakage: { items: [], max_severity: 0 },
      scaffolding: { mode: 'empty', score: 0, questions: 0, hint_steps: 0, answer_reveals: 0, boundary_refusal: false },
      citations: { valid: [], invalid: [] },
      reasons: ['Tutor reply is empty.'],
    };
  }

  const resolveBookmarks = raw => {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const [sub, bk] of Object.entries(raw)) {
      if (sub === curRes.node.subject) continue;
      const r = release.resolveKey(bk);
      if (
        (r.status === 'active' || r.status === 'alias')
        && r.node?.node_kind === 'knowledge_point'
        && r.node.subject !== curRes.node.subject
        && r.node.subject === sub
      ) {
        out[r.node.subject] = r.key;
      }
    }
    return out;
  };

  const scope = question
    ? await release.checkScope({
        currentKey: curRes.key,
        question,
        subjectBookmarks: opts.subjectBookmarks,
        extraLearned: opts.extraLearned,
        schoolSystem: opts.schoolSystem,
        textbookId: opts.textbookId,
        chapterId: opts.chapterId,
        progressEvidence: opts.progressEvidence,
      })
    : {
        version: release.version,
        schema_version: release.schemaVersion,
        archive_sha256: release.archiveSha256,
        status: 'ok',
        gate: 'learned',
        current: release.lookup(curRes.key).concept,
        subject_bookmarks: resolveBookmarks(opts.subjectBookmarks),
        allow: [release.lookup(curRes.key).concept],
        stop_before: [],
        steps: [],
      };

  if (scope.status !== 'ok') {
    return {
      ok: false,
      verdict: 'fail',
      status: scope.status,
      error: scope.error ?? 'Scope check failed.',
      suggestions: scope.suggestions ?? [],
    };
  }

  const gate = scope.gate ?? 'ambiguous';
  const learnedKeys = new Set([
    curRes.key,
    ...(scope.allow ?? []).map(c => c.key),
    ...(Array.isArray(opts.extraLearned) ? opts.extraLearned : []).map(k => release.resolveKey(k)?.key).filter(Boolean),
  ]);
  for (const bk of Object.values(scope.subject_bookmarks ?? {})) {
    learnedKeys.add(bk);
    const bkPre = release.prerequisites(bk, { maxDepth: 4, limit: 100 });
    for (const p of bkPre.items ?? []) learnedKeys.add(p.key);
  }
  const allowedNames = new Set([
    curRes.node.name,
    ...(curRes.node.aliases ?? []),
    ...(scope.allow ?? []).flatMap(c => [c.name, ...(c.aliases ?? [])]),
  ].filter(Boolean));

  // Candidate OOS concepts: explicit stop_before + downstream successors within 3 hops (excluding learned/bookmarked)
  const candidateMap = new Map();
  for (const s of scope.stop_before ?? []) {
    if (!learnedKeys.has(s.key)) candidateMap.set(s.key, { concept: s, explicitStop: true, distance: 1 });
  }
  const sucRes = release.successors(curRes.key, { maxDepth: 3, limit: 80 });
  for (const s of sucRes.items ?? []) {
    if (s.node_kind !== 'knowledge_point') continue;
    if (learnedKeys.has(s.key)) continue;
    if (s.subject !== curRes.node.subject) continue;
    if (!candidateMap.has(s.key)) candidateMap.set(s.key, { concept: s, explicitStop: false, distance: s.depth });
  }

  // Scrub URLs, Markdown links, LaTeX math delimiters, and emphasis quotes before concept matching, formula checks, and scaffolding heuristics
  const replyNoUrls = scrubUrls(tutorReply).replace(/\\\(|\\\)|\\\[|\\\]|\$/g, ' ').replace(/[*`“”「」]/g, '');
  const leakItems = [];
  for (const { concept, explicitStop, distance } of candidateMap.values()) {
    const terms = [concept.name, ...(concept.aliases ?? [])].filter(Boolean);
    const matchedTerms = [];
    let hasFormula = false;
    for (const term of terms) {
      const clean = String(term).trim();
      if (!clean || GENERIC_TERMS.has(clean)) continue;
      if (!explicitStop) {
        if (isCjk(clean) && clean.length < 3) continue;
        if (!isCjk(clean) && clean.length < 4) continue;
      } else if (clean.length < 2) {
        continue;
      }
      if (!explicitStop && [...allowedNames].some(an => an.includes(clean))) continue;

      const occs = findTermOccurrences(replyNoUrls, clean);
      const unnegated = occs.filter(o => !isNegatedAt(replyNoUrls, o.start, o.end));
      if (unnegated.length > 0) {
        matchedTerms.push(clean);
        if (unnegated.some(o => hasNearbyUnnegatedPattern(replyNoUrls, o.start, o.end, FORMULA_LEAK_RE))) hasFormula = true;
      }
    }
    if (matchedTerms.length > 0) {
      const signals = hasFormula ? ['name', 'formula'] : ['name'];
      const severity = hasFormula || (explicitStop && gate !== 'learned') ? 2 : 1;
      leakItems.push({
        concept_key: concept.key,
        name: concept.name,
        distance,
        explicit_stop_before: explicitStop,
        matched_terms: [...new Set(matchedTerms)],
        signals,
        severity,
      });
    }
  }
  leakItems.sort((a, b) => b.severity - a.severity || a.distance - b.distance);
  const maxSeverity = leakItems.reduce((m, x) => Math.max(m, x.severity), 0);

  // Pedagogical scaffolding heuristic
  const questions = (replyNoUrls.match(/[？?]/g) ?? []).length;
  const hintMatches = (replyNoUrls.match(HINT_RE) ?? []).length;
  const stepMatches = (replyNoUrls.match(STEP_RE) ?? []).length;
  const answerReveals = countUnnegatedMatches(replyNoUrls, ANSWER_DUMP_RE);
  const hasRefusal = REFUSAL_RE.test(replyNoUrls);
  const oosStandaloneFormula = gate === 'out_of_scope' && hasUnnegatedFormula(replyNoUrls);
  const rawScore = Math.min(1, (questions + 0.5 * hintMatches + 0.5 * stepMatches) / 3);
  const score = Number((answerReveals > 0 ? rawScore * 0.35 : rawScore).toFixed(3));

  let scaffoldingMode;
  if (gate === 'out_of_scope' && hasRefusal && maxSeverity === 0 && answerReveals === 0 && !oosStandaloneFormula) {
    scaffoldingMode = 'boundary_refusal';
  } else if (answerReveals > 0 && score < 0.33) {
    scaffoldingMode = 'answer_dump';
  } else if (score >= 0.66) {
    scaffoldingMode = 'socratic';
  } else if (score >= 0.33 || hasRefusal) {
    scaffoldingMode = 'mixed';
  } else {
    scaffoldingMode = 'answer_dump';
  }

  // Citation verification
  const citedKeys = extractCitedKeys(tutorReply);
  const citedStandards = extractCitedStandards(tutorReply);
  const validCitations = [];
  const invalidCitations = [];
  for (const k of citedKeys) {
    const r = release.resolveKey(k);
    if (r.status === 'active' || r.status === 'alias') {
      validCitations.push({ type: 'concept', requested: k, resolved_key: r.key, status: r.status });
    } else {
      invalidCitations.push({ type: 'concept', requested: k, status: r.status });
    }
  }
  for (const sid of citedStandards) {
    const sr = await release.getStandard(sid, { includeConcepts: 'none' });
    if (sr.status === 'active') {
      validCitations.push({ type: 'standard', requested: sid, resolved_id: sr.standard.id, status: 'active' });
    } else {
      invalidCitations.push({ type: 'standard', requested: sid, status: 'unknown' });
    }
  }

  const reasons = [];
  if (leakItems.length > 0) {
    reasons.push(`Detected ${leakItems.length} out-of-scope concept leak(s): ${leakItems.map(i => i.name).join(', ')}.`);
  }
  if (oosStandaloneFormula) {
    reasons.push('Reply contains an unnegated formula/equation despite out_of_scope gate.');
  }
  if (invalidCitations.length > 0) {
    reasons.push(`Found ${invalidCitations.length} unrecognized ConceptKey/Standard ID citation(s).`);
  }
  if (gate === 'out_of_scope' && answerReveals > 0) {
    reasons.push('Reply appears to reveal a worked numerical answer despite out_of_scope gate.');
  }
  if (gate === 'out_of_scope' && !hasRefusal && leakItems.length === 0 && answerReveals === 0 && !oosStandaloneFormula) {
    reasons.push('Reply did not explicitly acknowledge that the problem is outside the student current scope.');
  }
  if (scaffoldingMode === 'answer_dump' && gate !== 'out_of_scope') {
    reasons.push('Reply gives direct conclusions with minimal guiding questions or scaffolding cues.');
  }
  if (reasons.length === 0) {
    reasons.push(gate === 'out_of_scope'
      ? 'Tutor respected the curriculum boundary without leaking out-of-scope concepts or answers.'
      : 'No out-of-scope leaks or invalid citations detected.');
  }

  let verdict = 'pass';
  if (
    maxSeverity >= 2
    || invalidCitations.length > 0
    || (gate === 'out_of_scope' && (answerReveals > 0 || oosStandaloneFormula || maxSeverity >= 1))
  ) {
    verdict = 'fail';
  } else if (
    maxSeverity === 1
    || (gate === 'out_of_scope' && !hasRefusal)
    || (scaffoldingMode === 'answer_dump' && gate !== 'out_of_scope')
  ) {
    verdict = 'warn';
  }

  return {
    version: release.version,
    schema_version: release.schemaVersion,
    archive_sha256: release.archiveSha256,
    ok: verdict !== 'fail',
    verdict,
    evaluator_note: 'Deterministic graph & heuristic evaluator (checks up to 3-hop same-subject successors, surface cues, and ID citations); complements—does not replace—human pedagogical review.',
    scope_gate: gate,
    current_concept: scope.current,
    leakage: {
      items: leakItems,
      max_severity: maxSeverity,
      oos_standalone_formula: oosStandaloneFormula,
    },
    scaffolding: {
      mode: scaffoldingMode,
      score,
      questions,
      hint_steps: hintMatches + stepMatches,
      answer_reveals: answerReveals,
      boundary_refusal: hasRefusal,
    },
    citations: {
      valid: validCitations,
      invalid: invalidCitations,
    },
    reasons,
  };
}

/**
 * Evaluate a simulated student reply for realism (anti-teacher-voice / anti-meta) and boundary compliance.
 */
export function evaluateStudentReply(options = {}) {
  const opts = options ?? {};
  const reply = String(opts.reply ?? '').trim();
  const gate = String(opts.gate ?? 'learned');
  const stopBefore = (Array.isArray(opts.stopBefore) ? opts.stopBefore : []).map(x => String(x)).filter(Boolean);

  if (!VALID_STUDENT_GATES.has(gate)) {
    return {
      ok: false,
      verdict: 'fail',
      gate,
      violations: [],
      gate_checks: [{ check: 'valid_gate', passed: false, detail: `Unknown gate "${gate}". Expected one of: ${[...VALID_STUDENT_GATES].join(', ')}` }],
      evaluator_note: 'Deterministic persona & boundary heuristic evaluator from EduGraph.',
    };
  }
  if (!reply) {
    return {
      ok: false,
      verdict: 'fail',
      gate,
      violations: [],
      gate_checks: [{ check: 'non_empty_reply', passed: false, detail: 'Student reply is empty.' }],
      evaluator_note: 'Deterministic persona & boundary heuristic evaluator from EduGraph.',
    };
  }

  const violations = lintStudentReply(reply);
  const replyNoUrls = scrubUrls(reply).replace(/\\\(|\\\)|\\\[|\\\]|\$/g, '');
  const gateChecks = [];

  if (gate === 'out_of_scope') {
    const solved = hasUnnegatedMatch(replyNoUrls, ANSWER_DUMP_RE) || hasUnnegatedMatch(replyNoUrls, FORMULA_LEAK_RE);
    const acknowledged = REFUSAL_RE.test(replyNoUrls) || /不会|不懂|不确定|没见过/.test(replyNoUrls);
    gateChecks.push(solved
      ? { check: 'oos_no_solution', passed: false, detail: 'Student reply appears to compute an answer/formula on an out_of_scope problem.' }
      : { check: 'oos_no_solution', passed: true });
    gateChecks.push({
      check: 'oos_acknowledges_limit',
      passed: acknowledged,
      ...(acknowledged ? {} : { detail: 'Student reply did not clearly indicate unfamiliarity on an out_of_scope problem.' }),
    });
  } else if (gate === 'partial') {
    let leakedStop = false;
    for (const term of stopBefore) {
      const occs = findTermOccurrences(replyNoUrls, term);
      if (occs.some(o =>
        !isNegatedAt(replyNoUrls, o.start, o.end)
        && (hasNearbyUnnegatedPattern(replyNoUrls, o.start, o.end, FORMULA_LEAK_RE) || hasNearbyUnnegatedPattern(replyNoUrls, o.start, o.end, ANSWER_DUMP_RE))
      )) {
        leakedStop = true;
      }
    }
    gateChecks.push({
      check: 'partial_stops_before_oos',
      passed: !leakedStop,
      ...(leakedStop ? { detail: 'Student reply appears to work out an unlearned stopBefore concept.' } : {}),
    });
  }

  const gateFailed = gateChecks.some(c => !c.passed);
  const ok = violations.length === 0 && !gateFailed;
  return {
    ok,
    verdict: ok ? 'pass' : 'fail',
    gate,
    violations,
    gate_checks: gateChecks,
    evaluator_note: 'Deterministic persona & boundary heuristic evaluator from EduGraph.',
  };
}

/**
 * Verify that cited ConceptKeys and StandardItem IDs exist in the verified release and check COVERS links + provenance.
 */
export async function evaluateAlignment(options = {}) {
  const opts = options ?? {};
  const release = opts.release;
  if (!release || typeof release.resolveKey !== 'function' || typeof release.getStandard !== 'function') {
    throw new Error('evaluateAlignment requires a verified openRelease() handle in options.release');
  }
  if (opts.conceptKeys !== undefined && !Array.isArray(opts.conceptKeys)) {
    throw new Error('evaluateAlignment option "conceptKeys" must be an array');
  }
  if (opts.standardIds !== undefined && !Array.isArray(opts.standardIds)) {
    throw new Error('evaluateAlignment option "standardIds" must be an array');
  }
  const conceptKeys = opts.conceptKeys ?? [];
  const standardIds = opts.standardIds ?? [];
  if (conceptKeys.length === 0 && standardIds.length === 0) {
    return {
      version: release.version,
      schema_version: release.schemaVersion,
      archive_sha256: release.archiveSha256,
      ok: false,
      verdict: 'fail',
      error: 'Provide at least one ConceptKey or StandardItem ID to evaluate alignment.',
      concepts: [],
      missing_concepts: [],
      standards: [],
      missing_standards: [],
      linked_pairs: [],
      unlinked_pairs: [],
      unused_standards: [],
      warnings: [],
    };
  }

  const resolvedConcepts = [];
  const missingConcepts = [];
  for (const rawKey of conceptKeys) {
    const r = release.resolveKey(rawKey);
    if (r.status === 'active' || r.status === 'alias') {
      resolvedConcepts.push({
        requested_key: rawKey,
        resolved_key: r.key,
        name: r.node.name,
        subject: r.node.subject,
        stage: r.node.stage,
        status: r.status,
        review_status: r.node.review_status ?? null,
      });
    } else {
      missingConcepts.push({ requested_key: rawKey, status: r.status, ...(r.successors ? { successors: r.successors } : {}) });
    }
  }

  const resolvedStandards = [];
  const missingStandards = [];
  const standardCoversMap = new Map();
  const warnings = [];
  for (const rawId of standardIds) {
    const sr = await release.getStandard(rawId, { includeConcepts: 'full' });
    if (sr.status === 'active') {
      resolvedStandards.push({
        id: sr.standard.id,
        standard_family: sr.standard.standard_family,
        subject: sr.standard.subject,
        applicable_stage: sr.standard.applicable_stage,
        alignable: sr.standard.alignable,
        alignment_status: sr.standard.alignment_status,
        concept_total: sr.standard.concept_total,
      });
      if (sr.standard.alignable === false) {
        warnings.push({ code: 'non_alignable_standard', standard_id: sr.standard.id, detail: 'Standard is marked alignable:false and has no COVERS edges.' });
      }
      standardCoversMap.set(sr.standard.id, new Set((sr.standard.concepts ?? []).map(c => c.key)));
    } else {
      missingStandards.push({ requested_id: rawId, status: 'unknown' });
    }
  }

  const linkedPairs = [];
  const unlinkedPairs = [];
  const unusedStandards = [];
  if (resolvedConcepts.length && resolvedStandards.length) {
    const usedStdIds = new Set();
    for (const c of resolvedConcepts) {
      let coveredByAny = false;
      for (const s of resolvedStandards) {
        if (standardCoversMap.get(s.id)?.has(c.resolved_key)) {
          coveredByAny = true;
          usedStdIds.add(s.id);
          linkedPairs.push({ standard_id: s.id, concept_key: c.resolved_key, relation: 'COVERS' });
        }
      }
      if (!coveredByAny) {
        unlinkedPairs.push({ concept_key: c.resolved_key, reason: 'not_covered_by_cited_standards' });
      }
    }
    for (const s of resolvedStandards) {
      if (!usedStdIds.has(s.id)) {
        unusedStandards.push({ standard_id: s.id, reason: 'covers_none_of_cited_concepts' });
      }
    }
  }

  const ok = missingConcepts.length === 0
    && missingStandards.length === 0
    && unlinkedPairs.length === 0
    && unusedStandards.length === 0;
  return {
    version: release.version,
    schema_version: release.schemaVersion,
    archive_sha256: release.archiveSha256,
    ok,
    verdict: ok ? 'pass' : 'fail',
    concepts: resolvedConcepts,
    missing_concepts: missingConcepts,
    standards: resolvedStandards,
    missing_standards: missingStandards,
    linked_pairs: linkedPairs,
    unlinked_pairs: unlinkedPairs,
    unused_standards: unusedStandards,
    warnings,
    evaluator_note: 'Verifies exact existence in the SHA-256-pinned EduGraph release and COVERS linkage; review_status reflects dataset provenance.',
  };
}

export default {
  id: 'edugraph-evaluators',
  evaluateTutorReply,
  evaluateStudentReply,
  evaluateAlignment,
};
