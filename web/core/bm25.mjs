import { normalize, tokenize, termFreq, AliasDict, isLongQuery, MAX_QUERY_LENGTH } from "./tokenize.mjs";

export const BM25_K1 = 1.2;
export const BM25_B = 0.6;

export const WEIGHT_ALIAS_EXACT = 12.0;
export const WEIGHT_BM25 = 1.0;
export const WEIGHT_PATH_HIT = 0.6;

export const MAX_SEARCH_OFFSET = 100000;
export const MAX_SEARCH_LIMIT = MAX_SEARCH_OFFSET + 200;

export class InvertedIndex {
  constructor() {
    /** @type {Map<string, Array<[number, number]>>} */
    this.postings = new Map();
    /** @type {string[]} */
    this.docKeys = [];
    /** @type {number[]} */
    this.docLens = [];
    /** @type {Map<string, number>} */
    this.keyToDoc = new Map();
    /** @type {AliasDict} */
    this.aliasDict = new AliasDict();
    /** @type {Map<number, Set<string>>} */
    this.docPathTerms = new Map();
    /** @type {number} */
    this.totalLen = 0;
  }

  get docCount() {
    return this.docKeys.length;
  }

  get avgDocLen() {
    return this.docCount === 0 ? 0 : this.totalLen / this.docCount;
  }

  /**
 * @param {{
 * key: string,
 * name: string,
 * aliases?: string[],
 * levelPath?: string[],
 * }} doc
 */
  addDoc(doc) {
    if (this.keyToDoc.has(doc.key)) {
      throw new Error(`索引中 key 重复：${doc.key}`);
    }
    const docId = this.docKeys.length;
    this.docKeys.push(doc.key);
    this.keyToDoc.set(doc.key, docId);

    const parts = [doc.name, ...(doc.aliases ?? []), ...(doc.levelPath ?? [])];
    const tf = termFreq(parts.join(" "));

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

    return docId;
  }

  idf(term) {
    const df = this.postings.get(term)?.length ?? 0;
    if (df === 0) return 0;
    const N = this.docCount;
    return Math.log(1 + (N - df + 0.5) / (df + 0.5));
  }

  /** @returns {{ postings: Array<{term:string, df:number, postings:Array<[number,number]>}>, stats: any }} */
  serialize() {
    const postings = [];
    for (const [term, list] of [...this.postings.entries()].sort()) {
      postings.push({ term, df: list.length, postings: list });
    }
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

  /** @param {{ postings: Array<{term:string, postings:Array<[number,number]>}>, stats: any, docs?: Array<{key:string,name:string,aliases?:string[],levelPath?:string[]}> }} data */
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

    for (const d of data.docs ?? []) {
      idx.aliasDict.add(d.name, d.key);
      for (const a of d.aliases ?? []) idx.aliasDict.add(a, d.key);
      const docId = idx.keyToDoc.get(d.key);
      if (docId != null && d.levelPath?.length) {
        const set = new Set();
        for (const seg of d.levelPath) for (const t of tokenize(seg)) set.add(t);
        idx.docPathTerms.set(docId, set);
      }
    }
    return idx;
  }
}

/**
 * @param {InvertedIndex} index
 * @param {string} query
 * @param {{ limit?: number, offset?: number, minScore?: number }} [opts]
 * @returns {{
 * query_length: number,
 * strategy: "short"|"long",
 * total: number,
 * items: Array<{
 * key: string,
 * score: number,
 * match_kinds: string[],
 * matched_terms: string[],
 * matched_aliases: string[],
 * score_breakdown: { alias_exact: number, bigram_bm25: number, path_hit: number },
 * }>,
 * }}
 */
export function search(index, query, opts = {}) {
  const limit = clampInt(opts.limit, 1, MAX_SEARCH_LIMIT, 20);
  const offset = clampInt(opts.offset, 0, MAX_SEARCH_OFFSET, 0);
  const minScore = typeof opts.minScore === "number" ? opts.minScore : 0;

  const raw = typeof query === "string" ? query.slice(0, MAX_QUERY_LENGTH) : "";
  const normalized = normalize(raw);
  const long = isLongQuery(raw);

  /** @type {Map<number, {alias:number, bm25:number, path:number, terms:Set<string>, aliases:Set<string>}>} */
  const acc = new Map();
  const bucket = (docId) => {
    let b = acc.get(docId);
    if (!b) {
      b = { alias: 0, bm25: 0, path: 0, terms: new Set(), aliases: new Set() };
      acc.set(docId, b);
    }
    return b;
  };

  const aliasHits = index.aliasDict.extract(raw);
  for (const hit of aliasHits) {

    const specificity = Math.log2(1 + hit.length);

    const share = 1 / Math.max(1, hit.keys.length);
    for (const key of hit.keys) {
      const docId = index.keyToDoc.get(key);
      if (docId == null) continue;
      const b = bucket(docId);
      b.alias += WEIGHT_ALIAS_EXACT * specificity * share;
      b.aliases.add(hit.alias);
    }
  }

  const bm25Source = long && aliasHits.length > 0 ? aliasHits.map((h) => h.alias).join(" ") : raw;
  const qtf = termFreq(bm25Source);
  const avgdl = index.avgDocLen || 1;

  for (const [term, qf] of qtf) {
    const list = index.postings.get(term);
    if (!list) continue;
    const idf = index.idf(term);
    if (idf <= 0) continue;
    for (const [docId, tf] of list) {
      const dl = index.docLens[docId] ?? 0;
      const denom = tf + BM25_K1 * (1 - BM25_B + BM25_B * (dl / avgdl));
      const s = idf * ((tf * (BM25_K1 + 1)) / (denom || 1));
      const b = bucket(docId);
      b.bm25 += WEIGHT_BM25 * s * Math.min(qf, 3);
      b.terms.add(term);
    }
  }

  if (index.docPathTerms.size > 0) {
    for (const [docId, pathTerms] of index.docPathTerms) {
      let hits = 0;
      for (const term of qtf.keys()) {
        if (pathTerms.has(term)) hits += 1;
      }
      if (hits > 0) {
        const b = bucket(docId);
        b.path += WEIGHT_PATH_HIT * Math.log2(1 + hits);
      }
    }
  }

  const scored = [];
  for (const [docId, b] of acc) {
    const score = b.alias + b.bm25 + b.path;
    if (score <= minScore) continue;
    const kinds = [];
    if (b.alias > 0) kinds.push("alias_exact");
    if (b.bm25 > 0) kinds.push("bigram_bm25");
    if (b.path > 0) kinds.push("path_hit");
    scored.push({
      key: index.docKeys[docId],
      score: round4(score),
      match_kinds: kinds,
      matched_terms: [...b.terms].sort(),
      matched_aliases: [...b.aliases].sort(),
      score_breakdown: {
        alias_exact: round4(b.alias),
        bigram_bm25: round4(b.bm25),
        path_hit: round4(b.path),
      },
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
