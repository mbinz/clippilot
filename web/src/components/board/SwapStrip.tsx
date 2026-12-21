import { Fragment, useEffect, useState } from 'react';
import type { BoardMoment, BoardScene } from '../../board/types';
import { panelRange } from '../../board/logic';
import { PANEL_MIME, dragKind, moveTarget, panelDropIndex } from '../../board/grid';
import { setDragChip } from '../../board/dragImage';
import { panelMedia } from './media';
import { VideoThumb } from './VideoThumb';
import { btnGhost } from './ui';

interface Props {
  scene: BoardScene;
  selectedId: number;
  momentsById: Map<number, BoardMoment>;
  onBack: () => void;
  onSelect: (panelId: number) => void;
  /** A moment was dropped on a shot: place it there. */
  onDropMoment: (momentId: number, panelId: number) => void;
  /** A moment was dropped on insert slot `position`: new panel there. */
  onInsertMoment: (momentId: number, position: number) => void;
  /** A shot of this scene was dropped on a shot / gap: move it to `position` (already corrected for its own removal). */
  onMovePanel: (panelId: number, position: number) => void;
}

/** Top of the swap view: back to the board, the scene's shots as small thumbnails (current highlighted, empty dashed). Moments can be dropped on a shot or between shots. */
export function SwapStrip({ scene, selectedId, momentsById, onBack, onSelect, onDropMoment, onInsertMoment, onMovePanel }: Props) {
  const [drop, setDrop] = useState<number | `slot${number}` | null>(null);
  const [dragging, setDragging] = useState(false);
  /** A shot dragged over another shot: insertion line on its left / right edge. */
  const [pdrop, setPdrop] = useState<{ id: number; left: boolean } | null>(null);

  useEffect(() => {
    const start = (e: DragEvent) => setDragging(dragKind(e.dataTransfer?.types ?? []) !== null);
    const end = () => { setDragging(false); setDrop(null); setPdrop(null); };
    window.addEventListener('dragenter', start);
    window.addEventListener('dragend', end);
    window.addEventListener('drop', end);
    return () => {
      window.removeEventListener('dragenter', start);
      window.removeEventListener('dragend', end);
      window.removeEventListener('drop', end);
    };
  }, []);

  const over = (key: number | `slot${number}`, accepts: ('moment' | 'panel')[]) => (e: React.DragEvent) => {
    const k = dragKind(e.dataTransfer.types);
    if (k !== 'moment' && k !== 'panel') return;
    if (!accepts.includes(k)) return;
    e.preventDefault();
    setDrop(key);
  };
  const leave = (key: number | `slot${number}`) => (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop((d) => (d === key ? null : d));
  };
  const ids = scene.panels.map((x) => x.id);
  const slotDrop = (index: number) => (e: React.DragEvent) => {
    const k = dragKind(e.dataTransfer.types);
    if (k === 'moment') {
      e.preventDefault();
      setDrop(null);
      const mid = Number(e.dataTransfer.getData('text/plain'));
      if (mid) onInsertMoment(mid, index);
    } else if (k === 'panel') {
      e.preventDefault();
      setDrop(null);
      const pid = Number(e.dataTransfer.getData(PANEL_MIME));
      const to = pid ? moveTarget(ids, pid, index) : null;
      if (to !== null) onMovePanel(pid, to);
    }
  };
  const shotDrop = (i: number, panelId: number) => (e: React.DragEvent) => {
    const k = dragKind(e.dataTransfer.types);
    if (k === 'panel') {
      e.preventDefault();
      const r = e.currentTarget.getBoundingClientRect();
      const left = e.clientX < r.left + r.width / 2;
      setPdrop(null);
      const pid = Number(e.dataTransfer.getData(PANEL_MIME));
      if (!pid || pid === panelId) return;
      const from = ids.indexOf(pid);
      const to = from < 0 ? i + (left ? 0 : 1) : panelDropIndex(from, i, left);
      if (to !== null) onMovePanel(pid, to);
    } else if (k === 'moment') {
      e.preventDefault();
      setDrop(null);
      const mid = Number(e.dataTransfer.getData('text/plain'));
      if (mid) onDropMoment(mid, panelId);
    }
  };
  const slot = (index: number) => (
    <span
      onDragOver={over(`slot${index}`, ['moment', 'panel'])}
      onDragLeave={leave(`slot${index}`)}
      onDrop={slotDrop(index)}
      title="Drop a moment or shot here to insert it"
      className={`relative flex-none self-stretch rounded-[3px] transition-all ${
        drop === `slot${index}` ? 'w-2 bg-bd-focus' : dragging ? 'w-2 bg-bd-s2' : 'w-0'
      }`}
    >
      {/* wider invisible target while something is dragged */}
      {dragging && <i className="absolute -inset-x-2 inset-y-0 z-[5]" />}
    </span>
  );

  return (
    <div className="mb-3 flex flex-none items-center gap-3">
      <button className={btnGhost} onClick={onBack} title="Back to the board (Esc)">{'←'} Board</button>
      <b className="whitespace-nowrap">{scene.name}</b>
      <div className="flex min-w-0 items-stretch gap-1.5 overflow-x-auto py-1">
        {scene.panels.map((p, i) => {
          const media = panelMedia(p, momentsById);
          const r = panelRange(p);
          const cur = p.id === selectedId;
          return (
            <Fragment key={p.id}>
              {slot(i)}
              <div
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(PANEL_MIME, String(p.id));
                  e.dataTransfer.effectAllowed = 'move';
                  setDragChip(e, { image: media.poster, label: p.intent });
                }}
                onDragOver={(e) => {
                  if (dragKind(e.dataTransfer.types) === 'panel') {
                    e.preventDefault();
                    const rc = e.currentTarget.getBoundingClientRect();
                    setPdrop({ id: p.id, left: e.clientX < rc.left + rc.width / 2 });
                  } else over(p.id, ['moment'])(e);
                }}
                onDragLeave={(e) => {
                  leave(p.id)(e);
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPdrop((d) => (d?.id === p.id ? null : d));
                }}
                onDrop={shotDrop(i, p.id)}
                className="relative flex-none"
              >
                <button
                  onClick={() => onSelect(p.id)}
                  title={`Shot ${i + 1} · ${p.intent}`}
                  className={`relative block aspect-video h-[38px] cursor-pointer overflow-hidden rounded-[5px] bg-black p-0 ${
                    drop === p.id ? 'border-2 border-solid border-bd-focus shadow-[0_0_0_2px_var(--color-bd-focus)]'
                      : cur ? 'border-2 border-solid border-bd-focus' : r ? 'border-2 border-solid border-transparent opacity-80' : 'border-2 border-dashed border-bd-line2'
                  }`}
                >
                  {r ? <VideoThumb poster={media.poster} src={media.src} a={r.a} b={r.b} rate={2} fps={p.clip?.fps} /> : <span className="text-bd-dim">{i + 1}</span>}
                </button>
                {pdrop?.id === p.id && (
                  <i className={`pointer-events-none absolute inset-y-0 z-[6] w-[3px] rounded bg-bd-focus ${pdrop.left ? '-left-0.5' : '-right-0.5'}`} />
                )}
              </div>
            </Fragment>
          );
        })}
        {slot(scene.panels.length)}
      </div>
    </div>
  );
}
