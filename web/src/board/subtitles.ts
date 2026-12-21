/** Subtitles while watching (BT-S): review only, never exported. Pure helpers + a per-session transcript cache. */
import { useEffect, useState } from 'react';
import { fetchTranscript } from './api';

export interface Cue {
  start: number;
  end: number;
  text: string;
}

const KEY = 'clippilot.subtitles';
export const MAX_CHARS = 84;

/** The sentence with `start <= t < end`, else null. */
export function cueAt(cues: Cue[], t: number): Cue | null {
  return cues.find((c) => c.start <= t && t < c.end) ?? null;
}

/** Splits a long sentence at word boundaries into chunks <= max chars; time shares are proportional to length. */
export function splitCue(cue: Cue, max = MAX_CHARS): Cue[] {
  if (cue.text.length <= max) return [cue];
  const chunks: string[] = [];
  let line = '';
  for (const w of cue.text.split(/\s+/).filter(Boolean)) {
    if (line && line.length + 1 + w.length > max) {
      chunks.push(line);
      line = w;
    } else {
      line = line ? `${line} ${w}` : w;
    }
  }
  if (line) chunks.push(line);
  const total = chunks.reduce((s, x) => s + x.length, 0);
  const span = cue.end - cue.start;
  let acc = 0;
  return chunks.map((text, i) => {
    const start = cue.start + (span * acc) / total;
    acc += text.length;
    const end = i === chunks.length - 1 ? cue.end : cue.start + (span * acc) / total;
    return { start, end, text };
  });
}

/** The sentence text with "…" where the moment [a, b] cuts it off. */
export function cutMarks(cue: Cue, a: number, b: number): string {
  return `${cue.start < a ? '…' : ''}${cue.text}${cue.end > b ? '…' : ''}`;
}

/** Cues of a moment range: cut marks on the whole sentence first, then split; first chunk gets the prefix, last the suffix. */
export function cuesForRange(sentences: Cue[], a: number, b: number): Cue[] {
  return sentences.flatMap((s) => {
    const marked = cutMarks(s, a, b);
    const pre = marked.startsWith('…') && !s.text.startsWith('…') ? '…' : '';
    const post = marked.endsWith('…') && !s.text.endsWith('…') ? '…' : '';
    const parts = splitCue(s);
    return parts.map((p, i) => ({
      ...p,
      text: `${i === 0 ? pre : ''}${p.text}${i === parts.length - 1 ? post : ''}`,
    }));
  });
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function subtitlesOn(storage: Store): boolean {
  try {
    return storage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Flips the stored setting; returns the new value. */
export function toggleSubtitles(storage: Store): boolean {
  const next = !subtitlesOn(storage);
  try {
    storage.setItem(KEY, next ? 'on' : 'off');
  } catch { /* view setting only */ }
  return next;
}

// ---- browser glue (UI-only, not unit-tested) ----

const cache = new Map<number, Promise<Cue[]>>();

/** Sentences of a clip, fetched once per session; a failed fetch = no subtitles. */
export function loadSentences(clipId: number): Promise<Cue[]> {
  let p = cache.get(clipId);
  if (!p) {
    p = fetchTranscript(clipId).then((r) => r.segments ?? []).catch(() => []);
    cache.set(clipId, p);
  }
  return p;
}

export function useSentences(clipId: number | null | undefined): Cue[] {
  const [cues, setCues] = useState<Cue[]>([]);
  useEffect(() => {
    let live = true;
    setCues([]);
    if (clipId != null) void loadSentences(clipId).then((c) => live && setCues(c));
    return () => { live = false; };
  }, [clipId]);
  return cues;
}

const EVENT = 'clippilot:subtitles';

/** Subtitles on / off, shared by every player; `C` toggles. */
export function useSubtitlesOn(): boolean {
  const [on, setOn] = useState(() => subtitlesOn(localStorage));
  useEffect(() => {
    const h = () => setOn(subtitlesOn(localStorage));
    window.addEventListener(EVENT, h);
    return () => window.removeEventListener(EVENT, h);
  }, []);
  return on;
}

export function toggleSubtitlesEverywhere(): void {
  toggleSubtitles(localStorage);
  window.dispatchEvent(new Event(EVENT));
}
