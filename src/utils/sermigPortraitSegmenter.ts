/**
 * Dual-Engine Neural Portrait Background Removal for Official SERMIG Photos.
 *
 * Engine 1 (Primary): Studio-grade server-side ISNet neural matting
 * (`POST /api/sermig/remove-background`) — runs locally via ONNX with razor-sharp
 * hair/ear/shoulder alpha matting across all browsers, iOS Safari, Android, and iframes.
 *
 * Engine 2 (Fallback): Repaired client-side Google MediaPipe Selfie Segmenter
 * (`@mediapipe/tasks-vision`) with strict asset verification (rejects HTML SPA
 * fallbacks), valid CDN versions, GPU->CPU automatic recovery, and zero stale-null
 * caching — ensuring offline/static builds still cut out real cluttered backgrounds.
 *
 * Both engines keep 100% of the subject's real facial identity untouched (no generative
 * AI face alteration) and output a normalized `[0..1]` portrait matte for pure `#FFFFFF`
 * compositing.
 */
import { orientPersonConfidenceMask, upsampleMaskBilinear } from './sermigDocumentStandardizer';

interface MediaPipeImageSegmenter {
  segment(image: HTMLCanvasElement): {
    confidenceMasks?: Array<{
      width: number;
      height: number;
      getAsFloat32Array(): Float32Array;
      close?: () => void;
    }>;
    close?: () => void;
  };
  close?: () => void;
}

const SERVER_CUTOUT_ENDPOINT = '/api/sermig/remove-background';
const SERVER_CUTOUT_TIMEOUT_MS = 22_000;

const LOCAL_WASM_ROOT = '/assets/mediapipe/wasm';
const CDN_WASM_ROOTS = [
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm',
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
];
const LOCAL_MODEL_URL = '/assets/mediapipe/selfie_segmenter.tflite';
const CDN_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

export type PortraitMaskSource = 'studio_alpha' | 'coarse_neural';
export type PortraitSegmentationEngine = 'studio_isnet_server' | 'mediapipe_client';

export interface PortraitSegmentationOutput {
  personMask: Float32Array;
  subjectRatio: number;
  maskSource: PortraitMaskSource;
  engine: PortraitSegmentationEngine;
}

let cachedClientSegmenter: MediaPipeImageSegmenter | null = null;
let cachedClientDelegate: 'GPU' | 'CPU' | null = null;
let clientSegmenterInitPromise: Promise<MediaPipeImageSegmenter | null> | null = null;

async function isReachableNonHtmlAsset(url: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(url, { method: 'HEAD', signal: controller.signal });
      if (!res.ok) return false;
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) return false;
      return true;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return false;
  }
}

async function decodeAlphaMaskDataUrl(
  alphaMaskDataUrl: string,
  targetW: number,
  targetH: number,
): Promise<Float32Array | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const rgba = ctx.getImageData(0, 0, targetW, targetH).data;
        const mask = new Float32Array(targetW * targetH);
        for (let i = 0; i < mask.length; i++) {
          mask[i] = rgba[i * 4] / 255;
        }
        resolve(mask);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = alphaMaskDataUrl;
  });
}

async function segmentViaServerStudioEngine(
  portraitCanvas: HTMLCanvasElement,
): Promise<PortraitSegmentationOutput | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SERVER_CUTOUT_TIMEOUT_MS);

  try {
    const imageBase64 = portraitCanvas.toDataURL('image/jpeg', 0.92);
    const res = await fetch(SERVER_CUTOUT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        imageBase64,
        targetWidth: portraitCanvas.width,
        targetHeight: portraitCanvas.height,
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) return null;

    const data = (await res.json()) as {
      alphaMaskDataUrl?: string;
      subjectRatio?: number;
      engine?: string;
    };
    if (!data?.alphaMaskDataUrl) return null;

    const personMask = await decodeAlphaMaskDataUrl(
      data.alphaMaskDataUrl,
      portraitCanvas.width,
      portraitCanvas.height,
    );
    if (!personMask) return null;

    let fgCount = 0;
    for (let i = 0; i < personMask.length; i++) {
      if (personMask[i] >= 0.5) fgCount++;
    }
    const subjectRatio =
      typeof data.subjectRatio === 'number'
        ? data.subjectRatio
        : personMask.length > 0
          ? fgCount / personMask.length
          : 0;

    if (subjectRatio < 0.04 || subjectRatio > 0.97) {
      return null;
    }

    return {
      personMask,
      subjectRatio,
      maskSource: 'studio_alpha',
      engine: 'studio_isnet_server',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function createMediaPipeSegmenter(
  preferredDelegates: ReadonlyArray<'GPU' | 'CPU'> = ['GPU', 'CPU'],
): Promise<{ segmenter: MediaPipeImageSegmenter; delegate: 'GPU' | 'CPU' } | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  try {
    const visionModule = await import('@mediapipe/tasks-vision');
    const { FilesetResolver, ImageSegmenter } = visionModule;

    const wasmCandidates: string[] = [];
    if (await isReachableNonHtmlAsset(`${LOCAL_WASM_ROOT}/vision_wasm_internal.js`)) {
      wasmCandidates.push(LOCAL_WASM_ROOT);
    }
    wasmCandidates.push(...CDN_WASM_ROOTS);

    let fileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>> | null = null;
    for (const wasmBase of wasmCandidates) {
      try {
        fileset = await FilesetResolver.forVisionTasks(wasmBase);
        break;
      } catch {
        // try next WASM source
      }
    }
    if (!fileset) return null;

    const modelCandidates: string[] = [];
    if (await isReachableNonHtmlAsset(LOCAL_MODEL_URL)) {
      modelCandidates.push(LOCAL_MODEL_URL);
    }
    modelCandidates.push(CDN_MODEL_URL);

    for (const modelPath of modelCandidates) {
      for (const delegate of preferredDelegates) {
        try {
          const instance = await ImageSegmenter.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: modelPath,
              delegate,
            },
            runningMode: 'IMAGE',
            outputCategoryMask: false,
            outputConfidenceMasks: true,
          });
          return {
            segmenter: instance as unknown as MediaPipeImageSegmenter,
            delegate,
          };
        } catch {
          // try fallback delegate or model URL
        }
      }
    }
    return null;
  } catch (err) {
    console.warn('[SERMIG Photo ML] Falha ao inicializar fallback MediaPipe:', err);
    return null;
  }
}

