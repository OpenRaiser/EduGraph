import { normalize, tokenize, termFreq, AliasDict, isLongQuery, MAX_QUERY_LENGTH } from "./tokenize.mjs";

export const BM25_K1 = 1.2;
export const BM25_B = 0.6;

export const WEIGHT_ALIAS_EXACT = 12.0;
export const WEIGHT_BM25 = 1.0;
export const WEIGHT_PATH_HIT = 0.6;
export const WEIGHT_BODY_BM25 = 1.15;
export const WEIGHT_SLUG_MATCH = 6.5;
export const WEIGHT_FORMULA_EXACT = 22.0;
export const WEIGHT_FUZZY_TITLE = 8.5;

export const MAX_SEARCH_OFFSET = 100000;
export const MAX_SEARCH_LIMIT = MAX_SEARCH_OFFSET + 200;

const CJK_CHAR_RE = /[\u3400-\u4DBF\u4E00-\u9FFF]/;
const SLUG_STOP = new Set([
  "in", "of", "to", "on", "at", "by", "for", "the", "and", "or", "with",
  "from", "a", "an", "is", "as", "its", "their", "uses", "use", "basic",
]);
const DIGIT_TO_ZH = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];

function stemEnglish(word) {
  if (word.length >= 5 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length >= 4 && word.endsWith("s") && !word.endsWith("ss") && !word.endsWith("us") && !word.endsWith("is")) {
    return word.slice(0, -1);
  }
  return word;
}

function canonicalFormulaSide(side) {
  return side
    .replace(/\s+/g, "")
    .replace(/[.,;]+$/, "")
    .toLowerCase()
    .replace(/(?<=[a-z])\*(?=[a-z])/g, "");
}

/**
 * Extract canonical lowercase math/science formula signatures
 * (e.g. "a^2+b^2=c^2", "f=ma", "i=u/r", "ax^2+bx+c=0", "b^2-4ac").
 * @param {string} text
 * @returns {string[]}
 */
export function extractFormulaTokens(text) {
  if (typeof text !== "string" || !text) return [];
  // Normalize superscripts before NFKD so "a²" becomes "a^2" instead of "a2"
  const cleaned = text
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u20d0-\u20ff]/g, "")
    .replace(/\\(?:vec|mathbf|mathrm|text|operatorname|hat|bar|overline|left|right)\s*\{([^}]*)\}/g, "$1")
    .replace(/\\frac\s*\{([^}]*)\}\s*\{([^}]*)\}/g, "($1)/($2)")
    .replace(/\\sqrt\s*\{([^}]*)\}/g, "sqrt($1)")
    .replace(/\\(?:times|cdot)/g, "*")
    .replace(/\\div/g, "/")
    .replace(/\\Delta|\\delta/gi, "delta")
    .replace(/\\pi/gi, "pi")
    .replace(/[＋]/g, "+")
    .replace(/[－−–—]/g, "-")
    .replace(/[＝]/g, "=")
    .replace(/[×·]/g, "*")
    .replace(/[÷]/g, "/")
    .replace(/[（]/g, "(")
    .replace(/[）]/g, ")")
    .replace(/Δ/g, "delta")
    .replace(/π/g, "pi")
    .replace(/√/g, "sqrt")
    .replace(/[Σ∑]/g, " ")
    .replace(/[ₓᵧᵢⱼ₀₁₂₃₄₅₆₇₈₉]/g, "")
    .replace(/\$/g, " ");

  const found = new Set();
  const eqRe = /([A-Za-z][A-Za-z0-9()^+\-*/\s]{0,18})\s*=\s*([A-Za-z0-9()^+\-*/\s]{1,26})/g;
  let m;
  while ((m = eqRe.exec(cleaned)) !== null) {
    const lhs = canonicalFormulaSide(m[1]).replace(/^\(+|\)+$/g, "");
    const rhs = canonicalFormulaSide(m[2]);
    if (!lhs || !rhs || lhs.length > 16 || rhs.length > 22) continue;
    const combined = `${lhs}=${rhs}`;
    if (combined.length < 4 || /^[a-z]=\d+$/.test(combined)) continue;
    const hasLetter = /[a-z]/.test(lhs) && (/[a-z]/.test(rhs) || /[+\-*/^]/.test(lhs));
    const hasOpOrProd = /[+\-*/^]/.test(combined) || /^[a-z]{2,}$/.test(rhs);
    if (!hasLetter || !hasOpOrProd) continue;
    found.add(combined);
    if (/[+\-*/^]/.test(rhs) && rhs.length >= 4 && /[a-z]/.test(rhs)) found.add(rhs);
    if (/[+\-*/^]/.test(lhs) && lhs.length >= 4 && /[a-z]/.test(lhs)) found.add(lhs);
  }
  const exprRe = /(?<![A-Za-z0-9])([A-Za-z]\^[23]\s*[+\-]\s*[A-Za-z0-9^]{2,12})(?![A-Za-z0-9])/g;
  while ((m = exprRe.exec(cleaned)) !== null) {
    const expr = canonicalFormulaSide(m[1]);
    if (expr.length >= 5) found.add(expr);
  }
  return [...found];
}

