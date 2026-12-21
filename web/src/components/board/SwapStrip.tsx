import { Fragment, useEffect, useState } from 'react';
import type { BoardMoment, BoardScene } from '../../board/types';
import { panelRange } from '../../board/logic';
import { dragKind } from '../../board/grid';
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
}

/** Top of the swap view: back to the board, the scene's shots as small thumbnails (current highlighted, empty dashed). Moments can be dropped on a shot or between shots. */
export function SwapStrip({ scene, selectedId, momentsById, onBack, onSelect, onDropMoment, onInsertMoment }: Props) {
  const [drop, setDrop] = useState<number | `slot${number}` | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const start = (e: DragEvent) => setDragging(dragKind(e.dataTransfer?.types ?? []) === 'moment');
    const end = () => { setDragging(false); setDrop(null); };
    window.addEventListener('dragenter', start);
    window.addEventListener('dragend', end);
    window.addEventListener('drop', end);
    return () => {
      window.removeEventListener('dragenter', start);
      window.removeEventListener('dragend', end);
      window.removeEventListener('drop', end);
    };
  }, []);

  const over = (key: number | `slot${number}`) => (e: React.DragEvent) => {
    if (dragKind(e.dataTransfer.types) !== 'moment') return;
    e.preventDefault();
    setDrop(key);
  };
  const leave = (key: number | `slot${number}`) => (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop((d) => (d === key ? null : d));
  };
  const dropped = (fn: (mid: number) => void) => (e: React.DragEvent) => {
    if (dragKind(e.dataTransfer.types) !== 'moment') return;
    e.preventDefault();
    setDrop(null);
    const mid = Number(e.dataTransfer.getData('text/plain'));
    if (mid) fn(mid);
  };
  const slot = (index: number) => (
    <span
      onDragOver={over(`slot${index}`)}
      onDragLeave={leave(`slot${index}`)}
      onDrop={dropped((mid) => onInsertMoment(mid, index))}
      title="Drop a moment here to insert a shot"
      className={`relative flex-none self-stretch rounded-[3px] transition-all ${
        drop === `slot${index}` ? 'w-2 bg-bd-focus' : dragging ? 'w-2 bg-bd-s2' : 'w-0'
      }`}
    >
      {/* wider invisible target while a moment is dragged */}
      {dragging && (
        <i className="absolute -inset-x-2 inset-y-0 z-[5]" />
      )}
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
              <button
                onClick={() => onSelect(p.id)}
                onDragOver={over(p.id)}
                onDragLeave={leave(p.id)}
                onDrop={dropped((mid) => onDropMoment(mid, p.id))}
                title={`Shot ${i + 1} · ${p.intent}`}
                className={`relative aspect-video h-[38px] flex-none cursor-pointer overflow-hidden rounded-[5px] bg-black p-0 ${
                  drop === p.id ? 'border-2 border-solid border-bd-focus shadow-[0_0_0_2px_var(--color-bd-focus)]'
                    : cur ? 'border-2 border-solid border-bd-focus' : r ? 'border-2 border-solid border-transparent opacity-80' : 'border-2 border-dashed border-bd-line2'
                }`}
              >
                {r ? <VideoThumb poster={media.poster} src={media.src} a={r.a} b={r.b} rate={2} fps={p.clip?.fps} /> : <span className="text-bd-dim">{i + 1}</span>}
              </button>
            </Fragment>
          );
        })}
        {slot(scene.panels.length)}
      </div>
    </div>
  );
}
