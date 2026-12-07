export const MAX_HOPS = 12;

export const MAX_LAYER_LIMIT = 200;

export const MAX_PATH_LENGTH = 500;

export const MAX_SUBTREE_SEEDS = 500;

export class DependencyGraph {
  constructor() {
    /** @type {Map<string, {key:string, name?:string, node_kind?:string}>} */
    this.nodes = new Map();
    /** @type {Map<string, Array<{to:string, confidence:number, rationale?:string, source_signal?:string[]}>>} */
    this.successors = new Map();
    /** @type {Map<string, Array<{to:string, confidence:number, rationale?:string, source_signal?:string[]}>>} */
    this.prerequisites = new Map();
    /** @type {Map<string, string>} */
    this.parent = new Map();
    /** @type {Map<string, string[]>} */
    this.children = new Map();
    /** @type {Map<string, Set<string>>} */
    this.related = new Map();
    /** @type {Map<string, number>} */
    this.duplicatePrerequisites = new Map();
    /** @type {Set<string>} */
    this._prereqSeen = new Set();
  }

  /** @param {{key:string, name?:string}} node */
  addNode(node) {
    if (!this.nodes.has(node.key)) this.nodes.set(node.key, node);
    return this;
  }

  /** @param {{from:string, to:string, confidence?:number, status?:string|null, rationale?:string, source_signal?:string[]}} e */
  addPrerequisite(e) {
    if (e.from === e.to) throw new Error(`先修边自环：${e.from}`);
    const id = prereqEdgeId(e.from, e.to);
    if (this._prereqSeen.has(id)) {
      this.duplicatePrerequisites.set(id, (this.duplicatePrerequisites.get(id) ?? 1) + 1);
      return this;
    }
    this._prereqSeen.add(id);
    const rec = {
      confidence: e.confidence ?? 1,
      status: e.status ?? null,
      rationale: e.rationale,
      source_signal: e.source_signal,
    };
    push(this.successors, e.from, { to: e.to, ...rec });
    push(this.prerequisites, e.to, { to: e.from, ...rec });
    return this;
  }

  addRefines(childKey, parentKey) {
    if (childKey === parentKey) throw new Error(`父子边自环：${childKey}`);
    const existing = this.parent.get(childKey);
    if (existing && existing !== parentKey) {

      throw new Error(`${childKey} 已有父节点 ${existing}，不能再指向 ${parentKey}`);
    }
    this.parent.set(childKey, parentKey);
    if (!this.children.has(parentKey)) this.children.set(parentKey, []);
    if (!this.children.get(parentKey).includes(childKey)) {
      this.children.get(parentKey).push(childKey);
    }
    return this;
  }

  addRelated(a, b) {
    if (a === b) throw new Error(`关联边自环：${a}`);
    if (!this.related.has(a)) this.related.set(a, new Set());
    if (!this.related.has(b)) this.related.set(b, new Set());
    this.related.get(a).add(b);
    this.related.get(b).add(a);
    return this;
  }

  get nodeCount() {
    return this.nodes.size;
  }

  get prerequisiteEdgeCount() {
    let n = 0;
    for (const list of this.successors.values()) n += list.length;
    return n;
  }

  /**
 * @param {string} startKey
 * @param {"prerequisites"|"successors"} direction
 * @param {{ k?: number, limit?: number, minConfidence?: number }} [opts]
 * @returns {Array<{depth:number, total:number, returned:number, truncated:boolean, nodes:Array<{key:string, name?:string, confidence:number, via:string[]}>}>}
 */
  traverse(startKey, direction, opts = {}) {
    return this.traverseFrom([startKey], direction, opts);
  }