/**
 * Expand single Arabic digits adjacent to CJK into Chinese numerals
 * (e.g. "2元1次方程" -> "二元一次方程", "牛顿第2定律" -> "牛顿第二定律").
 * @param {string} text
 * @returns {string}
 */
export function expandNumeralVariant(text) {
  if (typeof text !== "string" || !text) return "";
  const out = text.replace(
    /(?<![0-9.])([0-9])(?![0-9.])(?=[\u3400-\u9FFF])|(?<=[\u3400-\u9FFF])(?<![0-9.])([0-9])(?![0-9.])/g,
    (m, a, b) => {
      const d = Number(a ?? b);
      return Number.isInteger(d) && d >= 0 && d <= 9 ? DIGIT_TO_ZH[d] : m;
    },
  );
  return out === text ? "" : out;
}

/**
 * Extract readable English words and singular stems from a durable ConceptKey slug.
 * @param {string} key
 * @returns {string[]}
 */
export function extractSlugTerms(key) {
  if (typeof key !== "string" || !key.includes(".")) return [];
  const segs = key.split(".");
  const tail = segs.length > 2 ? segs.slice(-2) : segs.slice(-1);
  const out = new Set();
  for (const seg of tail) {
    for (const raw of seg.toLowerCase().split(/[-_]+/)) {
      if (raw.length < 2 || SLUG_STOP.has(raw) || /^\d+$/.test(raw)) continue;
      out.add(raw);
      out.add(stemEnglish(raw));
    }
  }
  return [...out];
}

/**
 * Bounded Levenshtein edit distance; returns maxDist + 1 if exceeded.
 * @param {string} a
 * @param {string} b
 * @param {number} maxDist
 */
