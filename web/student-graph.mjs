import { STAGES, SUBJECTS } from './model.mjs';
import { layoutCapsules, capsuleFit, relationLabel } from './network.mjs';
import { STAGE_ORDER, compareNodeToStudent, fullReach } from './student-engine.mjs';
import { checkCourseScope } from './student-analysis.mjs';

const NS = 'http://www.w3.org/2000/svg';
const STAGES_LIST = ['primary', 'junior', 'senior', 'university'];

const STATE_PALETTE = {
  bookmark: { fill: '#1d1f1b', stroke: '#1d1f1b', text: '#ffffff', dot: '#dff48e', edge: '#1d1f1b' },
  learned: { fill: '#fffefa', stroke: '#b8dfd0', text: '#1f221d', dot: '#228260', edge: '#2f8a68' },
  taught: { fill: '#eef9f4', stroke: '#228260', text: '#164d39', dot: '#228260', edge: '#228260' },
  oos: { fill: '#fffefa', stroke: '#e8c5bc', text: '#1f221d', dot: '#b8523b', edge: '#c26b55' },
  unmarked: { fill: '#fffefa', stroke: '#e1ddd4', text: '#3a3e36', dot: '#c47c2b', edge: '#9a9e95' },
  topic: { fill: '#f3f1ea', stroke: '#dcd8cd', text: '#50544b', dot: '#34507d', edge: '#7d8fa8' },
};

function el(tag, attrs = {}, text) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (text !== undefined) n.textContent = text;
  return n;
}

function classifyStudentState(cmp, isSubjectAnchor, extraLearned, key) {
  if (isSubjectAnchor) return { state: 'bookmark', label: '当前学习进度' };
  if (extraLearned?.has(key)) return { state: 'taught', label: '已教会' };
  if (cmp.relation === 'not_studied') return { state: 'oos', label: '未修读该学科' };
  if (cmp.relation === 'prior') return { state: 'unmarked', label: '曾修读 · 进度待确认' };
  if (cmp.status === 'learned') {
    if (cmp.relation === 'prerequisite') return { state: 'learned', label: `已学过 · 前置（${cmp.distance ?? 1}步）` };
    if (cmp.relation === 'taught_pre') return { state: 'learned', label: '已学过 · 已教会前置' };
    if (cmp.relation === 'parallel_earlier_chapter') return { state: 'learned', label: '已学过 · 教材前面单元' };
    return { state: 'learned', label: '已学过 · 更早学段' };
  }
  if (cmp.status === 'out_of_scope') {
    if (cmp.relation === 'successor') return { state: 'oos', label: `尚未学到 · 后继（${cmp.distance ?? 1}步）` };
    if (cmp.relation === 'parallel_later_chapter') return { state: 'oos', label: '尚未学到 · 教材后面单元' };
    return { state: 'oos', label: '尚未学到 · 更高学段' };
  }
  return { state: 'unmarked', label: cmp.relation === 'missing' ? '该科进度待确认' : '同阶段 · 未设具体进度' };
}

function pickAnchorForSubject(model, adj, subject, curStage) {
  const kps = model.nodes.filter(n => n.node_kind === 'knowledge_point' && n.subject === subject);
  if (!kps.length) return null;
  const deg = n => (adj.pre.get(n.key)?.length ?? 0) + (adj.suc.get(n.key)?.length ?? 0);
  const byDeg = (a, b) => deg(b) - deg(a) || a.id - b.id;
  const sameStage = kps.filter(n => n.stage === curStage).sort(byDeg);
  if (sameStage.length) return sameStage[0];
  const curRank = STAGE_ORDER[curStage] ?? 2;
  const closest = [...kps].sort((a, b) => {
    const da = Math.abs((STAGE_ORDER[a.stage] ?? 2) - curRank);
    const db = Math.abs((STAGE_ORDER[b.stage] ?? 2) - curRank);
    return da - db || deg(b) - deg(a) || a.id - b.id;
  });
  return closest[0];
}