  /**
 * @param {string[]} startKeys 起点集合（主题层聚合时是它辖下的全部叶子）
 * @param {"prerequisites"|"successors"} direction
 * @param {{ k?: number, limit?: number, minConfidence?: number }} [opts]
 * @returns {Array<{depth:number, total:number, returned:number, truncated:boolean, nodes:Array<{key:string, name?:string, confidence:number, via:string[]}>}>}
 */
  traverseFrom(startKeys, direction, opts = {}) {
    const options = opts ?? {};
    const k = clamp(options.k ?? 2, 1, MAX_HOPS);
    const limit = clamp(options.limit ?? 50, 1, MAX_LAYER_LIMIT);
    const minConf = options.minConfidence ?? 0;
    const excluded = new Set(options.exclude ?? []);
    const adj = direction === "prerequisites" ? this.prerequisites : this.successors;

    const seeds = [...new Set(Array.isArray(startKeys) ? startKeys : [startKeys])];

    /** @type {Array<{depth:number, nodes:any[]}>} */
    const layers = [];
    const visited = new Set([...seeds, ...excluded]);
    /** @type {Array<{key:string, via:string[], confidence:number}>} */
    let frontier = seeds.map((key) => ({ key, via: [], confidence: 1 }));

    for (let depth = 1; depth <= k; depth++) {
      /** @type {Map<string, {key:string, name?:string, confidence:number, via:string[]}>} */
      const next = new Map();

      for (const cur of frontier) {
        for (const edge of adj.get(cur.key) ?? []) {
          if (edge.confidence < minConf) continue;
          if (visited.has(edge.to)) continue;

          const conf = cur.confidence * edge.confidence;
          const via = [...cur.via, cur.key];

          const prev = next.get(edge.to);
          if (!prev || conf > prev.confidence) {
            next.set(edge.to, {
              key: edge.to,
              name: this.nodes.get(edge.to)?.name,
              confidence: round4(conf),
              via,
            });
          }
        }
      }

      if (next.size === 0) break;

      const ranked = [...next.values()].sort((a, b) => b.confidence - a.confidence || cmp(a.key, b.key));
      const nodes = ranked.slice(0, limit);

      for (const key of next.keys()) visited.add(key);

      layers.push({
        depth,
        total: ranked.length,
        returned: nodes.length,
        truncated: ranked.length > nodes.length,
        nodes,
      });
      frontier = nodes.map((n) => ({ key: n.key, via: n.via, confidence: n.confidence }));
    }

    return layers;
  }

  neighbors(startKey, opts = {}) {
    const prerequisites = this.traverse(startKey, "prerequisites", opts);
    const successors = this.traverse(startKey, "successors", opts);
    return {
      key: startKey,
      k: clamp(opts.k ?? 2, 1, MAX_HOPS),
      k_semantics: "hops",
      limit_per_layer: clamp(opts.limit ?? 50, 1, MAX_LAYER_LIMIT),

      truncated: [...prerequisites, ...successors].some((l) => l.truncated),
      prerequisites,
      successors,
    };
  }

  /**
 * @param {string} rootKey
 * @param {{ maxNodes?: number }} [opts]
 * @returns {{ inside: Set<string>, leaves: string[], truncated: boolean }}
 */
  collectSubtree(rootKey, opts = {}) {
    const maxNodes = clamp(opts.maxNodes ?? MAX_SUBTREE_SEEDS, 1, 100000);
    const inside = new Set([rootKey]);
    /** @type {string[]} */
    const leaves = [];
    let truncated = false;

    let frontier = [rootKey];
    while (frontier.length > 0) {
      /** @type {string[]} */
      const next = [];
      for (const cur of frontier) {
        for (const child of this.children.get(cur) ?? []) {
          if (inside.has(child)) continue;
          if (inside.size >= maxNodes) {
            truncated = true;
            continue;
          }
          inside.add(child);
          next.push(child);
        }
      }
      frontier = next;
    }

    for (const key of inside) {
      if (key === rootKey) continue;

      if (this.nodes.get(key)?.node_kind !== "topic") leaves.push(key);
    }
    leaves.sort(cmp);
    return { inside, leaves, truncated };
  }

  /**
 * @param {string} rootKey
 * @param {{ k?: number, limit?: number, maxSeeds?: number, maxInternal?: number }} [opts]
 */
  aggregateSubtreeNeighbors(rootKey, opts = {}) {
    const { inside, leaves, truncated } = this.collectSubtree(rootKey, { maxNodes: opts.maxSeeds });
    const maxInternal = clamp(opts.maxInternal ?? 200, 1, 2000);

    /** @type {Array<{from:string, to:string, confidence:number}>} */
    const internal = [];
    for (const key of leaves) {
      for (const e of this.successors.get(key) ?? []) {
        if (!inside.has(e.to)) continue;
        internal.push({ from: key, to: e.to, confidence: round4(e.confidence ?? 1) });
      }
    }
    const internalTotal = internal.length;

    internal.sort((a, b) => b.confidence - a.confidence || cmp(a.from, b.from) || cmp(a.to, b.to));

    return {
      prerequisites: this.traverseFrom(leaves, "prerequisites", opts),
      successors: this.traverseFrom(leaves, "successors", opts),
      leaves,
      subtree_size: inside.size,
      seeds_truncated: truncated,
      internal_edges: internal.slice(0, maxInternal),
      internal_edge_total: internalTotal,
    };
  }

