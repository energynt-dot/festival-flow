import jsQR from 'jsqr';

export const MAX_CODES = 10;
/** Only plain text is drawn again, so the new code is sure to say exactly what the printed one did. */
export const isCode = (v: unknown): v is string => typeof v === 'string' && /^[\x20-\x7e]{1,300}$/.test(v);

interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Share of the picture's height to look at in one go. The reader is confused by two codes at once. */
const SLICES = [1, 1 / 2, 1 / 3, 1 / 5];

/** Every QR code in a picture, from the top down. A ticket page can show several people's at once. */
export function readCodes({ data, width, height }: Pixels): string[] {
  const left = new Uint8ClampedArray(data);
  const found = new Map<string, number>();
  for (const slice of SLICES) {
    const tall = Math.round(height * slice);
    for (let top = 0; top + tall <= height && found.size < MAX_CODES; top += Math.max(1, Math.round(tall / 3))) {
      const hit = jsQR(left.slice(top * width * 4, (top + tall) * width * 4), width, tall);
      if (!hit) continue;
      const at = hit.location;
      const ys = [at.topLeftCorner, at.topRightCorner, at.bottomLeftCorner, at.bottomRightCorner].map((c) => c.y + top);
      const [y0, y1] = [Math.max(0, Math.floor(Math.min(...ys))), Math.min(height, Math.ceil(Math.max(...ys)))];
      if (isCode(hit.data)) found.set(hit.data, y0);
      left.fill(255, y0 * width * 4, y1 * width * 4); // painted over, so smaller slices find the others
    }
  }
  return [...found].sort((a, b) => a[1] - b[1]).map(([text]) => text);
}

interface Detector {
  detect: (image: ImageBitmap) => Promise<{ rawValue: string; boundingBox: { x: number; y: number } }[]>;
}
/** Android's own reader, where the browser has it. It is quicker, and reads several codes side by side. */
async function readNatively(image: ImageBitmap): Promise<string[]> {
  const { BarcodeDetector } = globalThis as { BarcodeDetector?: new (o: { formats: string[] }) => Detector };
  if (!BarcodeDetector) return [];
  const hits = await new BarcodeDetector({ formats: ['qr_code'] }).detect(image).catch(() => []);
  const texts = hits.sort((a, b) => a.boundingBox.y - b.boundingBox.y || a.boundingBox.x - b.boundingBox.x).map((h) => h.rawValue);
  return texts.every(isCode) ? [...new Set(texts)] : [];
}

/** Reads the codes from a screenshot. With none that can be drawn again, it gives back a smaller copy of the picture. */
export async function readScreenshot(file: Blob): Promise<{ codes: string[]; picture: string }> {
  const image = await createImageBitmap(file);
  const native = await readNatively(image);
  if (native.length) return { codes: native.slice(0, MAX_CODES), picture: '' };
  const canvas = document.createElement('canvas');
  const draw = (longest: number) => {
    const scale = Math.min(1, longest / Math.max(image.width, image.height));
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  };
  for (const longest of [1600, 1000]) {
    const codes = readCodes(draw(longest));
    if (codes.length) return { codes, picture: '' };
  }
  draw(1600);
  return { codes: [], picture: canvas.toDataURL('image/jpeg', 0.85) };
}
