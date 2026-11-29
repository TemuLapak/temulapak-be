import multer from 'multer';
import { createHttpError } from '../utils/httpError.js';

const storage = multer.memoryStorage();

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // Maksimal 5 MB per file
    files: 5, // Maksimal 5 file
  },
  fileFilter(_req, file, cb) {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(createHttpError(400, 'Format file harus PDF, JPG, PNG, atau WEBP'));
  },
});

export const uploadRegistrationDocuments = upload.array('documents', 5);