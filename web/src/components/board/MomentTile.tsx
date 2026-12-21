import type { PM } from '../../board/types';
import { isHero, isOut } from '../../board/pool';
import { shakeHint, storyMark } from '../../board/drawer';
import type { UsageEntry } from '../../board/pool';
import { setDragChip } from '../../board/dragImage';
import { VideoThumb, stopHoverPlayback } from './VideoThumb';

interface Props {
  m: PM;
  used: UsageEntry | undefined;
  currentSceneIndex: number;
  selected: boolean;
  onSelect: () => void;
}

/** One moment tile (candidate row): ★, ⚠, ≈ (shaky / shake), bold in-story frame + panel badge. */
export function MomentTile({ m, used, currentSceneIndex, selected, onSelect }: Props) {
  const out = isOut(m);
  const shake = shakeHint(m);
  const mark = storyMark(used, currentSceneIndex);

  return (
    <div
      draggable={!out}
      title={m.description}
      onDragStart={(e) => {
        stopHoverPlayback();
        e.dataTransfer.setData('text/plain', String(m.id));
        setDragChip(e, { image: m.thumbnail, label: m.description });
      }}
      onClick={onSelect}
      className={`group/tile relative aspect-video cursor-pointer overflow-hidden rounded-[7px] bg-black ${
        selected ? 'shadow-[0_0_0_3px_var(--color-bd-focus)]' : 'hover:shadow-[0_0_0_2px_var(--color-bd-line2)]'
      } ${out ? 'opacity-35' : ''}`}
    >
      <VideoThumb
        poster={m.thumbnail}
        src={m.clip.proxy_url}
        a={m.start_sec}
        b={m.end_sec}
        rate={2}
        fps={m.clip.fps}
        className={out ? 'grayscale' : ''}
      />
      {mark && (
        <div
          className={`pointer-events-none absolute inset-0 z-[3] rounded-[7px] border-[3px] ${
            mark.tone === 'mine' ? 'border-solid border-bd-mine' : 'border-dashed border-bd-ai'
          }`}
        />
      )}
      {isHero(m) && <span className="pointer-events-none absolute left-1.5 top-[3px] z-[4] text-[13px] [text-shadow:0_1px_4px_#000]" title="★">{'★'}</span>}
      {m.issues.length > 0 && (
        <span className="pointer-events-none absolute right-1.5 top-1 z-[4] text-[11px] text-bd-bad [text-shadow:0_1px_4px_#000]" title={m.issues.join(', ')}>{'⚠'}</span>
      )}
      {shake && (
        <span className="pointer-events-none absolute bottom-[5px] right-1.5 z-[4] text-[12px] leading-none text-bd-text [text-shadow:0_1px_4px_#000]" title={shake}>{'≈'}</span>
      )}
      {mark && (
        <span
          className={`pointer-events-none absolute bottom-[5px] left-[5px] z-[4] rounded-[5px] px-1.5 text-[10.5px] font-bold ${
            mark.tone === 'mine' ? 'bg-bd-mine text-[#00281a]' : 'bg-bd-ai text-[#1a0b3d]'
          }`}
          title={`In panel ${used!.panelNo}`}
        >
          {mark.badge}
        </span>
      )}
    </div>
  );
}
