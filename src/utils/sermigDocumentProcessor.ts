import { jsPDF } from 'jspdf';
import type { CaseDocument } from '../types/domain';
import { dataUrlToFile, estimateBase64ByteSize } from './identityDocumentScan';
import {
  buildSermigStandardizedFilename,
  compositePortraitMaskOnPureWhite,
  computeDocumentGuideCropRect,
  computePortraitCropRect,
  detectSermigDocumentProfile,
  enhanceDocumentScanPixels,
  evaluateSermigDocumentCompliance,
  evaluateSermigPhotoCompliance,
  getSermigProfileSpec,
  SERMIG_PHOTO_TARGET_HEIGHT,
  SERMIG_PHOTO_TARGET_WIDTH,
  whitenPortraitBackgroundPixels,
  type SermigComplianceReport,
  type SermigDocumentProfile,
} from './sermigDocumentStandardizer';
import {
  segmentPortraitPersonMask,
  type PortraitMaskSource,
  type PortraitSegmentationEngine,
} from './sermigPortraitSegmenter';

export interface StandardizedSermigPhotoResult {
  profile: 'foto_sermig';
  file: File;
  previewDataUrl: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  sizeBytes: number;
  borderWhitenessPct: number;
  backgroundCoveragePct: number;
  avgSubjectLuma: number;
  backgroundRemovalMode: 'studio_ai' | 'ai_person_cutout' | 'wall_whitening' | 'original';
  compliance: SermigComplianceReport;
}

export interface StandardizedSermigDocumentResult {
  profile: Exclude<SermigDocumentProfile, 'foto_sermig'>;
  file: File;
  previewDataUrl: string;
  mimeType: 'application/pdf';
  width: number;
  height: number;
  sizeBytes: number;
  pageCount: number;
  convertedFromImage: boolean;
  enhanced: boolean;
  compliance: SermigComplianceReport;
}

export type StandardizedSermigOutput =
  | StandardizedSermigPhotoResult
  | StandardizedSermigDocumentResult;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível carregar a imagem para padronização SERMIG.'));
    img.src = src;
  });
}

function drawRotatedSourceToCanvas(
  source: HTMLImageElement | HTMLVideoElement,
  rotationDeg: 0 | 90 | 180 | 270 = 0,
): HTMLCanvasElement {
  const srcW =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth || source.width;
  const srcH =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight || source.height;
  if (!srcW || !srcH) {
    throw new Error('Imagem inválida ou câmera ainda não inicializada.');
  }

  const swapped = rotationDeg === 90 || rotationDeg === 270;
  const outW = swapped ? srcH : srcW;
  const outH = swapped ? srcW : srcH;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Falha ao inicializar processamento gráfico do navegador.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);
  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.drawImage(source, -srcW / 2, -srcH / 2, srcW, srcH);
  ctx.restore();
  return canvas;
}

let cachedPortraitMask: {
  key: string;
  personMask: Float32Array;
  maskSource: PortraitMaskSource;
  engine: PortraitSegmentationEngine;
} | null = null;

function buildPortraitMaskCacheKey(
  source: HTMLImageElement | HTMLVideoElement,
  rotationDeg: number,
  zoom: number,
  offsetX: number,
  offsetY: number,
): string | null {
  if (source instanceof HTMLVideoElement) return null;
  const srcKey = source.src ? `${source.src.length}:${source.src.slice(0, 64)}:${source.src.slice(-32)}` : '';
  if (!srcKey) return null;
  return `${srcKey}|${source.naturalWidth}x${source.naturalHeight}|r=${rotationDeg}|z=${zoom.toFixed(3)}|x=${offsetX.toFixed(3)}|y=${offsetY.toFixed(3)}`;
}

/**
 * Standardizes any portrait image or live camera frame into the official SERMIG
 * digital photo standard: 600x750 px (4:5), color JPEG (.jpg), true AI-removed
 * pure white background (#FFFFFF), <= 2 MB.
 */