// A visual focus, legacy bookmark or individual lesson does not enroll a
// student in a subject. A course with no mapped chapter has no progress key.
function progressKey(model, opts, subject, current) {
  if (opts.enrollment && !opts.enrollment.active.includes(subject)) return null;
  const course = opts.courses?.[subject];
  const key = course ? course.key : current?.subject === subject ? current.key : opts.subjectBookmarks?.[subject];
  const node = model.byKey.get(key);
  return node?.subject === subject && node.node_kind === 'knowledge_point' ? key : null;
}

export function summarizeStudentSubjects(model, adj, options = {}) {
  const opts = options ?? {};
  const curKey = opts.curKey;
  const extraLearned = opts.extraLearned ?? new Set();
  const subjectOrder = opts.subjectOrder ?? Object.keys(SUBJECTS);
  const curNode = model.byKey.get(curKey);
  if (!curNode && !opts.enrollment) return [];

  const curStageRank = STAGE_ORDER[curNode?.stage] ?? 2;
  const active = opts.enrollment ? new Set(opts.enrollment.active) : null;
  const bySubj = new Map();
  for (const n of model.nodes) {
    if (n.node_kind !== 'knowledge_point' || (active && !active.has(n.subject))) continue;
    if (!bySubj.has(n.subject)) bySubj.set(n.subject, []);
    bySubj.get(n.subject).push(n);
  }

  const ordered = [
    ...subjectOrder.filter(s => bySubj.has(s)),
    ...[...bySubj.keys()].filter(s => !subjectOrder.includes(s)),
  ];

  const rows = [];
  for (const subject of ordered) {
    const kps = bySubj.get(subject);
    const isPrimary = !opts.enrollment && !opts.courses && subject === curNode?.subject;
    const explicitKey = progressKey(model, opts, subject, curNode);
    const explicitNode = explicitKey ? model.byKey.get(explicitKey) : null;
    const pending = (opts.enrollment || opts.courses) && !explicitNode;
    const displayAnchor = explicitNode ?? pickAnchorForSubject(model, adj, subject, curNode?.stage);
    const anchorStageRank = STAGE_ORDER[explicitNode?.stage ?? curNode?.stage] ?? curStageRank;

    const pointOnly = opts.courses?.[subject]?.pointOnly;
    const preSet = explicitNode && !pointOnly ? fullReach(adj.pre, explicitNode.key) : new Map();
    const sucSet = explicitNode && !pointOnly ? fullReach(adj.suc, explicitNode.key) : new Map();

    const stageCounts = { primary: 0, junior: 0, senior: 0, university: 0 };
    let learnedCount = 0;
    let oosCount = 0;
    let unmarkedCount = 0;

    for (const n of kps) {
      stageCounts[n.stage] = (stageCounts[n.stage] ?? 0) + 1;
      const r = STAGE_ORDER[n.stage] ?? 2;
      if (explicitNode && n.key === explicitNode.key) learnedCount++;
      else if (extraLearned.has(n.key)) learnedCount++;
      else if (pending || pointOnly) unmarkedCount++;
      else if (preSet.has(n.key)) learnedCount++;
      else if (sucSet.has(n.key)) oosCount++;
      else if (r < anchorStageRank) learnedCount++;
      else if (r > anchorStageRank) oosCount++;
      else unmarkedCount++;
    }

    const stages = STAGES_LIST.map(st => {
      const count = stageCounts[st] ?? 0;
      if (!count) return { stage: st, label: STAGES[st], count: 0, status: 'none' };
      const r = STAGE_ORDER[st];
      let status = 'unmarked';
      if (pending || pointOnly) status = 'unmarked';
      else if (explicitNode && explicitNode.stage === st) status = 'current';
      else if (r < anchorStageRank) status = 'learned';
      else if (r > anchorStageRank) status = 'oos';
      else status = 'unmarked';
      return { stage: st, label: STAGES[st], count, status };
    });

    const earliestStage = STAGES_LIST.find(st => stageCounts[st] > 0) ?? 'primary';
    let summaryText = '';
    if (explicitNode) summaryText = `当前进度 · ${explicitNode.name}`;
    else if (pending) summaryText = '进度待确认 · 可点击设置';
    else if ((STAGE_ORDER[earliestStage] ?? 1) > curStageRank) summaryText = `${STAGES[earliestStage]}起开设 · 尚未学到`;
    else if (learnedCount > 0 && unmarkedCount === 0 && oosCount === 0) summaryText = '全部前置学段已完成';
    else summaryText = `按${STAGES[curNode.stage]}推算 · 可点击设进度`;

    rows.push({
      subject,
      subjectLabel: SUBJECTS[subject] ?? subject,
      kind: isPrimary ? 'primary' : explicitNode ? 'bookmark' : 'inferred',
      explicitKey,
      anchorKey: displayAnchor?.key ?? null,
      anchorName: displayAnchor?.name ?? '',
      anchorStage: explicitNode?.stage ?? displayAnchor?.stage ?? curNode?.stage,
      totalCount: kps.length,
      learnedCount,
      oosCount,
      unmarkedCount,
      preCount: preSet.size,
      sucCount: sucSet.size,
      stages,
      summaryText,
    });
  }

  return rows.sort((a, b) => {
    const rank = r => (r.kind === 'primary' ? 0 : r.kind === 'bookmark' ? 1 : 2);
    return rank(a) - rank(b);
  });
}

