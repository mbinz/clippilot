import { useEffect, useRef, useState } from 'react';
import type { BoardPanel, BoardScene, PM } from '../../board/types';
import { flatOrder, groupTitle, type CandidateGroups, type CGroup } from '../../board/panelview';
import { dragKind } from '../../board/grid';
import { starLabel } from '../../board/drawer';
import { setDragChip } from '../../board/dragImage';
import { fitTwoUp } from '../../board/fullscreen';
import { isHero, isOut, type UsageEntry } from '../../board/pool';
import { REASONS, btn, btnAttn, btnDanger, btnGhost, btnPrimary, kbd, tagAi, tagMine } from './ui';
import { ClipPlayer } from './ClipPlayer';
import { MomentTile } from './MomentTile';
import { kindLabel } from './MomentBits';

export interface PanelViewProps {
  panel: BoardPanel;
  scene: BoardScene;
  /** Left: what is in the panel (the first candidate of a CHOOSE panel); null for an empty panel. */
  left: PM | null;
  /** Right: the candidate to compare; null when there is none. */
  right: PM | null;
  /** Grouped candidates (pure `candidateGroups`). */
  groups: CandidateGroups;
  eventName: string;
  moments: PM[];
  usage: Record<number, UsageEntry>;
  currentSceneIndex: number;
  /** Keys are live (off while a modal is open). */
  keysOn: boolean;
  onClose: () => void;
  /** Make this moment the right-hand candidate. */
  onSelect: (momentId: number) => void;
  /** "Use this" for a moment (pick for a CHOOSE candidate, else place). */
  onUse: (m: PM) => void;
  /** A moment (from the pool, the candidate row or the right player) was dropped on the left side. */
  onDropUse: (momentId: number) => void;
  onStep: (dir: 1 | -1) => void;
  onNextChoose: () => void;
  onTrim: (m: PM, a: number, b: number) => void;
  onDelete: () => void;
  onStar: (m: PM) => void;
  onReject: (m: PM, reason: string) => void;
  onFinder: (m: PM) => void;
}

const typing = (): boolean => {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (/^(INPUT|TEXTAREA)$/.test(el.tagName) || el.isContentEditable);
};

type Fs = null | 'both';

const FS_PAD = 12;
const FS_GAP = 16;
/** Full-screen chrome above / under the picture: header bar, tag row, player controls. */
const FS_HEADER = 40;
const FS_TAGS = 32;
const FS_CONTROLS = 44;

function useViewport(): { w: number; h: number } {
  const [v, setV] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const on = () => setV({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return v;
}

const emptyFrame = 'flex aspect-video items-center justify-center rounded-[10px] border border-dashed border-bd-line2 bg-black text-bd-dim';

/** ⋯ menu: show in Finder. */
function MoreMenu({ m, onFinder, onDelete }: { m: PM; onFinder: (m: PM) => void; onDelete?: () => void }) {
  const [open, setOpen] = useState(false);
  const item = 'block w-full cursor-pointer whitespace-nowrap border-0 bg-transparent px-3 py-1.5 text-left text-bd-text hover:bg-bd-s2';
  return (
    <span className="relative">
      <button className={btnGhost} onClick={() => setOpen((o) => !o)} title="More">{'⋯'}</button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute bottom-full right-0 z-20 mb-1 overflow-hidden rounded-lg border border-bd-line2 bg-bd-s1 py-1 shadow-lg">
            <button className={item} onClick={() => { setOpen(false); onFinder(m); }}>Show in Finder</button>
            {onDelete && <button className={`${item} !text-bd-bad`} onClick={() => { setOpen(false); onDelete(); }}>Delete panel</button>}
          </div>
        </>
      )}
    </span>
  );
}