export async function standardizeSermigPhotoFromVisualSource(
  source: HTMLImageElement | HTMLVideoElement,
  options?: {
    rotationDeg?: 0 | 90 | 180 | 270;
    whitenBackground?: boolean;
    whitenStrength?: number; // 0..1
    zoom?: number;
    offsetX?: number;
    offsetY?: number;
    person?: string;
    docName?: string;
    dateIso?: string;
  },
): Promise<StandardizedSermigPhotoResult> {
  const rotationDeg = options?.rotationDeg ?? 0;
  const zoom = options?.zoom ?? 1;
  const offsetX = options?.offsetX ?? 0;
  const offsetY = options?.offsetY ?? 0;

  const rotated = drawRotatedSourceToCanvas(source, rotationDeg);
  const crop = computePortraitCropRect(rotated.width, rotated.height, {
    zoom,
    offsetX,
    offsetY,
  });

  const outCanvas = document.createElement('canvas');
  outCanvas.width = SERMIG_PHOTO_TARGET_WIDTH;
  outCanvas.height = SERMIG_PHOTO_TARGET_HEIGHT;
  const ctx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Falha ao processar fotografia no padrão SERMIG.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, SERMIG_PHOTO_TARGET_WIDTH, SERMIG_PHOTO_TARGET_HEIGHT);
  ctx.drawImage(
    rotated,
    crop.sx,
    crop.sy,
    crop.sw,
    crop.sh,
    0,
    0,
    SERMIG_PHOTO_TARGET_WIDTH,
    SERMIG_PHOTO_TARGET_HEIGHT,
  );

  const whitenEnabled = options?.whitenBackground !== false;
  const strength = whitenEnabled ? (options?.whitenStrength ?? 0.92) : 0;

  let metrics = {
    borderWhitenessPct: 0,
    backgroundCoveragePct: 0,
    avgSubjectLuma: 128,
  };
  let backgroundRemovalMode: 'studio_ai' | 'ai_person_cutout' | 'wall_whitening' | 'original' =
    whitenEnabled && strength > 0 ? 'wall_whitening' : 'original';

  try {
    if (whitenEnabled && strength > 0) {
      const cacheKey = buildPortraitMaskCacheKey(source, rotationDeg, zoom, offsetX, offsetY);
      let cachedEntry = cacheKey && cachedPortraitMask?.key === cacheKey ? cachedPortraitMask : null;

      if (!cachedEntry) {
        const segmented = await segmentPortraitPersonMask(outCanvas);
        if (
          segmented &&
          segmented.personMask.length === SERMIG_PHOTO_TARGET_WIDTH * SERMIG_PHOTO_TARGET_HEIGHT
        ) {
          cachedEntry = {
            key: cacheKey || '',
            personMask: segmented.personMask,
            maskSource: segmented.maskSource,
            engine: segmented.engine,
          };
          if (cacheKey) {
            cachedPortraitMask = cachedEntry;
          }
        }
      }

      const imgData = ctx.getImageData(0, 0, SERMIG_PHOTO_TARGET_WIDTH, SERMIG_PHOTO_TARGET_HEIGHT);
      if (
        cachedEntry &&
        cachedEntry.personMask.length === SERMIG_PHOTO_TARGET_WIDTH * SERMIG_PHOTO_TARGET_HEIGHT
      ) {
        metrics = compositePortraitMaskOnPureWhite(
          imgData.data,
          SERMIG_PHOTO_TARGET_WIDTH,
          SERMIG_PHOTO_TARGET_HEIGHT,
          cachedEntry.personMask,
          {
            strength,
            maskSource: cachedEntry.maskSource,
          },
        );
        backgroundRemovalMode =
          cachedEntry.engine === 'studio_isnet_server' ? 'studio_ai' : 'ai_person_cutout';
      } else {
        metrics = whitenPortraitBackgroundPixels(
          imgData.data,
          SERMIG_PHOTO_TARGET_WIDTH,
          SERMIG_PHOTO_TARGET_HEIGHT,
          { strength },
        );
        backgroundRemovalMode = 'wall_whitening';
      }
      ctx.putImageData(imgData, 0, 0);
    } else {
      const imgData = ctx.getImageData(0, 0, SERMIG_PHOTO_TARGET_WIDTH, SERMIG_PHOTO_TARGET_HEIGHT);
      metrics = whitenPortraitBackgroundPixels(
        imgData.data,
        SERMIG_PHOTO_TARGET_WIDTH,
        SERMIG_PHOTO_TARGET_HEIGHT,
        { strength: 0 },
      );
      backgroundRemovalMode = 'original';
    }
  } catch {
    // Keep drawn portrait if canvas pixel readout is unavailable
  }

  const qualities = [0.92, 0.86, 0.78, 0.68];
  let dataUrl = outCanvas.toDataURL('image/jpeg', 0.9);
  let sizeBytes = estimateBase64ByteSize(dataUrl);
  for (const q of qualities) {
    const candidate = outCanvas.toDataURL('image/jpeg', q);
    const bytes = estimateBase64ByteSize(candidate);
    dataUrl = candidate;
    sizeBytes = bytes;
    if (bytes <= 420_000) break;
  }

  const fileName = buildSermigStandardizedFilename(
    options?.docName || 'Fotografia digital recente (fundo branco, padrão SERMIG)',
    options?.person,
    'foto_sermig',
    options?.dateIso,
  );
  const file = dataUrlToFile(dataUrl, fileName, 'image/jpeg');

  const compliance = evaluateSermigPhotoCompliance({
    width: SERMIG_PHOTO_TARGET_WIDTH,
    height: SERMIG_PHOTO_TARGET_HEIGHT,
    sizeBytes: file.size,
    mimeType: 'image/jpeg',
    borderWhitenessPct: metrics.borderWhitenessPct,
    avgSubjectLuma: metrics.avgSubjectLuma,
  });

  return {
    profile: 'foto_sermig',
    file,
    previewDataUrl: dataUrl,
    mimeType: 'image/jpeg',
    width: SERMIG_PHOTO_TARGET_WIDTH,
    height: SERMIG_PHOTO_TARGET_HEIGHT,
    sizeBytes: file.size,
    borderWhitenessPct: metrics.borderWhitenessPct,
    backgroundCoveragePct: metrics.backgroundCoveragePct,
    avgSubjectLuma: metrics.avgSubjectLuma,
    backgroundRemovalMode,
    compliance,
  };
}

