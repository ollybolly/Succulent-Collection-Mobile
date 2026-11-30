// Resizing photos on the phone before saving.
// Full images are capped at 2000 px on the long side; thumbnails at 400 px.

const FULL = 2000, THUMB = 400;

async function decode(blob) {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { /* fall through */ }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

function scaleTo(src, max, quality) {
  const w = src.width, h = src.height;
  const k = Math.min(1, max / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, cw, ch);
  return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Could not encode image'))), 'image/jpeg', quality));
}

// Returns { full, thumb } JPEG blobs.
export async function prepare(file) {
  const src = await decode(file);
  const full = await scaleTo(src, FULL, 0.85);
  const thumb = await scaleTo(src, THUMB, 0.75);
  if (src.close) src.close();
  return { full, thumb };
}

export async function thumbFrom(blob) {
  const src = await decode(blob);
  const t = await scaleTo(src, THUMB, 0.75);
  if (src.close) src.close();
  return t;
}

// Object URLs for thumbnails, reused across screens.
const urlCache = new Map();
export function urlFor(key, blob) {
  if (urlCache.has(key)) return urlCache.get(key);
  const u = URL.createObjectURL(blob);
  urlCache.set(key, u);
  return u;
}
export function forget(key) {
  const u = urlCache.get(key);
  if (u) { URL.revokeObjectURL(u); urlCache.delete(key); }
}
