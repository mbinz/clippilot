/** Drag payload type of a panel (moments use plain `text/plain` = moment id). */
export const PANEL_MIME = 'application/x-clippilot-panel';

/** Drag payload type of a scene (scene nav reordering). */
export const SCENE_MIME = 'application/x-clippilot-scene';

/** What is being dragged, from `DataTransfer.types` (readable during dragover; the data itself is not). */
export function dragKind(types: readonly string[]): 'scene' | 'panel' | 'moment' | null {
  if (types.includes(SCENE_MIME)) return 'scene';
  if (types.includes(PANEL_MIME)) return 'panel';
  if (types.includes('text/plain')) return 'moment';
  return null;
}

/**
 * Position to send to `POST /panels/:id/move` when `draggedId` is dropped on insert slot `slotIndex`
 * (slot i = before panel i; slot n = after the last). Null = no-op (the panel's own neighbouring slots).
 * A panel from another scene (not in `panelIds`) lands exactly at the slot index.
 */
export function moveTarget(panelIds: readonly number[], draggedId: number, slotIndex: number): number | null {
  const from = panelIds.indexOf(draggedId);
  if (from < 0) return slotIndex;
  if (slotIndex === from || slotIndex === from + 1) return null;
  return slotIndex > from ? slotIndex - 1 : slotIndex;
}

/**
 * Position to send to `moveScene` when scene `from` is dropped on scene `overIndex` (upper half = before it, lower
 * half = after it). Null = no move.
 */
export function sceneDropIndex(from: number, overIndex: number, upperHalf: boolean): number | null {
  const slot = overIndex + (upperHalf ? 0 : 1);
  if (slot === from || slot === from + 1) return null;
  return slot > from ? slot - 1 : slot;
}

/** Position for `movePanel` when panel `from` is dropped on panel `overIndex` (left half = before it, right half = after). Null = no move. */
export function panelDropIndex(from: number, overIndex: number, leftHalf: boolean): number | null {
  return sceneDropIndex(from, overIndex, leftHalf);
}
