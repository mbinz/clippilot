import { useEffect, useMemo, useRef, useState } from 'react';
import type { BoardMoment, BoardScene } from '../../board/types';
import { cueKey, deckStep, stepShot, stripThumbSize, watchSeq, whereLabel, type Deck, type Slot, type WatchItem } from '../../board/watch';
import { frameEndReached, frameSec, useFrameWatch } from '../../board/frameWatch';
import { stopHoverPlayback } from './VideoThumb';
import { panelMedia } from './media';
import { SubtitleOverlay } from './SubtitleOverlay';
import { btn, btnPrimary, btnGhost, kbd } from './ui';

interface Props {
  scenes: BoardScene[];
  /** Watch this scene only; undefined = the whole cut. */
  sceneId?: number;
  momentsById: Map<number, BoardMoment>;
  onClose: () => void;
  /** `S` / "Swap this shot": closes Watch and opens the shot's panel. */
  onSwap: (panelId: number) => void;
}

const THUMB = stripThumbSize(52);

/** Full-screen Watch: plays the cut (or one scene) shot by shot at panel speed, with a filmstrip to jump around. */
export function WatchOverlay({ scenes, sceneId, momentsById, onClose, onSwap }: Props) {
  const seq = useMemo(() => watchSeq(scenes, sceneId), [scenes, sceneId]);
  const [k, setK] = useState(0);
  const [paused, setPaused] = useState(false);
  const [ended, setEnded] = useState(false);
  const [now, setNow] = useState(0);
  const [title, setTitle] = useState<string | null>(null);
  // Double buffering: two stacked videos; the hidden one waits paused on the next shot's in point, so the cut is a swap, not a load + seek.
  const v0 = useRef<HTMLVideoElement>(null);
  const v1 = useRef<HTMLVideoElement>(null);
  const vids = [v0, v1] as const;
  const [active, setActive] = useState<Slot>(0);
  /** Slot on top (visible): follows `active` once its frame is ready, so a not-yet-cued video never flashes an old frame. */
  const [shown, setShown] = useState<Slot>(0);
  const activeRef = useRef<Slot>(0);
  const deck = useRef<Deck>({ active: 0, cued: null });
  const pending = useRef<[(() => void) | null, (() => void) | null]>([null, null]);
  const showGen = useRef(0);
  const muted = useRef(false);
  const videoRef = vids[active];
  const stripRef = useRef<HTMLDivElement>(null);
  const lastScene = useRef<number | null>(null);
  const titleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const isActive = (v: HTMLVideoElement) => v === vids[activeRef.current].current;

  // Silence everything else on the page while watching.
  useEffect(() => {
    stopHoverPlayback();
    const own = [v0.current, v1.current];
    document.querySelectorAll('video').forEach((v) => { if (!own.includes(v)) v.pause(); });
    return () => {
      own.forEach((v, i) => {
        const p = pending.current[i];
        if (v && p) v.removeEventListener('loadedmetadata', p);
        v?.pause();
        v?.removeAttribute('src');
      });
    };
  }, []);

  /** Seek slot `i` to the shot's in point at its speed (loading the source first if needed); then `then`. */
  const cueSlot = (i: Slot, item: WatchItem, then?: () => void) => {
    const v = vids[i].current;
    if (!v) return;
    const prev = pending.current[i];
    if (prev) v.removeEventListener('loadedmetadata', prev);
    pending.current[i] = null;
    const at = () => {
      pending.current[i] = null;
      v.currentTime = item.range.a;
      v.playbackRate = item.range.speed;
      then?.();
    };
    const url = new URL(item.src, location.href).href;
    if (v.src !== url) {
      pending.current[i] = at;
      v.addEventListener('loadedmetadata', at, { once: true });
      v.src = url;
    } else at();
  };

  /** Play with sound; if the browser refuses (Safari autoplay), mute both videos so the cut doesn't flip between loud and silent. */
  const playSlot = (v: HTMLVideoElement) => {
    v.muted = muted.current;
    v.play().catch((e: unknown) => {
      if ((e as { name?: string })?.name !== 'NotAllowedError') return;
      muted.current = true;
      [v0.current, v1.current].forEach((x) => { if (x) x.muted = true; });
      v.play().catch(() => {});
    });
  };

  /** Bring slot `i` on top as soon as it has a frame to show. */
  const showWhenReady = (i: Slot) => {
    const v = vids[i].current;
    const gen = ++showGen.current;
    if (!v || (v.readyState >= 2 && !v.seeking)) { setShown(i); return; }
    const go = () => { if (showGen.current === gen) setShown(i); };
    v.addEventListener('seeked', go, { once: true });
    v.addEventListener('playing', go, { once: true });
  };

  // Start the current shot: swap to the cued video when it holds this shot, else load + seek in place; then cue the next shot.
  useEffect(() => {
    const cur = seq[k];
    if (!cur) return;
    setEnded(false);
    const next = seq[k + 1] ?? null;
    const step = deckStep(deck.current, cueKey(cur), next && cueKey(next));
    deck.current = step.deck;
    activeRef.current = step.play;
    setActive(step.play);
    const pv = vids[step.play].current;
    const cv = vids[step.cue].current;
    if (!pv || !cv) return;
    if (step.swap) {
      pv.playbackRate = cur.range.speed;
      playSlot(pv);
    } else {
      cueSlot(step.play, cur, () => playSlot(pv));
    }
    showWhenReady(step.play);
    cv.pause();
    if (step.recue && next) cueSlot(step.cue, next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, seq]);

  // Scene title on every scene change.
  useEffect(() => {
    const cur = seq[k];
    if (!cur || lastScene.current === cur.sceneIndex) return;
    lastScene.current = cur.sceneIndex;
    setTitle(scenes[cur.sceneIndex].name);
    clearTimeout(titleTimer.current);
    titleTimer.current = setTimeout(() => setTitle(null), 1800);
  }, [k, seq, scenes]);
  useEffect(() => () => clearTimeout(titleTimer.current), []);

  // Keep the current thumbnail in view.
  useEffect(() => {
    stripRef.current?.querySelector<HTMLElement>('[data-cur="1"]')?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }, [k]);

  // Advance on the last frame before the shot's end; the last shot stops there.
  const doneFor = useRef(-1);
  useEffect(() => { doneFor.current = -1; }, [k, seq]);
  useFrameWatch(videoRef, (t, v) => {
    const c = seq[k];
    if (!c || doneFor.current === k) return;
    if (!frameEndReached(t, c.range.b, frameSec(c.fps))) return;
    doneFor.current = k;
    if (k + 1 < seq.length) setK(k + 1);
    else {
      v.pause();
      setEnded(true);
    }
  }, [k, seq, active, seq.length > 0]);

  const togglePlay = () => {
    const v = vids[activeRef.current].current;
    if (!v) return;
    if (ended) {
      if (k === 0) { v.currentTime = seq[0].range.a; v.play().catch(() => {}); setEnded(false); } else setK(0);
    } else if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  const latest = useRef({ k, seq, togglePlay, onSwap, onClose });
  latest.current = { k, seq, togglePlay, onSwap, onClose };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { k: ck, seq: s, togglePlay: tp, onSwap: sw, onClose: close } = latest.current;
      const el = document.activeElement as HTMLElement | null;
      if (el && (/^(INPUT|TEXTAREA)$/.test(el.tagName) || el.isContentEditable)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.stopImmediatePropagation(); return; } // no undo in Watch
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      let handled = true;
      if (e.key === ' ') tp();
      else if (e.key === 'ArrowRight') setK(stepShot(ck, 1, s.length));
      else if (e.key === 'ArrowLeft') setK(stepShot(ck, -1, s.length));
      else if (e.key === 's' || e.key === 'S') { if (s[ck]) sw(s[ck].panelId); }
      else if (e.key === 'Escape') close();
      else handled = false;
      if (handled) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, []);

  const cur = seq[k];
  const scopeName = sceneId !== undefined ? scenes.find((s) => s.id === sceneId)?.name ?? 'Scene' : 'Whole cut';
  const desc = cur ? scenes[cur.sceneIndex].panels[cur.panelIndex].moment?.description ?? scenes[cur.sceneIndex].panels[cur.panelIndex].intent : '';

  return (
    <div className="fixed inset-0 z-20 flex flex-col bg-black text-bd-text">
      <div className="flex items-center gap-3 border-b border-bd-line px-4 py-2.5">
        <b>{scopeName}</b>
        <span className="text-bd-muted">{ended ? 'End' : cur ? whereLabel(cur, scenes) : ''}</span>
        <div className="flex-1" />
        <span className={kbd}>Space pause {'·'} {'←'} {'→'} shot {'·'} S swap this shot {'·'} C subtitles {'·'} Esc close</span>
        <button className={btnGhost} onClick={onClose} title="Close (Esc)">{'✕'}</button>
      </div>
      {seq.length === 0 ? (
        <p className="m-6 text-bd-muted">Nothing to watch {'—'} no shot has footage with a proxy yet.</p>
      ) : (
        <>
          <div className="relative min-h-0 flex-1">
            {([0, 1] as const).map((i) => (
              <video
                key={i}
                ref={vids[i]}
                className={`absolute inset-0 h-full w-full object-contain ${shown === i ? '' : 'opacity-0'}`}
                playsInline
                preload="auto"
                onPlay={(e) => { if (isActive(e.currentTarget)) setPaused(false); }}
                onPause={(e) => { if (isActive(e.currentTarget)) setPaused(true); }}
                onTimeUpdate={(e) => { if (isActive(e.currentTarget)) setNow(e.currentTarget.currentTime); }}
              />
            ))}
            {cur && <SubtitleOverlay clipId={cur.range.clipId} a={cur.range.a} b={cur.range.b} t={now} />}
            <div className={`pointer-events-none absolute bottom-6 left-[26px] text-2xl font-semibold transition-opacity duration-500 [text-shadow:0_2px_14px_#000] ${title ? 'opacity-100' : 'opacity-0'}`}>
              {title}
            </div>
            {cur && cur.range.speed !== 1 && (
              <span className="absolute right-3.5 top-3 rounded-md bg-black/65 px-2 py-px text-xs">{'\u{1F422}'} {Math.round(cur.range.speed * 100)} %</span>
            )}
          </div>
          <div ref={stripRef} className="flex flex-none items-center gap-0.5 overflow-x-auto px-4 py-2">
            {seq.map((s, i) => {
              const panel = scenes[s.sceneIndex].panels[s.panelIndex];
              const poster = panelMedia(panel, momentsById).poster;
              return (
                <div key={s.panelId} className="flex flex-none items-center gap-0.5">
                  {i > 0 && s.firstOfScene && <span className="mx-1 w-px self-stretch bg-bd-line2" />}
                  <button
                    data-cur={i === k ? '1' : undefined}
                    onClick={() => setK(i)}
                    title={`${scenes[s.sceneIndex].name} · ${panel.intent}`}
                    style={THUMB}
                    className={`flex-none cursor-pointer overflow-hidden rounded-[5px] border-2 bg-bd-s2 p-0 ${i === k ? 'border-bd-focus' : 'border-transparent opacity-70'}`}
                  >
                    {poster && <img src={poster} alt="" className="h-full w-full object-cover" draggable={false} />}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-2.5 px-4 pb-4">
            <button className={btn} onClick={togglePlay}>{ended || paused ? '▶' : '⏸'}</button>
            <span className="line-clamp-1 text-bd-dim">{desc}</span>
            <div className="flex-1" />
            {cur && <button className={btnPrimary} onClick={() => onSwap(cur.panelId)}>Swap this shot</button>}
          </div>
        </>
      )}
    </div>
  );
}
