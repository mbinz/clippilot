// Pure logic of the panel view (BE2): candidate row, row end, swap, panel navigation. No React, no DOM.
// Tested in tests/unit/web/board-panelview.test.ts.
import {
  isHero, isOut, panelMomentId, recTime, usage,
  type PoolMoment, type PoolPanel,
} from './pool';

export interface PVTree {
  scenes: { id: number; event_id?: number | null; panels: PoolPanel[] }[];
}

export type GroupKey = 'ai' | 'similar' | 'star' | 'look' | 'single' | 'more' | 'hidden';

export interface Candidate {
  id: number;
  group: GroupKey;
  /** Set when the moment is used in another panel ("in panel N"). */
  inPanel: { panelId: number; sceneIndex: number; panelNo: number } | null;
}

export interface CGroup {
  key: GroupKey;
  /** "Similar takes k" for look groups of an empty panel (1-based). */
  index?: number;
  items: Candidate[];
}

export interface CandidateGroups {
  /** Always-visible groups, in order (an empty Similar takes group stays on a filled panel: "No similar takes"). */
  groups: CGroup[];
  /** "More from <event>": collapsed behind a link unless `moreOpen`; null when empty / not applicable. */
  more: CGroup | null;
  /** More starts expanded: every group before it is empty. */
  moreOpen: boolean;
  /** 👎 moments that would belong to a group; behind "+ N hidden". null when none. */
  hidden: CGroup | null;
}

/** Recording time the panel's spot stands for: its own moment, else the neighbours' midpoint, else the scene's first time. */
function spotTime(panel: PoolPanel, scene: PVTree['scenes'][number], byId: Map<number, PoolMoment>, moments: PoolMoment[]): number {
  const timeOf = (p: PoolPanel | undefined): number | null => {
    const id = p ? panelMomentId(p) : null;
    const m = id == null ? undefined : byId.get(id);
    return m ? recTime(m) : null;
  };
  const own = timeOf(panel);
  if (own !== null) return own;
  const i = scene.panels.findIndex((p) => p.id === panel.id);
  const prev = i > 0 ? timeOf(scene.panels[i - 1]) : null;
  const next = i >= 0 ? timeOf(scene.panels[i + 1]) : null;
  if (prev !== null && next !== null) return (prev + next) / 2;
  if (prev !== null || next !== null) return (prev ?? next)!;
  const times = scene.panels.map(timeOf).filter((t): t is number => t !== null);
  if (times.length) return Math.min(...times);
  const inEvent = moments.filter((m) => !isOut(m) && m.clip.event_id === scene.event_id).map(recTime);
  return inEvent.length ? Math.min(...inEvent) : 0;
}

/**
 * Candidates for the right-hand player, grouped (BT3). Filled / CHOOSE panel: AI picks (CHOOSE only) · Similar takes ·
 * ★ from the event · More from the event. Empty panel: the event's moments by look group (>= 2 = Similar takes k, else
 * Single takes). Never the panel's own moment or a moment of another panel of the same scene. Moments used in other
 * scenes carry their mark and are left out of More and of the empty-panel groups. Rejected (👎) moments go to `hidden`;
 * hidden clips are dropped.
 */
