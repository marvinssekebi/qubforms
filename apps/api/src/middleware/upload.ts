import multer from "multer";
import type { RequestHandler } from "express";

/**
 * In-memory multipart parsing for uploads (spec §2 Multer). Files are held in
 * memory then handed to the StorageProvider, so swapping local→S3 needs no
 * change here. A hard 25 MB cap protects the server regardless of per-field limits.
 */
const MAX_BYTES = 25 * 1024 * 1024;

export const uploadSingle: RequestHandler = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
}).single("file");
