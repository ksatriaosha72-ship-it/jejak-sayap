import { STAGE_HEIGHT, STAGE_WIDTH } from '../sketch/sketchRenderer';
import { FrameImageLayer } from './types';

export interface FitRect {
  drawWidth: number;
  drawHeight: number;
  centerX: number;
  centerY: number;
}

export function computeFitRect(
  imgWidth: number,
  imgHeight: number,
  stageWidth: number,
  stageHeight: number,
  scale = 1,
  offsetX = 0,
  offsetY = 0,
): FitRect {
  const safeW = Math.max(1, imgWidth);
  const safeH = Math.max(1, imgHeight);
  const safeScale = Math.max(0.1, Math.min(4, Number.isFinite(scale) ? scale : 1));
  const maxBoxW = stageWidth * 0.92;
  const maxBoxH = stageHeight * 0.92;
  const baseRatio = Math.min(maxBoxW / safeW, maxBoxH / safeH);

  return {
    drawWidth: safeW * baseRatio * safeScale,
    drawHeight: safeH * baseRatio * safeScale,
    centerX: stageWidth / 2 + (Number.isFinite(offsetX) ? offsetX : 0),
    centerY: stageHeight / 2 + (Number.isFinite(offsetY) ? offsetY : 0),
  };
}

export function translateImageLayerOffset(
  layer: FrameImageLayer,
  dx: number,
  dy: number,
): FrameImageLayer {
  const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));
  return {
    ...layer,
    offsetX: Math.round(clamp(layer.offsetX + (Number.isFinite(dx) ? dx : 0), -640, 640)),
    offsetY: Math.round(clamp(layer.offsetY + (Number.isFinite(dy) ? dy : 0), -360, 360)),
  };
}

export function getImageLayerCorners(
  layer: FrameImageLayer,
  stageWidth: number,
  stageHeight: number,
): Array<{ x: number; y: number }> {
  const fit = computeFitRect(
    layer.width,
    layer.height,
    stageWidth,
    stageHeight,
    layer.scale,
    layer.offsetX,
    layer.offsetY,
  );
  const hw = fit.drawWidth / 2;
  const hh = fit.drawHeight / 2;
  const rad = ((Number.isFinite(layer.rotationDeg) ? layer.rotationDeg : 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const localCorners = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];

  return localCorners.map((pt) => ({
    x: fit.centerX + pt.x * cos - pt.y * sin,
    y: fit.centerY + pt.x * sin + pt.y * cos,
  }));
}

/**
 * Converts RGBA pixels into a high-contrast charcoal/pencil sketch representation
 * using luminance + Sobel gradient magnitude on a warm paper-friendly transparency mask.
 */
export function applySketchThresholdToPixels(
  srcData: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(srcData.length);
  if (width <= 0 || height <= 0 || srcData.length < width * height * 4) {
    return out;
  }

  const luma = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    luma[i] = 0.299 * srcData[idx] + 0.587 * srcData[idx + 1] + 0.114 * srcData[idx + 2];
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const idx = i * 4;
      const srcAlpha = srcData[idx + 3];

      const xm = Math.max(0, x - 1);
      const xp = Math.min(width - 1, x + 1);
      const ym = Math.max(0, y - 1);
      const yp = Math.min(height - 1, y + 1);

      const gx =
        -luma[ym * width + xm] +
        luma[ym * width + xp] -
        2 * luma[y * width + xm] +
        2 * luma[y * width + xp] -
        luma[yp * width + xm] +
        luma[yp * width + xp];

      const gy =
        -luma[ym * width + xm] -
        2 * luma[ym * width + x] -
        luma[ym * width + xp] +
        luma[yp * width + xm] +
        2 * luma[yp * width + x] +
        luma[yp * width + xp];

      const edge = Math.min(255, Math.sqrt(gx * gx + gy * gy) * 0.85);
      const tone = luma[i];
      // Blend crisp charcoal edges with soft tonal shading
      const inkStrength = Math.max(edge, tone < 115 ? (115 - tone) * 1.35 : 0);
      const finalTone = Math.max(24, Math.min(252, Math.round(252 - inkStrength)));

      out[idx] = finalTone;
      out[idx + 1] = Math.max(22, finalTone - 3);
      out[idx + 2] = Math.max(20, finalTone - 7);
      // Light areas let paper grain show through smoothly
      out[idx + 3] =
        srcAlpha === 0 ? 0 : Math.round((srcAlpha / 255) * Math.min(255, inkStrength * 1.45 + 32));
    }
  }

  return out;
}

