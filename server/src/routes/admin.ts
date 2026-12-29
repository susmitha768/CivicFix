import express from 'express';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDatabasePool } from '../config/database.js';
import { requireAdmin } from '../auth/require-admin.js';
import {
  isValidComplaintImageKey,
  normalizeComplaintReference,
  parseDepartmentAssignmentInput,
  parseStatusUpdateInput,
} from '../complaint-management.js';

const router = express.Router();
const uploadDirectory = fileURLToPath(new URL('../../uploads/', import.meta.url));

router.get('/departments', requireAdmin, async (_request, response) => {
  try {
    const result = await getDatabasePool().query<{ id: string; name: string }>(
      'SELECT id, name FROM departments WHERE is_active = TRUE ORDER BY name',
    );
    response.setHeader('Cache-Control', 'no-store');
    response.json({ departments: result.rows });
  } catch (error) {
    console.error('Administrator department lookup failed:', error);
    response.status(503).json({ error: 'Departments are temporarily unavailable.' });
  }
});

router.get('/complaints', requireAdmin, async (_request, response) => {
  try {
    const result = await getDatabasePool().query<{
      reference: string;
      title: string;
      category: string;
      location: string;
      submittedAt: Date;
      currentStatus: string;
      departmentId: string | null;
      departmentName: string | null;
    }>(
      `SELECT c.complaint_number AS reference, c.title, cat.name AS category,
          c.address AS location, c.created_at AS "submittedAt",
          c.current_status::text AS "currentStatus",
          active_assignment.department_id AS "departmentId",
          d.name AS "departmentName"
       FROM complaints c
       JOIN categories cat ON cat.id = c.category_id
       LEFT JOIN LATERAL (
         SELECT a.department_id
         FROM assignments a
         WHERE a.complaint_id = c.id AND a.ended_at IS NULL
         ORDER BY a.assigned_at DESC
         LIMIT 1
       ) active_assignment ON TRUE
       LEFT JOIN departments d ON d.id = active_assignment.department_id
       ORDER BY c.created_at DESC
       LIMIT 200`,
    );
    response.setHeader('Cache-Control', 'no-store');
    response.json({ complaints: result.rows });
  } catch (error) {
    console.error('Administrator complaint list failed:', error);
    response.status(503).json({ error: 'Complaints are temporarily unavailable.' });
  }
});

router.get('/complaints/:reference/image', requireAdmin, async (request, response) => {
  const reference = normalizeComplaintReference(request.params.reference);
  if (!reference) {
    response.status(404).json({ error: 'The complaint could not be found.' });
    return;
  }
  try {
    const result = await getDatabasePool().query<{ storage_key: string; mime_type: string }>(
      `SELECT a.storage_key, a.mime_type
       FROM attachments a
       JOIN complaints c ON c.id = a.complaint_id
       WHERE c.complaint_number = $1
       ORDER BY a.created_at ASC
       LIMIT 1`,
      [reference],
    );
    const attachment = result.rows[0];
    if (!attachment || !isValidComplaintImageKey(attachment.storage_key) || !['image/jpeg', 'image/png', 'image/webp'].includes(attachment.mime_type)) {
      response.status(404).json({ error: 'No complaint image was found.' });
      return;
    }
    const image = await readFile(path.join(uploadDirectory, attachment.storage_key));
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.type(attachment.mime_type).send(image);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      response.status(404).json({ error: 'The complaint image is no longer available.' });
      return;
    }
    console.error('Administrator complaint image lookup failed:', error);
    response.status(503).json({ error: 'The complaint image is temporarily unavailable.' });
  }
});

