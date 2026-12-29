import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isManageableComplaintStatus,
  isValidComplaintImageKey,
  normalizeComplaintReference,
  parseDepartmentAssignmentInput,
  parseStatusUpdateInput,
} from './complaint-management.js';

const departmentId = '93b1a534-5a77-4cc7-9245-c63a1e04de99';

test('complaint references are normalized and strictly validated', () => {
  assert.equal(normalizeComplaintReference(' cf-2026-a1b2c3d4 '), 'CF-2026-A1B2C3D4');
  assert.equal(normalizeComplaintReference('CF-2026-AB12CD34'), 'CF-2026-AB12CD34');
  assert.equal(normalizeComplaintReference('../../uploads'), null);
  assert.equal(normalizeComplaintReference('CF-26-AB12CD34'), null);
  assert.equal(normalizeComplaintReference(undefined), null);
});

test('only the complaint-management statuses are accepted', () => {
  assert.equal(isManageableComplaintStatus('submitted'), true);
  assert.equal(isManageableComplaintStatus('in_progress'), true);
  assert.equal(isManageableComplaintStatus('resolved'), true);
  assert.equal(isManageableComplaintStatus('rejected'), true);
  assert.equal(isManageableComplaintStatus('assigned'), false);
  assert.equal(isManageableComplaintStatus('pending'), false);
  assert.equal(isManageableComplaintStatus('invalid'), false);
});

test('status updates trim optional notes and enforce the note size', () => {
  assert.deepEqual(parseStatusUpdateInput({ status: 'resolved', note: '  Fixed safely.  ' }), {
    status: 'resolved',
    note: 'Fixed safely.',
  });
  assert.deepEqual(parseStatusUpdateInput({ status: 'submitted' }), { status: 'submitted', note: '' });
  assert.equal(parseStatusUpdateInput({ status: 'resolved', note: 'x'.repeat(2_001) }), null);
  assert.equal(parseStatusUpdateInput({ status: 'resolved', note: 123 }), null);
  assert.equal(parseStatusUpdateInput({ status: 'assigned', note: 'not allowed' }), null);
  assert.equal(parseStatusUpdateInput([]), null);
});

test('assignment validation requires a UUID department identifier', () => {
  assert.deepEqual(parseDepartmentAssignmentInput({ departmentId }), { departmentId });
  assert.equal(parseDepartmentAssignmentInput({ departmentId: 'not-a-uuid' }), null);
  assert.equal(parseDepartmentAssignmentInput({ departmentId: '../uploads' }), null);
  assert.equal(parseDepartmentAssignmentInput(null), null);
});

test('complaint attachment keys cannot escape the uploads directory', () => {
  assert.equal(isValidComplaintImageKey(`${departmentId}.jpg`), true);
  assert.equal(isValidComplaintImageKey(`${departmentId}.webp`), true);
  assert.equal(isValidComplaintImageKey('../../secrets.png'), false);
  assert.equal(isValidComplaintImageKey(`${departmentId}.svg`), false);
});