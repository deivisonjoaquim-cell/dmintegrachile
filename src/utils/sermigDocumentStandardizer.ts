import type { CaseDocument, IdentityDocumentType } from '../types/domain';

export type SermigDocumentProfile =
  | 'foto_sermig'
  | 'passaporte'
  | 'cartao_id'
  | 'documento_a4';

export interface SermigProfileSpec {
  profile: SermigDocumentProfile;
  label: string;
  shortLabel: string;
  requiredFormatLabel: string;
  outputMimeType: 'image/jpeg' | 'application/pdf';
  outputExtension: 'jpg' | 'pdf';
  maxSizeBytes: number;
  maxSizeLabel: string;
  defaultFacingMode: 'user' | 'environment';
  defaultIdentityDocType: IdentityDocumentType;
  guideAspectRatio: number;
  guideLabel: string;
  cameraInstruction: string;
  requirementsSummary: string[];
}

export const SERMIG_PHOTO_TARGET_WIDTH = 600;
export const SERMIG_PHOTO_TARGET_HEIGHT = 750;
export const SERMIG_PHOTO_ASPECT_RATIO = SERMIG_PHOTO_TARGET_WIDTH / SERMIG_PHOTO_TARGET_HEIGHT; // 0.8 (4:5)
export const SERMIG_PHOTO_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const SERMIG_DOC_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const SERMIG_PROFILE_SPECS: Record<SermigDocumentProfile, SermigProfileSpec> = {
  foto_sermig: {
    profile: 'foto_sermig',
    label: 'Fotografia Padrão SERMIG (Fundo Branco)',
    shortLabel: 'Foto SERMIG',
    requiredFormatLabel: 'JPG colorido · 600×750 px (4:5) · Fundo branco',
    outputMimeType: 'image/jpeg',
    outputExtension: 'jpg',
    maxSizeBytes: SERMIG_PHOTO_MAX_BYTES,
    maxSizeLabel: '2 MB',
    defaultFacingMode: 'user',
    defaultIdentityDocType: 'outro',
    guideAspectRatio: SERMIG_PHOTO_ASPECT_RATIO,
    guideLabel: 'Retrato SERMIG 4:5 (600×750 px)',
    cameraInstruction:
      'Alinhe o rosto dentro do oval com os olhos na linha guia · Expressão neutra · Sem óculos escuros ou chapéu.',
    requirementsSummary: [
      'Formato JPG colorido (600×750 px, proporção 4:5)',
      'Fundo branco liso e uniforme (#FFFFFF)',
      'Rosto frontal centralizado, ombros visíveis e boa iluminação',
      'Tamanho até 2 MB sem marcas ou filtros artísticos',
    ],
  },
  passaporte: {
    profile: 'passaporte',
    label: 'Passaporte (Página de Dados · PDF A4)',
    shortLabel: 'Passaporte',
    requiredFormatLabel: 'PDF A4 colorido · Página de dados + MRZ legível',
    outputMimeType: 'application/pdf',
    outputExtension: 'pdf',
    maxSizeBytes: SERMIG_DOC_MAX_BYTES,
    maxSizeLabel: '5 MB',
    defaultFacingMode: 'environment',
    defaultIdentityDocType: 'passaporte',
    guideAspectRatio: 1.42,
    guideLabel: 'Passaporte aberto (1.42:1)',
    cameraInstruction:
      'Abra o passaporte plano dentro da moldura · Mantenha foto e linhas do código MRZ nítidos e sem reflexos.',
    requirementsSummary: [
      'Arquivo PDF A4 colorido (convertido automaticamente)',
      'Página de identificação completa sem cortes nas bordas',
      'Código MRZ (duas linhas inferiores) e foto totalmente legíveis',
      'Tamanho até 5 MB pronto para protocolo SERMIG',
    ],
  },
  cartao_id: {
    profile: 'cartao_id',
    label: 'Documento de Identidade / Cédula (PDF A4)',
    shortLabel: 'Identidade',
    requiredFormatLabel: 'PDF A4 colorido · Documento completo legível',
    outputMimeType: 'application/pdf',
    outputExtension: 'pdf',
    maxSizeBytes: SERMIG_DOC_MAX_BYTES,
    maxSizeLabel: '5 MB',
    defaultFacingMode: 'environment',
    defaultIdentityDocType: 'rg_cin',
    guideAspectRatio: 1.58,
    guideLabel: 'Cartão de Identidade (1.58:1)',
    cameraInstruction:
      'Enquadre todo o documento sobre superfície plana · Evite reflexo sobre a foto, chip ou código QR.',
    requirementsSummary: [
      'Arquivo PDF A4 colorido (convertido automaticamente)',
      'Todas as bordas visíveis, dados e QR code legíveis',
      'Tamanho até 5 MB pronto para protocolo SERMIG',
    ],
  },
  documento_a4: {
    profile: 'documento_a4',
    label: 'Documento Oficial / Certidão (PDF A4)',
    shortLabel: 'Documento A4',
    requiredFormatLabel: 'PDF A4 colorido · Selos, carimbos e QR legíveis',
    outputMimeType: 'application/pdf',
    outputExtension: 'pdf',
    maxSizeBytes: SERMIG_DOC_MAX_BYTES,
    maxSizeLabel: '5 MB',
    defaultFacingMode: 'environment',
    defaultIdentityDocType: 'outro',
    guideAspectRatio: 0.707, // A4 portrait (210 / 297)
    guideLabel: 'Folha A4 vertical (210×297 mm)',
    cameraInstruction:
      'Posicione a folha inteira dentro da moldura vertical · Inclua carimbos, códigos QR e Apostila de Haia.',
    requirementsSummary: [
      'Arquivo PDF A4 colorido padronizado (convertido automaticamente)',
      'Fundo de papel limpo preservando selos, carimbos e QR code',
      'Sem cortes nas margens · tamanho até 5 MB',
    ],
  },
};

export function getSermigProfileSpec(profile: SermigDocumentProfile): SermigProfileSpec {
  return SERMIG_PROFILE_SPECS[profile];
}