router.get('/complaints/:reference', requireAdmin, async (request, response) => {
  const reference = normalizeComplaintReference(request.params.reference);
  if (!reference) {
    response.status(404).json({ error: 'The complaint could not be found.' });
    return;
  }
  try {
    const pool = getDatabasePool();
    const [complaintResult, timelineResult] = await Promise.all([
      pool.query<{
        reference: string;
        title: string;
        category: string;
        location: string;
        description: string;
        submittedAt: Date;
        currentStatus: string;
        departmentId: string | null;
        departmentName: string | null;
        imageName: string | null;
      }>(
        `SELECT c.complaint_number AS reference, c.title, cat.name AS category,
            c.address AS location, c.description, c.created_at AS "submittedAt",
            c.current_status::text AS "currentStatus",
            active_assignment.department_id AS "departmentId",
            d.name AS "departmentName", attachment.original_name AS "imageName"
         FROM complaints c
         JOIN categories cat ON cat.id = c.category_id
         LEFT JOIN LATERAL (
           SELECT a.department_id
           FROM assignments a
           WHERE a.complaint_id = c.id AND a.ended_at IS NULL
           ORDER BY a.assigned_at DESC
           LIMIT 1
         ) active_assignment ON TRUE
         LEFT JOIN departments d ON d.id = active_assignment.department_id
         LEFT JOIN LATERAL (
           SELECT original_name
           FROM attachments
           WHERE complaint_id = c.id
           ORDER BY created_at ASC
           LIMIT 1
         ) attachment ON TRUE
         WHERE c.complaint_number = $1`,
        [reference],
      ),
      pool.query<{
        id: string;
        actorName: string;
        previousStatus: string | null;
        newStatus: string | null;
        note: string;
        createdAt: Date;
      }>(
        `SELECT cu.id, u.full_name AS "actorName",
            cu.previous_status::text AS "previousStatus",
            cu.new_status::text AS "newStatus", cu.note, cu.created_at AS "createdAt"
         FROM complaint_updates cu
         JOIN complaints c ON c.id = cu.complaint_id
         JOIN users u ON u.id = cu.actor_id
         WHERE c.complaint_number = $1
         ORDER BY cu.created_at ASC, cu.id ASC`,
        [reference],
      ),
    ]);
    const complaint = complaintResult.rows[0];
    if (!complaint) {
      response.status(404).json({ error: 'The complaint could not be found.' });
      return;
    }
    response.setHeader('Cache-Control', 'no-store');
    response.json({
      complaint: {
        ...complaint,
        imageUrl: complaint.imageName ? `/api/admin/complaints/${encodeURIComponent(complaint.reference)}/image` : null,
        timeline: timelineResult.rows,
      },
    });
  } catch (error) {
    console.error('Administrator complaint detail failed:', error);
    response.status(503).json({ error: 'Complaint details are temporarily unavailable.' });
  }
});

router.put('/complaints/:reference/assignment', requireAdmin, async (request, response) => {
  const reference = normalizeComplaintReference(request.params.reference);
  if (!reference) {
    response.status(404).json({ error: 'The complaint could not be found.' });
    return;
  }
  const assignment = parseDepartmentAssignmentInput(request.body);
  if (!assignment) {
    response.status(400).json({ error: 'Choose a valid department.' });
    return;
  }

  const client = await getDatabasePool().connect();
  try {
    await client.query('BEGIN');
    const complaintResult = await client.query<{ id: string }>(
      'SELECT id FROM complaints WHERE complaint_number = $1 FOR UPDATE',
      [reference],
    );
    if (!complaintResult.rows[0]) {
      await client.query('ROLLBACK');
      response.status(404).json({ error: 'The complaint could not be found.' });
      return;
    }
    const departmentResult = await client.query<{ id: string }>(
      'SELECT id FROM departments WHERE id = $1 AND is_active = TRUE',
      [assignment.departmentId],
    );
    if (!departmentResult.rows[0]) {
      await client.query('ROLLBACK');
      response.status(400).json({ error: 'Choose an active department.' });
      return;
    }

    const complaintId = complaintResult.rows[0].id;
    const activeAssignment = await client.query<{ department_id: string }>(
      'SELECT department_id FROM assignments WHERE complaint_id = $1 AND ended_at IS NULL FOR UPDATE',
      [complaintId],
    );
    if (!activeAssignment.rows.some(({ department_id }) => department_id === assignment.departmentId)) {
      await client.query(
        'UPDATE assignments SET ended_at = NOW() WHERE complaint_id = $1 AND ended_at IS NULL',
        [complaintId],
      );
      await client.query(
        `INSERT INTO assignments (complaint_id, department_id, staff_id, assigned_by)
         VALUES ($1, $2, NULL, $3)`,
        [complaintId, assignment.departmentId, request.adminUser!.id],
      );
    }
    await client.query('COMMIT');
    response.setHeader('Cache-Control', 'no-store');
    response.json({ assigned: true });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    console.error('Administrator complaint assignment failed:', error);
    response.status(503).json({ error: 'The complaint could not be assigned right now.' });
  } finally {
    client.release();
  }
});

