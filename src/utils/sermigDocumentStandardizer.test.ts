import test from 'node:test';
import assert from 'node:assert/strict';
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
  isSermigPhotoDocument,
  orientPersonConfidenceMask,
  upsampleMaskBilinear,
  whitenPortraitBackgroundPixels,
} from './sermigDocumentStandardizer';

test('detectSermigDocumentProfile classifies SERMIG photo, passport, ID cards, and A4 documents accurately', () => {
  assert.equal(
    detectSermigDocumentProfile({
      nomeDocumento: 'Fotografia digital recente (fundo branco, padrão SERMIG)',
      categoriaDoc: 'Fotos',
    }),
    'foto_sermig',
  );
  assert.equal(
    isSermigPhotoDocument({
      nomeDocumento: 'Foto 3x4 do titular',
      categoriaDoc: 'Identidade',
    }),
    true,
  );
  assert.equal(
    detectSermigDocumentProfile({
      nomeDocumento: 'Passaporte válido (vigência mínima de 1 ano)',
      categoriaDoc: 'Identidade',
    }),
    'passaporte',
  );
  assert.equal(
    detectSermigDocumentProfile({
      nomeDocumento: 'Cédula de Identidad / RUT',
      categoriaDoc: 'Identidade',
    }),
    'cartao_id',
  );
  assert.equal(
    detectSermigDocumentProfile({
      nomeDocumento: 'Certificado de Antecedentes Criminais (Polícia Federal) apostilado',
      categoriaDoc: 'Antecedentes',
    }),
    'documento_a4',
  );
});

test('getSermigProfileSpec enforces JPG 4:5 front camera for photo and PDF A4 rear camera for documents', () => {
  const photo = getSermigProfileSpec('foto_sermig');
  assert.equal(photo.outputMimeType, 'image/jpeg');
  assert.equal(photo.outputExtension, 'jpg');
  assert.equal(photo.defaultFacingMode, 'user');
  assert.equal(photo.guideAspectRatio, 0.8);

  const doc = getSermigProfileSpec('documento_a4');
  assert.equal(doc.outputMimeType, 'application/pdf');
  assert.equal(doc.outputExtension, 'pdf');
  assert.equal(doc.defaultFacingMode, 'environment');
});

test('computePortraitCropRect centers 4:5 crop on widescreen frames and clamps zoom/offsets safely', () => {
  const crop = computePortraitCropRect(1600, 1000);
  assert.equal(crop.sh, 1000);
  assert.equal(crop.sw, 800);
  assert.equal(crop.sx, 400);
  assert.equal(crop.sy, 0);

  const zoomed = computePortraitCropRect(1600, 1000, { zoom: 1.5, offsetX: 1, offsetY: -1 });
  assert.ok(zoomed.sx >= 0 && zoomed.sx + zoomed.sw <= 1600);
  assert.ok(zoomed.sy >= 0 && zoomed.sy + zoomed.sh <= 1000);
  assert.ok(Math.abs(zoomed.sw / zoomed.sh - 0.8) < 0.02);
});

test('computeDocumentGuideCropRect trims outer margins to match target aspect ratio', () => {
  const crop = computeDocumentGuideCropRect(1920, 1080, 1.42, 0.94);
  assert.ok(crop.sw < 1920);
  assert.ok(crop.sh < 1080);
  assert.ok(Math.abs(crop.sw / crop.sh - 1.42) < 0.02);
});

test('whitenPortraitBackgroundPixels whitens off-white outer wall while preserving central subject face/clothing', () => {
  const width = 40;
  const height = 50;
  const rgba = new Uint8ClampedArray(width * height * 4);

  // Fill entire image with off-white/greyish bedroom wall (202, 200, 194)
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = 202;
    rgba[i + 1] = 200;
    rgba[i + 2] = 194;
    rgba[i + 3] = 255;
  }

  // Paint central subject (skin head + dark navy jacket) inside the center oval
  for (let y = 14; y < 30; y++) {
    for (let x = 14; x < 26; x++) {
      const idx = (y * width + x) * 4;
      rgba[idx] = 198;
      rgba[idx + 1] = 145;
      rgba[idx + 2] = 115;
    }
  }
  for (let y = 34; y < 50; y++) {
    for (let x = 10; x < 30; x++) {
      const idx = (y * width + x) * 4;
      rgba[idx] = 28;
      rgba[idx + 1] = 44;
      rgba[idx + 2] = 74;
    }
  }

  const metrics = whitenPortraitBackgroundPixels(rgba, width, height, { strength: 0.95 });

  // Outer corner wall pixel should now be near-pure SERMIG white (>= 248)
  assert.ok(rgba[0] >= 248 && rgba[1] >= 248 && rgba[2] >= 248);
  assert.ok(metrics.borderWhitenessPct >= 90);

  // Central face pixel (20, 22) should stay natural skin tone (NOT whitened to 255)
  const faceIdx = (22 * width + 20) * 4;
  assert.ok(rgba[faceIdx] > rgba[faceIdx + 2] + 50, 'Skin tone warmth must be preserved');
  assert.ok(rgba[faceIdx + 2] < 160, 'Face must not be washed out to white');

  // Jacket pixel (20, 42) must stay dark navy
  const jacketIdx = (42 * width + 20) * 4;
  assert.ok(rgba[jacketIdx] < 60 && rgba[jacketIdx + 2] < 100);
});