export function buildStudentSubjectGraph(model, adj, options = {}) {
  const opts = options ?? {};
  const subject = opts.subject;
  const curKey = opts.curKey;
  const subjectBookmarks = opts.subjectBookmarks ?? {};
  const extraLearned = opts.extraLearned ?? new Set();
  const getPlacements = opts.getPlacements ?? null;
  const state = { curKey, subjectBookmarks, extraLearned, courses: opts.courses, enrollment: opts.enrollment };
  const compare = targetKey => opts.courses || opts.enrollment
    ? checkCourseScope({ model, adj, state, targetKey, getPlacements })
    : compareNodeToStudent({ model, adj, curKey, targetKey, extraLearned, getPlacements, subjectBookmarks });
  const hitKeys = new Set(opts.hitKeys ?? []);
  const depth = Math.max(1, Math.min(3, Number(opts.depth) || 2));
  const limit = Math.max(8, Math.min(28, Number(opts.limit) || 20));

  const curNode = model.byKey.get(curKey);
  if (!curNode && !(opts.enrollment && subject)) return { nodes: [], edges: [], anchorKey: null, hasExplicitBookmark: false, totalInSubject: 0 };

  const targetSubject = subject || curNode.subject;
  const explicitKey = progressKey(model, opts, targetSubject, curNode);
  const anchorNode = explicitKey ? model.byKey.get(explicitKey) : pickAnchorForSubject(model, adj, targetSubject, curNode?.stage);
  if (!anchorNode) return { nodes: [], edges: [], anchorKey: null, hasExplicitBookmark: false, totalInSubject: 0 };

  const selected = new Map([[anchorNode.key, { role: 'focus', depth: 0 }]]);
  const walk = (adjMap, role) => {
    const queue = [[anchorNode.key, 0]];
    let head = 0;
    while (head < queue.length && selected.size < limit) {
      const [k, d] = queue[head++];
      if (d >= depth) continue;
      for (const nx of adjMap.get(k) ?? []) {
        const node = model.byKey.get(nx);
        if (!node || node.subject !== targetSubject) continue;
        if (!selected.has(nx) && selected.size < limit) {
          selected.set(nx, { role, depth: d + 1 });
          queue.push([nx, d + 1]);
        }
      }
    }
  };
  walk(adj.pre, 'prerequisite');
  walk(adj.suc, 'successor');

  // Include active question hits in this subject even if they are on a parallel branch
  const syntheticEdges = [];
  for (const hk of hitKeys) {
    const hn = model.byKey.get(hk);
    if (!hn || hn.subject !== targetSubject || selected.has(hk)) continue;
    const cmp = compare(hk);
    const role = cmp.status === 'learned' ? 'prerequisite' : 'successor';
    selected.set(hk, { role, depth: 1, parallelHit: true });
    const hasBookOrder = Boolean(cmp.bookCompare);
    const edgeType = hasBookOrder
      ? 'TEXTBOOK_ORDER'
      : cmp.relation === 'taught'
        ? 'TAUGHT_EXTRA'
        : cmp.relation === 'taught_pre'
          ? 'TAUGHT_PRE'
          : (cmp.status === 'ambiguous' ? 'UNLINKED_HIT' : 'STAGE_INFERRED');
    syntheticEdges.push({
      from: cmp.status === 'learned' ? hn.id : anchorNode.id,
      to: cmp.status === 'learned' ? anchorNode.id : hn.id,
      type: edgeType,
      synthetic: true,
      directed: hasBookOrder,
    });
  }

  // If sparse (< 4 nodes around anchor), add top connected concepts from same subject so the map is still informative
  if (selected.size < 4) {
    const sameStagePool = model.nodes
      .filter(n => n.node_kind === 'knowledge_point' && n.subject === targetSubject && !selected.has(n.key))
      .sort((a, b) => {
        const sa = a.stage === anchorNode.stage ? 0 : 1;
        const sb = b.stage === anchorNode.stage ? 0 : 1;
        const da = (adj.pre.get(a.key)?.length ?? 0) + (adj.suc.get(a.key)?.length ?? 0);
        const db = (adj.pre.get(b.key)?.length ?? 0) + (adj.suc.get(b.key)?.length ?? 0);
        return sa - sb || db - da || a.id - b.id;
      })
      .slice(0, Math.min(8, limit - selected.size));
    for (const n of sameStagePool) {
      const cmp = compare(n.key);
      selected.set(n.key, { role: cmp.status === 'learned' ? 'prerequisite' : 'successor', depth: 1 });
    }
  }

  // Add immediate parent topic of anchor for quiet contextual grounding
  const parentKey = model.graph.parent.get(anchorNode.key);
  if (parentKey && !selected.has(parentKey) && model.byKey.has(parentKey)) {
    selected.set(parentKey, { role: 'topic', depth: 1 });
  }

  const nodes = [];
  const idSet = new Set();
  for (const [k, info] of selected.entries()) {
    const raw = model.byKey.get(k);
    if (!raw) continue;
    idSet.add(raw.id);
    if (info.role === 'topic') {
      nodes.push({ ...raw, role: 'topic', depth: 1, studentState: 'topic', studentLabel: '所属主题', isHit: false });
      continue;
    }
    const isSubjectAnchor = Boolean(explicitKey && k === explicitKey);
    const cmp = compare(k);
    const cls = classifyStudentState(cmp, isSubjectAnchor, extraLearned, k);
    nodes.push({
      ...raw,
      role: info.role,
      depth: info.depth,
      studentState: cls.state,
      studentLabel: cls.label,
      studentStatus: cmp.status,
      studentReason: cmp.reason,
      isHit: hitKeys.has(k),
      isExplicitAnchor: isSubjectAnchor,
    });
  }

  const edges = [
    ...model.edges.filter(e => idSet.has(e.from) && idSet.has(e.to) && (e.type === 'PREREQUISITE' || e.type === 'REFINES')),
    ...syntheticEdges.filter(e => idSet.has(e.from) && idSet.has(e.to)),
  ];

  const totalInSubject = model.nodes.filter(n => n.node_kind === 'knowledge_point' && n.subject === targetSubject).length;
  return {
    nodes,
    edges,
    subject: targetSubject,
    anchorKey: anchorNode.key,
    anchorName: anchorNode.name,
    hasExplicitBookmark: Boolean(explicitKey),
    totalInSubject,
  };
}