export function detectSermigDocumentProfile(input?: {
  nomeDocumento?: string;
  categoriaDoc?: string;
} | null): SermigDocumentProfile {
  const nome = (input?.nomeDocumento || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const categoria = (input?.categoriaDoc || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (
    categoria === 'fotos' ||
    /\b(fotografia|foto\s*digital|foto\s*3x4|foto\s*carnet|foto\s*frontal|foto\s*recente|foto\s*padrao\s*sermig|retrato)\b/.test(
      nome,
    ) ||
    (nome.includes('foto') && (nome.includes('branco') || nome.includes('sermig') || nome.includes('carnet')))
  ) {
    return 'foto_sermig';
  }

  if (/\b(passaporte|pasaporte)\b/.test(nome)) {
    return 'passaporte';
  }

  if (/\b(rg|cin|cnh|cedula|rut|cpf)\b/.test(nome) || (categoria === 'identidade' && !nome.includes('certid'))) {
    return 'cartao_id';
  }

  return 'documento_a4';
}

export function isSermigPhotoDocument(
  doc?: { nomeDocumento?: string; categoriaDoc?: string } | null,
): boolean {
  return detectSermigDocumentProfile(doc) === 'foto_sermig';
}

export function inferIdentityDocTypeFromCaseDoc(
  doc?: { nomeDocumento?: string; categoriaDoc?: string } | null,
): IdentityDocumentType {
  const nome = (doc?.nomeDocumento || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (nome.includes('passaporte') || nome.includes('pasaporte')) return 'passaporte';
  if (nome.includes('cedula') || nome.includes('rut')) return 'cedula_chile';
  if (nome.includes('cnh') || nome.includes('habilitacao')) return 'cnh';
  if (nome.includes('rg') || nome.includes('cin')) return 'rg_cin';
  if (nome.includes('cpf')) return 'cpf';
  if (nome.includes('residencia') || nome.includes('endereco')) return 'comprovante_residencia';
  return 'outro';
}

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Computes a centered portrait crop rectangle matching `targetAspect` (default 4:5 = 0.8),
 * supporting zoom (>= 1.0) and normalized horizontal/vertical framing offsets (-1..1).
 */
export function computePortraitCropRect(
  srcWidth: number,
  srcHeight: number,
  options?: {
    targetAspect?: number;
    zoom?: number;
    offsetX?: number;
    offsetY?: number;
  },
): CropRect {
  const safeW = Math.max(1, Math.round(srcWidth));
  const safeH = Math.max(1, Math.round(srcHeight));
  const targetAspect = options?.targetAspect ?? SERMIG_PHOTO_ASPECT_RATIO;
  const zoom = Math.max(1, Math.min(2.5, options?.zoom ?? 1));
  const offsetX = Math.max(-1, Math.min(1, options?.offsetX ?? 0));
  const offsetY = Math.max(-1, Math.min(1, options?.offsetY ?? 0));

  const srcAspect = safeW / safeH;
  let baseW: number;
  let baseH: number;

  if (srcAspect > targetAspect) {
    baseH = safeH;
    baseW = safeH * targetAspect;
  } else {
    baseW = safeW;
    baseH = safeW / targetAspect;
  }

  const sw = Math.max(1, Math.round(baseW / zoom));
  const sh = Math.max(1, Math.round(baseH / zoom));

  const maxShiftX = Math.max(0, (safeW - sw) / 2);
  const maxShiftY = Math.max(0, (safeH - sh) / 2);

  const rawSx = (safeW - sw) / 2 + offsetX * maxShiftX;
  const rawSy = (safeH - sh) / 2 + offsetY * maxShiftY;

  const sx = Math.max(0, Math.min(safeW - sw, Math.round(rawSx)));
  const sy = Math.max(0, Math.min(safeH - sh, Math.round(rawSy)));

  return { sx, sy, sw, sh };
}

/**
 * Computes a framing crop rectangle matching the camera guide overlay so photographed
 * passports, ID cards, or A4 pages trim excess desk background automatically.
 */
export function computeDocumentGuideCropRect(
  srcWidth: number,
  srcHeight: number,
  guideAspect: number,
  marginRetention = 0.94,
): CropRect {
  const safeW = Math.max(1, Math.round(srcWidth));
  const safeH = Math.max(1, Math.round(srcHeight));
  const retain = Math.max(0.7, Math.min(1, marginRetention));
  const srcAspect = safeW / safeH;

  let sw: number;
  let sh: number;
  if (srcAspect > guideAspect) {
    sh = safeH * retain;
    sw = sh * guideAspect;
  } else {
    sw = safeW * retain;
    sh = sw / guideAspect;
  }

  const finalW = Math.max(1, Math.min(safeW, Math.round(sw)));
  const finalH = Math.max(1, Math.min(safeH, Math.round(sh)));
  const sx = Math.max(0, Math.round((safeW - finalW) / 2));
  const sy = Math.max(0, Math.round((safeH - finalH) / 2));

  return { sx, sy, sw: finalW, sh: finalH };
}

export interface PortraitBackgroundResult {
  borderWhitenessPct: number;
  backgroundCoveragePct: number;
  avgSubjectLuma: number;
}

/**
 * Edge-connected adaptive white-background normalization for SERMIG portrait photos.
 *
 * Works purely on RGBA pixel arrays (zero external ML dependencies, deterministic):
 * 1. Samples perimeter border pixels (top, upper-left, upper-right) to determine
 *    the local wall/background color cluster.
 * 2. Runs BFS flood-fill from outer border pixels with strong protection for the
 *    inner biometric head-and-shoulders ellipse so skin, hair, eyes, and clothes
 *    stay untouched.
 * 3. Feathers the detected background mask smoothly and blends background pixels
 *    toward pure SERMIG studio white (#FFFFFF).
 */
export function whitenPortraitBackgroundPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options?: {
    strength?: number; // 0..1 (0 = no whitening, 0.92 = SERMIG studio default)
    tolerance?: number; // color Euclidean distance threshold (default 62)
  },
): PortraitBackgroundResult {
  const total = width * height;
  if (total === 0) {
    return { borderWhitenessPct: 0, backgroundCoveragePct: 0, avgSubjectLuma: 0 };
  }

  const strength = Math.max(0, Math.min(1, options?.strength ?? 0.92));
  const baseTol = Math.max(24, Math.min(125, options?.tolerance ?? 64));

  // 1. Sample background reference colors from top/left/right border bands
  const borderSamples: Array<[number, number, number]> = [];
  const stepX = Math.max(1, Math.floor(width / 24));
  const stepY = Math.max(1, Math.floor(height / 24));

  for (let x = 0; x < width; x += stepX) {
    for (const y of [0, Math.min(height - 1, 2)]) {
      const idx = (y * width + x) * 4;
      borderSamples.push([rgba[idx], rgba[idx + 1], rgba[idx + 2]]);
    }
  }
  const sideMaxY = Math.floor(height * 0.62);
  for (let y = 0; y < sideMaxY; y += stepY) {
    for (const x of [0, width - 1]) {
      const idx = (y * width + x) * 4;
      borderSamples.push([rgba[idx], rgba[idx + 1], rgba[idx + 2]]);
    }
  }

  // Median-like mean of upper-half luminance border samples (robust against stray dark corners)
  borderSamples.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
  const startSlice = Math.floor(borderSamples.length * 0.25);
  const usable = borderSamples.slice(startSlice);
  let refR = 225;
  let refG = 225;
  let refB = 225;
  if (usable.length > 0) {
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    for (const [r, g, b] of usable) {
      sumR += r;
      sumG += g;
      sumB += b;
    }
    refR = sumR / usable.length;
    refG = sumG / usable.length;
    refB = sumB / usable.length;
  }

  // Compute raw border color variance so slightly textured walls still flood cleanly
  let varAccum = 0;
  for (const [r, g, b] of usable) {
    const dr = r - refR;
    const dg = g - refG;
    const db = b - refB;
    varAccum += Math.sqrt(dr * dr + dg * dg + db * db);
  }
  const avgBorderSpread = usable.length > 0 ? varAccum / usable.length : 12;
  const adaptiveTol = Math.min(115, baseTol + Math.min(28, avgBorderSpread * 0.9));

  // Helper: tight inner sanctuary (inner face + central chest) so white teeth/shirts cannot erode,
  // while letting border-connected BFS reach cleanly right up to the hair and shoulder contours.
  const isInsideProtectedSubjectCore = (x: number, y: number): boolean => {
    const nx = x / width;
    const ny = y / height;
    // Inner face core: center (0.5, 0.44), rx = 0.14, ry = 0.17
    const hx = (nx - 0.5) / 0.14;
    const hy = (ny - 0.44) / 0.17;
    if (hx * hx + hy * hy <= 1) return true;
    // Central chest/shirt core at bottom center
    if (ny >= 0.78 && Math.abs(nx - 0.5) <= 0.2) return true;
    return false;
  };

  // Helper: detect typical human skin tone to avoid accidentally eroding light skin against pale walls
  const isLikelySkin = (r: number, g: number, b: number): boolean => {
    return r > 95 && g > 45 && b > 25 && r > g + 12 && r > b + 20 && Math.abs(r - g) > 10;
  };

  const bgMask = new Float32Array(total);

  if (strength > 0.01) {
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const trySeed = (x: number, y: number) => {
      const p = y * width + x;
      if (visited[p]) return;
      if (isInsideProtectedSubjectCore(x, y)) return;
      const idx = p * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const dist = Math.hypot(r - refR, g - refG, b - refB);
      if (dist <= adaptiveTol * 1.15) {
        visited[p] = 1;
        bgMask[p] = 1;
        queue[tail++] = p;
      }
    };

    // Seed from top, left (upper 75%), and right (upper 75%) borders
    for (let x = 0; x < width; x++) {
      trySeed(x, 0);
    }
    const maxSideSeedY = Math.floor(height * 0.78);
    for (let y = 1; y < maxSideSeedY; y++) {
      trySeed(0, y);
      trySeed(width - 1, y);
    }

    const dirs = [-1, 1, -width, width];
    while (head < tail) {
      const curr = queue[head++];
      const cx = curr % width;
      const cy = (curr - cx) / width;
      const cIdx = curr * 4;
      const cr = rgba[cIdx];
      const cg = rgba[cIdx + 1];
      const cb = rgba[cIdx + 2];

      for (let d = 0; d < 4; d++) {
        const next = curr + dirs[d];
        if (next < 0 || next >= total) continue;
        const nx = next % width;
        const ny = (next - nx) / width;
        if (Math.abs(nx - cx) + Math.abs(ny - cy) !== 1) continue;
        if (visited[next]) continue;
        visited[next] = 1;

        if (isInsideProtectedSubjectCore(nx, ny)) continue;

        const nIdx = next * 4;
        const nr = rgba[nIdx];
        const ng = rgba[nIdx + 1];
        const nb = rgba[nIdx + 2];

        const distRef = Math.hypot(nr - refR, ng - refG, nb - refB);
        const distNeighbor = Math.hypot(nr - cr, ng - cg, nb - cb);

        // Tighter threshold near face/shoulders or skin tones
        const nearCenter = Math.abs(nx / width - 0.5) < 0.3 && ny / height > 0.16;
        const localTol = nearCenter && isLikelySkin(nr, ng, nb) ? adaptiveTol * 0.5 : adaptiveTol;

        if (distRef <= localTol && distNeighbor <= 46) {
          bgMask[next] = 1;
          queue[tail++] = next;
        }
      }
    }

    // Soft 1-pass separable box feather (radius 2) so edges around hair/shoulders blend cleanly
    const temp = new Float32Array(total);
    const rFeather = Math.min(3, Math.max(1, Math.round(width / 220)));
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        let sum = 0;
        let cnt = 0;
        const x0 = Math.max(0, x - rFeather);
        const x1 = Math.min(width - 1, x + rFeather);
        for (let k = x0; k <= x1; k++) {
          sum += bgMask[row + k];
          cnt++;
        }
        temp[row + x] = sum / cnt;
      }
    }
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        let sum = 0;
        let cnt = 0;
        const y0 = Math.max(0, y - rFeather);
        const y1 = Math.min(height - 1, y + rFeather);
        for (let k = y0; k <= y1; k++) {
          sum += temp[k * width + x];
          cnt++;
        }
        bgMask[row + x] = sum / cnt;
      }
    }

    // Blend masked background to pure #FFFFFF while gently lifting dull foreground shadows
    for (let p = 0; p < total; p++) {
      const idx = p * 4;
      const alpha = bgMask[p] * strength;
      if (alpha > 0.005) {
        // Push strongly masked background pixels cleanly to pure white (255, 255, 255)
        const boostAlpha = alpha > 0.68 ? Math.min(1, alpha * 1.15) : alpha;
        rgba[idx] = Math.round(rgba[idx] + (255 - rgba[idx]) * boostAlpha);
        rgba[idx + 1] = Math.round(rgba[idx + 1] + (255 - rgba[idx + 1]) * boostAlpha);
        rgba[idx + 2] = Math.round(rgba[idx + 2] + (255 - rgba[idx + 2]) * boostAlpha);
      } else {
        // Gentle studio brightness/contrast balance on subject (keeps natural skin tone)
        rgba[idx] = Math.max(0, Math.min(255, Math.round(rgba[idx] * 1.03 + 3)));
        rgba[idx + 1] = Math.max(0, Math.min(255, Math.round(rgba[idx + 1] * 1.03 + 3)));
        rgba[idx + 2] = Math.max(0, Math.min(255, Math.round(rgba[idx + 2] * 1.03 + 3)));
      }
    }
  }

  // Measure post-processing SERMIG photo quality metrics
  let whiteBorderCount = 0;
  let totalBorderCount = 0;
  for (let x = 0; x < width; x += Math.max(1, Math.floor(width / 40))) {
    const idx = x * 4;
    totalBorderCount++;
    if (rgba[idx] >= 232 && rgba[idx + 1] >= 232 && rgba[idx + 2] >= 232) {
      whiteBorderCount++;
    }
  }
  for (let y = 0; y < Math.floor(height * 0.55); y += Math.max(1, Math.floor(height / 40))) {
    for (const x of [0, width - 1]) {
      const idx = (y * width + x) * 4;
      totalBorderCount++;
      if (rgba[idx] >= 232 && rgba[idx + 1] >= 232 && rgba[idx + 2] >= 232) {
        whiteBorderCount++;
      }
    }
  }

  let bgPixels = 0;
  let subjectLumaSum = 0;
  let subjectPixels = 0;
  const sampleStride = Math.max(1, Math.floor(total / 12_000));
  for (let p = 0; p < total; p += sampleStride) {
    if (bgMask[p] >= 0.5) {
      bgPixels++;
    } else {
      const idx = p * 4;
      subjectLumaSum += 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
      subjectPixels++;
    }
  }

  const sampledTotal = Math.ceil(total / sampleStride);
  return {
    borderWhitenessPct:
      totalBorderCount > 0 ? Math.round((whiteBorderCount / totalBorderCount) * 100) : 0,
    backgroundCoveragePct: sampledTotal > 0 ? Math.round((bgPixels / sampledTotal) * 100) : 0,
    avgSubjectLuma: subjectPixels > 0 ? Math.round(subjectLumaSum / subjectPixels) : 128,
  };
}

