export const MAX_QUERY_LENGTH = 2000;

export const MAX_QUERY_TERMS = 512;

const BOUNDARY_RE =
  /[\s\u3000-\u303F\uFF00-\uFF0F\uFF1A-\uFF20\uFF3B-\uFF40\uFF5B-\uFF65!-/:-@[-`{-~]+/;

const CJK_RE = /[\u3400-\u4DBF\u4E00-\u9FFF]/;

function isCjk(ch) {
  return CJK_RE.test(ch);
}

function toHalfWidth(s) {
  let out = "";
  for (const ch of s) {
    const code = ch.codePointAt(0);
    if (code === 0x3000) out += " ";
    else if (code >= 0xff01 && code <= 0xff5e) out += String.fromCodePoint(code - 0xfee0);
    else out += ch;
  }
  return out;
}

const LATEX_MAP = new Map(
  Object.entries({
    "\\frac": "frac",
    "\\sqrt": "sqrt",
    "\\times": "times",
    "\\div": "div",
    "\\pm": "pm",
    "\\leq": "leq",
    "\\geq": "geq",
    "\\neq": "neq",
    "\\approx": "approx",
    "\\alpha": "alpha",
    "\\beta": "beta",
    "\\gamma": "gamma",
    "\\theta": "theta",
    "\\pi": "pi",
    "\\sum": "sum",
    "\\int": "int",
    "\\lim": "lim",
    "\\log": "log",
    "\\ln": "ln",
    "\\sin": "sin",
    "\\cos": "cos",
    "\\tan": "tan",
    "\\angle": "angle",
    "\\triangle": "triangle",
    "\\parallel": "parallel",
    "\\perp": "perp",
    "\\infty": "infty",
    "\\in": "in",
    "\\subset": "subset",
    "\\cup": "cup",
    "\\cap": "cap",
    "\\rightarrow": "to",
    "\\to": "to",
    "\\Delta": "delta",
    "\\delta": "delta",
    "\\lambda": "lambda",
    "\\mu": "mu",
    "\\omega": "omega",
    "\\rho": "rho",
    "\\sigma": "sigma",
    "\\phi": "phi",
  })
);

const SYMBOL_MAP = new Map(
  Object.entries({
    "×": "times",
    "÷": "div",
    "±": "pm",
    "≤": "leq",
    "≥": "geq",
    "≠": "neq",
    "≈": "approx",
    "∈": "in",
    "⊂": "subset",
    "∪": "cup",
    "∩": "cap",
    "∞": "infty",
    "√": "sqrt",
    "∑": "sum",
    "∫": "int",
    "∠": "angle",
    "△": "triangle",
    "∥": "parallel",
    "⊥": "perp",
    "π": "pi",
    "α": "alpha",
    "β": "beta",
    "γ": "gamma",
    "θ": "theta",
    "λ": "lambda",
    "μ": "mu",
    "ω": "omega",
    "ρ": "rho",
    "σ": "sigma",
    "φ": "phi",
    "°": "deg",
    "′": "prime",
    "²": "sup2",
    "³": "sup3",
  })
);

const LATEX_CMDS = [...LATEX_MAP.entries()].sort((a, b) => b[0].length - a[0].length);

/** @param {string} text */
export function normalize(text) {
  if (typeof text !== "string") return "";
  let s = toHalfWidth(text);

  if (s.includes("\\")) {
    for (const [cmd, rep] of LATEX_CMDS) {
      if (s.includes(cmd)) s = s.split(cmd).join(` ${rep} `);
    }
  }

  s = s.replace(/[{}$\\^_]+/g, " ");

  let out = "";
  for (const ch of s) {
    out += SYMBOL_MAP.has(ch) ? ` ${SYMBOL_MAP.get(ch)} ` : ch;
  }

  return out.toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * @param {string} normalized 已归一的文本
 * @returns {Array<{ text: string, kind: "cjk"|"alnum" }>}
 */
export function chunk(normalized) {
  /** @type {Array<{text:string, kind:"cjk"|"alnum"}>} */
  const chunks = [];
  let buf = "";
  /** @type {"cjk"|"alnum"|null} */
  let kind = null;

  const flush = () => {
    if (buf && kind) chunks.push({ text: buf, kind });
    buf = "";
    kind = null;
  };

  for (const ch of normalized) {
    if (BOUNDARY_RE.test(ch)) {
      flush();
      continue;
    }
    const k = isCjk(ch) ? "cjk" : /[a-z0-9]/.test(ch) ? "alnum" : null;
    if (k === null) {
      flush();
      continue;
    }
    if (k !== kind) {
      flush();
      kind = k;
    }
    buf += ch;
  }
  flush();
  return chunks;
}

/**
 * @param {string} text
 * @param {{ maxTerms?: number }} [opts]
 * @returns {string[]} 可含重复，重复即词频
 */
export function tokenize(text, opts = {}) {
  const maxTerms = opts.maxTerms ?? MAX_QUERY_TERMS;
  const normalized = normalize(text);
  /** @type {string[]} */
  const terms = [];

  for (const c of chunk(normalized)) {
    if (terms.length >= maxTerms) break;
    if (c.kind === "alnum") {
      terms.push(c.text);
      continue;
    }
    const chars = [...c.text];
    if (chars.length === 1) {
      terms.push(chars[0]);
      continue;
    }
    for (let i = 0; i + 1 < chars.length; i++) {
      if (terms.length >= maxTerms) break;
      terms.push(chars[i] + chars[i + 1]);
    }
  }
  return terms.slice(0, maxTerms);
}

/**
 * @param {string} text
 * @param {{ maxTerms?: number }} [opts]
 * @returns {Map<string, number>}
 */
export function termFreq(text, opts = {}) {
  const tf = new Map();
  for (const t of tokenize(text, opts)) {
    tf.set(t, (tf.get(t) ?? 0) + 1);
  }
  return tf;
}

export class AliasDict {
  constructor() {
    /** @type {Map<string, Set<string>>} */
    this.byAlias = new Map();
    /** @type {number} */
    this.maxAliasChars = 0;
    /** @type {Set<string>} */
    this.firstChars = new Set();
  }

  /**
 * @param {string} alias
 * @param {string} key
 */
  add(alias, key) {
    const n = normalize(alias).replace(/\s+/g, "");
    if (!n) return;
    if (!this.byAlias.has(n)) this.byAlias.set(n, new Set());
    this.byAlias.get(n).add(key);
    const chars = [...n];
    if (chars.length > this.maxAliasChars) this.maxAliasChars = chars.length;
    this.firstChars.add(chars[0]);
  }

  get size() {
    return this.byAlias.size;
  }

  /**
 * @param {string} text
 * @returns {Array<{ alias: string, keys: string[], start: number, length: number }>}
 */
  extract(text) {
    const n = normalize(text).replace(/\s+/g, "");
    const chars = [...n];
    /** @type {Array<{alias:string, keys:string[], start:number, length:number}>} */
    const hits = [];
    let i = 0;

    while (i < chars.length) {
      if (!this.firstChars.has(chars[i])) {
        i += 1;
        continue;
      }
      let matched = null;
      const maxLen = Math.min(this.maxAliasChars, chars.length - i);

      for (let len = maxLen; len >= 1; len--) {
        const cand = chars.slice(i, i + len).join("");
        const keys = this.byAlias.get(cand);
        if (keys) {
          matched = { alias: cand, keys: [...keys], start: i, length: len };
          break;
        }
      }
      if (matched) {
        hits.push(matched);
        i += matched.length;
      } else {
        i += 1;
      }
    }
    return hits;
  }
}

/** @param {string} text */
export function isLongQuery(text) {
  return [...normalize(text)].length > 24;
}
