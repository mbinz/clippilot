import { useEffect, useMemo, useRef, useState } from 'react';
import type { BoardMoment, BoardScene } from '../../board/types';
import { stepShot, watchSeq, whereLabel } from '../../board/watch';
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

/** Full-screen Watch: plays the cut (or one scene) shot by shot at panel speed, with a filmstrip to jump around. */
export function WatchOverlay({ scenes, sceneId, momentsById, onClose, onSwap }: Props) {
  const seq = useMemo(() => watchSeq(scenes, sceneId), [scenes, sceneId]);
  const [k, setK] = useState(0);
  const [paused, setPaused] = useState(false);
  const [ended, setEnded] = useState(false);
  const [now, setNow] = useState(0);
  const [title, setTitle] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const lastScene = useRef<number | null>(null);
  const titleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Silence everything else on the page while watching.
  useEffect(() => {
    stopHoverPlayback();
    document.querySelectorAll('video').forEach((v) => { if (v !== videoRef.current) v.pause(); });
    const v = videoRef.current;
    return () => {
      v?.pause();
      v?.removeAttribute('src');
    };
  }, []);

  // Start the current shot: its range at its speed, sound on (Safari falls back to muted).
  useEffect(() => {
    const v = videoRef.current;
    const cur = seq[k];
    if (!v || !cur) return;
    setEnded(false);
    const start = () => {
      v.currentTime = cur.range.a;
      v.playbackRate = cur.range.speed;
      v.play().catch(() => {
        v.muted = true;
        v.play().catch(() => {});
      });
    };
    const url = new URL(cur.src, location.href).href;
    if (v.src !== url) {
      v.src = url;
      v.addEventListener('loadedmetadata', start, { once: true });
    } else {
      start();
    }
    return () => v.removeEventListener('loadedmetadata', start);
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
  }, [k, seq, seq.length > 0]);

  const togglePlay = () => {
    const v = videoRef.current;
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
            <video
              ref={videoRef}
              className="absolute inset-0 h-full w-full object-contain"
              playsInline
              preload="auto"
              onPlay={() => setPaused(false)}
              onPause={() => setPaused(true)}
              onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)}
            />
            {cur && <SubtitleOverlay clipId={cur.range.clipId} a={cur.range.a} b={cur.range.b} t={now} />}
            <div className={`pointer-events-none absolute bottom-6 left-[26px] text-2xl font-semibold transition-opacity duration-500 [text-shadow:0_2px_14px_#000] ${title ? 'opacity-100' : 'opacity-0'}`}>
              {title}
            </div>
            {cur && cur.range.speed !== 1 && (
              <span className="absolute right-3.5 top-3 rounded-md bg-black/65 px-2 py-px text-xs">{'\u{1F422}'} {Math.round(cur.range.speed * 100)} %</span>
            )}
          </div>
          <div ref={stripRef} className="flex h-[68px] items-stretch gap-0.5 overflow-x-auto px-4 py-2">
            {seq.map((s, i) => {
              const panel = scenes[s.sceneIndex].panels[s.panelIndex];
              const poster = panelMedia(panel, momentsById).poster;
              return (
                <div key={s.panelId} className="flex flex-none items-stretch gap-0.5">
                  {i > 0 && s.firstOfScene && <span className="mx-1 w-px bg-bd-line2" />}
                  <button
                    data-cur={i === k ? '1' : undefined}
                    onClick={() => setK(i)}
                    title={`${scenes[s.sceneIndex].name} · ${panel.intent}`}
                    className={`aspect-video h-full cursor-pointer overflow-hidden rounded-[5px] border-2 bg-bd-s2 p-0 ${i === k ? 'border-bd-focus' : 'border-transparent opacity-70'}`}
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
