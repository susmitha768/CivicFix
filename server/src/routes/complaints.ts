import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { getDatabasePool } from '../config/database.js';
import { buildTrackingProgress, type TrackingUpdate } from '../tracking.js';

const router = express.Router();
const categories = new Set([
  'Road damage',
  'Garbage',
  'Water leakage',
  'Streetlights',
  'Drainage',
  'Other',
]);
const maxImageSize = 5 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxImageSize, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      callback(new Error('Please upload a JPEG, PNG, or WebP image.'));
      return;
    }
    callback(null, true);
  },
});
const uploadDirectory = fileURLToPath(new URL('../../uploads/', import.meta.url));

router.get('/:reference', async (request, response) => {
  const reference = typeof request.params.reference === 'string'
    ? request.params.reference.trim().toUpperCase()
    : '';

  if (!/^CF-\d{4}-[A-F0-9]{8}$/.test(reference)) {
    response.status(404).json({ error: 'We couldn’t find a complaint with that reference number. Check it and try again.' });
    return;
  }

  try {
    const result = await getDatabasePool().query<{
      complaint_number: string;
      title: string;
      category: string;
      address: string;
      current_status: string;
      created_at: Date;
      updated_at: Date;
      update_status: string | null;
      update_created_at: Date | null;
    }>(
      `SELECT c.complaint_number, c.title, cat.name AS category, c.address,
          c.current_status::text AS current_status, c.created_at, c.updated_at,
          cu.new_status::text AS update_status, cu.created_at AS update_created_at
       FROM complaints c
       JOIN categories cat ON cat.id = c.category_id
       LEFT JOIN complaint_updates cu ON cu.complaint_id = c.id AND cu.new_status IS NOT NULL
       WHERE c.complaint_number = $1
       ORDER BY cu.created_at ASC`,
      [reference],
    );

    if (result.rowCount === 0) {
      response.status(404).json({ error: 'We couldn’t find a complaint with that reference number. Check it and try again.' });
      return;
    }

    const complaint = result.rows[0];
    const updates: TrackingUpdate[] = result.rows.flatMap((row) => row.update_status && row.update_created_at
      ? [{ status: row.update_status, createdAt: row.update_created_at }]
      : []);
    const progress = buildTrackingProgress(complaint.current_status, complaint.created_at, complaint.updated_at, updates);

    response.json({
      reference: complaint.complaint_number,
      title: complaint.title,
      category: complaint.category,
      location: complaint.address,
      submittedAt: complaint.created_at,
      currentStatus: progress.currentStatus,
      timeline: progress.milestones,
    });
  } catch (error) {
    console.error('Complaint tracking lookup failed:', error);
    response.status(500).json({ error: 'We couldn’t check your complaint right now. Please try again in a moment.' });
  }
});

function validImageContent(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (mimeType === 'image/webp') {
    return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  }
  return false;
}

router.post(
  '/',
  (request, response, next) => {
    upload.single('image')(request, response, (error: unknown) => {
      if (error) {
        const message = error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE'
          ? 'The image must be 5 MB or smaller.'
          : error instanceof Error ? error.message : 'The image could not be uploaded.';
        response.status(400).json({ error: message });
        return;
      }
      next();
    });
  },
  async (request, response) => {
    const title = typeof request.body.title === 'string' ? request.body.title.trim() : '';
    const category = typeof request.body.category === 'string' ? request.body.category : '';
    const description = typeof request.body.description === 'string' ? request.body.description.trim() : '';
    const address = typeof request.body.address === 'string' ? request.body.address.trim() : '';
    const image = request.file;

    if (!title || title.length > 160) {
      response.status(400).json({ error: 'Enter a complaint title (up to 160 characters).' });
      return;
    }
    if (!categories.has(category)) {
      response.status(400).json({ error: 'Choose a valid issue category.' });
      return;
    }
    if (!description || description.length > 5_000) {
      response.status(400).json({ error: 'Enter a description (up to 5,000 characters).' });
      return;
    }
    if (!address || address.length > 500) {
      response.status(400).json({ error: 'Enter a location or address (up to 500 characters).' });
      return;
    }
    if (image && !validImageContent(image.buffer, image.mimetype)) {
      response.status(400).json({ error: 'The image contents do not match a supported image format.' });
      return;
    }

    const pool = getDatabasePool();
    const client = await pool.connect();
    const storageKey = image ? `${randomUUID()}.${image.mimetype === 'image/jpeg' ? 'jpg' : image.mimetype === 'image/png' ? 'png' : 'webp'}` : undefined;
    let imagePath: string | undefined;

    try {
      if (image && storageKey) {
        await mkdir(uploadDirectory, { recursive: true });
        imagePath = path.join(uploadDirectory, storageKey);
        await writeFile(imagePath, image.buffer, { flag: 'wx' });
      }

      await client.query('BEGIN');
      const categoryResult = await client.query<{ id: string }>(
        'SELECT id FROM categories WHERE name = $1 AND is_active = TRUE',
        [category],
      );
      if (categoryResult.rowCount !== 1) {
        throw new Error('The selected complaint category is not available. Apply the latest database migration.');
      }

      const complaintNumber = `CF-${new Date().getFullYear()}-${randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`;
      const complaintResult = await client.query<{
        id: string;
        complaint_number: string;
        created_at: Date;
      }>(
        `INSERT INTO complaints
          (complaint_number, citizen_id, category_id, title, description, address, current_status)
         VALUES ($1, NULL, $2, $3, $4, $5, 'submitted')
         RETURNING id, complaint_number, created_at`,
        [complaintNumber, categoryResult.rows[0].id, title, description, address],
      );
      const complaint = complaintResult.rows[0];

      if (image && storageKey) {
        const originalName = path.basename(image.originalname.replaceAll('\\', '/')).slice(0, 255) || 'image';
        await client.query(
          `INSERT INTO attachments
            (complaint_id, uploaded_by, original_name, mime_type, storage_key, size_bytes)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [complaint.id, null, originalName, image.mimetype, storageKey, image.size],
        );
      }

      await client.query('COMMIT');
      response.status(201).json({
        complaintId: complaint.complaint_number,
        status: 'Submitted',
        createdAt: complaint.created_at,
      });
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (imagePath) {
        await unlink(imagePath).catch(() => undefined);
      }
      console.error('Complaint submission failed:', error);
      response.status(500).json({ error: 'We could not submit your complaint right now. Please try again.' });
    } finally {
      client.release();
    }
  },
);

export default router;