test('enhanceDocumentScanPixels brightens yellowish paper while keeping dark ink readable', () => {
  const width = 20;
  const height = 20;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = 225;
    rgba[i + 1] = 220;
    rgba[i + 2] = 205;
    rgba[i + 3] = 255;
  }
  // Dark ink pixel in center
  const inkIdx = (10 * width + 10) * 4;
  rgba[inkIdx] = 25;
  rgba[inkIdx + 1] = 25;
  rgba[inkIdx + 2] = 30;

  enhanceDocumentScanPixels(rgba, width, height, 'color_clean');
  assert.equal(rgba[0], 255);
  assert.equal(rgba[1], 255);
  assert.equal(rgba[2], 255);
  assert.ok(rgba[inkIdx] < 45, 'Ink must remain dark and legible');
});

test('evaluateSermigPhotoCompliance and evaluateSermigDocumentCompliance produce clear pass/fail verdicts', () => {
  const okPhoto = evaluateSermigPhotoCompliance({
    width: 600,
    height: 750,
    sizeBytes: 145_000,
    mimeType: 'image/jpeg',
    borderWhitenessPct: 96,
    avgSubjectLuma: 135,
  });
  assert.equal(okPhoto.ready, true);
  assert.equal(okPhoto.severity, 'ok');

  const badFormatPhoto = evaluateSermigPhotoCompliance({
    width: 600,
    height: 750,
    sizeBytes: 145_000,
    mimeType: 'image/webp',
    borderWhitenessPct: 96,
    avgSubjectLuma: 135,
  });
  assert.equal(badFormatPhoto.ready, false);
  assert.equal(badFormatPhoto.severity, 'blocker');

  const okDoc = evaluateSermigDocumentCompliance({
    mimeType: 'application/pdf',
    sizeBytes: 320_000,
    pageCount: 1,
    convertedFromImage: true,
    enhanced: true,
  });
  assert.equal(okDoc.ready, true);
  assert.equal(okDoc.severity, 'ok');
});

test('buildSermigStandardizedFilename outputs clean SERMIG .jpg and .pdf filenames', () => {
  assert.equal(
    buildSermigStandardizedFilename(
      'Fotografia digital recente (fundo branco, padrão SERMIG)',
      'Titular',
      'foto_sermig',
      '2026-12-09',
    ),
    'Titular_Fotografia_SERMIG_FundoBranco_20261209.jpg',
  );
  assert.equal(
    buildSermigStandardizedFilename(
      'Certificado de Antecedentes Criminais (PF)',
      'Cônjuge',
      'documento_a4',
    ),
    'Conjuge_Certificado_de_Antecedentes_Criminais_PF.pdf',
  );
});

test('orientPersonConfidenceMask automatically corrects inverted background-channel masks', () => {
  const w = 20;
  const h = 20;
  const inverted = new Float32Array(w * h);
  // Corners = 1.0 (background probability), center = 0.0 (person)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const inCenter = x >= 6 && x <= 14 && y >= 5 && y <= 14;
      inverted[y * w + x] = inCenter ? 0.05 : 0.96;
    }
  }
  const oriented = orientPersonConfidenceMask(inverted, w, h);
  assert.ok(oriented[0] < 0.1, 'Corner background should orient near 0.0');
  assert.ok(oriented[10 * w + 10] > 0.9, 'Center person should orient near 1.0');
});

test('upsampleMaskBilinear smoothly interpolates segmentation mask to portrait dimensions', () => {
  const src = new Float32Array([0, 0, 1, 1]); // 2x2: top bg, bottom fg
  const dst = upsampleMaskBilinear(src, 2, 2, 4, 4);
  assert.equal(dst.length, 16);
  assert.ok(dst[0] < 0.2, 'Top row should stay near 0');
  assert.ok(dst[15] > 0.8, 'Bottom row should stay near 1');
});

test('compositePortraitMaskOnPureWhite removes cluttered colored backgrounds to pure #FFFFFF while keeping face untouched', () => {
  const width = 40;
  const height = 50;
  const rgba = new Uint8ClampedArray(width * height * 4);
  const mask = new Float32Array(width * height);

  // Fill background with busy colorful office pattern (green plants, dark brown wood, navy logo)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const idx = p * 4;
      const isPerson = x >= 12 && x <= 28 && y >= 12 && y <= 49;
      if (isPerson) {
        mask[p] = 0.98;
        rgba[idx] = 188;
        rgba[idx + 1] = 136;
        rgba[idx + 2] = 104;
        rgba[idx + 3] = 255;
      } else {
        mask[p] = 0.02;
        rgba[idx] = (x * 17) % 140;
        rgba[idx + 1] = 40 + ((y * 13) % 120);
        rgba[idx + 2] = 25 + (((x + y) * 19) % 130);
        rgba[idx + 3] = 255;
      }
    }
  }

  const metrics = compositePortraitMaskOnPureWhite(rgba, width, height, mask, { strength: 0.92 });

  // Cluttered corners must be 100% pure studio white (#FFFFFF)
  assert.equal(rgba[0], 255);
  assert.equal(rgba[1], 255);
  assert.equal(rgba[2], 255);
  assert.equal(metrics.borderWhitenessPct, 100);

  // Center face pixel must retain exact natural skin color (not washed out)
  const faceIdx = (25 * width + 20) * 4;
  assert.ok(rgba[faceIdx] >= 185 && rgba[faceIdx] <= 205);
  assert.ok(rgba[faceIdx + 2] >= 100 && rgba[faceIdx + 2] <= 120);
});