function roundedOrthPath(pts, r = 12) {
  if (pts.length < 2) return '';
  if (pts.length === 2) return `M${pts[0].x} ${pts[0].y}L${pts[1].x} ${pts[1].y}`;
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1];
    const d1 = Math.hypot(p1.x - p0.x, p1.y - p0.y), d2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const rad = Math.min(r, d1 / 2, d2 / 2);
    if (rad < 1) { d += `L${p1.x} ${p1.y}`; continue; }
    const sx = p1.x - (p1.x - p0.x) / d1 * rad, sy = p1.y - (p1.y - p0.y) / d1 * rad;
    const ex = p1.x + (p2.x - p1.x) / d2 * rad, ey = p1.y + (p2.y - p1.y) / d2 * rad;
    d += `L${sx} ${sy}Q${p1.x} ${p1.y} ${ex} ${ey}`;
  }
  const last = pts[pts.length - 1];
  return d + `L${last.x} ${last.y}`;
}

export class StudentGraphView {
  constructor(svg, onSelect, tooltip) {
    this.svg = svg;
    this.onSelect = onSelect;
    this.tooltip = tooltip;
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.drag = null;
    svg.addEventListener('wheel', e => {
      e.preventDefault();
      const r = this.svg.getBoundingClientRect();
      this.scale(e.deltaY < 0 ? 1.12 : 1 / 1.12, { x: e.clientX - r.left, y: e.clientY - r.top });
    }, { passive: false });
    svg.addEventListener('pointerdown', e => this.down(e));
    svg.addEventListener('pointermove', e => this.move(e));
    svg.addEventListener('pointerup', e => this.up(e));
    svg.addEventListener('pointercancel', () => { if (this.drag) { this.drag = null; this.update(); } });
    svg.addEventListener('keydown', e => {
      if (e.key === 'Escape') { this.highlight(null); if (this.tooltip) this.tooltip.hidden = true; return; }
      const id = e.target.closest('[data-snode]')?.dataset.snode;
      if (id !== undefined && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        const node = this.nodeById.get(Number(id));
        if (node && node.role !== 'topic') this.onSelect(node);
      }
    });
  }

