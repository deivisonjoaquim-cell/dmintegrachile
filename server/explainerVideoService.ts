import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { assertPathInsideBaseDir } from './imagePreprocessor.ts';
import {
  detectVideoContainerByMagicBytes,
  isAllowedTestimonialVideoMime,
} from './testimonialVideoService.ts';

export const MAX_EXPLAINER_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB

export function isAllowedExplainerVideoMime(rawMime: string): boolean {
  return isAllowedTestimonialVideoMime(rawMime);
}

/**
 * Validates magic bytes + size limit and writes an admin explainer video
 * safely inside `<uploadDir>/explainers/`.
 */
export function saveValidatedExplainerVideo(params: {
  buffer: Buffer;
  declaredMime: string;
  uploadDir: string;
}):
  | { ok: true; url: string; filename: string; mimeType: string; size: number }
  | { ok: false; error: string; statusCode: number } {
  const { buffer, declaredMime, uploadDir } = params;

  if (!buffer || buffer.length === 0) {
    return { ok: false, error: 'Nenhum arquivo de vídeo foi enviado.', statusCode: 400 };
  }
  if (buffer.length > MAX_EXPLAINER_VIDEO_BYTES) {
    return {
      ok: false,
      error: 'O vídeo excede o limite de 25 MB. Comprima ou grave um clipe de até 90 segundos.',
      statusCode: 413,
    };
  }

  const detected = detectVideoContainerByMagicBytes(buffer.subarray(0, 32), declaredMime);
  if (!detected.ok) {
    return { ok: false, error: detected.error, statusCode: 400 };
  }

  const explainersDir = assertPathInsideBaseDir(
    path.join(uploadDir, 'explainers'),
    uploadDir,
  );
  fs.mkdirSync(explainersDir, { recursive: true });

  const randomToken = crypto.randomBytes(6).toString('hex');
  const filename = `guia_${Date.now()}_${randomToken}${detected.ext}`;
  const targetPath = assertPathInsideBaseDir(
    path.join(explainersDir, filename),
    explainersDir,
  );

  fs.writeFileSync(targetPath, buffer);

  return {
    ok: true,
    url: `/uploads/explainers/${filename}`,
    filename,
    mimeType: detected.canonicalMime,
    size: buffer.length,
  };
}

export function deleteValidatedExplainerVideo(params: {
  filename: string;
  uploadDir: string;
}): boolean {
  const safeName = path.basename(params.filename || '');
  if (!safeName || safeName !== params.filename || safeName.includes('..')) {
    throw new Error('Nome de arquivo de vídeo inválido.');
  }
  const explainersDir = assertPathInsideBaseDir(
    path.join(params.uploadDir, 'explainers'),
    params.uploadDir,
  );
  const fullPath = assertPathInsideBaseDir(path.join(explainersDir, safeName), explainersDir);
  if (!fs.existsSync(fullPath)) {
    return false;
  }
  fs.unlinkSync(fullPath);
  return true;
}
