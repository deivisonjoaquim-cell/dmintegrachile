import fs from 'node:fs';
import path from 'node:path';
import { Router, type RequestHandler, type Response } from 'express';
import {
  assertPathInsideBaseDir,
  getCompanionMobileWebpFilename,
} from '../imagePreprocessor.ts';

interface MediaLibraryRouterDeps {
  uploadDir: string;
  requireAuth: RequestHandler;
  requireRole: (roles: string[]) => RequestHandler;
}

export function createMediaLibraryRouter({
  uploadDir,
  requireAuth,
  requireRole,
}: MediaLibraryRouterDeps): Router {
  const router = Router();

  const deleteUploadedFileWithCompanion = (rawFilename: string): boolean => {
    const safeName = path.basename(rawFilename || '');
    if (!safeName || safeName.includes('..') || safeName !== rawFilename) {
      throw new Error('Nome de arquivo inválido.');
    }
    const fullPath = assertPathInsideBaseDir(path.join(uploadDir, safeName), uploadDir);
    if (!fs.existsSync(fullPath)) {
      return false;
    }
    fs.unlinkSync(fullPath);
    const companion = getCompanionMobileWebpFilename(safeName);
    if (companion) {
      const companionPath = assertPathInsideBaseDir(path.join(uploadDir, companion), uploadDir);
      if (fs.existsSync(companionPath)) {
        fs.unlinkSync(companionPath);
      }
    }
    return true;
  };

  router.get('/api/media', requireAuth, requireRole(['admin', 'consultor', 'assistente']), (_req, res: Response) => {
    try {
      const entries = fs.readdirSync(uploadDir, { withFileTypes: true });
      const items = entries
        .filter(
          (e) =>
            e.isFile() &&
            /\.(png|jpe?g|webp|svg|ico)$/i.test(e.name) &&
            !e.name.toLowerCase().endsWith('-640w.webp'),
        )
        .map((e) => {
          const st = fs.statSync(assertPathInsideBaseDir(path.join(uploadDir, e.name), uploadDir));
          return {
            filename: e.name,
            url: `/uploads/${e.name}`,
            size: st.size,
            createdAt: st.mtime.toISOString(),
            updatedAt: st.mtime.toISOString(),
          };
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      res.json({ items, files: items });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao listar mídias.' });
    }
  });

  router.delete('/api/media/:filename', requireAuth, requireRole(['admin']), (req, res: Response) => {
    try {
      const deleted = deleteUploadedFileWithCompanion(req.params.filename || '');
      if (!deleted) {
        res.status(404).json({ error: 'Arquivo não encontrado.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Nome de arquivo inválido.' });
    }
  });

  router.delete('/api/uploads/:filename', requireAuth, requireRole(['admin', 'consultor']), (req, res: Response) => {
    try {
      const deleted = deleteUploadedFileWithCompanion(req.params.filename || '');
      res.json({ ok: true, deleted });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Nome de arquivo inválido.' });
    }
  });

  return router;
}
