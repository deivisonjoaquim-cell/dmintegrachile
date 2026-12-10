/**
 * Studio-grade server-side portrait background removal using ISNet neural matting
 * (`@imgly/background-removal-node` + `sharp`).
 *
 * Runs locally on the Node.js server with bundled quantized ONNX weights (zero
 * external CDN downloads, zero API keys, 100% real facial identity preserved).
 * Returns a compact lossless 8-bit grayscale alpha matte PNG at the exact target
 * SERMIG portrait dimensions (default 600x750) so the client can composite onto
 * pure #FFFFFF with instant slider adjustments and Before/After comparison.
 */
import sharp from 'sharp';

type BackgroundRemovalFn = (
  image: Blob,
  config?: {
    model?: 'small' | 'medium';
    output?: {
      format?: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/x-rgba8';
      quality?: number;
    };
  },
) => Promise<Blob>;

let cachedRemoveBackground: BackgroundRemovalFn | null = null;

async function loadRemoveBackground(): Promise<BackgroundRemovalFn> {
  if (cachedRemoveBackground) return cachedRemoveBackground;
  const mod = (await import('@imgly/background-removal-node')) as {
    removeBackground?: BackgroundRemovalFn;
    default?: BackgroundRemovalFn;
  };
  const fn = mod.removeBackground || mod.default;
  if (typeof fn !== 'function') {
    throw new Error('Motor de recorte de estúdio indisponível neste servidor.');
  }
  cachedRemoveBackground = fn;
  return fn;
}

const MAX_INPUT_BYTES = 6 * 1024 * 1024; // 6 MB decoded raster cap
const INFERENCE_TIMEOUT_MS = 25_000;

export interface StudioPortraitCutoutRequest {
  imageBase64: string;
  targetWidth?: number;
  targetHeight?: number;
}

export interface StudioPortraitCutoutResult {
  alphaMaskDataUrl: string;
  width: number;
  height: number;
  subjectRatio: number;
  engine: 'studio_isnet_server';
  durationMs: number;
}

// Serialize ONNX inference requests to keep memory and CPU usage predictable under concurrency.
let inferenceQueue: Promise<unknown> = Promise.resolve();

function runSerialized<T>(task: () => Promise<T>): Promise<T> {
  const next = inferenceQueue.then(task, task);
  inferenceQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function clampDim(value: unknown, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.max(64, Math.min(1200, n));
}

function decodeBase64Image(raw: string): Buffer {
  const trimmed = raw.trim();
  const commaIdx = trimmed.indexOf(',');
  const base64Payload =
    trimmed.startsWith('data:') && commaIdx >= 0 ? trimmed.slice(commaIdx + 1) : trimmed;
  if (!base64Payload || base64Payload.length > Math.ceil((MAX_INPUT_BYTES * 4) / 3) + 128) {
    throw new Error('Imagem inválida ou acima do limite permitido (6 MB).');
  }
  const buf = Buffer.from(base64Payload, 'base64');
  if (buf.byteLength < 64 || buf.byteLength > MAX_INPUT_BYTES) {
    throw new Error('Tamanho da imagem inválido para recorte de fundo.');
  }
  return buf;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(label)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function generateStudioPortraitAlphaMask(
  input: StudioPortraitCutoutRequest,
): Promise<StudioPortraitCutoutResult> {
  const startedAt = Date.now();
  const targetWidth = clampDim(input.targetWidth, 600);
  const targetHeight = clampDim(input.targetHeight, 750);
  const rawBuffer = decodeBase64Image(input.imageBase64);

  // Validate raster image & normalize to clean RGB JPEG at exact target dimensions
  const normalizedBuffer = await sharp(rawBuffer)
    .rotate()
    .resize(targetWidth, targetHeight, { fit: 'fill' })
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .jpeg({ quality: 92 })
    .toBuffer();

  return runSerialized(async () => {
    const removeBackground = await loadRemoveBackground();
    const inputBlob = new Blob([new Uint8Array(normalizedBuffer)], { type: 'image/jpeg' });
    const matteBlob = await withTimeout(
      removeBackground(inputBlob, {
        model: 'small',
        output: {
          format: 'image/png',
        },
      }),
      INFERENCE_TIMEOUT_MS,
      'Tempo limite excedido ao recortar o fundo da fotografia.',
    );

    const matteArrayBuf = await matteBlob.arrayBuffer();
    const matteBuf = Buffer.from(matteArrayBuf);

    // Extract exact 8-bit alpha channel at targetWidth x targetHeight
    const { data: alphaRaw, info } = await sharp(matteBuf)
      .resize(targetWidth, targetHeight, { fit: 'fill' })
      .ensureAlpha()
      .extractChannel('alpha')
      .raw()
      .toBuffer({ resolveWithObject: true });

    let fgPixels = 0;
    for (let i = 0; i < alphaRaw.length; i++) {
      if (alphaRaw[i] >= 128) fgPixels++;
    }
    const subjectRatio = alphaRaw.length > 0 ? fgPixels / alphaRaw.length : 0;

    if (subjectRatio < 0.04 || subjectRatio > 0.97) {
      throw new Error(
        `Não foi possível identificar um retrato nítido na imagem (cobertura=${(subjectRatio * 100).toFixed(1)}%).`,
      );
    }

    // Encode single-channel 8-bit grayscale PNG (~8-18 KB)
    const alphaPngBuf = await sharp(alphaRaw, {
      raw: {
        width: info.width,
        height: info.height,
        channels: 1,
      },
    })
      .png({ compressionLevel: 9 })
      .toBuffer();

    return {
      alphaMaskDataUrl: `data:image/png;base64,${alphaPngBuf.toString('base64')}`,
      width: info.width,
      height: info.height,
      subjectRatio,
      engine: 'studio_isnet_server',
      durationMs: Date.now() - startedAt,
    };
  });
}