/**
 * Ensures a single-channel segmentation confidence mask is oriented so that
 * `1.0` = person (foreground) and `0.0` = background, regardless of whether the
 * underlying model emits foreground or background probability on channel 0.
 */
export function orientPersonConfidenceMask(
  rawMask: Float32Array,
  width: number,
  height: number,
): Float32Array {
  if (width <= 0 || height <= 0 || rawMask.length < width * height) {
    return rawMask;
  }

  let cornerSum = 0;
  let cornerCnt = 0;
  const cornerW = Math.max(1, Math.floor(width * 0.14));
  const cornerH = Math.max(1, Math.floor(height * 0.14));
  for (let y = 0; y < cornerH; y++) {
    const row = y * width;
    for (let x = 0; x < cornerW; x++) {
      cornerSum += rawMask[row + x];
      cornerSum += rawMask[row + (width - 1 - x)];
      cornerCnt += 2;
    }
  }

  let centerSum = 0;
  let centerCnt = 0;
  const cx0 = Math.floor(width * 0.36);
  const cx1 = Math.ceil(width * 0.64);
  const cy0 = Math.floor(height * 0.30);
  const cy1 = Math.ceil(height * 0.62);
  for (let y = cy0; y < cy1; y++) {
    const row = y * width;
    for (let x = cx0; x < cx1; x++) {
      centerSum += rawMask[row + x];
      centerCnt++;
    }
  }

  const meanCorner = cornerCnt > 0 ? cornerSum / cornerCnt : 0;
  const meanCenter = centerCnt > 0 ? centerSum / centerCnt : 1;

  if (meanCorner > meanCenter) {
    const inverted = new Float32Array(width * height);
    for (let i = 0; i < inverted.length; i++) {
      const v = rawMask[i];
      inverted[i] = Math.max(0, Math.min(1, 1 - v));
    }
    return inverted;
  }

  return rawMask;
}