/**
 * Standardizes any photographed or uploaded document image (passport, ID card,
 * criminal record, birth/marriage certificate, apostille) into a crisp, color,
 * SERMIG-compliant A4 PDF (<= 5 MB, target <= 440 KB for universal delivery).
 */
export function standardizeSermigDocumentImageToPdf(
  source: HTMLImageElement | HTMLVideoElement,
  profile: Exclude<SermigDocumentProfile, 'foto_sermig'>,
  options?: {
    rotationDeg?: 0 | 90 | 180 | 270;
    enhancedScan?: boolean;
    cropToGuide?: boolean;
    person?: string;
    docName?: string;
    dateIso?: string;
  },
): StandardizedSermigDocumentResult {
  const rotated = drawRotatedSourceToCanvas(source, options?.rotationDeg ?? 0);
  const spec = getSermigProfileSpec(profile);
  const enhancedScan = options?.enhancedScan !== false;

  const crop = options?.cropToGuide
    ? computeDocumentGuideCropRect(rotated.width, rotated.height, spec.guideAspectRatio, 0.94)
    : { sx: 0, sy: 0, sw: rotated.width, sh: rotated.height };

  const maxDimCandidates = [1480, 1240, 1040, 880];
  const qualityCandidates = [0.84, 0.74, 0.64, 0.54];
  const targetBytes = 440_000;

  let bestPdfBytes: Uint8Array | null = null;
  let bestPreviewUrl = '';
  let bestW = crop.sw;
  let bestH = crop.sh;

  for (const maxDim of maxDimCandidates) {
    const scale = Math.min(1, maxDim / Math.max(crop.sw, crop.sh));
    const outW = Math.max(1, Math.round(crop.sw * scale));
    const outH = Math.max(1, Math.round(crop.sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d', { willReadFrequently: enhancedScan });
    if (!ctx) throw new Error('Falha ao gerar PDF A4 padronizado SERMIG.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(rotated, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, outW, outH);

    if (enhancedScan) {
      try {
        const imgData = ctx.getImageData(0, 0, outW, outH);
        enhanceDocumentScanPixels(imgData.data, outW, outH, 'color_clean');
        ctx.putImageData(imgData, 0, 0);
      } catch {
        // Keep unenhanced pixels if pixel readout is restricted
      }
    }

    const isLandscape = outW > outH * 1.08;
    const pageW = isLandscape ? 297 : 210;
    const pageH = isLandscape ? 210 : 297;
    const margin = 10;
    const availW = pageW - margin * 2;
    const availH = pageH - margin * 2;
    const imgRatio = outW / outH;
    let drawW = availW;
    let drawH = drawW / imgRatio;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * imgRatio;
    }
    const drawX = (pageW - drawW) / 2;
    const drawY = (pageH - drawH) / 2;

    for (const q of qualityCandidates) {
      const jpegDataUrl = canvas.toDataURL('image/jpeg', q);
      const pdf = new jsPDF({
        orientation: isLandscape ? 'landscape' : 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });
      pdf.setFillColor(255, 255, 255);
      pdf.rect(0, 0, pageW, pageH, 'F');
      pdf.addImage(jpegDataUrl, 'JPEG', drawX, drawY, drawW, drawH, undefined, 'FAST');

      const arrayBuffer = pdf.output('arraybuffer');
      const bytes = new Uint8Array(arrayBuffer);
      bestPdfBytes = bytes;
      bestPreviewUrl = jpegDataUrl;
      bestW = outW;
      bestH = outH;

      if (bytes.byteLength <= targetBytes) {
        break;
      }
    }

    if (bestPdfBytes && bestPdfBytes.byteLength <= targetBytes) {
      break;
    }
  }

  if (!bestPdfBytes) {
    throw new Error('Não foi possível gerar o PDF A4 padronizado.');
  }

  const fileName = buildSermigStandardizedFilename(
    options?.docName || spec.shortLabel,
    options?.person,
    profile,
    options?.dateIso,
  );
  const pdfBuffer = new Uint8Array(bestPdfBytes.byteLength);
  pdfBuffer.set(bestPdfBytes);
  const file = new File([pdfBuffer], fileName, { type: 'application/pdf' });

  const compliance = evaluateSermigDocumentCompliance({
    mimeType: 'application/pdf',
    sizeBytes: file.size,
    pageCount: 1,
    convertedFromImage: true,
    enhanced: enhancedScan,
  });

  return {
    profile,
    file,
    previewDataUrl: bestPreviewUrl,
    mimeType: 'application/pdf',
    width: bestW,
    height: bestH,
    sizeBytes: file.size,
    pageCount: 1,
    convertedFromImage: true,
    enhanced: enhancedScan,
    compliance,
  };
}

/**
 * Standardizes a user-selected File (image or PDF) according to the SERMIG standard
 * required for `doc`:
 * - Fotografia SERMIG -> 600x750 px JPEG (.jpg) with white background
 * - Other documents uploaded as image (JPG/PNG/WEBP) -> crisp color A4 PDF (.pdf)
 * - Other documents already in PDF -> validated and preserved as PDF
 */
export async function standardizeFileForSermigDocument(
  file: File,
  doc: Pick<CaseDocument, 'nomeDocumento' | 'categoriaDoc' | 'pessoa' | 'dataEmissao'>,
  options?: {
    whitenBackground?: boolean;
    whitenStrength?: number;
    enhancedScan?: boolean;
    zoom?: number;
    offsetX?: number;
    offsetY?: number;
    rotationDeg?: 0 | 90 | 180 | 270;
    issueDateIso?: string;
  },
): Promise<{
  standardizedFile: File;
  profile: SermigDocumentProfile;
  wasTransformed: boolean;
  previewDataUrl?: string;
  photoResult?: StandardizedSermigPhotoResult;
  docPdfResult?: StandardizedSermigDocumentResult;
  compliance: SermigComplianceReport;
}> {
  const profile = detectSermigDocumentProfile(doc);
  const lowerMime = (file.type || '').toLowerCase();
  const isPdf = lowerMime === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const isImage =
    ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(lowerMime) ||
    /\.(jpe?g|png|webp)$/i.test(file.name);

  if (profile === 'foto_sermig') {
    if (!isImage) {
      return {
        standardizedFile: file,
        profile,
        wasTransformed: false,
        compliance: evaluateSermigPhotoCompliance({
          width: 0,
          height: 0,
          sizeBytes: file.size,
          mimeType: lowerMime || 'application/octet-stream',
          borderWhitenessPct: 0,
          avgSubjectLuma: 128,
        }),
      };
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await loadImageElement(objectUrl);
      const photoResult = await standardizeSermigPhotoFromVisualSource(img, {
        rotationDeg: options?.rotationDeg ?? 0,
        whitenBackground: options?.whitenBackground ?? true,
        whitenStrength: options?.whitenStrength ?? 0.92,
        zoom: options?.zoom ?? 1,
        offsetX: options?.offsetX ?? 0,
        offsetY: options?.offsetY ?? 0,
        person: doc.pessoa,
        docName: doc.nomeDocumento,
        dateIso: options?.issueDateIso || doc.dataEmissao,
      });
      return {
        standardizedFile: photoResult.file,
        profile,
        wasTransformed: true,
        previewDataUrl: photoResult.previewDataUrl,
        photoResult,
        compliance: photoResult.compliance,
      };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  // Non-photo SERMIG documents: PDFs stay PDF; images are automatically standardized to A4 PDF
  if (isPdf) {
    return {
      standardizedFile: file,
      profile,
      wasTransformed: false,
      compliance: evaluateSermigDocumentCompliance({
        mimeType: 'application/pdf',
        sizeBytes: file.size,
        convertedFromImage: false,
      }),
    };
  }

  if (isImage) {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await loadImageElement(objectUrl);
      const docPdfResult = standardizeSermigDocumentImageToPdf(img, profile, {
        rotationDeg: options?.rotationDeg ?? 0,
        enhancedScan: options?.enhancedScan ?? true,
        cropToGuide: false,
        person: doc.pessoa,
        docName: doc.nomeDocumento,
        dateIso: options?.issueDateIso || doc.dataEmissao,
      });
      return {
        standardizedFile: docPdfResult.file,
        profile,
        wasTransformed: true,
        previewDataUrl: docPdfResult.previewDataUrl,
        docPdfResult,
        compliance: docPdfResult.compliance,
      };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  return {
    standardizedFile: file,
    profile,
    wasTransformed: false,
    compliance: evaluateSermigDocumentCompliance({
      mimeType: lowerMime || 'application/octet-stream',
      sizeBytes: file.size,
      convertedFromImage: false,
    }),
  };
}