  highlight(id) {
    this.svg.classList.toggle('has-hover', id !== null);
    if (id === null) {
      this.nodeEls?.forEach(g => g.classList.remove('is-linked'));
      this.lineEls?.forEach(p => p.classList.remove('is-linked'));
      return;
    }
    const linked = this.adj?.get(id) ?? new Set([id]);
    this.nodeEls?.forEach((g, i) => g.classList.toggle('is-linked', linked.has(this.nodes[i].id)));
    this.lineEls?.forEach((p, i) => {
      const e = this.edges[i];
      p.classList.toggle('is-linked', e.from === id || e.to === id);
    });
  }

  showTooltip(n, clientX, clientY) {
    if (!this.tooltip) return;
    this.tooltip.hidden = false;
    const stage = STAGES[n.stage] ?? '';
    const cta = n.role === 'topic' ? '' : ' · 点击操作';
    this.tooltip.textContent = `${n.name} · ${stage} · ${n.studentLabel}${cta}`;
    const r = this.svg.getBoundingClientRect();
    const x = clientX != null ? clientX - r.left + 12 : this.pan.x + n.x * this.zoom + 10;
    const y = clientY != null ? clientY - r.top - 36 : this.pan.y + (n.y - n.h / 2) * this.zoom - 36;
    this.tooltip.style.left = Math.max(10, Math.min(x, this.w - 280)) + 'px';
    this.tooltip.style.top = Math.max(10, Math.min(y, this.h - 42)) + 'px';
  }