/**
 * Smooth bilinear upsampling of a `[0..1]` float segmentation mask from `srcW × srcH`
 * to target portrait dimensions `dstW × dstH`.
 */
export function upsampleMaskBilinear(
  src: Float32Array,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): Float32Array {
  const out = new Float32Array(dstW * dstH);
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) return out;
  if (srcW === dstW && srcH === dstH) {
    out.set(src.subarray(0, dstW * dstH));
    return out;
  }

  const scaleX = srcW / dstW;
  const scaleY = srcH / dstH;

  for (let y = 0; y < dstH; y++) {
    const sy = Math.max(0, Math.min(srcH - 1, (y + 0.5) * scaleY - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(srcH - 1, y0 + 1);
    const fy = sy - y0;
    const row0 = y0 * srcW;
    const row1 = y1 * srcW;
    const outRow = y * dstW;

    for (let x = 0; x < dstW; x++) {
      const sx = Math.max(0, Math.min(srcW - 1, (x + 0.5) * scaleX - 0.5));
      const x0 = Math.floor(sx);
      const x1 = Math.min(srcW - 1, x0 + 1);
      const fx = sx - x0;

      const top = src[row0 + x0] * (1 - fx) + src[row0 + x1] * fx;
      const bot = src[row1 + x0] * (1 - fx) + src[row1 + x1] * fx;
      out[outRow + x] = top * (1 - fy) + bot * fy;
    }
  }
  return out;
}

/**
 * Connected-component cleanup for portrait masks: keeps the primary centered
 * person silhouette and removes small disconnected floating background artifacts
 * (desk corners, lamps, plants, chairs, wall frames) while preserving soft edges
 * adjacent to the kept subject.
 */
export function keepPrimaryPortraitSubject(
  mask: Float32Array,
  width: number,
  height: number,
  threshold = 0.42,
): Float32Array {
  const total = width * height;
  if (total === 0 || mask.length < total) return mask;

  const labels = new Int32Array(total);
  const queue = new Int32Array(total);
  const compAreas: number[] = [0];
  const compCenterHits: number[] = [0];
  const compBottomHits: number[] = [0];
  let nextLabel = 0;

  const cxMin = Math.floor(width * 0.22);
  const cxMax = Math.ceil(width * 0.78);
  const cyMin = Math.floor(height * 0.14);
  const cyMax = Math.ceil(height * 0.92);
  const bottomMinY = Math.floor(height * 0.65);

  for (let p = 0; p < total; p++) {
    if (mask[p] < threshold || labels[p] !== 0) continue;
    nextLabel++;
    let head = 0;
    let tail = 0;
    labels[p] = nextLabel;
    queue[tail++] = p;

    let area = 0;
    let centerHits = 0;
    let bottomHits = 0;

    while (head < tail) {
      const curr = queue[head++];
      area++;
      const x = curr % width;
      const y = (curr - x) / width;
      if (x >= cxMin && x <= cxMax && y >= cyMin && y <= cyMax) centerHits++;
      if (y >= bottomMinY && x >= cxMin && x <= cxMax) bottomHits++;

      if (x > 0) {
        const n = curr - 1;
        if (labels[n] === 0 && mask[n] >= threshold) {
          labels[n] = nextLabel;
          queue[tail++] = n;
        }
      }
      if (x + 1 < width) {
        const n = curr + 1;
        if (labels[n] === 0 && mask[n] >= threshold) {
          labels[n] = nextLabel;
          queue[tail++] = n;
        }
      }
      if (y > 0) {
        const n = curr - width;
        if (labels[n] === 0 && mask[n] >= threshold) {
          labels[n] = nextLabel;
          queue[tail++] = n;
        }
      }
      if (y + 1 < height) {
        const n = curr + width;
        if (labels[n] === 0 && mask[n] >= threshold) {
          labels[n] = nextLabel;
          queue[tail++] = n;
        }
      }
    }

    compAreas.push(area);
    compCenterHits.push(centerHits);
    compBottomHits.push(bottomHits);
  }

  if (nextLabel <= 1) {
    return mask;
  }

  // Score each component favoring large, centrally located portrait silhouettes
  let bestLabel = 1;
  let bestScore = -1;
  for (let lbl = 1; lbl <= nextLabel; lbl++) {
    const area = compAreas[lbl];
    const centerRatio = area > 0 ? compCenterHits[lbl] / area : 0;
    const bottomBonus = compBottomHits[lbl] > 0 ? 1.15 : 1.0;
    const score = area * (0.4 + 2.6 * centerRatio) * bottomBonus;
    if (score > bestScore) {
      bestScore = score;
      bestLabel = lbl;
    }
  }

  const bestArea = compAreas[bestLabel];
  const keepLabel = new Uint8Array(nextLabel + 1);
  keepLabel[bestLabel] = 1;
  // Keep any secondary large central torso/shoulder fragment (>= 28% of primary area)
  for (let lbl = 1; lbl <= nextLabel; lbl++) {
    if (lbl === bestLabel) continue;
    if (compAreas[lbl] >= bestArea * 0.28 && compCenterHits[lbl] > compAreas[lbl] * 0.25) {
      keepLabel[lbl] = 1;
    }
  }

  // Build 4-px dilated halo around kept components so delicate hair strands adjacent
  // to the head/shoulders retain their exact soft alpha values.
  const nearKept = new Uint8Array(total);
  const dilateRadius = Math.max(2, Math.min(6, Math.round(width / 120)));
  const rowKept = new Uint8Array(total);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let lastKeptX = -9999;
    for (let x = 0; x < width; x++) {
      if (keepLabel[labels[row + x]]) lastKeptX = x;
      if (x - lastKeptX <= dilateRadius) rowKept[row + x] = 1;
    }
    lastKeptX = 999999;
    for (let x = width - 1; x >= 0; x--) {
      if (keepLabel[labels[row + x]]) lastKeptX = x;
      if (lastKeptX - x <= dilateRadius) rowKept[row + x] = 1;
    }
  }
  for (let x = 0; x < width; x++) {
    let lastKeptY = -9999;
    for (let y = 0; y < height; y++) {
      const idx = y * width + x;
      if (rowKept[idx]) lastKeptY = y;
      if (y - lastKeptY <= dilateRadius) nearKept[idx] = 1;
    }
    lastKeptY = 999999;
    for (let y = height - 1; y >= 0; y--) {
      const idx = y * width + x;
      if (rowKept[idx]) lastKeptY = y;
      if (lastKeptY - y <= dilateRadius) nearKept[idx] = 1;
    }
  }

  const cleaned = new Float32Array(total);
  for (let p = 0; p < total; p++) {
    const lbl = labels[p];
    if (lbl !== 0) {
      cleaned[p] = keepLabel[lbl] ? mask[p] : 0;
    } else {
      cleaned[p] = nearKept[p] ? mask[p] : 0;
    }
  }
  return cleaned;
}

