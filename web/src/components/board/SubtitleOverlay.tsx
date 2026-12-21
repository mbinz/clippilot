import { useMemo } from 'react';
import { cueAt, cuesForRange, useSentences, useSubtitlesOn } from '../../board/subtitles';

interface Props {
  clipId: number | null | undefined;
  /** The moment's range, for the "…" cut-off marks. */
  a: number;
  b: number;
  /** Playhead in clip seconds. */
  t: number;
}

/** Review-only subtitle over the picture (never exported): the spoken sentence at the playhead. */
export function SubtitleOverlay({ clipId, a, b, t }: Props) {
  const on = useSubtitlesOn();
  const sentences = useSentences(on ? clipId : null);
  const cues = useMemo(() => cuesForRange(sentences, a, b), [sentences, a, b]);
  const cue = on ? cueAt(cues, t) : null;
  if (!cue) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-4">
      <span className="line-clamp-2 max-w-[90%] rounded-md bg-black/45 px-2.5 py-1 text-center text-base font-semibold leading-snug text-white [text-shadow:0_1px_6px_#000]">
        {cue.text}
      </span>
    </div>
  );
}
