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

/** What a video slot is cued to: same source, in point and speed = the same ready frame. */
export const cueKey = (item: WatchItem): string => `${item.src}|${item.range.a}|${item.range.speed}`;

export type Slot = 0 | 1;
/** Two stacked <video>s: `active` is shown, the other is paused on `cued` (the next shot's in point) or nothing. */
export interface Deck { active: Slot; cued: string | null }
export interface DeckStepResult {
  /** Slot that plays the current shot. */
  play: Slot;
  /** true: `play` was already cued (seamless cut); false: load + seek `play` in place. */
  swap: boolean;
  /** The other slot, which gets the next shot. */
  cue: Slot;
  cueKey: string | null;
  /** The cue slot must be (re)loaded/seeked to `cueKey`. */
  recue: boolean;
  deck: Deck;
}

/** Double buffering for Watch: on moving to `curKey`, play the cued slot if it holds that shot, then cue `nextKey` in the other. */
export function deckStep(deck: Deck, curKey: string, nextKey: string | null): DeckStepResult {
  const swap = deck.cued !== null && deck.cued === curKey;
  const play: Slot = swap ? (deck.active === 0 ? 1 : 0) : deck.active;
  const cue: Slot = play === 0 ? 1 : 0;
  // The freed slot after a swap has played past its in point; without a swap the other slot is still where it was cued.
  const recue = nextKey !== null && (swap || deck.cued !== nextKey);
  return { play, swap, cue, cueKey: nextKey, recue, deck: { active: play, cued: nextKey } };
}

/** Strip thumbnail box in px, 16:9. Fixed so it never depends on the poster's natural size (Safari spaced the thumbs apart). */
export const stripThumbSize = (height: number): { width: number; height: number } => ({ width: Math.round((height * 16) / 9), height });