/** ★ / ✕ / ⋯ of one moment. */
function MomentTools({ m, p, withDelete }: { m: PM; p: PanelViewProps; withDelete?: boolean }) {
  const [reasons, setReasons] = useState(false);
  useEffect(() => setReasons(false), [m.id]);
  const out = isOut(m);
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        {out ? (
          <span className="text-bd-muted">{m.status === 'rejected' ? '\u{1F44E} rejected' : 'Clip hidden'}</span>
        ) : (
          <>
            <button
              className={`${btn} ${isHero(m) && m.user_tier ? '!border-bd-mine/50 !text-bd-mine' : ''}`}
              onClick={() => p.onStar(m)}
              title={m.user_tier ? 'Star set by you' : 'Star from the analysis'}
            >
              {starLabel(m)}
            </button>
            <button className={btn} onClick={() => setReasons((r) => !r)} title="Not usable">{'\u{1F44E}'}</button>
          </>
        )}
        <div className="flex-1" />
        <MoreMenu m={m} onFinder={p.onFinder} onDelete={withDelete ? p.onDelete : undefined} />
      </div>
      {reasons && !out && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {REASONS.map((r) => (
            <button
              key={r}
              onClick={() => { setReasons(false); p.onReject(m, r); }}
              className="cursor-pointer rounded-full border border-bd-line bg-transparent px-2.5 py-0.5 text-xs text-bd-bad"
            >
              {r}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/**
 * The panel view (BE2): two-up of what is in the panel (left) and a candidate (right), the candidate row under them.
 * Mount with `key={panel.id}`. Both players loop their own range and restart together when the right candidate changes.
 */
export function PanelView(p: PanelViewProps) {
  const { panel, scene, left, right } = p;
  const index = scene.panels.findIndex((x) => x.id === panel.id);
  const undecided = panel.state === 'candidates';
  const [sound, setSound] = useState<'left' | 'right'>('left');
  /** Bumped when the right player has (re)started: the left restarts with it. */
  const [restart, setRestart] = useState(0);
  const [dropOver, setDropOver] = useState(false);
  /** Full screen (BE5): both sides. The players stay mounted. */
  const [fs, setFs] = useState<Fs>(null);
  const [aspect, setAspect] = useState({ left: 16 / 9, right: 16 / 9 });
  const view = useViewport();
  const rowRef = useRef<HTMLDivElement>(null);
  const [moreExp, setMoreExp] = useState(false);
  const [hiddenExp, setHiddenExp] = useState(false);
  const moreOpen = moreExp || p.groups.moreOpen;
  const flat = flatOrder(p.groups, { more: moreOpen, hidden: hiddenExp });
  const byId = new Map(p.moments.map((m) => [m.id, m]));

  // Keep the selected candidate tile visible inside the row (horizontal only: never scroll the page).
  useEffect(() => {
    const box = rowRef.current;
    const tile = box?.querySelector<HTMLElement>('[data-sel="1"]');
    if (!box || !tile) return;
    const b = box.getBoundingClientRect();
    const t = tile.getBoundingClientRect();
    if (t.left < b.left) box.scrollLeft -= b.left - t.left + 8;
    else if (t.right > b.right) box.scrollLeft += t.right - b.right + 8;
  }, [right?.id]);

  const rightIndex = right ? flat.indexOf(right.id) : -1;
  const latest = useRef({ p, rightIndex, flat });
  latest.current = { p, rightIndex, flat };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { p: q, rightIndex: ri, flat: ids } = latest.current;
      if (!q.keysOn || e.metaKey || e.ctrlKey || e.altKey || typing()) return;
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const next = e.key === 'ArrowRight' ? ids[ri + 1] : ri > 0 ? ids[ri - 1] : undefined;
        if (next !== undefined) { e.preventDefault(); q.onSelect(next); }
      } else if (e.key === 'Enter') {
        if (tag === 'BUTTON' || tag === 'A') return; // the focused button handles its own Enter
        if (q.right) { e.preventDefault(); q.onUse(q.right); }
      } else if (e.key === 'Tab') {
        e.preventDefault();
        q.onStep(e.shiftKey ? -1 : 1);
      } else if ((e.key === 'n' || e.key === 'N') && !e.shiftKey) {
        e.preventDefault();
        q.onNextChoose();
      } else if ((e.key === 'f' || e.key === 'F') && !e.shiftKey) {
        e.preventDefault();
        setFs((cur) => (cur ? null : 'both'));
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Esc leaves full screen first: caught before the board's own Esc (which closes the panel view).
  useEffect(() => {
    if (!fs) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || typing()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setFs(null);
    };
    document.addEventListener('keydown', onEsc, true);
    return () => document.removeEventListener('keydown', onEsc, true);
  }, [fs]);

  // Full-screen picture sizes (pure `fitTwoUp`).
  const availW = view.w - 2 * FS_PAD;
  const availH = view.h - 2 * FS_PAD - FS_HEADER - FS_TAGS - FS_CONTROLS;
  const rects = fs ? fitTwoUp(availW, availH, aspect.left, aspect.right, FS_GAP) : null;
  const boxOf = (side: 'left' | 'right') => (rects ? { w: rects[side].w, h: rects[side].h } : undefined);
  /** Full screen: a column as wide as its picture. */
  const colStyle = (side: 'left' | 'right') => (rects ? { width: rects[side].w } : undefined);
  const tone = panel.state === 'gap' ? 'border-dashed border-bd-line2' : panel.source === 'user' && !undecided ? 'border-solid border-bd-mine' : 'border-dashed border-bd-ai';
  const clipMoments = (m: PM) => p.moments.filter((x) => x.clip_id === m.clip_id && !isOut(x));
  const footer = (m: PM) => `${Math.round(m.clip.duration_sec)} s · ${m.clip.file_name}`;

  const renderGroup = (g: CGroup, first: boolean) => (
    <div key={`${g.key}${g.index ?? ''}`} className={`flex-none ${first ? '' : 'ml-1 border-l border-bd-line pl-3'}`}>
      <div className="mb-1 text-[11px] font-semibold text-bd-muted">{groupTitle(g, p.eventName)}</div>
      <div className="flex gap-2">
        {g.items.map((c) => {
          const m = byId.get(c.id);
          if (!m) return null;
          return (
            <div key={m.id} data-sel={m.id === right?.id ? '1' : undefined} className="w-[132px] flex-none">
              <MomentTile
                m={m} used={p.usage[m.id]} currentSceneIndex={p.currentSceneIndex}
                selected={m.id === right?.id} onSelect={() => p.onSelect(m.id)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <section
      className={fs
        ? 'fixed inset-0 z-50 flex flex-col overflow-hidden bg-black p-3'
        : 'my-1 flex w-full flex-col rounded-xl border border-bd-line2 bg-bd-s1 p-3 min-[901px]:my-0 min-[901px]:min-h-0 min-[901px]:flex-1 max-[900px]:fixed max-[900px]:inset-0 max-[900px]:z-[15] max-[900px]:my-0 max-[900px]:overflow-auto max-[900px]:rounded-none'}
    >
      <div className={`flex flex-none flex-wrap items-center gap-2 ${fs ? 'h-10' : 'mb-2'}`}>
        <span className="text-[10.5px] font-semibold uppercase tracking-[.08em] text-bd-muted">
          Panel {index + 1} of {scene.panels.length} {'·'} {scene.name}
        </span>
        <div className="flex-1" />
        <div className="inline-flex items-center overflow-hidden rounded-lg border border-bd-line text-xs" title="Which side plays sound">
          <span className="px-2 text-bd-dim">{'\u{1F50A}'}</span>
          {(['left', 'right'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSound(s)}
              className={`cursor-pointer border-0 px-2.5 py-1 ${sound === s ? 'bg-bd-s2 text-bd-text' : 'bg-transparent text-bd-muted'}`}
            >
              {s}
            </button>
          ))}
        </div>
        <button className={btnGhost} onClick={() => p.onStep(-1)} title="Previous panel (Shift+Tab)">{'‹'}</button>
        <button className={btnGhost} onClick={() => p.onStep(1)} title="Next panel (Tab)">{'›'}</button>
        <button className={btnGhost} onClick={() => setFs(fs ? null : 'both')} title={fs ? 'Leave full screen (Esc)' : 'Full screen (F)'}>{fs ? '⤡' : '⤢'}</button>
        {!fs && <button className={btnGhost} onClick={p.onClose} title="Close (Esc)">{'✕'}</button>}
      </div>

      <div className={fs ? 'flex min-h-0 flex-1 items-center justify-center gap-4 overflow-auto' : 'grid grid-cols-2 gap-4 max-[700px]:grid-cols-1 min-[901px]:min-h-0 min-[901px]:flex-1 min-[901px]:grid-rows-[minmax(0,1fr)]'}>
        {/* left: what is in the panel; a moment dropped here is used */}
        <div
          onDragOver={(e) => {
            if (dragKind(e.dataTransfer.types) !== 'moment') return;
            e.preventDefault();
            setDropOver(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropOver(false);
          }}
          onDrop={(e) => {
            if (dragKind(e.dataTransfer.types) !== 'moment') return;
            e.preventDefault();
            setDropOver(false);
            const mid = Number(e.dataTransfer.getData('text/plain'));
            if (mid && mid !== left?.id) p.onDropUse(mid);
          }}
          style={colStyle('left')}
          className={`flex min-h-0 min-w-0 flex-col ${fs ? 'flex-none' : `rounded-[10px] border-2 p-2 ${dropOver ? 'border-solid border-bd-focus' : tone}`}`}
        >
          <div className={`flex flex-none items-center gap-2 ${fs ? 'mb-1.5 h-[26px]' : 'mb-1 h-7'}`}>
            {panel.state === 'filled' && (panel.source === 'user' ? <span className={tagMine}>{'✓'} YOURS</span> : <span className={tagAi}>AI</span>)}
            {undecided && <span className={tagAi}>AI default {'·'} not decided</span>}
            {panel.state === 'gap' && <span className={kbd}>empty panel</span>}
            <div className="flex-1" />
            {undecided && left && <button className={btnAttn} onClick={() => p.onUse(left)}>Use this</button>}
          </div>
          {left ? (
            <>
              <ClipPlayer
                key={left.id}
                moment={left}
                clipMoments={clipMoments(left)}
                usage={p.usage}
                editable={!isOut(left)}
                tone="amber"
                neutralUsage
                muted={sound !== 'left'}
                restartToken={restart}
                hint="loops the moment"
                footer={footer(left)}
                onPick={(id) => id !== left.id && p.onSelect(id)}
                onTrim={(a, b) => p.onTrim(left, a, b)}
                box={boxOf('left')}
                bare={!!fs}
                onAspect={(a) => setAspect((cur) => ({ ...cur, left: a }))}
              />
              {fs ? null : (
                <>
                  <p className="mb-0 mt-1 line-clamp-1 flex-none text-[12.5px] text-[#cfd3db]" title={left.description}>
                    {left.description}
                  </p>
                  <div className="mt-1.5 flex-none"><MomentTools m={left} p={p} withDelete /></div>
                </>
              )}
            </>
          ) : (
            <>
              <div className={emptyFrame}>empty {'—'} drop or pick a moment</div>
              {!fs && <div className="mt-2 flex flex-none justify-end"><button className={btnDanger} onClick={p.onDelete}>Delete panel</button></div>}
            </>
          )}
        </div>

        {/* right: the candidate (drag it onto the left side to use it) */}
        <div
          style={colStyle('right')}
          className={`flex min-h-0 min-w-0 flex-col ${fs ? 'flex-none' : 'rounded-[10px] border-2 border-solid border-bd-line p-2'}`}
        >
          <div className={`flex flex-none items-center gap-2 ${fs ? 'mb-1.5 h-[26px]' : 'mb-1 h-7'}`}>
            <span className={kbd}>
              {right ? `Candidate${rightIndex >= 0 ? ` ${rightIndex + 1} of ${flat.length}` : ''}` : 'No candidate'}
              {right && p.usage[right.id] ? ` · in panel ${p.usage[right.id].panelNo}` : ''}
            </span>
            <div className="flex-1" />
            {right && <button className={undecided ? btnAttn : btnPrimary} onClick={() => p.onUse(right)} title="Enter">Use this</button>}
          </div>
          {right ? (
            <>
              <div
                className="flex min-h-0 flex-col min-[901px]:flex-1"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', String(right.id));
                  setDragChip(e, { image: right.thumbnail, label: right.description });
                  e.dataTransfer.effectAllowed = 'copyMove';
                }}
              >
                <ClipPlayer
                  key={right.id}
                  moment={right}
                  clipMoments={clipMoments(right)}
                  usage={p.usage}
                  editable={!isOut(right)}
                  tone="white"
                  neutralUsage
                  muted={sound !== 'right'}
                  onStarted={() => setRestart((n) => n + 1)}
                  box={boxOf('right')}
                  bare={!!fs}
                  onAspect={(a) => setAspect((cur) => ({ ...cur, right: a }))}
                  hint="loops the moment"
                  footer={footer(right)}
                  onPick={(id) => id !== right.id && p.onSelect(id)}
                  onTrim={(a, b) => p.onTrim(right, a, b)}
                />
              </div>
              {fs ? null : (
                <>
                  <p className="mb-0 mt-1 line-clamp-1 flex-none text-[12.5px] text-[#cfd3db]" title={right.description}>
                    {right.description}{' '}
                    <span className={kbd}>{kindLabel(right)}</span>
                  </p>
                  <div className="mt-1.5 flex-none"><MomentTools m={right} p={p} /></div>
                </>
              )}
            </>
          ) : (
            <div className={emptyFrame}>nothing to compare {'—'} no other moments in this event</div>
          )}
        </div>
      </div>

      {/* grouped candidates (hidden in full screen) */}
      {!fs && <div className="mt-2 flex-none border-t border-bd-line pt-2">
        <div className="mb-1 flex items-center gap-2">
          <b className="text-[11px] font-semibold uppercase tracking-[.07em] text-bd-muted">Candidates</b>
          <span className={kbd}>{flat.length} {'·'} {'←'} {'→'} step, Enter use, Tab next shot, Esc board, C subtitles</span>
        </div>
        <div ref={rowRef} className="flex items-start gap-3 overflow-x-auto pb-1.5">
          {p.groups.groups.map((g, i) => renderGroup(g, i === 0))}
          {p.groups.more && moreOpen && renderGroup(p.groups.more, false)}
          {p.groups.hidden && hiddenExp && renderGroup(p.groups.hidden, false)}
          {p.groups.more && !moreOpen && (
            <button className={`${btnGhost} flex-none self-center whitespace-nowrap`} onClick={() => setMoreExp(true)}>+ {p.groups.more.items.length} more from {p.eventName}</button>
          )}
          {p.groups.hidden && !hiddenExp && (
            <button className={`${btnGhost} flex-none self-center whitespace-nowrap`} onClick={() => setHiddenExp(true)}>+ {p.groups.hidden.items.length} hidden</button>
          )}
          {flat.length === 0 && !p.groups.more && !p.groups.hidden && <span className={kbd}>No other candidates.</span>}
        </div>
      </div>}
    </section>
  );
}
