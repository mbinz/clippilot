// Drag image (BT6): a small still placed below-right of the cursor, so the pointer and the drop target stay visible.
// UI-only (DOM). Safari needs the element in the DOM and rendered at dragstart: one persistent offscreen element.

const W = 96;
const H = 54;
let chip: HTMLDivElement | null = null;
let img: HTMLImageElement | null = null;
let text: HTMLSpanElement | null = null;

function ensure(): HTMLDivElement {
  if (chip && document.body.contains(chip)) return chip;
  chip = document.createElement('div');
  chip.style.cssText = `position:fixed;top:-200px;left:0;width:${W}px;height:${H}px;overflow:hidden;border-radius:6px;background:#111;box-shadow:0 2px 8px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;color:#fff;font:600 11px system-ui;pointer-events:none;`;
  img = document.createElement('img');
  img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
  img.draggable = false;
  text = document.createElement('span');
  text.style.cssText = 'padding:0 6px;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%;';
  chip.append(img, text);
  document.body.appendChild(chip);
  return chip;
}

/** Call from `onDragStart`: a poster still (or a text chip when there is no image) below-right of the cursor. */
export function setDragChip(e: { dataTransfer: DataTransfer }, opts: { image?: string | null; label?: string }): void {
  const el = ensure();
  if (opts.image) {
    img!.src = opts.image;
    img!.style.display = 'block';
    text!.style.display = 'none';
  } else {
    img!.style.display = 'none';
    text!.textContent = opts.label ?? '';
    text!.style.display = 'block';
    el.style.width = `${W + 24}px`;
  }
  if (opts.image) el.style.width = `${W}px`;
  e.dataTransfer.setDragImage(el, -10, -10);
}
