/**
 * Real ML Portrait Segmentation using Google MediaPipe Selfie Segmenter
 * (`@mediapipe/tasks-vision`). Separates the person (face, hair, clothing) from
 * ANY real-world cluttered background so SERMIG photos get a crisp pure `#FFFFFF`
 * studio background while keeping 100% of the user's real facial features untouched.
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

const LOCAL_WASM_ROOT = '/assets/mediapipe/wasm';
const CDN_WASM_ROOT = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';
const LOCAL_MODEL_URL = '/assets/mediapipe/selfie_segmenter.tflite';
const CDN_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

let segmenterPromise: Promise<MediaPipeImageSegmenter | null> | null = null;

async function createMediaPipeSegmenter(): Promise<MediaPipeImageSegmenter | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  try {
    const visionModule = await import('@mediapipe/tasks-vision');
    const { FilesetResolver, ImageSegmenter } = visionModule;

    // Try local Express-served WASM first (fast, offline-safe), then jsDelivr CDN (Vercel static)
    let fileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>> | null = null;
    for (const wasmBase of [LOCAL_WASM_ROOT, CDN_WASM_ROOT]) {
      try {
        fileset = await FilesetResolver.forVisionTasks(wasmBase);
        break;
      } catch {
        // try next WASM source
      }
    }
    if (!fileset) return null;

    // Try bundled local model first (244 KB in public/assets/mediapipe), then Google Storage CDN.
    // MediaPipe Web ImageSegmenter with float16 selfie_segmenter is designed for GPU (WebGL2);
    // CPU delegate is kept only as a fallback when WebGL is completely unavailable.
    for (const modelPath of [LOCAL_MODEL_URL, CDN_MODEL_URL]) {
      for (const delegate of ['GPU', 'CPU'] as const) {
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
          return instance as unknown as MediaPipeImageSegmenter;
        } catch {
          // try fallback delegate or model URL
        }
      }
    }
    return null;
  } catch (err) {
    console.warn('[SERMIG Photo ML] Falha ao inicializar segmentador de fundo:', err);
    return null;
  }
}

export async function preloadPortraitSegmenter(): Promise<boolean> {
  if (!segmenterPromise) {
    segmenterPromise = createMediaPipeSegmenter();
  }
  const seg = await segmenterPromise;
  return Boolean(seg);
}

export interface PortraitSegmentationOutput {
  personMask: Float32Array;
  subjectRatio: number;
}

/**
 * Segments the person in a cropped portrait canvas and returns a full-resolution
 * `[0..1]` person probability mask (`1.0` = person, `0.0` = background), or `null`
 * if ML segmentation is unavailable or did not detect a valid human silhouette.
 */
export async function segmentPortraitPersonMask(
  portraitCanvas: HTMLCanvasElement,
): Promise<PortraitSegmentationOutput | null> {
  if (!segmenterPromise) {
    segmenterPromise = createMediaPipeSegmenter();
  }
  const segmenter = await segmenterPromise;
  if (!segmenter) return null;

  try {
    // selfie_segmenter operates natively at 256x256; feeding a 256px-wide canvas cuts WebGL
    // texture upload and ReadPixels overhead by >5x while keeping identical neural mask quality.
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

      // For binary selfie_segmenter, channel 0 is foreground or background (single mask).
      // For multi-channel models, channel 1 is foreground (person).
      const targetMask = masks.length >= 2 ? masks[1] : masks[0];
      const rawFloat = new Float32Array(targetMask.getAsFloat32Array());
      const maskW = targetMask.width;
      const maskH = targetMask.height;

      const oriented = orientPersonConfidenceMask(rawFloat, maskW, maskH);

      // Compute subject coverage to verify a genuine portrait silhouette was segmented
      let fgCount = 0;
      for (let i = 0; i < oriented.length; i++) {
        if (oriented[i] >= 0.5) fgCount++;
      }
      const subjectRatio = oriented.length > 0 ? fgCount / oriented.length : 0;

      // Reject degenerate masks (e.g., blank frame or non-human abstract graphic)
      if (subjectRatio < 0.08 || subjectRatio > 0.94) {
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
      };
    } finally {
      result.confidenceMasks?.forEach((m) => m.close?.());
      result.close?.();
    }
  } catch (err) {
    console.warn('[SERMIG Photo ML] Erro ao segmentar retrato:', err);
    return null;
  }
}
