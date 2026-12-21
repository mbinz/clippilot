import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchProjects } from '../../api/client';
import { useBoard } from '../../board/useBoard';
import { cutLength, fmtClock, sceneLength, toChoose } from '../../board/logic';
import { moveTarget } from '../../board/grid';
import { starTarget } from '../../board/drawer';
import { usage as usageOfTree } from '../../board/pool';
import { afterUse, candidateGroups, flatOrder, nextPanel } from '../../board/panelview';
import type { BoardMoment, BoardPanel, BoardScene, PM } from '../../board/types';
import { BoardToolbar } from './BoardToolbar';
import { SceneNav } from './SceneNav';
import { PanelStrip } from './PanelStrip';
import { PanelView } from './PanelView';
import { BriefModal } from './BriefModal';
import { toggleSubtitlesEverywhere } from '../../board/subtitles';
import { WatchOverlay } from './WatchOverlay';
import { SwapStrip } from './SwapStrip';
import { exportCut, revealClip, putSelection } from '../../board/api';
import { selectionKey, type SelectionBody } from '../../board/refresh';
import { Toast } from './Toast';
import { btnGhost, intentFrom } from './ui';

type Open =
  | { kind: 'panel'; slot: number; preview: number | null }
  | null;

interface Props {
  projectId: number | undefined;
}

