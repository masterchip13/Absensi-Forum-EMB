const enhancedSignatureCache = new Map<string, string>();
const inFlightEnhancements = new Map<string, Promise<string>>();

/**
 * Enhances a signature image (data URL or image URL) so strokes are noticeably
 * thicker, darker, and cleaner when printed or exported to PDF/Word/images.
 * - Strips faint white/gray backgrounds and light guide lines into clean transparency
 * - Applies smooth circular morphological dilation to thicken thin pen strokes
 * - Boosts ink contrast/opacity for crisp print legibility
 */
export function enhanceSignatureDataUrl(
  src: string | undefined | null,
  thicknessPercent = 100
): Promise<string> {
  if (!src) return Promise.resolve('');

  // Keep vector SVGs untouched (handled natively via SVG stroke-width)
  if (src.startsWith('data:image/svg+xml')) {
    return Promise.resolve(src);
  }

  const pct = Math.max(50, Math.min(200, Math.round(thicknessPercent)));
  const cacheKey = `${src}::t=${pct}`;

  const cached = enhancedSignatureCache.get(cacheKey);
  if (cached) {
    return Promise.resolve(cached);
  }

  const existingPromise = inFlightEnhancements.get(cacheKey);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = new Promise<string>((resolve) => {
    if (typeof document === 'undefined') {
      resolve(src);
      return;
    }

    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      try {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        if (!natW || !natH) {
          resolve(src);
          return;
        }

        // Work at a clean resolution (cap max dimension to 520px for fast processing)
        const maxDim = 520;
        const scale = Math.min(1, maxDim / Math.max(natW, natH));
        const w = Math.max(1, Math.round(natW * scale));
        const h = Math.max(1, Math.round(natH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        // First pass: extract ink mask & darkened pixel color
        // Ignores white/near-white backgrounds and faint dashed guide lines (#E2E8F0)
        const inkStrength = new Float32Array(w * h);
        const inkR = new Uint8ClampedArray(w * h);
        const inkG = new Uint8ClampedArray(w * h);
        const inkB = new Uint8ClampedArray(w * h);

        let hasAnyInk = false;
        for (let i = 0, p = 0; i < data.length; i += 4, p++) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];

          if (a < 30) continue;

          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const chroma = Math.max(r, g, b) - Math.min(r, g, b);

          // Match dark strokes OR colored pen ink (blue/navy), excluding light gray guide lines (#E2E8F0 -> lum ~231)
          const isInk = lum < 200 || (chroma > 28 && lum < 222);
          if (!isInk) continue;

          hasAnyInk = true;
          // Boost alpha & contrast for crisp print ink
          const darknessFactor = Math.min(1, Math.max(0.45, (215 - lum) / 145));
          const strength = Math.min(1, (a / 255) * (0.65 + 0.55 * darknessFactor));
          inkStrength[p] = strength;

          // Deepen ink color for high print visibility while preserving blue tint if blue ink
          inkR[p] = Math.round(r * 0.55);
          inkG[p] = Math.round(g * 0.55);
          inkB[p] = Math.round(b * 0.65);
        }

        if (!hasAnyInk) {
          resolve(src);
          return;
        }

        // Second pass: smooth circular dilation controlled by thicknessPercent (50% = original, 100% = standard bold, 200% = extra bold)
        const minSide = Math.min(w, h);
        const baseRadius = minSide >= 90 ? 2.0 : 1.1;
        const effRadius = pct <= 55 ? 0 : baseRadius * (pct / 100);
        const radiusCeil = Math.ceil(effRadius);
        const alphaBoost = 0.95 + 0.22 * (pct / 100);

        const out = ctx.createImageData(w, h);
        const outData = out.data;
        let minX = w;
        let maxX = -1;
        let minY = h;
        let maxY = -1;

        for (let y = 0; y < h; y++) {
          const yMin = Math.max(0, y - radiusCeil);
          const yMax = Math.min(h - 1, y + radiusCeil);
          for (let x = 0; x < w; x++) {
            let bestScore = 0;
            let bestR = 0;
            let bestG = 0;
            let bestB = 0;

            if (effRadius <= 0) {
              const p = y * w + x;
              bestScore = inkStrength[p];
              bestR = inkR[p];
              bestG = inkG[p];
              bestB = inkB[p];
            } else {
              const xMin = Math.max(0, x - radiusCeil);
              const xMax = Math.min(w - 1, x + radiusCeil);
              const innerCore = Math.max(0, effRadius - 0.65);

              for (let ny = yMin; ny <= yMax; ny++) {
                const dy = ny - y;
                const rowOffset = ny * w;
                for (let nx = xMin; nx <= xMax; nx++) {
                  const dx = nx - x;
                  const dist = Math.sqrt(dx * dx + dy * dy);
                  if (dist > effRadius + 0.35) continue;

                  const np = rowOffset + nx;
                  const s = inkStrength[np];
                  if (s <= 0) continue;

                  const falloff =
                    dist <= innerCore
                      ? 1
                      : Math.max(0.28, 1 - (dist - innerCore) / 1.15);
                  const score = s * falloff;
                  if (score > bestScore) {
                    bestScore = score;
                    bestR = inkR[np];
                    bestG = inkG[np];
                    bestB = inkB[np];
                  }
                }
              }
            }

            if (bestScore > 0.08) {
              const outIdx = (y * w + x) * 4;
              outData[outIdx] = bestR;
              outData[outIdx + 1] = bestG;
              outData[outIdx + 2] = bestB;
              outData[outIdx + 3] = Math.min(255, Math.round(Math.min(1, bestScore * alphaBoost) * 255));
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        ctx.putImageData(out, 0, 0);

        // Tightly crop transparent outer margins so signatures scale to fit report boxes cleanly
        let resultCanvas = canvas;
        if (maxX >= minX && maxY >= minY) {
          const rawW = maxX - minX + 1;
          const rawH = maxY - minY + 1;
          const pad = Math.min(6, Math.max(2, Math.round(Math.min(rawW, rawH) * 0.04)));
          const sx = Math.max(0, minX - pad);
          const sy = Math.max(0, minY - pad);
          const ex = Math.min(w - 1, maxX + pad);
          const ey = Math.min(h - 1, maxY + pad);
          const cropW = ex - sx + 1;
          const cropH = ey - sy + 1;

          if (cropW > 0 && cropH > 0 && (cropW < w || cropH < h)) {
            const cropped = document.createElement('canvas');
            cropped.width = cropW;
            cropped.height = cropH;
            const cropCtx = cropped.getContext('2d');
            if (cropCtx) {
              cropCtx.drawImage(canvas, sx, sy, cropW, cropH, 0, 0, cropW, cropH);
              resultCanvas = cropped;
            }
          }
        }

        const result = resultCanvas.toDataURL('image/png');
        if (enhancedSignatureCache.size > 300) {
          enhancedSignatureCache.clear();
        }
        enhancedSignatureCache.set(cacheKey, result);
        resolve(result);
      } catch {
        resolve(src);
      }
    };

    img.onerror = () => resolve(src);
    img.src = src;
  }).finally(() => {
    inFlightEnhancements.delete(cacheKey);
  });

  inFlightEnhancements.set(cacheKey, promise);
  return promise;
}

export function getCachedEnhancedSignature(
  src: string | undefined | null,
  thicknessPercent = 100
): string {
  if (!src) return '';
  if (src.startsWith('data:image/svg+xml')) return src;
  const pct = Math.max(50, Math.min(200, Math.round(thicknessPercent)));
  return enhancedSignatureCache.get(`${src}::t=${pct}`) || src;
}