export function boundedEditDistance(a, b, maxDist) {
  const ca = [...a];
  const cb = [...b];
  const n = ca.length;
  const m = cb.length;
  if (Math.abs(n - m) > maxDist) return maxDist + 1;
  if (n === 0) return m;
  if (m === 0) return n;
  let prev = new Array(m + 1);
  let curr = new Array(m + 1);
  for (let j = 0; j <= m; j++) prev[j] = j;
  for (let i = 1; i <= n; i++) {
    curr[0] = i;
    let rowMin = i;
    for (let j = 1; j <= m; j++) {
      const cost = ca[i - 1] === cb[j - 1] ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[m];
}

function uniqueCjkChars(str) {
  const set = new Set();
  for (const ch of str) {
    if (CJK_CHAR_RE.test(ch)) set.add(ch);
  }
  return [...set];
}

function compactTitle(str) {
  return normalize(str).replace(/\s+/g, "");
}

function pushMonotonic(map, key, docId) {
  const list = map.get(key);
  if (!list) {
    map.set(key, [docId]);
    return;
  }
  if (list[list.length - 1] !== docId) list.push(docId);
}

function pushUnique(map, key, docId) {
  let list = map.get(key);
  if (!list) {
    map.set(key, [docId]);
    return;
  }
  if (list[list.length - 1] !== docId && !list.includes(docId)) list.push(docId);
}

function bm25TermScore(idf, tf, dl, avgdl) {
  const denom = tf + BM25_K1 * (1 - BM25_B + BM25_B * (dl / avgdl));
  return idf * ((tf * (BM25_K1 + 1)) / (denom || 1));
}

export class InvertedIndex {
  constructor() {
    this.postings = new Map();
    this.docKeys = [];
    this.docLens = [];
    this.keyToDoc = new Map();
    this.aliasDict = new AliasDict();
    this.docPathTerms = new Map();
    this.totalLen = 0;

    // In-memory fuzzy & rich-content indices (rebuilt on deserialize; not emitted by serialize)
    this.slugPostings = new Map();
    this.docTitles = new Map();
    this.charPostings = new Map();
    this.bodyPostings = new Map();
    this.bodyLens = [];
    this.totalBodyLen = 0;
    this.bodyDocCount = 0;
    this.formulaPostings = new Map();
    this.docBodyEntries = new Map();
  }

  get docCount() {
    return this.docKeys.length;
  }

  get avgDocLen() {
    return this.docCount === 0 ? 0 : this.totalLen / this.docCount;
  }

  get avgBodyLen() {
    return this.bodyDocCount === 0 ? 0 : this.totalBodyLen / this.bodyDocCount;
  }

  _indexSlugAndTitles(docId, key, name, aliases) {
    for (const term of extractSlugTerms(key)) {
      pushMonotonic(this.slugPostings, term, docId);
    }
    const titles = [];
    const seenTitle = new Set();
    for (const raw of [name, ...(aliases ?? [])]) {
      if (typeof raw !== "string" || !raw.trim()) continue;
      const ct = compactTitle(raw);
      if (!ct || seenTitle.has(ct)) continue;
      seenTitle.add(ct);
      titles.push(ct);
      for (const ch of uniqueCjkChars(ct)) {
        pushMonotonic(this.charPostings, ch, docId);
      }
    }
    if (titles.length) this.docTitles.set(docId, titles);
  }

  /**
   * @param {{ key: string, name: string, aliases?: string[], levelPath?: string[], body?: string }} doc
   */
  addDoc(doc) {
    if (this.keyToDoc.has(doc.key)) {
      throw new Error(`索引中 key 重复：${doc.key}`);
    }
    const docId = this.docKeys.length;
    this.docKeys.push(doc.key);
    this.keyToDoc.set(doc.key, docId);

    const tf = termFreq([doc.name, ...(doc.aliases ?? []), ...(doc.levelPath ?? [])].join(" "));
    let len = 0;
    for (const [term, freq] of tf) {
      if (!this.postings.has(term)) this.postings.set(term, []);
      this.postings.get(term).push([docId, freq]);
      len += freq;
    }
    this.docLens.push(len);
    this.totalLen += len;

    this.aliasDict.add(doc.name, doc.key);
    for (const a of doc.aliases ?? []) this.aliasDict.add(a, doc.key);

    const pathTerms = new Set();
    for (const seg of doc.levelPath ?? []) {
      for (const t of tokenize(seg)) pathTerms.add(t);
    }
    if (pathTerms.size > 0) this.docPathTerms.set(docId, pathTerms);

    this._indexSlugAndTitles(docId, doc.key, doc.name, doc.aliases);
    if (typeof doc.body === "string" && doc.body.trim()) {
      this.addBody(doc.key, doc.body);
    }
    return docId;
  }

  /**
   * Attach searchable keypoint/formula text to an indexed doc without altering title BM25 stats.
   * @param {string} key
   * @param {string} bodyText
   * @param {{ title?: string, body?: string }} [entryMeta]
   */
  addBody(key, bodyText, entryMeta) {
    const docId = this.keyToDoc.get(key);
    if (docId == null || typeof bodyText !== "string" || !bodyText.trim()) return;
    const tf = termFreq(bodyText, { maxTerms: 1024 });
    let len = 0;
    for (const [term, freq] of tf) {
      let list = this.bodyPostings.get(term);
      if (!list) {
        list = [];
        this.bodyPostings.set(term, list);
      }
      const prev = list.length > 0 && list[list.length - 1][0] === docId ? list[list.length - 1] : null;
      if (prev) prev[1] += freq;
      else list.push([docId, freq]);
      len += freq;
    }
    if (len > 0) {
      if (!this.bodyLens[docId]) this.bodyDocCount += 1;
      this.bodyLens[docId] = (this.bodyLens[docId] ?? 0) + len;
      this.totalBodyLen += len;
    }
    for (const f of extractFormulaTokens(bodyText)) {
      pushUnique(this.formulaPostings, f, docId);
    }
    if (entryMeta && (entryMeta.title || entryMeta.body)) {
      let entries = this.docBodyEntries.get(docId);
      if (!entries) {
        entries = [];
        this.docBodyEntries.set(docId, entries);
      }
      if (entries.length < 6) {
        entries.push({
          title: String(entryMeta.title ?? "").trim(),
          body: String(entryMeta.body ?? "").trim(),
        });
      }
    }
  }

  /**
   * Return the most relevant body snippet for a matched concept.
   * @param {string} key
   * @param {string} query
   * @returns {string|null}
   */
  bestBodySnippet(key, query) {
    const docId = this.keyToDoc.get(key);
    if (docId == null) return null;
    const entries = this.docBodyEntries.get(docId);
    if (!entries?.length) return null;
    const qFormulas = extractFormulaTokens(query);
    const qVariant = expandNumeralVariant(query);
    const qTerms = [...termFreq(qVariant ? `${query} ${qVariant}` : query).keys()];
    let best = null;
    let bestScore = -1;
    for (const e of entries) {
      const joined = `${e.title} ${e.body}`;
      let s = 0;
      if (qFormulas.length) {
        const ef = new Set(extractFormulaTokens(joined));
        for (const f of qFormulas) if (ef.has(f)) s += 10;
      }
      const normJoined = normalize(joined);
      for (const t of qTerms) {
        if (t.length >= 2 && normJoined.includes(t)) s += 1;
      }
      if (s > bestScore) {
        bestScore = s;
        best = e;
      }
    }
    if (!best) return null;
    const text = `${best.title ? `${best.title}：` : ""}${best.body}`.trim();
    return text.length > 160 ? `${text.slice(0, 159)}…` : text;
  }

  idf(term) {
    const df = this.postings.get(term)?.length ?? 0;
    if (df === 0) return 0;
    return Math.log(1 + (this.docCount - df + 0.5) / (df + 0.5));
  }

  bodyIdf(term) {
    const df = this.bodyPostings.get(term)?.length ?? 0;
    if (df === 0 || this.bodyDocCount === 0) return 0;
    return Math.log(1 + (this.bodyDocCount - df + 0.5) / (df + 0.5));
  }

  serialize() {
    const postings = [...this.postings.entries()]
      .sort()
      .map(([term, list]) => ({ term, df: list.length, postings: list }));
    return {
      postings,
      stats: {
        doc_count: this.docCount,
        total_len: this.totalLen,
        avg_doc_len: this.avgDocLen,
        doc_keys: this.docKeys,
        doc_lens: this.docLens,
      },
    };
  }

  static deserialize(data) {
    const idx = new InvertedIndex();
    const stats = data.stats ?? {};
    idx.docKeys = stats.doc_keys ?? [];
    idx.docLens = stats.doc_lens ?? [];
    idx.totalLen = stats.total_len ?? idx.docLens.reduce((a, b) => a + b, 0);
    idx.docKeys.forEach((k, i) => idx.keyToDoc.set(k, i));
    for (const row of data.postings ?? []) {
      idx.postings.set(row.term, row.postings);
    }

    const docsByKey = new Map();
    for (const d of data.docs ?? []) {
      docsByKey.set(d.key, d);
      idx.aliasDict.add(d.name, d.key);
      for (const a of d.aliases ?? []) idx.aliasDict.add(a, d.key);
      const docId = idx.keyToDoc.get(d.key);
      if (docId != null && d.levelPath?.length) {
        const set = new Set();
        for (const seg of d.levelPath) for (const t of tokenize(seg)) set.add(t);
        idx.docPathTerms.set(docId, set);
      }
    }
    for (let docId = 0; docId < idx.docKeys.length; docId++) {
      const k = idx.docKeys[docId];
      const d = docsByKey.get(k);
      idx._indexSlugAndTitles(docId, k, d?.name ?? "", d?.aliases ?? []);
    }
    return idx;
  }
}

function makeBucketGetter(acc) {
  return (docId) => {
    let b = acc.get(docId);
    if (!b) {
      b = { alias: 0, bm25: 0, path: 0, body: 0, slug: 0, formula: 0, fuzzy: 0, terms: new Set(), aliases: new Set() };
      acc.set(docId, b);
    }
    return b;
  };
}

function scoreAliases(index, queryVariants, bucket) {
  const seenAlias = new Set();
  const aliasHits = [];
  for (const qv of queryVariants) {
    for (const hit of index.aliasDict.extract(qv)) {
      if (seenAlias.has(hit.alias)) continue;
      seenAlias.add(hit.alias);
      aliasHits.push(hit);
      const weight = (WEIGHT_ALIAS_EXACT * Math.log2(1 + hit.length)) / Math.max(1, hit.keys.length);
      for (const key of hit.keys) {
        const docId = index.keyToDoc.get(key);
        if (docId == null) continue;
        const b = bucket(docId);
        b.alias += weight;
        b.aliases.add(hit.alias);
      }
    }
  }
  return aliasHits;
}

function scoreTitleBm25(index, raw, numeralVariant, long, aliasHits, bucket) {
  const bm25Source = long && aliasHits.length > 0 ? aliasHits.map((h) => h.alias).join(" ") : raw;
  const qtf = termFreq(bm25Source);
  if (numeralVariant && !long) {
    for (const [term, qf] of termFreq(numeralVariant)) {
      if (!qtf.has(term)) qtf.set(term, qf);
    }
  }
  const avgdl = index.avgDocLen || 1;
  for (const [term, qf] of qtf) {
    const list = index.postings.get(term);
    if (!list) continue;
    const idf = index.idf(term);
    if (idf <= 0) continue;
    for (const [docId, tf] of list) {
      const b = bucket(docId);
      b.bm25 += WEIGHT_BM25 * bm25TermScore(idf, tf, index.docLens[docId] ?? 0, avgdl) * Math.min(qf, 3);
      b.terms.add(term);
    }
  }
  for (const [docId, pathTerms] of index.docPathTerms) {
    let hits = 0;
    for (const term of qtf.keys()) if (pathTerms.has(term)) hits += 1;
    if (hits > 0) bucket(docId).path += WEIGHT_PATH_HIT * Math.log2(1 + hits);
  }
}

function scoreFormulas(index, raw, bucket) {
  if (index.formulaPostings.size === 0) return [];
  const queryFormulas = extractFormulaTokens(raw);
  for (const f of queryFormulas) {
    const list = index.formulaPostings.get(f);
    if (!list?.length) continue;
    const weight = (WEIGHT_FORMULA_EXACT * Math.log2(1 + Math.min(12, f.length))) / Math.sqrt(list.length);
    for (const docId of list) {
      const b = bucket(docId);
      b.formula += weight;
      b.terms.add(f);
    }
  }
  return queryFormulas;
}

function scoreBodyBm25(index, raw, numeralVariant, hasFormulaQuery, bucket) {
  if (index.bodyPostings.size === 0) return;
  const fullQtf = termFreq(numeralVariant ? `${raw} ${numeralVariant}` : raw);
  const avgBody = index.avgBodyLen || 1;
  for (const [term, qf] of fullQtf) {
    if (hasFormulaQuery && /^[a-z0-9]$/.test(term)) continue;
    const list = index.bodyPostings.get(term);
    if (!list) continue;
    const idf = index.bodyIdf(term);
    if (idf <= 0) continue;
    for (const [docId, tf] of list) {
      const b = bucket(docId);
      b.body += WEIGHT_BODY_BM25 * bm25TermScore(idf, tf, index.bodyLens[docId] ?? 0, avgBody) * Math.min(qf, 2);
      b.terms.add(term);
    }
  }
}

function scoreEnglishSlugs(index, normalized, bucket) {
  if (index.slugPostings.size === 0) return;
  const engTokens = [...new Set((normalized.match(/[a-z]{3,}/g) ?? []).filter(t => !SLUG_STOP.has(t)))];
  if (!engTokens.length) return;
  const hitCounts = new Map();
  for (const rawTok of engTokens) {
    const exactList = index.slugPostings.get(rawTok) ?? index.slugPostings.get(stemEnglish(rawTok));
    if (exactList?.length) {
      const idf = Math.log(1 + index.docCount / (exactList.length + 1));
      for (const docId of exactList) {
        const b = bucket(docId);
        b.slug += WEIGHT_SLUG_MATCH * (idf / 4);
        b.terms.add(rawTok);
        hitCounts.set(docId, (hitCounts.get(docId) ?? 0) + 1);
      }
      continue;
    }
    if (rawTok.length < 4) continue;
    const maxDist = rawTok.length >= 7 ? 2 : 1;
    const seenDocs = new Set();
    for (const [candTerm, list] of index.slugPostings) {
      if (candTerm.length < 3 || candTerm[0] !== rawTok[0]) continue;
      const isPrefix = candTerm.startsWith(rawTok) || (candTerm.length >= 4 && rawTok.startsWith(candTerm));
      const dist = isPrefix ? 0 : boundedEditDistance(rawTok, candTerm, maxDist);
      if (!isPrefix && dist > maxDist) continue;
      const decay = isPrefix ? 0.85 : (dist === 1 ? 0.72 : 0.55);
      const idf = Math.log(1 + index.docCount / (list.length + 1));
      for (const docId of list) {
        if (seenDocs.has(docId)) continue;
        seenDocs.add(docId);
        const b = bucket(docId);
        b.slug += WEIGHT_SLUG_MATCH * decay * (idf / 4);
        b.terms.add(candTerm);
        hitCounts.set(docId, (hitCounts.get(docId) ?? 0) + 1);
      }
    }
  }
  if (engTokens.length >= 2) {
    for (const [docId, cnt] of hitCounts) {
      if (cnt >= 2) bucket(docId).slug += WEIGHT_SLUG_MATCH * 0.65 * (cnt - 1);
    }
  }
}

function scoreCjkFuzzy(index, raw, numeralVariant, bucket) {
  if (index.charPostings.size === 0) return;
  const compactQ = compactTitle(numeralVariant || raw);
  const qChars = uniqueCjkChars(compactQ);
  if (qChars.length < 2 || qChars.length > 12) return;

  const candOverlap = new Map();
  for (const ch of qChars) {
    for (const docId of index.charPostings.get(ch) ?? []) {
      candOverlap.set(docId, (candOverlap.get(docId) ?? 0) + 1);
    }
  }
  const minOverlap = qChars.length <= 2 ? 2 : Math.max(2, Math.ceil(qChars.length * 0.6));
  const qLen = [...compactQ].length;
  for (const [docId, overlap] of candOverlap) {
    if (overlap < minOverlap) continue;
    let bestSim = 0;
    for (const title of index.docTitles.get(docId) ?? []) {
      if (title === compactQ) { bestSim = 1; break; }
      const tChars = uniqueCjkChars(title);
      if (!tChars.length) continue;
      const tSet = new Set(tChars);
      let shared = 0;
      for (const ch of qChars) if (tSet.has(ch)) shared += 1;
      const dice = (2 * shared) / (qChars.length + tChars.length);
      let sim = dice >= 0.72 ? dice : 0;
      const tLen = [...title].length;
      const maxEdit = qLen >= 5 ? 2 : 1;
      if (sim < 0.72 && Math.abs(tLen - qLen) <= maxEdit) {
        const ed = boundedEditDistance(compactQ, title, maxEdit);
        if (ed <= maxEdit) sim = Math.max(sim, 1 - ed / Math.max(tLen, qLen));
      }
      if (sim > bestSim) bestSim = sim;
    }
    if (bestSim >= 0.68) {
      const b = bucket(docId);
      if (b.alias === 0 || bestSim >= 0.8) {
        b.fuzzy = Math.max(b.fuzzy, WEIGHT_FUZZY_TITLE * bestSim);
      }
    }
  }
}

/**
 * @param {InvertedIndex} index
 * @param {string} query
 * @param {{ limit?: number, offset?: number, minScore?: number, fuzzy?: boolean }} [opts]
 */
export function search(index, query, opts = {}) {
  const limit = clampInt(opts.limit, 1, MAX_SEARCH_LIMIT, 20);
  const offset = clampInt(opts.offset, 0, MAX_SEARCH_OFFSET, 0);
  const minScore = typeof opts.minScore === "number" ? opts.minScore : 0;
  const enableFuzzy = opts.fuzzy !== false;

  const raw = typeof query === "string" ? query.slice(0, MAX_QUERY_LENGTH) : "";
  const normalized = normalize(raw);
  const long = isLongQuery(raw);
  const numeralVariant = enableFuzzy ? expandNumeralVariant(raw) : "";
  const queryVariants = numeralVariant ? [raw, numeralVariant] : [raw];

  const acc = new Map();
  const bucket = makeBucketGetter(acc);

  const aliasHits = scoreAliases(index, queryVariants, bucket);
  scoreTitleBm25(index, raw, numeralVariant, long, aliasHits, bucket);
  const queryFormulas = enableFuzzy ? scoreFormulas(index, raw, bucket) : [];
  if (enableFuzzy) {
    scoreBodyBm25(index, raw, numeralVariant, queryFormulas.length > 0, bucket);
    scoreEnglishSlugs(index, normalized, bucket);
    if (!long) scoreCjkFuzzy(index, raw, numeralVariant, bucket);
  }

  const scored = [];
  for (const [docId, b] of acc) {
    const titleBm25 = queryFormulas.length > 0 && b.formula === 0 && b.alias === 0 ? b.bm25 * 0.25 : b.bm25;
    const score = b.alias + titleBm25 + b.path + b.body + b.slug + b.formula + b.fuzzy;
    if (score <= minScore) continue;
    const kinds = [];
    if (b.alias > 0) kinds.push("alias_exact");
    if (b.formula > 0) kinds.push("formula_exact");
    if (b.slug > 0) kinds.push("slug_match");
    if (b.bm25 > 0) kinds.push("bigram_bm25");
    if (b.body > 0) kinds.push("body_bm25");
    if (b.path > 0) kinds.push("path_hit");
    if (b.fuzzy > 0) kinds.push("fuzzy");
    const breakdown = {
      alias_exact: round4(b.alias),
      bigram_bm25: round4(titleBm25),
      path_hit: round4(b.path),
    };
    if (b.body > 0) breakdown.body_bm25 = round4(b.body);
    if (b.slug > 0) breakdown.slug_match = round4(b.slug);
    if (b.formula > 0) breakdown.formula_exact = round4(b.formula);
    if (b.fuzzy > 0) breakdown.fuzzy = round4(b.fuzzy);
    scored.push({
      key: index.docKeys[docId],
      score: round4(score),
      match_kinds: kinds,
      matched_terms: [...b.terms].sort(),
      matched_aliases: [...b.aliases].sort(),
      score_breakdown: breakdown,
    });
  }

  scored.sort((a, b) => (b.score - a.score) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

  return {
    query_length: [...normalized].length,
    strategy: long ? "long" : "short",
    total: scored.length,
    items: scored.slice(offset, offset + limit),
  };
}

/**
 * @param {unknown} v
 * @param {number} min
 * @param {number} max
 * @param {number} dflt
 */
export function clampInt(v, min, max, dflt) {
  let n = NaN;
  if (typeof v === "number") {
    n = v;
  } else if (typeof v === "string") {
    const t = v.trim();
    if (t && /^[+-]?(?:\d+|\d*\.\d+)(?:[eE][+-]?\d+)?$/.test(t)) n = Number(t);
  }
  if (!Number.isFinite(n)) return dflt;
  n = Math.trunc(n);
  if (!Number.isFinite(n)) return dflt;
  return Math.min(max, Math.max(min, n));
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}
