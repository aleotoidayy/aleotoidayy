import path from 'node:path';
import sharp from 'sharp';
import { root } from './data.mjs';

const N = 40;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/**
 * Reads the photo and returns, for a 40x40 grid, the shade (0..6) of each square in light and dark mode.
 * Light mode: ink (dark strokes) is the strongest shade, the plain background is empty.
 * Dark mode: flipped, so the subject glows and its dark details become the dim squares.
 * Everything that is not the subject (transparent or near-white edge area) stays empty.
 */
export async function photoGrids(file, shades = 7) {
  const S = 160; // working resolution, 4x4 pixels per grid cell
  const img = sharp(path.resolve(root, file)).ensureAlpha();
  const meta = await img.metadata();

  // Crop a square around the subject (alpha bounding box, or the non-white area when there is no alpha).
  const { data: full, info } = await img.clone().raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * 4;
    const solid = full[i + 3] > 40 && !(full[i] > 245 && full[i + 1] > 245 && full[i + 2] > 245);
    if (solid) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  if (x1 <= x0) { x0 = 0; y0 = 0; x1 = meta.width - 1; y1 = meta.height - 1; }
  const side = Math.max(x1 - x0, y1 - y0) * 1.06;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const left = Math.max(0, Math.round(cx - side / 2)), top = Math.max(0, Math.round(cy - side / 2));
  const size = Math.min(Math.round(side), meta.width - left, meta.height - top);

  const { data } = await img
    .extract({ left, top, width: size, height: size })
    .resize(S, S, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: 'lanczos3' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Per cell: subject coverage, average luminance and average darkness over the covered pixels.
  const k = S / N;
  const cells = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let cov = 0, lum = 0, dark = 0, n = 0;
    for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
      const p = ((j * k + y) * S + (i * k + x)) * 4;
      const a = data[p + 3] / 255;
      const l = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255;
      n++; cov += a;
      lum += l * a; dark += (1 - l) * a;
    }
    cov /= n;
    cells.push({ cov, lum: cov > 0 ? lum / n / cov : 1, dark: dark / n });
  }

  const sortedDark = cells.map((c) => c.dark).sort((a, b) => a - b);
  const hi = Math.max(0.15, sortedDark[Math.floor(sortedDark.length * 0.985)]);
  const light = cells.map((c) => {
    const d = clamp(c.dark / hi);
    return d < 0.06 ? 0 : clamp(Math.round(Math.pow(d, 0.65) * (shades - 1)), 1, shades - 1);
  });
  const dark = cells.map((c) => {
    if (c.cov < 0.45) return 0;
    const l = clamp((c.lum - 0.25) / 0.7);
    return clamp(Math.round(1 + Math.pow(l, 1.4) * (shades - 2)), 1, shades - 1);
  });
  return { N, light, dark };
}
