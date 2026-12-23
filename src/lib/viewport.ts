export interface Point { x: number; y: number }

/** How far in the map is, and the metre point at the middle of the screen. `cx` is null to centre it. */
export interface View { zoom: number; cx: number | null; cy: number }

const MARGIN_M = 20;

/** The part of a W by H metre map that a view shows in a box of pixels, kept from sliding off screen. */
export function frame(view: View, size: { w: number; h: number }, W: number, H: number) {
  const k = Math.max(W / size.w, (H + MARGIN_M) / size.h) / view.zoom; // metres per pixel
  const [vw, vh] = [size.w * k, size.h * k];
  // Zoomed in, the edge of the map can come a third of the way across, clear of the buttons.
  const centre = (c: number, span: number, full: number) => {
    const slack = view.zoom > 1 ? span / 3 : 0;
    const low = Math.min(full / 2, span / 2 - slack);
    return Math.max(low, Math.min(full - low, c));
  };
  const cx = centre(view.cx ?? W / 2, vw, W);
  const cy = centre(view.cx === null ? H / 2 : view.cy, vh, H);
  return { k, vw, vh, left: cx - vw / 2, top: cy - vh / 2, zoom: view.zoom };
}