const cachedImages = new Map<string, HTMLImageElement>();
const cachedSketchCanvases = new Map<string, HTMLCanvasElement>();

export function getCachedImage(
  dataUrl: string,
  onLoad?: () => void,
): HTMLImageElement | null {
  if (typeof Image === 'undefined' || !dataUrl) return null;
  const existing = cachedImages.get(dataUrl);
  if (existing) {
    if (existing.complete && existing.naturalWidth > 0) {
      return existing;
    }
    if (onLoad) {
      existing.addEventListener('load', onLoad, { once: true });
    }
    return null;
  }

  const img = new Image();
  cachedImages.set(dataUrl, img);
  if (onLoad) {
    img.addEventListener('load', onLoad, { once: true });
  }
  img.src = dataUrl;
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function getSketchEffectCanvas(
  dataUrl: string,
  img: HTMLImageElement,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = cachedSketchCanvases.get(dataUrl);
  if (cached) return cached;

  const w = Math.max(1, img.naturalWidth || img.width);
  const h = Math.max(1, img.naturalHeight || img.height);
  // Cap working buffer to <= 720px wide for instant filter performance
  const scale = Math.min(1, 720 / Math.max(w, h));
  const targetW = Math.max(1, Math.round(w * scale));
  const targetH = Math.max(1, Math.round(h * scale));

  const offscreen = document.createElement('canvas');
  offscreen.width = targetW;
  offscreen.height = targetH;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, targetW, targetH);
  try {
    const imgData = ctx.getImageData(0, 0, targetW, targetH);
    const processed = applySketchThresholdToPixels(imgData.data, targetW, targetH);
    imgData.data.set(processed);
    ctx.putImageData(imgData, 0, 0);
    cachedSketchCanvases.set(dataUrl, offscreen);
    return offscreen;
  } catch {
    return null;
  }
}

export function prepareUploadedImageFile(file: File): Promise<FrameImageLayer> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('File harus berupa gambar (PNG, JPG, WebP, atau GIF).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('Isi gambar tidak valid.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat dimuat.'));
      img.onload = () => {
        const srcW = Math.max(1, img.naturalWidth || img.width);
        const srcH = Math.max(1, img.naturalHeight || img.height);
        const downscale = Math.min(1, STAGE_WIDTH / srcW, STAGE_HEIGHT / srcH);
        const outW = Math.max(1, Math.round(srcW * downscale));
        const outH = Math.max(1, Math.round(srcH * downscale));

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memproses kanvas gambar.'));
          return;
        }
        ctx.drawImage(img, 0, 0, outW, outH);

        // Preserve transparency for PNG/WebP/SVG, otherwise export crisp compact JPEG
        const keepPng = file.type === 'image/png' || file.type === 'image/svg+xml' || file.type === 'image/webp';
        let dataUrl = canvas.toDataURL(keepPng ? 'image/png' : 'image/jpeg', 0.86);
        if (dataUrl.length > 300_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        }

        // Warm cache immediately so the canvas renders synchronously right away
        getCachedImage(dataUrl);

        resolve({
          dataUrl,
          name: file.name || 'Gambar Unggahan',
          width: outW,
          height: outH,
          opacity: 1,
          scale: 1,
          offsetX: 0,
          offsetY: 0,
          rotationDeg: 0,
          sketchMode: 'original',
        });
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}