export function candidateGroups(panel: PoolPanel, tree: PVTree, moments: PoolMoment[]): CandidateGroups {
  const byId = new Map(moments.map((m) => [m.id, m]));
  const used = usage(tree);
  const scene = tree.scenes.find((s) => s.panels.some((p) => p.id === panel.id));
  const ownId = panelMomentId(panel);
  const own = ownId == null ? null : byId.get(ownId) ?? null;

  const sameScene = new Set<number>();
  for (const p of scene?.panels ?? []) {
    if (p.id === panel.id) continue;
    const mid = panelMomentId(p);
    if (mid != null) sameScene.add(mid);
    for (const c of p.candidates) sameScene.add(c.id);
  }
  const seen = new Set<number>([...sameScene, ...(ownId == null ? [] : [ownId])]);
  const clipHidden = (m: PoolMoment) => !!m.clip.hidden;
  const rejected = (m: PoolMoment) => m.status === 'rejected' && !clipHidden(m);
  const cand = (m: PoolMoment, group: GroupKey): Candidate => {
    const u = used[m.id];
    return { id: m.id, group, inPanel: u ? { panelId: u.panelId, sceneIndex: u.sceneIndex, panelNo: u.panelNo } : null };
  };
  const hiddenRaw: PoolMoment[] = [];
  /** Adds to `into` unless seen / out; rejected ones are collected for the hidden group instead. */
  const add = (m: PoolMoment | undefined, group: GroupKey, into: Candidate[]): void => {
    if (!m || seen.has(m.id) || clipHidden(m)) return;
    seen.add(m.id);
    if (rejected(m)) hiddenRaw.push(m);
    else into.push(cand(m, group));
  };

  const eventId = scene?.event_id ?? own?.clip.event_id ?? null;
  const inEvent = (m: PoolMoment) => eventId !== null && m.clip.event_id === eventId;
  const finish = (groups: CGroup[], more: CGroup | null, moreOpen: boolean, spot: number): CandidateGroups => {
    hiddenRaw.sort((a, b) => Math.abs(recTime(a) - spot) - Math.abs(recTime(b) - spot) || a.id - b.id);
    return {
      groups,
      more: more && more.items.length ? more : null,
      moreOpen,
      hidden: hiddenRaw.length ? { key: 'hidden', items: hiddenRaw.map((m) => cand(m, 'hidden')) } : null,
    };
  };

  if (panel.state === 'gap' || !own) {
    // Empty panel: the event's moments grouped by look.
    const spot = scene ? spotTime(panel, scene, byId, moments) : 0;
    const pool: PoolMoment[] = [];
    for (const m of [...moments].sort((a, b) => recTime(a) - recTime(b) || a.id - b.id)) {
      if (!inEvent(m)) continue;
      if (rejected(m)) { add(m, 'single', []); continue; }
      if (seen.has(m.id) || isOut(m) || used[m.id]) continue;
      pool.push(m);
    }
    const byLook = new Map<number, PoolMoment[]>();
    for (const m of pool) if (m.look_group != null) (byLook.get(m.look_group) ?? byLook.set(m.look_group, []).get(m.look_group)!).push(m);
    const inGroup = new Set<number>();
    const looks = [...byLook.values()].filter((g) => g.length >= 2);
    for (const g of looks) for (const m of g) inGroup.add(m.id);
    const ordered = (g: PoolMoment[]) => [...g].sort((a, b) => Number(isHero(b)) - Number(isHero(a)) || recTime(a) - recTime(b) || a.id - b.id);
    looks.sort((a, b) => Number(a.some(isHero)) < Number(b.some(isHero)) ? 1 : Number(a.some(isHero)) > Number(b.some(isHero)) ? -1 : recTime(a[0]) - recTime(b[0]));
    const groups: CGroup[] = looks.map((g, i) => ({ key: 'look' as const, index: i + 1, items: ordered(g).map((m) => cand(m, 'look')) }));
    const singles = ordered(pool.filter((m) => !inGroup.has(m.id)));
    if (singles.length) groups.push({ key: 'single', items: singles.map((m) => cand(m, 'single')) });
    return finish(groups, null, false, spot);
  }

  const spot = scene ? spotTime(panel, scene, byId, moments) : recTime(own);
  const dist = (a: PoolMoment, b: PoolMoment) => Math.abs(recTime(a) - spot) - Math.abs(recTime(b) - spot) || a.id - b.id;

  const ai: Candidate[] = [];
  if (panel.state === 'candidates') for (const c of panel.candidates) add(byId.get(c.id), 'ai', ai);
  const similar: Candidate[] = [];
  for (const id of own.similar_ids ?? []) if (id !== own.id) add(byId.get(id), 'similar', similar);

  const pool = moments.filter((m) => inEvent(m) && !seen.has(m.id)).sort((a, b) => Number(isHero(b)) - Number(isHero(a)) || dist(a, b));
  const star: Candidate[] = [];
  const more: Candidate[] = [];
  for (const m of pool) {
    if (isHero(m)) add(m, 'star', star);
    else if (!used[m.id]) add(m, 'more', more);
    else if (rejected(m)) add(m, 'more', more); // rejected: hidden either way
  }

  const groups: CGroup[] = [];
  if (panel.state === 'candidates' && ai.length) groups.push({ key: 'ai', items: ai });
  groups.push({ key: 'similar', items: similar });
  if (star.length) groups.push({ key: 'star', items: star });
  const moreOpen = more.length > 0 && groups.every((g) => g.items.length === 0);
  return finish(groups, { key: 'more', items: more }, moreOpen, spot);
}

/** Header text of a group ("★ from Creperie · 3"). */
export function groupTitle(g: CGroup, eventName: string): string {
  const n = g.items.length;
  switch (g.key) {
    case 'ai': return `AI picks · ${n}`;
    case 'similar': return n ? `Similar takes · ${n}` : 'No similar takes';
    case 'star': return `★ from ${eventName} · ${n}`;
    case 'look': return `Similar takes ${g.index ?? ''} · ${n}`;
    case 'single': return `Single takes · ${n}`;
    case 'more': return `More from ${eventName} · ${n}`;
    case 'hidden': return `Hidden · 👎 · ${n}`;
  }
}

/** Visible candidate ids in group order, for ←/→ (More / Hidden only when expanded). */
export function flatOrder(g: CandidateGroups, open: { more?: boolean; hidden?: boolean }): number[] {
  const out = g.groups.flatMap((x) => x.items.map((c) => c.id));
  if (g.more && (open.more || g.moreOpen)) out.push(...g.more.items.map((c) => c.id));
  if (g.hidden && open.hidden) out.push(...g.hidden.items.map((c) => c.id));
  return out;
}

/** Index of the last panel of the row `panelIndex` sits in (the panel view goes right after it); the last row may be short. */
export function rowEnd(panelIndex: number, perRow: number, count: number): number {
  const n = Math.max(1, perRow);
  return Math.min((Math.floor(panelIndex / n) + 1) * n, count) - 1;
}

/** Right-hand candidate after "use this": the moment that was in the panel (swap back = one more use), else the first of the new row. */
export function afterUse(prevMomentId: number | null, row: readonly { id: number }[]): number | null {
  return prevMomentId ?? row[0]?.id ?? null;
}

/** The next / previous panel in cut order (crossing scenes), or null at the ends. */
export function nextPanel(tree: PVTree, panelId: number, dir: 1 | -1): number | null {
  const all = tree.scenes.flatMap((s) => s.panels.map((p) => p.id));
  const i = all.indexOf(panelId);
  if (i < 0) return null;
  return all[i + dir] ?? null;
}
