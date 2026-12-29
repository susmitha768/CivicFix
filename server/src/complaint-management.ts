export const manageableComplaintStatuses = [
  'submitted',
  'in_progress',
  'resolved',
  'rejected',
] as const;

export type ManageableComplaintStatus = (typeof manageableComplaintStatuses)[number];

export interface StatusUpdateInput {
  status: ManageableComplaintStatus;
  note: string;
}

export function normalizeComplaintReference(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const reference = value.trim().toUpperCase();
  return /^CF-\d{4}-[A-F0-9]{8}$/.test(reference) ? reference : null;
}

export function isManageableComplaintStatus(value: unknown): value is ManageableComplaintStatus {
  return typeof value === 'string' && manageableComplaintStatuses.includes(value as ManageableComplaintStatus);
}

export function parseStatusUpdateInput(value: unknown): StatusUpdateInput | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  if (!isManageableComplaintStatus(body.status)) return null;

  const note = body.note === undefined ? '' : typeof body.note === 'string' ? body.note.trim() : null;
  if (note === null || note.length > 2_000) return null;
  return { status: body.status, note };
}

export function parseDepartmentAssignmentInput(value: unknown): { departmentId: string } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const departmentId = (value as Record<string, unknown>).departmentId;
  if (typeof departmentId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(departmentId)) {
    return null;
  }
  return { departmentId };
}

export function isValidComplaintImageKey(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:jpg|png|webp)$/i.test(value);
}