async function getClientSegmenter(): Promise<MediaPipeImageSegmenter | null> {
  if (cachedClientSegmenter) return cachedClientSegmenter;
  if (!clientSegmenterInitPromise) {
    clientSegmenterInitPromise = createMediaPipeSegmenter(['GPU', 'CPU'])
      .then((created) => {
        if (created) {
          cachedClientSegmenter = created.segmenter;
          cachedClientDelegate = created.delegate;
          return created.segmenter;
        }
        return null;
      })
      .finally(() => {
        clientSegmenterInitPromise = null;
      });
  }
  return clientSegmenterInitPromise;
}

function runClientSegmenterInference(
  segmenter: MediaPipeImageSegmenter,
  portraitCanvas: HTMLCanvasElement,
): PortraitSegmentationOutput | null {
  const maxInferW = 256;
  let inferCanvas = portraitCanvas;
  if (portraitCanvas.width > maxInferW) {
    const scale = maxInferW / portraitCanvas.width;
    const small = document.createElement('canvas');
    small.width = maxInferW;
    small.height = Math.max(1, Math.round(portraitCanvas.height * scale));
    const sctx = small.getContext('2d');
    if (sctx) {
      sctx.imageSmoothingEnabled = true;
      sctx.imageSmoothingQuality = 'high';
      sctx.drawImage(portraitCanvas, 0, 0, small.width, small.height);
      inferCanvas = small;
    }
  }

  const result = segmenter.segment(inferCanvas);
  try {
    const masks = result.confidenceMasks;
    if (!masks || masks.length === 0) return null;

    const targetMask = masks.length >= 2 ? masks[1] : masks[0];
    const rawFloat = new Float32Array(targetMask.getAsFloat32Array());
    const maskW = targetMask.width;
    const maskH = targetMask.height;

    const oriented = orientPersonConfidenceMask(rawFloat, maskW, maskH);

    let fgCount = 0;
    for (let i = 0; i < oriented.length; i++) {
      if (oriented[i] >= 0.5) fgCount++;
    }
    const subjectRatio = oriented.length > 0 ? fgCount / oriented.length : 0;

    if (subjectRatio < 0.06 || subjectRatio > 0.95) {
      return null;
    }

    const upsampled = upsampleMaskBilinear(
      oriented,
      maskW,
      maskH,
      portraitCanvas.width,
      portraitCanvas.height,
    );

    return {
      personMask: upsampled,
      subjectRatio,
      maskSource: 'coarse_neural',
      engine: 'mediapipe_client',
    };
  } finally {
    result.confidenceMasks?.forEach((m) => m.close?.());
    result.close?.();
  }
}

export async function preloadPortraitSegmenter(): Promise<boolean> {
  return true;
}

/**
 * Segments the person in a cropped portrait canvas and returns a full-resolution
 * `[0..1]` person alpha/probability mask (`1.0` = person, `0.0` = background).
 *
 * Uses studio-grade server ISNet neural matting first; automatically falls back to
 * repaired client-side MediaPipe (GPU -> CPU) if running in a static/offline context.
 */
export async function segmentPortraitPersonMask(
  portraitCanvas: HTMLCanvasElement,
): Promise<PortraitSegmentationOutput | null> {
  const serverResult = await segmentViaServerStudioEngine(portraitCanvas);
  if (serverResult) {
    return serverResult;
  }

  const segmenter = await getClientSegmenter();
  if (!segmenter) return null;

  try {
    const out = runClientSegmenterInference(segmenter, portraitCanvas);
    if (out) return out;

    if (cachedClientDelegate === 'GPU') {
      const cpuCreated = await createMediaPipeSegmenter(['CPU']);
      if (cpuCreated) {
        cachedClientSegmenter?.close?.();
        cachedClientSegmenter = cpuCreated.segmenter;
        cachedClientDelegate = 'CPU';
        return runClientSegmenterInference(cpuCreated.segmenter, portraitCanvas);
      }
    }
    return null;
  } catch (err) {
    console.warn('[SERMIG Photo ML] Erro no fallback MediaPipe:', err);
    if (cachedClientDelegate === 'GPU') {
      try {
        const cpuCreated = await createMediaPipeSegmenter(['CPU']);
        if (cpuCreated) {
          cachedClientSegmenter?.close?.();
          cachedClientSegmenter = cpuCreated.segmenter;
          cachedClientDelegate = 'CPU';
          return runClientSegmenterInference(cpuCreated.segmenter, portraitCanvas);
        }
      } catch {
        // ignore secondary failure
      }
    }
    return null;
  }
}