  render(data, selectedKey = null) {
    this.data = data;
    this.w = Math.max(this.svg.clientWidth, 320);
    this.h = Math.max(this.svg.clientHeight, 300);
    this.svg.setAttribute('viewBox', `0 0 ${this.w} ${this.h}`);
    this.svg.replaceChildren();
    this.svg.classList.remove('has-hover');
    if (this.tooltip) this.tooltip.hidden = true;

    const defs = el('defs');
    for (const [k, color] of [['learned', '#2f8a68'], ['oos', '#c26b55'], ['topic', '#7d8fa8'], ['unmarked', '#9a9e95'], ['hit', '#34507d']]) {
      const m = el('marker', { id: `sg-arr-${k}`, viewBox: '0 0 10 10', refX: 8.5, refY: 5, markerWidth: 5.5, markerHeight: 5.5, orient: 'auto-start-reverse' });
      m.append(el('path', { d: 'M1 1.6L8.8 5L1 8.4Q2.8 5 1 1.6Z', fill: color }));
      defs.append(m);
    }
    this.svg.append(defs);
    this.group = el('g');
    this.svg.append(this.group);

    const layout = layoutCapsules(data, this.w, this.h);
    this.nodes = layout.nodes;
    this.edges = layout.edges;
    this.nodeById = new Map(this.nodes.map(n => [n.id, n]));
    this.adj = new Map(this.nodes.map(n => [n.id, new Set([n.id])]));
    for (const e of this.edges) {
      this.adj.get(e.from)?.add(e.to);
      this.adj.get(e.to)?.add(e.from);
    }

    this.lineEls = this.edges.map(e => {
      const isTopic = e.type === 'REFINES' || e.a.role === 'topic' || e.b.role === 'topic';
      const isSynth = Boolean(e.synthetic);
      const isHitEdge = e.a.isHit || e.b.isHit;
      const tone = isTopic ? 'topic'
        : isHitEdge ? 'hit'
        : (e.a.studentState === 'oos' || e.b.studentState === 'oos') ? 'oos'
        : (e.a.studentState === 'learned' || e.b.studentState === 'learned' || e.a.studentState === 'taught' || e.b.studentState === 'taught') ? 'learned'
        : 'unmarked';
      const stroke = tone === 'hit' ? '#34507d' : (STATE_PALETTE[tone]?.edge ?? '#9a9e95');
      const showArrow = !isSynth || e.directed === true;
      const lineAttrs = {
        class: `graph-edge sg-edge sg-tone-${tone}${isTopic || isSynth ? ' sg-dashed' : ''}${isHitEdge ? ' sg-hit-edge' : ''}`,
        stroke,
      };
      if (showArrow) lineAttrs['marker-end'] = `url(#sg-arr-${tone})`;
      const line = el('path', lineAttrs);
      const lbl = e.type === 'TEXTBOOK_ORDER'
        ? '教材章节顺序对照'
        : e.type === 'TAUGHT_EXTRA'
          ? '已教会节点（演示中补充学习）'
          : e.type === 'TAUGHT_PRE'
            ? '已教会节点的前置推导（未直接单独教会）'
            : e.type === 'STAGE_INFERRED'
              ? '学段顺序推断（无同册教材章节对照）'
              : e.type === 'UNLINKED_HIT'
                ? '本题命中（暂无先修或教材顺序对照）'
                : relationLabel(e.type);
      line.append(el('title', {}, showArrow ? `${e.a.name} → ${e.b.name}\n${lbl}` : `${e.a.name} · ${e.b.name}\n${lbl}`));
      this.group.append(line);
      return line;
    });

    this.nodeEls = this.nodes.map(n => {
      const st = n.studentState ?? 'unmarked';
      const pal = STATE_PALETTE[st] ?? STATE_PALETTE.unmarked;
      const isFocus = st === 'bookmark';
      const isPicked = selectedKey && n.key === selectedKey;
      const g = el('g', {
        class: `graph-node capsule-node sg-node sg-state-${st}${isFocus ? ' selected' : ''}${n.isHit ? ' sg-is-hit' : ''}${isPicked ? ' sg-is-picked' : ''}`,
        'data-snode': n.id,
        tabindex: n.role === 'topic' ? -1 : 0,
        role: n.role === 'topic' ? 'presentation' : 'button',
        'aria-label': `${n.name}（${n.studentLabel}）`,
      });
      const rx = Math.min(isFocus ? 16 : 13, n.h / 2);
      g.append(el('rect', { x: -n.w / 2 - 6, y: -n.h / 2 - 6, width: n.w + 12, height: n.h + 12, rx: rx + 6, fill: 'transparent' }));
      if (isFocus) {
        g.append(el('rect', { x: -n.w / 2 - 5, y: -n.h / 2 - 5, width: n.w + 10, height: n.h + 10, rx: rx + 4, class: 'node-ring', fill: 'none', stroke: 'rgba(29,31,27,0.16)', 'stroke-width': 1.5 }));
      }
      if (n.isHit || isPicked) {
        g.append(el('rect', {
          x: -n.w / 2 - 5,
          y: -n.h / 2 - 5,
          width: n.w + 10,
          height: n.h + 10,
          rx: rx + 4,
          fill: 'none',
          stroke: n.isHit ? '#34507d' : '#1d1f1b',
          'stroke-width': 2,
          'stroke-dasharray': n.isHit && !isFocus ? '4 2.5' : 'none',
        }));
      }
      g.append(el('rect', {
        x: -n.w / 2,
        y: -n.h / 2,
        width: n.w,
        height: n.h,
        rx,
        class: 'node-pill',
        fill: pal.fill,
        stroke: pal.stroke,
        'stroke-width': isFocus || st === 'taught' ? 1.5 : 1.15,
      }));
      g.append(el('circle', { cx: -n.w / 2 + 16, cy: 0, r: isFocus ? 4.2 : 3.8, class: 'node-dot', fill: pal.dot }));
      const text = el('text', {
        'text-anchor': 'middle',
        x: 8,
        y: n.lines.length === 1 ? 4.8 : -(n.fontSize + 3) / 2 + 4.8,
        class: 'node-label',
        fill: pal.text,
        'font-size': n.fontSize,
        'font-weight': isFocus || n.isHit ? 600 : 500,
      });
      n.lines.forEach((line, i) => text.append(el('tspan', { x: 8, dy: i ? n.fontSize + 3 : 0 }, line)));
      g.append(text);
      if (n.isHit) {
        const bx = n.w / 2 - 30, by = -n.h / 2 - 19;
        g.append(el('rect', { x: bx, y: by, width: 34, height: 17, rx: 8.5, fill: '#34507d', stroke: '#faf9f5', 'stroke-width': 2 }));
        g.append(el('text', { x: bx + 17, y: by + 11.8, 'text-anchor': 'middle', fill: '#fffefa', 'font-size': 9.5, 'font-weight': 600 }, '本题'));
      }
      g.append(el('title', {}, `${n.name} · ${n.studentLabel}`));
      g.addEventListener('pointerenter', e => { if (this.drag) return; this.highlight(n.id); this.showTooltip(n, e.clientX, e.clientY); });
      g.addEventListener('pointerleave', () => { this.highlight(null); if (this.tooltip) this.tooltip.hidden = true; });
      this.group.append(g);
      return g;
    });

    this.fit();
    this.update();
  }

