import { PacingSchema } from './schema.js';

export interface Pacing {
  /** Typical played length [min, max] of a static / silent shot. */
  hold_sec: [number, number];
  /** A static / silent shot longer than this is too long. */
  max_static_sec: number;
  /** The same for moments with speech or action. */
  max_action_sec: number;
}

/** Used when the brief says nothing. */
export const DEFAULT_PACING: Pacing = { hold_sec: [2, 3], max_static_sec: 8, max_action_sec: 20 };

/** The pacing of a brief (stored briefs are untyped JSON): its own values, the defaults for the rest or for an invalid pacing. */
export function pacingOf(brief: unknown): Pacing {
  const raw = brief && typeof brief === 'object' ? (brief as { pacing?: unknown }).pacing : undefined;
  const parsed = PacingSchema.safeParse(raw ?? {});
  const p = parsed.success ? parsed.data : {};
  return {
    hold_sec: p.hold_sec ? [p.hold_sec[0], p.hold_sec[1]] : [...DEFAULT_PACING.hold_sec],
    max_static_sec: p.max_static_sec ?? DEFAULT_PACING.max_static_sec,
    max_action_sec: p.max_action_sec ?? DEFAULT_PACING.max_action_sec,
  };
}