  /** @returns {string[][]} 大小 > 1 的强连通分量（即环） */
  findCycles() {
    let index = 0;
    const idx = new Map();
    const low = new Map();
    const onStack = new Set();
    /** @type {string[]} */
    const stack = [];
    /** @type {string[][]} */
    const sccs = [];

    const allNodes = new Set([...this.nodes.keys(), ...this.successors.keys(), ...this.prerequisites.keys()]);

    for (const root of allNodes) {
      if (idx.has(root)) continue;

      /** @type {Array<{node:string, edgeIdx:number}>} */
      const work = [{ node: root, edgeIdx: 0 }];
      idx.set(root, index);
      low.set(root, index);
      index += 1;
      stack.push(root);
      onStack.add(root);

      while (work.length > 0) {
        const frame = work[work.length - 1];
        const edges = this.successors.get(frame.node) ?? [];

        if (frame.edgeIdx < edges.length) {
          const w = edges[frame.edgeIdx].to;
          frame.edgeIdx += 1;
          if (!idx.has(w)) {
            idx.set(w, index);
            low.set(w, index);
            index += 1;
            stack.push(w);
            onStack.add(w);
            work.push({ node: w, edgeIdx: 0 });
          } else if (onStack.has(w)) {
            low.set(frame.node, Math.min(low.get(frame.node), idx.get(w)));
          }
        } else {
          work.pop();
          if (work.length > 0) {
            const parent = work[work.length - 1].node;
            low.set(parent, Math.min(low.get(parent), low.get(frame.node)));
          }
          if (low.get(frame.node) === idx.get(frame.node)) {
            const comp = [];
            let w;
            do {
              w = stack.pop();
              onStack.delete(w);
              comp.push(w);
            } while (w !== frame.node);
            if (comp.length > 1) sccs.push(comp.sort());
          }
        }
      }
    }
    return sccs;
  }