  update() {
    this.nodeEls?.forEach((g, i) => g.setAttribute('transform', `translate(${this.nodes[i].x},${this.nodes[i].y})`));
    const mainNodes = this.nodes.filter(n => n.role !== 'topic');
    const skyY = mainNodes.length ? Math.min(...mainNodes.map(n => n.y - n.h / 2)) - 24 : -70;
    const colExtents = new Map();
    for (const n of mainNodes) {
      const cur = colExtents.get(n.rank) ?? { minX: Infinity, maxX: -Infinity };
      cur.minX = Math.min(cur.minX, n.x - n.w / 2);
      cur.maxX = Math.max(cur.maxX, n.x + n.w / 2);
      colExtents.set(n.rank, cur);
    }

    let topicIdx = 0;
    this.lineEls?.forEach((p, i) => {
      const e = this.edges[i], a = e.a, b = e.b;
      if (b.role === 'topic' || a.role === 'topic') {
        const child = a.role === 'topic' ? b : a, topic = a.role === 'topic' ? a : b;
        const tx = topic.x + ((topicIdx % 3) - 1) * 12, ty = topic.y + topic.h / 2 + 6;
        const laneY = skyY - (topicIdx % 3) * 6;
        topicIdx++;
        const pts = [{ x: child.x, y: child.y - child.h / 2 - 5 }, { x: child.x, y: laneY }, { x: tx, y: laneY }, { x: tx, y: ty }];
        p.setAttribute('d', roundedOrthPath(a.role === 'topic' ? pts.reverse() : pts, 10));
        return;
      }
      if (Math.abs(b.x - a.x) < Math.max(a.w, b.w) * 0.55) {
        const dy = b.y - a.y;
        p.setAttribute('d', `M${a.x} ${a.y + Math.sign(dy || 1) * (a.h / 2 + 4)}L${b.x} ${b.y - Math.sign(dy || 1) * (b.h / 2 + 6)}`);
        return;
      }
      const dir = b.x >= a.x ? 1 : -1;
      const sx = a.x + dir * (a.w / 2 + (a.studentState === 'bookmark' ? 7 : 4));
      const tx = b.x - dir * (b.w / 2 + (b.studentState === 'bookmark' ? 8 : 6));
      if (e.waypoints?.length && !this.drag) {
        const pts = [{ x: sx, y: a.y }, ...e.waypoints.map(w => ({ x: w.x, y: w.y })), { x: tx, y: b.y }];
        let d = `M${pts[0].x} ${pts[0].y}`;
        for (let k = 0; k < pts.length - 1; k++) {
          const p0 = pts[k], p1 = pts[k + 1], mx = (p0.x + p1.x) / 2;
          d += `C${mx} ${p0.y} ${mx} ${p1.y} ${p1.x} ${p1.y}`;
        }
        p.setAttribute('d', d);
        return;
      }
      const aExt = colExtents.get(a.rank), bExt = colExtents.get(b.rank);
      const L = dir > 0 ? Math.max(sx + 6, (aExt?.maxX ?? sx) + 8) : Math.min(sx - 6, (aExt?.minX ?? sx) - 8);
      const R = dir > 0 ? Math.min(tx - 6, (bExt?.minX ?? tx) - 8) : Math.max(tx + 6, (bExt?.maxX ?? tx) + 8);
      if ((dir > 0 && R > L + 8) || (dir < 0 && L > R + 8)) {
        const mid = (L + R) / 2;
        p.setAttribute('d', `M${sx} ${a.y}H${L}C${mid} ${a.y} ${mid} ${b.y} ${R} ${b.y}H${tx}`);
        return;
      }
      const ctrl = Math.max(26, Math.abs(tx - sx) * 0.45) * dir;
      p.setAttribute('d', `M${sx} ${a.y}C${sx + ctrl} ${a.y} ${tx - ctrl} ${b.y} ${tx} ${b.y}`);
    });
  }