function SceneTitle({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (ref.current && document.activeElement !== ref.current) ref.current.textContent = name;
  }, [name]);
  return (
    <h2
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      className="m-0 rounded text-lg font-semibold outline-none focus:shadow-[0_0_0_1px_var(--color-bd-line2)]"
      onBlur={(e) => {
        const v = (e.currentTarget.textContent ?? '').trim();
        if (v && v !== name) onRename(v);
        else e.currentTarget.textContent = name;
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
    />
  );
}

export function BoardView({ projectId }: Props) {
  const board = useBoard(projectId);
  const { tree, moments, history, actions } = board;
  const [projectName, setProjectName] = useState('');
  const [sceneId, setSceneId] = useState<number | null>(null);
  /** What is open: the panel view under a panel's row (`preview` = the chosen right-hand candidate). */
  const [open, setOpen] = useState<Open>(null);
  const [briefOpen, setBriefOpen] = useState(false);
  /** Watch overlay: whole cut (`sceneId` undefined) or one scene. */
  const [watch, setWatch] = useState<{ sceneId?: number } | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (projectId === undefined) return;
    fetchProjects().then((r) => setProjectName(r.data.find((p) => p.id === projectId)?.name ?? '')).catch(() => {});
  }, [projectId]);

  useEffect(() => {
    setSceneId(null);
    setOpen(null);
  }, [projectId, board.cutId]);

  const scenes: BoardScene[] = tree?.scenes ?? [];
  const scene = scenes.find((s) => s.id === sceneId) ?? scenes[0] ?? null;
  const momentsById = useMemo(() => new Map<number, BoardMoment>(moments.map((m) => [m.id, m])), [moments]);
  const pms = useMemo(() => moments.filter((m): m is PM => !!m.clip), [moments]);
  const pmById = useMemo(() => new Map<number, PM>(pms.map((m) => [m.id, m])), [pms]);
  const usage = useMemo(() => usageOfTree({ scenes }), [scenes]);
  const choose = useMemo(() => toChoose(scenes), [scenes]);

  const findPanel = (id: number | null): { panel: BoardPanel; scene: BoardScene } | null => {
    if (id === null) return null;
    for (const s of scenes) {
      const p = s.panels.find((x) => x.id === id);
      if (p) return { panel: p, scene: s };
    }
    return null;
  };
  const selPanel = open?.kind === 'panel' ? findPanel(open.slot) : null;
  const panelCurrentId = (p: BoardPanel): number | null =>
    p.state === 'filled' ? p.moment_id : p.state === 'candidates' ? p.candidates[0]?.id ?? null : null;
  const curMoment = selPanel ? pmById.get(panelCurrentId(selPanel.panel) ?? -1) ?? null : null;
  const groups = useMemo(() => (selPanel ? candidateGroups(selPanel.panel, { scenes }, pms) : null), [selPanel, scenes, pms]);
  const firstCandidate = groups ? pmById.get(flatOrder(groups, {})[0] ?? -1) ?? null : null;
  /** The panel last opened: the grid scrolls back to it after Esc. */
  const [lastPanelId, setLastPanelId] = useState<number | null>(null);
  useEffect(() => { if (selPanel) setLastPanelId(selPanel.panel.id); }, [selPanel?.panel.id]);
  // The swap view starts at the top so its shot strip is always visible.
  const mainRef = useRef<HTMLElement>(null);
  const swapOpenId = selPanel?.panel.id ?? null;
  useEffect(() => { if (swapOpenId !== null) mainRef.current?.scrollTo?.({ top: 0 }); }, [swapOpenId]);
  // Right-hand candidate: the one chosen (row click, ←/→, timeline), else the first of the row.
  const chosenId = selPanel && open?.kind === 'panel' && open.preview !== null && open.preview !== curMoment?.id ? open.preview : null;
  const rightMoment = selPanel ? (chosenId !== null ? pmById.get(chosenId) : undefined) ?? firstCandidate : null;

  // Tell the server what is selected (debounced; deduped by key) so `clippilot board context` can answer "this panel".
  const selBody: SelectionBody | null = board.cutId !== null && scene
    ? {
      cut_id: board.cutId,
      scene_id: selPanel?.scene.id ?? scene.id,
      panel_id: selPanel?.panel.id ?? null,
      moment_id: null,
      drawer: selPanel ? 'panel' : null,
      preview_moment_id: selPanel ? rightMoment?.id ?? null : null,
    }
    : null;
  const selKey = selBody ? selectionKey(selBody) : null;
  const selRef = useRef(selBody);
  selRef.current = selBody;
  useEffect(() => {
    if (selKey === null) return;
    const t = setTimeout(() => {
      if (selRef.current) putSelection(selRef.current).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [selKey]);

  const closeDrawer = () => setOpen(null);
  const openPanel = (id: number, preview?: number, keepOpen = false) => {
    if (!keepOpen && open?.kind === 'panel' && open.slot === id && preview === undefined) return setOpen(null);
    const f = findPanel(id);
    if (!f) return;
    setSceneId(f.scene.id);
    setOpen({ kind: 'panel', slot: id, preview: preview ?? null });
  };
  // Keyboard: ⌘Z / ⇧⌘Z (not while typing), Esc closes the drawer.
  const kb = useRef({ undo: board.undo, redo: board.redo, closeDrawer, escape: () => {} });
  kb.current = {
    undo: board.undo,
    redo: board.redo,
    closeDrawer,
    // Esc closes the topmost layer: watch, then brief, then the drawer.
    escape: () => (watch ? setWatch(null) : briefOpen ? setBriefOpen(false) : closeDrawer()),
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      const typing = !!el && (/^(INPUT|TEXTAREA)$/.test(el.tagName) || el.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault();
        if (e.shiftKey) void kb.current.redo();
        else void kb.current.undo();
      }
      if ((e.key === 'c' || e.key === 'C') && !e.metaKey && !e.ctrlKey && !e.altKey && !typing) toggleSubtitlesEverywhere();
      if (e.key === 'Escape') kb.current.escape();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  if (projectId === undefined) {
    return <div className="flex h-full items-center justify-center bg-bd-bg text-bd-muted">Select a project to open its board.</div>;
  }
  if (!tree || !scene) {
    return (
      <div className="flex h-full items-center justify-center bg-bd-bg text-bd-muted">
        {board.error ?? (board.loading || !tree ? 'Loading board…' : 'This cut has no scenes yet. Ask Claude to draft one, or add a scene.')}
        {tree && !scene && (
          <button className={`${btnGhost} ml-3`} onClick={() => void actions.addScene('Scene 1')}>{'＋'} Add scene</button>
        )}
      </div>
    );
  }

  const sceneIdx = scenes.indexOf(scene);
  const toast = board.say;

  const addPanel = async (position?: number) => {
    const r = await actions.addPanel(scene.id, { intent: 'New shot', position });
    if (r) setOpen({ kind: 'panel', slot: r.id, preview: null });
  };
  const dropMoment = async (mid: number, pid: number | null) => {
    const m = momentsById.get(mid);
    if (!m) return;
    if (pid === null) {
      const r = await actions.addPanel(scene.id, { moment_id: mid, intent: intentFrom(m.description) }, 'Add moment as new panel');
      if (r) setOpen({ kind: 'panel', slot: r.id, preview: null });
    } else {
      const f = findPanel(pid)!;
      const r = await actions.placeMoment(pid, mid, `Place moment in panel ${f.scene.panels.indexOf(f.panel) + 1}`);
      if (r) setOpen({ kind: 'panel', slot: pid, preview: null });
    }
  };
  const insertMoment = async (mid: number, position: number, intoSceneId = scene.id) => {
    const m = momentsById.get(mid);
    if (!m) return;
    const r = await actions.addPanel(intoSceneId, { moment_id: mid, position, intent: intentFrom(m.description) }, 'Add moment as new panel');
    if (r) setOpen({ kind: 'panel', slot: r.id, preview: null });
  };
  /** A panel dropped on a scene in the nav: to the end of that scene. */
  const dropPanelOnScene = (panelId: number, targetId: number) => {
    const target = scenes.find((s) => s.id === targetId);
    if (!target) return;
    const pos = moveTarget(target.panels.map((p) => p.id), panelId, target.panels.length);
    if (pos === null) return;
    void actions.movePanel(panelId, targetId, pos).then((r) => {
      // The open shot left for another scene: back to the grid.
      if (r && selPanel?.panel.id === panelId && targetId !== selPanel.scene.id) setOpen(null);
    });
  };
  /** "Use this in panel N": a candidate is picked, anything else is placed. */
  const useInPanel = async (f: { panel: BoardPanel; scene: BoardScene }, m: PM) => {
    const no = f.scene.panels.indexOf(f.panel) + 1;
    const isCandidate = f.panel.state === 'candidates' && f.panel.candidates.some((c) => c.id === m.id);
    const prev = panelCurrentId(f.panel);
    // A 👎 take is un-rejected first (a second undo step; one server call would need a batch endpoint).
    if (m.status === 'rejected' && !(await actions.unrejectMoment(m.id))) return;
    const r = isCandidate ? await actions.pickCandidate(f.panel.id, m.id) : await actions.placeMoment(f.panel.id, m.id, `Use moment in panel ${no}`);
    // The panel is yours now; what was in it becomes the right-hand candidate (using it again swaps back).
    if (r) setOpen({ kind: 'panel', slot: f.panel.id, preview: afterUse(prev === m.id ? null : prev, []) });
  };
  /** Tab / Shift+Tab: the next / previous shot of the scene (empty ones included). */
  const stepPanel = (dir: 1 | -1) => {
    const id = selPanel ? nextPanel({ scenes: [selPanel.scene] }, selPanel.panel.id, dir) : null;
    const f = findPanel(id);
    if (!f) return;
    setOpen({ kind: 'panel', slot: f.panel.id, preview: null });
  };
  const nextChoose = () => {
    const c = choose.find((x) => x.panelId !== selPanel?.panel.id) ?? choose[0];
    if (c) openPanel(c.panelId, undefined, true);
  };
  const starMoment = (m: PM) => {
    const t = starTarget(m);
    void actions.patchMoment(m.id, { tier: t }, t === 'hero' ? '★' : 'Remove ★');
  };
  const trim = (m: PM, a: number, b: number) => void actions.patchMoment(m.id, { start_sec: a, end_sec: b }, 'Trim moment');

  const doExport = async () => {
    if (board.cutId === null) return;
    setExporting(true);
    try {
      const r = await exportCut(board.cutId, 'otio');
      board.say(`Wrote ${r.path} — ${r.clips} clips, ${r.scenes} scene markers, ${r.skipped_gaps} gaps skipped`, false, true);
    } catch (err) {
      board.say(err instanceof Error ? err.message : String(err));
    } finally {
      setExporting(false);
    }
  };

  const panelNo = (f: { panel: BoardPanel; scene: BoardScene }) => f.scene.panels.indexOf(f.panel) + 1;

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-bd-bg text-[13px] leading-[1.45] text-bd-text">
      <BoardToolbar
        projectName={projectName || 'Project'}
        cutId={tree.cut.id}
        cutName={tree.cut.name}
        cuts={board.cuts}
        onSelectCut={board.selectCut}
        brief={tree.brief}
        briefState={tree.brief_state}
        total={cutLength(scenes)}
        toChooseCount={choose.length}
        history={history}
        onNextChoose={nextChoose}
        onUndo={board.undo}
        onRedo={board.redo}
        onBrief={() => setBriefOpen(true)}
        onPreview={() => setWatch({})}
        onExport={() => void doExport()}
        exporting={exporting}
      />

      <div className="grid min-h-0 flex-1 grid-cols-[200px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden max-[900px]:grid-cols-[minmax(0,1fr)] max-[900px]:grid-rows-[auto_minmax(0,1fr)]">
        <SceneNav
          scenes={scenes}
          selectedId={scene.id}
          onSelect={(id) => {
            setSceneId(id);
            setOpen(null);
          }}
          onAdd={async () => {
            const r = await actions.addScene('New scene', sceneIdx + 1, scene.event_id);
            if (r) {
              setSceneId(r.id);
              setOpen(null);
            }
          }}
          onMove={(dir) => void actions.moveScene(scene.id, sceneIdx + dir)}
          onDropPanel={dropPanelOnScene}
          onDropScene={(id, pos) => void actions.moveScene(id, pos)}
          onDelete={async () => {
            const next = scenes[sceneIdx - 1] ?? scenes[sceneIdx + 1];
            const r = await actions.deleteScene(scene.id, scene.name);
            if (r) {
              setSceneId(next?.id ?? null);
              setOpen(null);
            }
          }}
        />

        <main
          ref={mainRef}
          className={`min-w-0 px-[22px] pt-4 max-[900px]:px-4 max-[900px]:pt-3 ${
            selPanel
              ? 'overflow-auto pb-[60px] min-[901px]:flex min-[901px]:min-h-0 min-[901px]:flex-col min-[901px]:overflow-hidden min-[901px]:pb-3'
              : 'overflow-auto pb-[60px]'
          }`}
        >
          {selPanel && groups ? (
            <>
              <SwapStrip
                scene={selPanel.scene}
                selectedId={selPanel.panel.id}
                momentsById={momentsById}
                onBack={closeDrawer}
                onSelect={(id) => openPanel(id, undefined, true)}
                onDropMoment={(mid, pid) => void dropMoment(mid, pid)}
                onInsertMoment={(mid, pos) => void insertMoment(mid, pos)}
                onMovePanel={(id, pos) => void actions.movePanel(id, selPanel.scene.id, pos)}
              />
              <PanelView
                key={selPanel.panel.id}
                panel={selPanel.panel}
                scene={selPanel.scene}
                left={curMoment}
                right={rightMoment}
                groups={groups}
                eventName={selPanel.scene.event?.name ?? 'this event'}
                moments={pms}
                usage={usage}
                currentSceneIndex={sceneIdx}
                keysOn={!watch && !briefOpen}
                onClose={closeDrawer}
                onSelect={(id) => setOpen({ kind: 'panel', slot: selPanel.panel.id, preview: id })}
                onUse={(m) => void useInPanel(selPanel, m)}
                onDropUse={(mid) => {
                  const m = pmById.get(mid);
                  if (m) void useInPanel(selPanel, m);
                }}
                onStep={stepPanel}
                onNextChoose={nextChoose}
                onTrim={trim}
                onDelete={async () => {
                  const r = await actions.deletePanel(selPanel.panel.id, panelNo(selPanel));
                  if (r) closeDrawer();
                }}
                onStar={starMoment}
                onReject={(m, reason) => void actions.rejectMoment(m.id, reason)}
                onFinder={(m) => revealClip(m.clip_id).catch((err) => toast(err instanceof Error ? err.message : String(err)))}
              />
            </>
          ) : (
            <>
              <div className="mb-3 flex items-baseline gap-3">
                <SceneTitle name={scene.name} onRename={(n) => void actions.renameScene(scene.id, n)} />
                <span className="text-bd-muted">
                  {scene.event?.name ?? ''} {'·'} {scene.panels.length} panels {'·'} {fmtClock(sceneLength(scene))}
                </span>
                <div className="flex-1" />
                <button className={btnGhost} onClick={() => setWatch({ sceneId: scene.id })}>{'▶'} Watch scene</button>
              </div>

              <PanelStrip
                panels={scene.panels}
                selectedId={lastPanelId !== null && scene.panels.some((p) => p.id === lastPanelId) ? lastPanelId : null}
                momentsById={momentsById}
                onSelect={(id) => openPanel(id)}
                onAdd={addPanel}
                onDropMoment={dropMoment}
                onInsertMoment={insertMoment}
                onMovePanel={(id, pos) => void actions.movePanel(id, scene.id, pos)}
              />
            </>
          )}
        </main>
      </div>

      {briefOpen && (
        <BriefModal
          brief={tree.brief}
          state={tree.brief_state}
          momentsById={momentsById}
          onClose={() => setBriefOpen(false)}
          onConfirm={async (b) => {
            const r = await actions.saveBrief(b, 'confirmed');
            if (r) setBriefOpen(false);
          }}
        />
      )}
      {watch && (
        <WatchOverlay
          scenes={scenes}
          sceneId={watch.sceneId}
          momentsById={momentsById}
          onClose={() => setWatch(null)}
          onSwap={(panelId) => {
            setWatch(null);
            openPanel(panelId, undefined, true);
          }}
        />
      )}

      <Toast toast={board.toast} onUndo={() => void board.undo()} />
    </div>
  );
}
