import type { BoardMoment, BoardScene } from '../../board/types';
import { panelRange } from '../../board/logic';
import { panelMedia } from './media';
import { VideoThumb } from './VideoThumb';
import { btnGhost } from './ui';

interface Props {
  scene: BoardScene;
  selectedId: number;
  momentsById: Map<number, BoardMoment>;
  onBack: () => void;
  onSelect: (panelId: number) => void;
}

/** Top of the swap view: back to the board, the scene's shots as small thumbnails (current highlighted, empty dashed). */
export function SwapStrip({ scene, selectedId, momentsById, onBack, onSelect }: Props) {
  return (
    <div className="mb-3 flex flex-none items-center gap-3">
      <button className={btnGhost} onClick={onBack} title="Back to the board (Esc)">{'←'} Board</button>
      <b className="whitespace-nowrap">{scene.name}</b>
      <div className="flex min-w-0 gap-1.5 overflow-x-auto py-1">
        {scene.panels.map((p, i) => {
          const media = panelMedia(p, momentsById);
          const r = panelRange(p);
          const cur = p.id === selectedId;
          return (
            <button
              key={p.id}
              onClick={() => onSelect(p.id)}
              title={`Shot ${i + 1} · ${p.intent}`}
              className={`relative aspect-video h-[38px] flex-none cursor-pointer overflow-hidden rounded-[5px] bg-black p-0 ${
                cur ? 'border-2 border-solid border-bd-focus' : r ? 'border-2 border-solid border-transparent opacity-80' : 'border-2 border-dashed border-bd-line2'
              }`}
            >
              {r ? <VideoThumb poster={media.poster} src={media.src} a={r.a} b={r.b} rate={2} fps={p.clip?.fps} /> : <span className="text-bd-dim">{i + 1}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