router.put('/complaints/:reference/status', requireAdmin, async (request, response) => {
  const reference = normalizeComplaintReference(request.params.reference);
  if (!reference) {
    response.status(404).json({ error: 'The complaint could not be found.' });
    return;
  }
  const update = parseStatusUpdateInput(request.body);
  if (!update) {
    response.status(400).json({ error: 'Choose a valid status and enter a note of at most 2,000 characters.' });
    return;
  }

  const client = await getDatabasePool().connect();
  try {
    await client.query('BEGIN');
    const complaintResult = await client.query<{ id: string; current_status: string }>(
      'SELECT id, current_status::text AS current_status FROM complaints WHERE complaint_number = $1 FOR UPDATE',
      [reference],
    );
    const complaint = complaintResult.rows[0];
    if (!complaint) {
      await client.query('ROLLBACK');
      response.status(404).json({ error: 'The complaint could not be found.' });
      return;
    }
    if (complaint.current_status === update.status && !update.note) {
      await client.query('ROLLBACK');
      response.status(400).json({ error: 'Add a note or choose a different status.' });
      return;
    }

    if (complaint.current_status !== update.status) {
      await client.query(
        'UPDATE complaints SET current_status = $1, updated_at = NOW() WHERE id = $2',
        [update.status, complaint.id],
      );
    }
    await client.query(
      `INSERT INTO complaint_updates (complaint_id, actor_id, previous_status, new_status, note)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        complaint.id,
        request.adminUser!.id,
        complaint.current_status === update.status ? null : complaint.current_status,
        complaint.current_status === update.status ? null : update.status,
        update.note,
      ],
    );
    await client.query('COMMIT');
    response.setHeader('Cache-Control', 'no-store');
    response.json({ status: update.status });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    console.error('Administrator complaint status update failed:', error);
    response.status(503).json({ error: 'The complaint status could not be updated right now.' });
  } finally {
    client.release();
  }
});

router.get('/summary', requireAdmin, async (_request, response) => {
  try {
    const [totalsResult, statusResult, categoryResult] = await Promise.all([
      getDatabasePool().query<{
        total: string;
        submitted: string;
        in_progress: string;
        resolved: string;
      }>(
        `SELECT COUNT(*)::text AS total,
            COUNT(*) FILTER (WHERE current_status = 'submitted')::text AS submitted,
            COUNT(*) FILTER (WHERE current_status IN ('assigned', 'in_progress'))::text AS in_progress,
            COUNT(*) FILTER (WHERE current_status = 'resolved')::text AS resolved
         FROM complaints`,
      ),
      getDatabasePool().query<{ status: string; count: string }>(
        `SELECT current_status::text AS status, COUNT(*)::text AS count
         FROM complaints
         GROUP BY current_status
         ORDER BY current_status::text`,
      ),
      getDatabasePool().query<{ category: string; count: string }>(
        `SELECT cat.name AS category, COUNT(c.id)::text AS count
         FROM categories cat
         LEFT JOIN complaints c ON c.category_id = cat.id
         GROUP BY cat.id, cat.name
         ORDER BY cat.name`,
      ),
    ]);

    response.setHeader('Cache-Control', 'no-store');
    response.json({
      totals: {
        total: Number(totalsResult.rows[0].total),
        submitted: Number(totalsResult.rows[0].submitted),
        inProgress: Number(totalsResult.rows[0].in_progress),
        resolved: Number(totalsResult.rows[0].resolved),
      },
      statuses: statusResult.rows.map(({ status, count }) => ({ status, count: Number(count) })),
      categories: categoryResult.rows.map(({ category, count }) => ({ category, count: Number(count) })),
    });
  } catch (error) {
    console.error('Administrator summary request failed:', error);
    response.status(503).json({ error: 'The dashboard is temporarily unavailable.' });
  }
});

export default router;
