import type multer from 'multer';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { saveValidatedTestimonialVideo } from '../testimonialVideoService.ts';
import {
  deleteValidatedExplainerVideo,
  saveValidatedExplainerVideo,
} from '../explainerVideoService.ts';

interface VideosRouterDeps {
  uploadDir: string;
  requireAuth: RequestHandler;
  requireRole: (roles: string[]) => RequestHandler;
  testimonialVideoRateLimit: RequestHandler;
  uploadTestimonialVideo: multer.Multer;
  uploadExplainerVideo: multer.Multer;
}

export function createVideosRouter({
  uploadDir,
  requireAuth,
  requireRole,
  testimonialVideoRateLimit,
  uploadTestimonialVideo,
  uploadExplainerVideo,
}: VideosRouterDeps): Router {
  const router = Router();

  router.post('/api/testimonials/upload-video', testimonialVideoRateLimit, (req: Request, res: Response) => {
    uploadTestimonialVideo.single('video')(req, res, (err: unknown) => {
      if (err) {
        const msg = err instanceof Error ? err.message : 'Falha ao enviar o vídeo do depoimento.';
        const statusCode = msg.toLowerCase().includes('large') ? 413 : 400;
        res.status(statusCode).json({ error: msg });
        return;
      }
      if (!req.file || !req.file.buffer) {
        res.status(400).json({ error: 'Nenhum arquivo de vídeo enviado.' });
        return;
      }

      const saved = saveValidatedTestimonialVideo({
        buffer: req.file.buffer,
        declaredMime: req.file.mimetype,
        uploadDir,
      });

      if (!saved.ok) {
        res.status(saved.statusCode).json({ error: saved.error });
        return;
      }

      res.status(201).json({
        url: saved.url,
        filename: saved.filename,
        mimeType: saved.mimeType,
        size: saved.size,
      });
    });
  });

  router.post(
    '/api/explainer-videos/upload',
    requireAuth,
    requireRole(['admin', 'consultor']),
    (req: Request, res: Response) => {
      uploadExplainerVideo.single('video')(req, res, (err: unknown) => {
        if (err) {
          const msg = err instanceof Error ? err.message : 'Falha ao enviar o vídeo explicativo.';
          const statusCode = msg.toLowerCase().includes('large') ? 413 : 400;
          res.status(statusCode).json({ error: msg });
          return;
        }
        if (!req.file || !req.file.buffer) {
          res.status(400).json({ error: 'Nenhum arquivo de vídeo enviado.' });
          return;
        }

        const saved = saveValidatedExplainerVideo({
          buffer: req.file.buffer,
          declaredMime: req.file.mimetype,
          uploadDir,
        });

        if (!saved.ok) {
          res.status(saved.statusCode).json({ error: saved.error });
          return;
        }

        res.status(201).json({
          url: saved.url,
          filename: saved.filename,
          mimeType: saved.mimeType,
          size: saved.size,
        });
      });
    },
  );

  router.delete(
    '/api/explainer-videos/:filename',
    requireAuth,
    requireRole(['admin', 'consultor']),
    (req: Request, res: Response) => {
      try {
        const deleted = deleteValidatedExplainerVideo({
          filename: req.params.filename || '',
          uploadDir,
        });
        if (!deleted) {
          res.status(404).json({ error: 'Vídeo não encontrado.' });
          return;
        }
        res.json({ ok: true });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Nome de arquivo de vídeo inválido.',
        });
      }
    },
  );

  return router;
}