  /**
 * @param {string[]} scc
 * @returns {string[]}
 */
  cyclePathIn(scc) {
    const inScc = new Set(scc);
    const start = scc[0];
    /** @type {Map<string,string>} */
    const prev = new Map();
    const queue = [start];
    const seen = new Set([start]);

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const e of this.successors.get(cur) ?? []) {
        if (!inScc.has(e.to)) continue;
        if (e.to === start) {
          const path = [start];
          let node = cur;
          while (node !== start) {
            path.unshift(node);
            node = prev.get(node);
          }
          path.unshift(start);
          return path;
        }
        if (!seen.has(e.to)) {
          seen.add(e.to);
          prev.set(e.to, cur);
          queue.push(e.to);
        }
      }
    }
    return scc;
  }

  /** @returns {{ removed: Array<{from:string,to:string}>, remaining: number }} */
  transitiveReduction() {
    const cycles = this.findCycles();
    if (cycles.length > 0) {
      throw new Error(
        `传递归约要求无环图，但检测到 ${cycles.length} 个环。请先修复环：${this.cyclePathIn(cycles[0]).join(" → ")}`
      );
    }

    const order = this.topoOrder();
    /** @type {Map<string, Set<string>>} */
    const reach = new Map();
    /** @type {Array<{from:string,to:string}>} */
    const removed = [];

    for (let i = order.length - 1; i >= 0; i--) {
      const node = order[i];
      const set = new Set();
      for (const e of this.successors.get(node) ?? []) {
        set.add(e.to);
        for (const r of reach.get(e.to) ?? []) set.add(r);
      }
      reach.set(node, set);
    }

    for (const node of order) {
      const edges = this.successors.get(node) ?? [];
      if (edges.length < 2) continue;
      const keep = [];
      for (const e of edges) {

        let redundant = false;
        for (const e2 of edges) {
          if (e2.to === e.to) continue;
          if (reach.get(e2.to)?.has(e.to)) {
            redundant = true;
            break;
          }
        }
        if (redundant) removed.push({ from: node, to: e.to });
        else keep.push(e);
      }
      this.successors.set(node, keep);
    }

    this.prerequisites = new Map();
    for (const [from, edges] of this.successors) {
      for (const e of edges) {
        push(this.prerequisites, e.to, {
          to: from,
          confidence: e.confidence,
          status: e.status ?? null,
          rationale: e.rationale,
          source_signal: e.source_signal,
        });
      }
    }

    this._prereqSeen = new Set();
    for (const [from, edges] of this.successors) for (const e of edges) this._prereqSeen.add(prereqEdgeId(from, e.to));

    return { removed, remaining: this.prerequisiteEdgeCount };
  }

  /** @returns {string[]} */
  topoOrder() {
    const allNodes = new Set([...this.nodes.keys(), ...this.successors.keys(), ...this.prerequisites.keys()]);
    const indeg = new Map();
    for (const n of allNodes) indeg.set(n, 0);
    for (const [, edges] of this.successors) {
      for (const e of edges) indeg.set(e.to, (indeg.get(e.to) ?? 0) + 1);
    }

    const ready = [...allNodes].filter((n) => (indeg.get(n) ?? 0) === 0).sort(cmp);
    /** @type {string[]} */
    const out = [];

    while (ready.length > 0) {
      const n = ready.shift();
      out.push(n);
      /** @type {string[]} */
      const newly = [];
      for (const e of this.successors.get(n) ?? []) {
        const d = (indeg.get(e.to) ?? 0) - 1;
        indeg.set(e.to, d);
        if (d === 0) newly.push(e.to);
      }
      if (newly.length > 0) {
        ready.push(...newly);
        ready.sort(cmp);
      }
    }

    if (out.length < allNodes.size) {
      const stuck = [...allNodes].filter((n) => !out.includes(n));
      throw new Error(
        `拓扑排序失败，${stuck.length} 个节点处于环中。示例：${stuck.slice(0, 5).join(", ")}`
      );
    }
    return out;
  }

  /**
 * @param {string[]} targets 目标知识点
 * @param {string[]} [known] 已掌握的知识点
 * @param {{ maxLength?: number }} [opts]
 * @returns {{ sequence: Array<{key:string, name?:string, depth:number, reason:string}>, missing_targets: string[], skipped_known: string[] }}
 */
  learningPath(targets, known = [], opts = {}) {
    const options = opts ?? {};
    const maxLen = clamp(options.maxLength ?? MAX_PATH_LENGTH, 1, MAX_PATH_LENGTH);
    const knownSet = new Set(known ?? []);
    const missingTargets = [];

    const needed = new Set();
    const targetSet = new Set();
    /** @type {Map<string, number>} */
    const depth = new Map();
    /** @type {Map<string, string>} */
    const reason = new Map();
    /** @type {string[]} */
    const queue = [];

    for (const t of targets ?? []) {
      if (!this.nodes.has(t) && !this.prerequisites.has(t) && !this.successors.has(t)) {
        missingTargets.push(t);
        continue;
      }
      if (knownSet.has(t) || this.nodes.get(t)?.node_kind === "topic") continue;
      targetSet.add(t);
      if (!needed.has(t)) {
        needed.add(t);
        reason.set(t, "目标知识点");
        queue.push(t);
      }
    }

    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i];
      for (const e of this.prerequisites.get(cur) ?? []) {
        if (knownSet.has(e.to) || this.nodes.get(e.to)?.node_kind === "topic") continue;
        if (!needed.has(e.to)) {
          needed.add(e.to);
          reason.set(e.to, `${cur} 的前置`);
          queue.push(e.to);
        }
      }
    }

    const sub = new DependencyGraph();
    for (const k of needed) sub.addNode(this.nodes.get(k) ?? { key: k });
    for (const k of needed) {
      for (const e of this.prerequisites.get(k) ?? []) {
        if (needed.has(e.to)) sub.addPrerequisite({ from: e.to, to: k, confidence: e.confidence, status: e.status });
      }
    }

    let order;
    try {
      order = sub.topoOrder();
    } catch (err) {
      throw new Error(`学习路径规划失败：${err.message}`);
    }

    for (let i = order.length - 1; i >= 0; i--) {
      const k = order[i];
      let best = targetSet.has(k) ? 0 : 0;
      for (const e of sub.successors.get(k) ?? []) {
        best = Math.max(best, (depth.get(e.to) ?? 0) + 1);
      }
      depth.set(k, best);
    }

    const sequence = order.slice(0, maxLen).map((key) => ({
      key,
      name: this.nodes.get(key)?.name,
      depth: depth.get(key) ?? 0,
      reason: reason.get(key) ?? "前置依赖",
    }));

    return {
      sequence,
      total_length: order.length,
      missing_targets: missingTargets.sort(),
      skipped_known: [...knownSet].filter((k) => this.nodes.has(k)).sort(),
    };
  }

  /**
 * @param {string[]} wrongKeys
 * @param {{ k?: number, limit?: number, known?: Iterable<string> }} [opts]
 * @returns {{ candidates: Array<{key:string, name?:string, score:number, support:number, supported_by:string[], min_depth:number}>, total: number, unknown_keys: string[] }}
 */
  diagnoseGaps(wrongKeys, opts = {}) {
    const options = opts ?? {};
    const k = clamp(options.k ?? 3, 1, MAX_HOPS);
    const limit = clamp(options.limit ?? 20, 1, MAX_LAYER_LIMIT);
    const knownSet = new Set(options.known ?? []);

    const unknown = [];
    /** @type {Map<string, {score:number, support:Set<string>, minDepth:number}>} */
    const acc = new Map();

    for (const wk of wrongKeys ?? []) {
      if (!this.nodes.has(wk) && !this.prerequisites.has(wk)) {
        unknown.push(wk);
        continue;
      }
      if (knownSet.has(wk) || this.nodes.get(wk)?.node_kind === "topic") continue;
      const layers = this.traverse(wk, "prerequisites", { k, limit: MAX_LAYER_LIMIT, exclude: knownSet });
      for (const layer of layers) {
        for (const node of layer.nodes) {
          let e = acc.get(node.key);
          if (!e) {
            e = { score: 0, support: new Set(), minDepth: Infinity };
            acc.set(node.key, e);
          }

          e.score += node.confidence / layer.depth;
          e.support.add(wk);
          e.minDepth = Math.min(e.minDepth, layer.depth);
        }
      }
    }

    const ranked = [...acc.entries()]
      .map(([key, e]) => ({
        key,
        name: this.nodes.get(key)?.name,

        score: round4(e.score * Math.log2(1 + e.support.size)),
        support: e.support.size,
        supported_by: [...e.support].sort(),
        min_depth: e.minDepth,
      }))
      .sort((a, b) => b.score - a.score || a.min_depth - b.min_depth || cmp(a.key, b.key));

    return { candidates: ranked.slice(0, limit), total: ranked.length, unknown_keys: unknown.sort() };
  }

  findOrphans() {
    const orphans = [];
    for (const key of this.nodes.keys()) {
      const hasPrereq = (this.prerequisites.get(key) ?? []).length > 0;
      const hasSucc = (this.successors.get(key) ?? []).length > 0;
      const hasParent = this.parent.has(key);
      const hasChild = (this.children.get(key) ?? []).length > 0;
      if (!hasPrereq && !hasSucc && !hasParent && !hasChild) orphans.push(key);
    }
    return orphans.sort();
  }

  findDanglingEdges() {
    const dangling = [];
    for (const [from, edges] of this.successors) {
      if (!this.nodes.has(from)) dangling.push({ type: "PREREQUISITE", end: "from", key: from });
      for (const e of edges) {
        if (!this.nodes.has(e.to)) dangling.push({ type: "PREREQUISITE", end: "to", key: e.to, from });
      }
    }
    for (const [child, parent] of this.parent) {
      if (!this.nodes.has(child)) dangling.push({ type: "REFINES", end: "from", key: child });
      if (!this.nodes.has(parent)) dangling.push({ type: "REFINES", end: "to", key: parent, from: child });
    }
    return dangling;
  }
}

/**
 * @param {string} from
 * @param {string} to
 */
function prereqEdgeId(from, to) {
  return `${from}\u0000${to}`;
}

function push(map, key, value) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(value);
}

function clamp(v, min, max) {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

function cmp(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}
