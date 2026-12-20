// Pure star / timeline / shake label logic of the board (no React, no DOM).
// Tested in tests/unit/web/board-drawer.test.ts; ported from mockups/scene-board-v3.html.
import { isHero, type PoolMoment, type UsageEntry } from './pool';

export const MIN_TRIM_SEC = 0.5;

type TierLike = { tier: string; user_tier?: string | null };

/** What the star button sends: hero, or back to the AI tier (null), or solid when the AI itself starred it. */
export function starTarget(m: TierLike & { ai_tier: string }): 'hero' | 'solid' | null {
  if (isHero(m as Pick<PoolMoment, 'tier' | 'user_tier'>)) return m.ai_tier === 'hero' ? 'solid' : null;
  return m.ai_tier === 'hero' ? null : 'hero';
}

export const starLabel = (m: TierLike): string =>
  `${m.tier === 'hero' || m.user_tier === 'hero' ? '★ Starred' : '☆ Star'}${m.user_tier ? ' · yours' : ''}`;

/* ---------- timeline / player labels ---------- */

const f1 = (s: number): string => `${s.toFixed(1)} s`;
export const fmtClock = (sec: number): string => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function rangeLabel(
  m: { start_sec: number; end_sec: number; ai_start_sec: number; ai_end_sec: number; speed: number },
  editable: boolean,
): string {
  const changed = Math.abs(m.start_sec - m.ai_start_sec) > 0.05 || Math.abs(m.end_sec - m.ai_end_sec) > 0.05;
  const slowed = m.speed !== 1 ? ` → ${f1((m.end_sec - m.start_sec) / m.speed)} at ${Math.round(m.speed * 100)} %` : '';
  return `${f1(m.start_sec)} – ${f1(m.end_sec)}${slowed}${changed ? ' · changed by you' : ''}${editable ? ' · drag the edges' : ''}`;
}

export const playLabel = (t: number, duration: number, free: boolean): string =>
  `${fmtClock(t)} / ${fmtClock(duration)} · ${free ? 'playing on' : 'looping'}`;

export const isValidTrim = (a: number, b: number): boolean => b - a >= MIN_TRIM_SEC - 1e-9;

/* ---------- tiles ---------- */

/** Bold in-story frame of a tile: green + check = yours, violet = AI's pick; "scene·panel" when in another scene. */
export function storyMark(u: UsageEntry | undefined, currentSceneIndex: number): { tone: 'mine' | 'ai'; badge: string } | null {
  if (!u) return null;
  const mine = u.source === 'user';
  const where = u.sceneIndex === currentSceneIndex ? `${u.panelNo}` : `${u.sceneIndex + 1}·${u.panelNo}`;
  return { tone: mine ? 'mine' : 'ai', badge: `${mine ? '✓ ' : ''}${where}` };
}

/* ---------- shakes (single jolts measured on the clip) ---------- */

export interface ShakeInfo {
  start: number;
  end: number;
  peak_at: number;
  /** Peak shake speed, % of frame width per second. */
  strength: number;
  jump_pct: number;
  jump_px: number;
  confidence: 'high' | 'low';
  moving_scene: boolean;
}

export interface ShakeMark { left: number; width: number; low: boolean; at: number }

/** Ticks on the clip timeline (in % of the clip) for the shakes overlapping the visible range `range`. */
export function shakeMarks(
  shakes: ShakeInfo[] | null | undefined,
  range: { a: number; b: number },
  duration: number,
): ShakeMark[] {
  if (!shakes || duration <= 0) return [];
  return shakes
    .filter((k) => k.start < range.b && k.end > range.a)
    .map((k) => ({
      left: (k.start / duration) * 100,
      width: Math.max(((k.end - k.start) / duration) * 100, 0.3),
      low: k.confidence === 'low',
      at: k.peak_at,
    }));
}

const clock1 = (sec: number): string => {
  const m = Math.floor(sec / 60);
  return `${m}:${(sec - m * 60).toFixed(1).padStart(4, '0')}`;
};

/** One quiet line per shake: "Shake 0:04.2 · jump 3 % (58 px) · low confidence — moving scene". */
export function shakeLine(k: ShakeInfo): string {
  const pct = k.jump_pct >= 1 ? String(Math.round(k.jump_pct)) : k.jump_pct.toFixed(1);
  const low = k.confidence === 'low' ? ` · low confidence${k.moving_scene ? ' — moving scene' : ''}` : '';
  return `Shake ${clock1(k.peak_at)} · jump ${pct} % (${Math.round(k.jump_px)} px)${low}`;
}

/** The jitter band line of the drawer's motion block, or null when the moment is not measured. */
export function jitterLine(j: { score: number; band: string } | null | undefined): string | null {
  return j ? `Jitter ${j.band} · ${j.score.toFixed(2)} %` : null;
}

/** Shake fit result of a moment as the drawer prints it ("Shake kept - note" / "Shake trimmed out"); null when clean or not checked. */
export function shakeFitLine(m: { shake_status?: string | null; shake_note?: string | null }): string | null {
  if (m.shake_status === 'fixed') return 'Shake trimmed out';
  if (m.shake_status === 'kept') return m.shake_note ? `Shake kept \u2014 ${m.shake_note}` : 'Shake kept';
  return null;
}

/**
 * Tooltip of the small neutral icon on a tile, or null when there is none: the moment's jitter band is `shaky`, it
 * contains a high-confidence shake, or the shake fit kept a shake in it (details live in the drawer).
 */
export function shakeHint(m: {
  jitter?: { score: number; band: string } | null; shakes?: ShakeInfo[] | null; shake_status?: string | null; shake_note?: string | null;
}): string | null {
  const shaky = m.jitter?.band === 'shaky';
  const high = (m.shakes ?? []).filter((k) => k.confidence === 'high');
  const kept = m.shake_status === 'kept';
  if (!shaky && high.length === 0 && !kept) return null;
  const lines = [shaky ? jitterLine(m.jitter) : null, ...high.map(shakeLine), kept ? shakeFitLine(m) : null].filter((l): l is string => l !== null);
  return `${shaky ? 'Shaky' : 'Shake'} \u00b7 ${lines.join(' \u00b7 ')}`;
}