  apply() { this.group?.setAttribute('transform', `translate(${this.pan.x},${this.pan.y}) scale(${this.zoom})`); }
  scale(factor, anchor) {
    const next = Math.min(2.6, Math.max(Math.min(0.4, (this.fitZoom ?? 1) * 0.7), this.zoom * factor));
    const ratio = next / this.zoom;
    const ax = anchor?.x ?? this.w / 2, ay = anchor?.y ?? this.h / 2;
    this.pan = { x: ax - (ax - this.pan.x) * ratio, y: ay - (ay - this.pan.y) * ratio };
    this.zoom = next;
    this.apply();
  }
  fit() {
    const fitted = capsuleFit(this.nodes ?? [], this.w, this.h);
    this.zoom = fitted.zoom;
    this.fitZoom = fitted.zoom;
    this.pan = fitted.pan;
    this.apply();
  }
  down(e) {
    if (e.button !== 0) return;
    const id = e.target.closest('[data-snode]')?.dataset.snode;
    this.drag = { id: id == null ? null : Number(id), startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, moved: false };
    this.svg.setPointerCapture(e.pointerId);
    this.highlight(null);
    if (this.tooltip) this.tooltip.hidden = true;
  }
  move(e) {
    if (!this.drag) return;
    if (!this.drag.moved && Math.hypot(e.clientX - this.drag.startX, e.clientY - this.drag.startY) < 6) return;
    this.drag.moved = true;
    const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
    this.drag.x = e.clientX;
    this.drag.y = e.clientY;
    if (this.drag.id !== null) {
      const n = this.nodeById.get(this.drag.id);
      n.x += dx / this.zoom;
      n.y += dy / this.zoom;
      this.update();
    } else {
      this.pan.x += dx;
      this.pan.y += dy;
      this.apply();
    }
  }
  up(e) {
    if (!this.drag) return;
    const d = this.drag;
    this.drag = null;
    if (this.svg.hasPointerCapture(e.pointerId)) this.svg.releasePointerCapture(e.pointerId);
    if (d.moved && d.id !== null) this.update();
    if (!d.moved && d.id !== null) {
      const node = this.nodeById.get(d.id);
      if (node && node.role !== 'topic') this.onSelect(node);
    }
  }
}
