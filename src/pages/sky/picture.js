/* Opening a photo in the browser. Nothing here talks to a server. */
import { readExif } from "../../lib/exif.js";

const BIG = 2400; // pixels on the long side: enough for every star the catalogue knows

/** Newer browsers decode a file directly. Older ones, and Safari with some formats, need an image element. */
async function decode(file) {
  try { const img = await createImageBitmap(file, { imageOrientation: "from-image" }); return [img, img.width, img.height, () => img.close()]; } catch {
    const img = new Image(), url = URL.createObjectURL(file);
    try { await new Promise((yes, no) => { img.onload = yes; img.onerror = () => no(new Error("unreadable")); img.src = url; }); } catch (e) { URL.revokeObjectURL(url); throw e; }
    return [img, img.naturalWidth, img.naturalHeight, () => URL.revokeObjectURL(url)];
  }
}

/** @returns { w, h, data, exif, full: [w, h] } */
export async function openPicture(file) {
  const exif = readExif(await file.arrayBuffer()), [img, W, H, close] = await decode(file), k = Math.min(1, BIG / Math.max(W, H));
  const c = document.createElement("canvas");
  c.width = Math.round(W * k); c.height = Math.round(H * k);
  const g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, c.width, c.height);
  close();
  return { w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data, exif, full: [W, H] };
}
