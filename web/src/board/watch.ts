/** Watch (BT2): the play sequence of the cut or one scene, pure. */
import type { BoardPanel, BoardScene } from './types';
import { panelRange, type PanelRange } from './logic';

export interface WatchItem {
  sceneIndex: number;
  panelIndex: number;
  panelId: number;
  range: PanelRange;
  src: string;
  /** Clip fps, for the exact last-frame advance (null = unknown). */
  fps: number | null;
  /** First shot of its scene in this sequence (scene title shows here). */
  firstOfScene: boolean;
}

function panelFps(p: BoardPanel): number | null {
  return p.clip?.fps ?? p.candidates[0]?.clip?.fps ?? null;
}

function panelSrc(p: BoardPanel): string | null {
  if (p.state === 'filled') return p.clip?.proxy_url ?? null;
  if (p.state === 'candidates' && p.candidates.length) {
    const c = p.candidates[0];
    return c.proxy_url ?? c.clip?.proxy_url ?? null;
  }
  return null;
}

/** Shots in play order. Gaps and panels without a proxy are skipped; a CHOOSE panel plays its first candidate. */
export function watchSeq(scenes: BoardScene[], sceneId?: number): WatchItem[] {
  const out: WatchItem[] = [];
  scenes.forEach((s, sceneIndex) => {
    if (sceneId !== undefined && s.id !== sceneId) return;
    let first = true;
    s.panels.forEach((p, panelIndex) => {
      const range = panelRange(p);
      const src = panelSrc(p);
      if (!range || !src) return;
      out.push({ sceneIndex, panelIndex, panelId: p.id, range, src, fps: panelFps(p), firstOfScene: first });
      first = false;
    });
  });
  return out;
}

/** Previous / next shot, clamped. */
export function stepShot(i: number, dir: -1 | 1, length: number): number {
  return Math.max(0, Math.min(Math.max(0, length - 1), i + dir));
}

/** "Beach day · shot 3 of 7" (counts all panels of the scene, gaps included). */
export function whereLabel(item: WatchItem, scenes: BoardScene[]): string {
  const s = scenes[item.sceneIndex];
  return `${s.name} · shot ${item.panelIndex + 1} of ${s.panels.length}`;
}
