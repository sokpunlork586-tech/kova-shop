import type { ProductDyeSpec } from '../types/product';

const recolorCache = new Map<string, string>();
const inFlightPromises = new Map<string, Promise<string>>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function clamp(v: number, min = 0, max = 255): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Photorealistically recolors a studio garment/object photograph on a neutral #F5F5F5 backdrop.
 * Uses chroma + luminance masking so only the garment fabric is dyed while the #F5F5F5
 * background, soft drop shadows, cotton folds, and ribbed knit textures remain untouched.
 */
export function getRecoloredStudioImage(
  imageSrc: string,
  dyeSpec?: ProductDyeSpec
): Promise<string> {
  if (!dyeSpec) {
    return Promise.resolve(imageSrc);
  }

  const cacheKey = `${imageSrc}::${dyeSpec.targetHex}::${dyeSpec.toneMode ?? 'standard'}`;
  const cached = recolorCache.get(cacheKey);
  if (cached) {
    return Promise.resolve(cached);
  }

  const pending = inFlightPromises.get(cacheKey);
  if (pending) {
    return pending;
  }

  const promise = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        // Resize canvas to crisp 720px max for instant processing and sharp retina display
        const maxDim = 720;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const width = Math.max(1, Math.round(img.naturalWidth * scale));
        const height = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        if (!ctx) {
          resolve(imageSrc);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;

        const [tr, tg, tb] = hexToRgb(dyeSpec.targetHex);
        const toneMode = dyeSpec.toneMode ?? 'standard';

        // Sample source garment average luminance from non-background pixels first
        let lumSum = 0;
        let lumCount = 0;
        for (let i = 0; i < data.length; i += 16) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const chroma = maxC - minC;
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (chroma > 14 && lum < 210) {
            lumSum += lum;
            lumCount++;
          }
        }
        const avgGarmentLum = lumCount > 0 ? lumSum / lumCount : 85;
        const targetLum = 0.299 * tr + 0.587 * tg + 0.114 * tb;

        // Deterministic subtle heather micro-grain for heather gray fabrics
        const isHeather = toneMode === 'heather';

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const chroma = maxC - minC;
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;

          // Studio background is bright & neutral gray (~238-248, chroma < 10).
          // Drop shadow under garment is medium-bright neutral gray (~180-235, chroma < 10).
          // Garment pixels either have noticeable chroma OR are distinctly darker than soft shadow.
          const chromaMask = smoothstep(8, 22, chroma);
          const darkMask = smoothstep(185, 140, lum);
          // Protect bright neutral background pixels strictly
          const bgGuard = smoothstep(236, 222, lum);
          const mask = Math.min(1, Math.max(chromaMask, darkMask) * bgGuard);

          if (mask <= 0.01) {
            // Normalize near-white studio background gently toward #F5F5F5 (245,245,245)
            continue;
          }

          // Compute relative shading factor around average garment luminance
          // Preserves creases, collar rib shadows, and stitching highlights
          let relShade = lum / Math.max(32, avgGarmentLum);

          if (toneMode === 'light') {
            // Compress contrast slightly so light Bone / Off-white stays luminous and airy
            relShade = 0.86 + (relShade - 1) * 0.32;
          } else if (toneMode === 'heather') {
            const pxIdx = i >> 2;
            const noise = (((pxIdx * 2654435761) >>> 24) / 255 - 0.5) * 0.12;
            relShade = 0.92 + (relShade - 1) * 0.45 + noise;
          } else if (toneMode === 'dark') {
            // Preserve crisp fold detail on charcoal & black garments without crushing shadows
            relShade = 0.88 + (relShade - 1) * 0.65;
          } else {
            // Standard mid-tone / rich colors (Deep Forest, Washed Indigo, Olive, Slate)
            const contrastScale = targetLum > 120 ? 0.52 : 0.72;
            relShade = 0.94 + (relShade - 1) * contrastScale;
          }

          const nr = clamp(tr * relShade);
          const ng = clamp(tg * relShade);
          const nb = clamp(tb * relShade);

          // Blend smoothly at garment edges to keep anti-aliased silhouettes razor sharp
          data[i] = Math.round(r * (1 - mask) + nr * mask);
          data[i + 1] = Math.round(g * (1 - mask) + ng * mask);
          data[i + 2] = Math.round(b * (1 - mask) + nb * mask);
        }

        ctx.putImageData(imageData, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        recolorCache.set(cacheKey, dataUrl);
        resolve(dataUrl);
      } catch {
        resolve(imageSrc);
      } finally {
        inFlightPromises.delete(cacheKey);
      }
    };

    img.onerror = () => {
      inFlightPromises.delete(cacheKey);
      resolve(imageSrc);
    };

    img.src = imageSrc;
  });

  inFlightPromises.set(cacheKey, promise);
  return promise;
}