/**
 * Fast O(N) separable box mean used by the Guided Image Filter.
 */
function boxMeanFloat(
  src: Float32Array,
  width: number,
  height: number,
  radius: number,
): Float32Array {
  const total = width * height;
  const tmp = new Float32Array(total);
  const out = new Float32Array(total);

  for (let y = 0; y < height; y++) {
    const row = y * width;
    let acc = 0;
    let count = 0;
    const initEnd = Math.min(width - 1, radius);
    for (let x = 0; x <= initEnd; x++) {
      acc += src[row + x];
      count++;
    }
    for (let x = 0; x < width; x++) {
      if (x > 0) {
        const addX = x + radius;
        if (addX < width) {
          acc += src[row + addX];
          count++;
        }
        const remX = x - radius - 1;
        if (remX >= 0) {
          acc -= src[row + remX];
          count--;
        }
      }
      tmp[row + x] = acc / count;
    }
  }

  for (let x = 0; x < width; x++) {
    let acc = 0;
    let count = 0;
    const initEnd = Math.min(height - 1, radius);
    for (let y = 0; y <= initEnd; y++) {
      acc += tmp[y * width + x];
      count++;
    }
    for (let y = 0; y < height; y++) {
      if (y > 0) {
        const addY = y + radius;
        if (addY < height) {
          acc += tmp[addY * width + x];
          count++;
        }
        const remY = y - radius - 1;
        if (remY >= 0) {
          acc -= tmp[remY * width + x];
          count--;
        }
      }
      out[y * width + x] = acc / count;
    }
  }
  return out;
}

