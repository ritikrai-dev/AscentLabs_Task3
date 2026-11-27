import { Router } from 'express';
import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import { requireAuth, requireCsrf, requireRole } from '../middleware/auth.js';
import { AppError } from '../lib/AppError.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 } });
const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function createUploadRouter({ User, config, storage }) {
  const router = Router();
  router.post('/event-image', requireAuth(User), requireRole('admin'), requireCsrf(config), upload.single('image'), async (req, res) => {
    if (!req.file) throw new AppError(400, 'IMAGE_REQUIRED', 'Choose an image to upload.');
    const detected = await fileTypeFromBuffer(req.file.buffer);
    if (!detected || !allowed.has(detected.mime)) {
      const error = new Error('Unsupported image type');
      error.code = 'UNSUPPORTED_IMAGE';
      throw error;
    }
    const saved = await storage.save(req.file.buffer, detected.mime);
    res.status(201).json({ data: { image: saved }, error: null });
  });
  return router;
}