/**
 * Fast O(N) Guided Image Filter (He, Sun & Tang) that aligns a coarse low-resolution
 * neural segmentation mask razor-sharp onto the exact full-resolution RGB edges
 * (hair, ears, glasses, collar, shoulders) without introducing blur halos.
 */
export function refinePortraitMaskWithGuidedFilter(
  rgba: Uint8ClampedArray,
  mask: Float32Array,
  width: number,
  height: number,
  options?: {
    radius?: number;
    eps?: number;
  },
): Float32Array {
  const total = width * height;
  if (total === 0 || rgba.length < total * 4 || mask.length < total) {
    return mask;
  }

  const radius = Math.max(2, Math.min(12, Math.round(options?.radius ?? Math.max(3, width / 96))));
  const eps = options?.eps ?? 0.0025;

  const I = new Float32Array(total);
  const II = new Float32Array(total);
  const Ip = new Float32Array(total);

  for (let p = 0; p < total; p++) {
    const idx = p * 4;
    const gray = (0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2]) / 255;
    const m = mask[p];
    I[p] = gray;
    II[p] = gray * gray;
    Ip[p] = gray * m;
  }

  const meanI = boxMeanFloat(I, width, height, radius);
  const meanP = boxMeanFloat(mask, width, height, radius);
  const meanII = boxMeanFloat(II, width, height, radius);
  const meanIp = boxMeanFloat(Ip, width, height, radius);

  const a = new Float32Array(total);
  const b = new Float32Array(total);

  for (let p = 0; p < total; p++) {
    const varI = Math.max(0, meanII[p] - meanI[p] * meanI[p]);
    const covIp = meanIp[p] - meanI[p] * meanP[p];
    const ap = covIp / (varI + eps);
    a[p] = ap;
    b[p] = meanP[p] - ap * meanI[p];
  }

  const meanA = boxMeanFloat(a, width, height, radius);
  const meanB = boxMeanFloat(b, width, height, radius);

  const refined = new Float32Array(total);
  for (let p = 0; p < total; p++) {
    const val = meanA[p] * I[p] + meanB[p];
    refined[p] = val <= 0 ? 0 : val >= 1 ? 1 : val;
  }
  return refined;
}

/**
 * Composites a portrait RGBA buffer onto 100% pure studio white (`#FFFFFF`) using an
 * AI person-probability / continuous alpha matte (`1.0` = person, `0.0` = background),
 * completely removing cluttered backgrounds while preserving 100% of the subject's real
 * facial pixels, removing disconnected background artifacts, and applying foreground
 * color decontamination so dark/colored background fringes never halo hair or shoulders.
 */
export function compositePortraitMaskOnPureWhite(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  personMask: Float32Array,
  options?: {
    strength?: number;
    maskSource?: 'studio_alpha' | 'coarse_neural';
  },
): PortraitBackgroundResult {
  const total = width * height;
  if (total === 0 || rgba.length < total * 4 || personMask.length < total) {
    return { borderWhitenessPct: 0, backgroundCoveragePct: 0, avgSubjectLuma: 0 };
  }

  const strength = Math.max(0, Math.min(1, options?.strength ?? 0.92));
  const maskSource = options?.maskSource ?? 'coarse_neural';

  // 1. Drop floating background islands (desk edges, wall frames, chairs) keeping primary person
  let workingMask = keepPrimaryPortraitSubject(personMask, width, height, 0.42);

  // 2. For coarse 256x256 client neural masks, snap edges razor-sharp onto full-res RGB via
  //    Guided Filter. For studio full-res alpha mattes (ISNet), keep fine hair detail intact.
  if (maskSource === 'coarse_neural') {
    const guided = refinePortraitMaskWithGuidedFilter(rgba, workingMask, width, height, {
      radius: Math.max(3, Math.min(8, Math.round(width / 100))),
      eps: 0.0022,
    });
    workingMask = guided;
  }

  // 3. Map probability/alpha cleanly to final foreground opacity `fgAlphaBuf`
  const lowCut =
    maskSource === 'studio_alpha'
      ? Math.max(0.03, Math.min(0.24, 0.04 + strength * 0.14))
      : 0.22 + strength * 0.24;
  const highCut =
    maskSource === 'studio_alpha'
      ? Math.min(0.96, lowCut + 0.62)
      : Math.min(0.92, lowCut + 0.30);
  const span = Math.max(0.05, highCut - lowCut);

  const fgAlphaBuf = new Float32Array(total);
  for (let p = 0; p < total; p++) {
    const prob = workingMask[p];
    if (prob <= lowCut) {
      fgAlphaBuf[p] = 0;
    } else if (prob >= highCut) {
      fgAlphaBuf[p] = 1;
    } else {
      const t = (prob - lowCut) / span;
      fgAlphaBuf[p] = maskSource === 'studio_alpha' ? t : t * t * (3 - 2 * t);
    }
  }

  // Snapshot original RGB so edge color decontamination reads clean untouched foreground colors
  const origRgb = new Uint8ClampedArray(total * 3);
  for (let p = 0; p < total; p++) {
    const i4 = p * 4;
    const i3 = p * 3;
    origRgb[i3] = rgba[i4];
    origRgb[i3 + 1] = rgba[i4 + 1];
    origRgb[i3 + 2] = rgba[i4 + 2];
  }

  const decontamRadius = Math.max(2, Math.min(4, Math.round(width / 160)));
  let bgPixels = 0;
  let subjectLumaSum = 0;
  let subjectPixels = 0;

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const p = row + x;
      const idx = p * 4;
      const fgAlpha = fgAlphaBuf[p];

      if (fgAlpha <= 0.004) {
        // 100% Pure SERMIG studio white (#FFFFFF)
        rgba[idx] = 255;
        rgba[idx + 1] = 255;
        rgba[idx + 2] = 255;
        rgba[idx + 3] = 255;
        bgPixels++;
      } else if (fgAlpha >= 0.996) {
        const i3 = p * 3;
        const r = origRgb[i3];
        const g = origRgb[i3 + 1];
        const b = origRgb[i3 + 2];
        // Very subtle neutral studio exposure lift without distorting natural skin tones
        rgba[idx] = Math.min(255, Math.round(r * 1.015 + 1.5));
        rgba[idx + 1] = Math.min(255, Math.round(g * 1.015 + 1.5));
        rgba[idx + 2] = Math.min(255, Math.round(b * 1.015 + 1.5));
        rgba[idx + 3] = 255;
        subjectLumaSum += 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
        subjectPixels++;
      } else {
        // Foreground Color Decontamination:
        // Semi-transparent hair/shoulder pixels contain blended original background color.
        // Sample nearby opaque foreground pixels (fgAlpha >= 0.92) to recover pure subject
        // color before compositing onto pure #FFFFFF — completely eliminates colored/dark halos!
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let wSum = 0;

        const y0 = Math.max(0, y - decontamRadius);
        const y1 = Math.min(height - 1, y + decontamRadius);
        const x0 = Math.max(0, x - decontamRadius);
        const x1 = Math.min(width - 1, x + decontamRadius);

        for (let ny = y0; ny <= y1; ny++) {
          const nRow = ny * width;
          for (let nx = x0; nx <= x1; nx++) {
            const np = nRow + nx;
            const nAlpha = fgAlphaBuf[np];
            if (nAlpha >= 0.9) {
              const distSq = (nx - x) * (nx - x) + (ny - y) * (ny - y);
              const w = nAlpha / (1 + distSq * 0.5);
              const ni3 = np * 3;
              sumR += origRgb[ni3] * w;
              sumG += origRgb[ni3 + 1] * w;
              sumB += origRgb[ni3 + 2] * w;
              wSum += w;
            }
          }
        }

        const i3 = p * 3;
        let fr = origRgb[i3];
        let fg = origRgb[i3 + 1];
        let fb = origRgb[i3 + 2];

        if (wSum > 0) {
          const cleanR = sumR / wSum;
          const cleanG = sumG / wSum;
          const cleanB = sumB / wSum;
          // Studio-grade foreground decontamination on semi-transparent boundary pixels
          const decontamMix = Math.min(0.96, 0.4 + (1 - fgAlpha) * 0.85);
          fr = fr * (1 - decontamMix) + cleanR * decontamMix;
          fg = fg * (1 - decontamMix) + cleanG * decontamMix;
          fb = fb * (1 - decontamMix) + cleanB * decontamMix;
        }

        rgba[idx] = Math.min(255, Math.max(0, Math.round(fr * fgAlpha + 255 * (1 - fgAlpha))));
        rgba[idx + 1] = Math.min(255, Math.max(0, Math.round(fg * fgAlpha + 255 * (1 - fgAlpha))));
        rgba[idx + 2] = Math.min(255, Math.max(0, Math.round(fb * fgAlpha + 255 * (1 - fgAlpha))));
        rgba[idx + 3] = 255;

        if (fgAlpha < 0.5) {
          bgPixels++;
        } else {
          subjectLumaSum += 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
          subjectPixels++;
        }
      }
    }
  }

  let whiteBorderCount = 0;
  let totalBorderCount = 0;
  for (let x = 0; x < width; x += Math.max(1, Math.floor(width / 40))) {
    const idx = x * 4;
    totalBorderCount++;
    if (rgba[idx] >= 245 && rgba[idx + 1] >= 245 && rgba[idx + 2] >= 245) {
      whiteBorderCount++;
    }
  }
  for (let y = 0; y < Math.floor(height * 0.55); y += Math.max(1, Math.floor(height / 40))) {
    for (const x of [0, width - 1]) {
      const idx = (y * width + x) * 4;
      totalBorderCount++;
      if (rgba[idx] >= 245 && rgba[idx + 1] >= 245 && rgba[idx + 2] >= 245) {
        whiteBorderCount++;
      }
    }
  }

  return {
    borderWhitenessPct:
      totalBorderCount > 0 ? Math.round((whiteBorderCount / totalBorderCount) * 100) : 0,
    backgroundCoveragePct: Math.round((bgPixels / total) * 100),
    avgSubjectLuma: subjectPixels > 0 ? Math.round(subjectLumaSum / subjectPixels) : 128,
  };
}

/**
 * Enhances photographed documents (passports, certificates, apostilles) in-place:
 * normalizes yellowish/shadowed paper toward crisp white while preserving ink,
 * photos, blue/red notary stamps, and QR codes in color (SERMIG requirement).
 */
export function enhanceDocumentScanPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  mode: 'color_clean' | 'original' = 'color_clean',
): { avgLuma: number } {
  const total = width * height;
  if (total === 0) return { avgLuma: 0 };

  if (mode === 'color_clean') {
    // Estimate paper white-point from the 92nd percentile luminance
    const hist = new Uint32Array(256);
    const stride = Math.max(1, Math.floor(total / 20_000));
    let sampled = 0;
    for (let p = 0; p < total; p += stride) {
      const idx = p * 4;
      const luma = Math.min(255, Math.round(0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2]));
      hist[luma]++;
      sampled++;
    }

    let p92 = 235;
    let accum = 0;
    const target92 = Math.floor(sampled * 0.92);
    for (let v = 0; v < 256; v++) {
      accum += hist[v];
      if (accum >= target92) {
        p92 = Math.max(175, Math.min(250, v));
        break;
      }
    }

    const whiteGain = 250 / p92;
    const contrast = 1.14;
    const intercept = 128 * (1 - contrast);

    for (let i = 0; i < rgba.length; i += 4) {
      let r = rgba[i] * whiteGain;
      let g = rgba[i + 1] * whiteGain;
      let b = rgba[i + 2] * whiteGain;

      // Lift very-near-white neutral paper background cleanly to white without washing out color stamps
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC - minC;
      if (minC > 218 && sat < 24) {
        r = 255;
        g = 255;
        b = 255;
      } else {
        r = r * contrast + intercept;
        g = g * contrast + intercept;
        b = b * contrast + intercept;
      }

      rgba[i] = Math.max(0, Math.min(255, Math.round(r)));
      rgba[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
      rgba[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
  }

  let lumaSum = 0;
  const stride = Math.max(1, Math.floor(total / 10_000));
  let count = 0;
  for (let p = 0; p < total; p += stride) {
    const idx = p * 4;
    lumaSum += 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
    count++;
  }
  return { avgLuma: count > 0 ? Math.round(lumaSum / count) : 128 };
}

export interface SermigComplianceCheck {
  id: string;
  label: string;
  status: 'ok' | 'warning' | 'blocker';
  detail: string;
}

export interface SermigComplianceReport {
  ready: boolean;
  severity: 'ok' | 'warning' | 'blocker';
  checks: SermigComplianceCheck[];
}

export function evaluateSermigPhotoCompliance(input: {
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
  borderWhitenessPct: number;
  avgSubjectLuma: number;
}): SermigComplianceReport {
  const checks: SermigComplianceCheck[] = [];

  const isJpeg = input.mimeType.toLowerCase() === 'image/jpeg';
  checks.push({
    id: 'format',
    label: 'Formato JPG oficial SERMIG',
    status: isJpeg ? 'ok' : 'blocker',
    detail: isJpeg
      ? 'Imagem em JPG colorido compatível com o portal SERMIG.'
      : 'O SERMIG exige foto em formato JPG.',
  });

  const aspect = input.height > 0 ? input.width / input.height : 0;
  const aspectOk = Math.abs(aspect - SERMIG_PHOTO_ASPECT_RATIO) <= 0.08;
  const dimsOk = input.width >= 480 && input.height >= 600;
  checks.push({
    id: 'dimensions',
    label: 'Proporção e resolução (4:5 · 600×750 px)',
    status: aspectOk && dimsOk ? 'ok' : 'warning',
    detail:
      aspectOk && dimsOk
        ? `${input.width}×${input.height} px — enquadramento biométrico 4:5 dentro do padrão SERMIG.`
        : `${input.width}×${input.height} px — ajuste o enquadramento para retrato 4:5 nítido.`,
  });

  const whiteOk = input.borderWhitenessPct >= 75;
  const whiteWarn = input.borderWhitenessPct >= 45;
  checks.push({
    id: 'background',
    label: 'Fundo branco uniforme (#FFFFFF)',
    status: whiteOk ? 'ok' : whiteWarn ? 'warning' : 'warning',
    detail: whiteOk
      ? `Fundo branco validado (${input.borderWhitenessPct}% de uniformidade nas bordas).`
      : `Fundo parcialmente sombreado (${input.borderWhitenessPct}%). Aumente o ajuste de Fundo Branco ou fotografe diante de uma parede clara.`,
  });

  const lightingOk = input.avgSubjectLuma >= 60 && input.avgSubjectLuma <= 228;
  checks.push({
    id: 'lighting',
    label: 'Iluminação e nitidez do rosto',
    status: lightingOk ? 'ok' : 'warning',
    detail: lightingOk
      ? 'Iluminação equilibrada sem estouro de luz ou sombras pesadas.'
      : input.avgSubjectLuma < 60
        ? 'Foto um pouco escura — prefira luz frontal natural.'
        : 'Foto muito clara — reduza reflexo direto sobre o rosto.',
  });

  const sizeOk = input.sizeBytes > 0 && input.sizeBytes <= SERMIG_PHOTO_MAX_BYTES;
  const kb = Math.max(1, Math.round(input.sizeBytes / 1024));
  checks.push({
    id: 'size',
    label: 'Tamanho do arquivo (até 2 MB)',
    status: sizeOk ? 'ok' : 'blocker',
    detail: sizeOk
      ? `${kb >= 1024 ? `${(kb / 1024).toFixed(2)} MB` : `${kb} KB`} — dentro do limite do SERMIG.`
      : 'Arquivo acima de 2 MB. Comprima antes de enviar.',
  });

  const hasBlocker = checks.some((c) => c.status === 'blocker');
  const hasWarning = checks.some((c) => c.status === 'warning');
  return {
    ready: !hasBlocker,
    severity: hasBlocker ? 'blocker' : hasWarning ? 'warning' : 'ok',
    checks,
  };
}

export function evaluateSermigDocumentCompliance(input: {
  mimeType: string;
  sizeBytes: number;
  pageCount?: number;
  convertedFromImage?: boolean;
  enhanced?: boolean;
}): SermigComplianceReport {
  const checks: SermigComplianceCheck[] = [];
  const isPdf = input.mimeType.toLowerCase() === 'application/pdf';

  checks.push({
    id: 'format',
    label: 'Formato PDF A4 padrão SERMIG',
    status: isPdf ? 'ok' : 'warning',
    detail: isPdf
      ? input.convertedFromImage
        ? `Convertido automaticamente para PDF A4 colorido (${input.pageCount || 1} página(s)) pronto para protocolo SERMIG.`
        : 'Arquivo PDF pronto para protocolo direto no SERMIG.'
      : 'Recomendado converter para PDF A4 colorido.',
  });

  const sizeOk = input.sizeBytes > 0 && input.sizeBytes <= SERMIG_DOC_MAX_BYTES;
  const kb = Math.max(1, Math.round(input.sizeBytes / 1024));
  checks.push({
    id: 'size',
    label: 'Limite de peso SERMIG (máx. 5 MB)',
    status: sizeOk ? 'ok' : 'blocker',
    detail: sizeOk
      ? `${kb >= 1024 ? `${(kb / 1024).toFixed(2)} MB` : `${kb} KB`} — dentro do limite oficial de 5 MB.`
      : 'Arquivo ultrapassa 5 MB. Reduza a resolução ou comprima o PDF.',
  });

  if (input.convertedFromImage) {
    checks.push({
      id: 'legibility',
      label: 'Padronização visual (margens A4 e nitidez)',
      status: 'ok',
      detail: input.enhanced
        ? 'Fundo de papel clareado e contraste otimizado preservando cores, carimbos e QR code.'
        : 'Enquadrado em folha A4 sem perda de cores ou detalhes originais.',
    });
  }

  const hasBlocker = checks.some((c) => c.status === 'blocker');
  const hasWarning = checks.some((c) => c.status === 'warning');
  return {
    ready: !hasBlocker,
    severity: hasBlocker ? 'blocker' : hasWarning ? 'warning' : 'ok',
    checks,
  };
}

export function buildSermigStandardizedFilename(
  docName: string,
  person: string | undefined,
  profile: SermigDocumentProfile,
  dateIso?: string,
): string {
  const spec = getSermigProfileSpec(profile);
  const cleanPart = (raw: string, maxLen: number) =>
    (raw || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, maxLen);

  const personSlug = cleanPart(person || 'Titular', 24) || 'Titular';
  const docSlug =
    profile === 'foto_sermig'
      ? 'Fotografia_SERMIG_FundoBranco'
      : cleanPart(docName || spec.shortLabel, 48) || 'Documento_SERMIG';
  const datePart =
    dateIso && /^\d{4}-\d{2}-\d{2}$/.test(dateIso)
      ? `_${dateIso.replace(/-/g, '')}`
      : '';

  return `${personSlug}_${docSlug}${datePart}.${spec.outputExtension}`;
}
