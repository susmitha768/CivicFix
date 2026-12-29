import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTrackingProgress } from './tracking.js';

const submittedAt = '2026-03-10T09:00:00.000Z';
const updatedAt = '2026-03-12T10:00:00.000Z';

test('new complaints show Submitted as the active timeline step', () => {
  const progress = buildTrackingProgress('submitted', submittedAt, submittedAt, []);

  assert.equal(progress.currentStatus, 'Submitted');
  assert.deepEqual(progress.milestones.map(({ reached, current }) => [reached, current]), [
    [true, true], [false, false], [false, false], [false, false],
  ]);
  assert.equal(progress.milestones[0].reachedAt, submittedAt);
});

test('in-progress complaints retain review history and show the active step', () => {
  const progress = buildTrackingProgress('in_progress', submittedAt, updatedAt, [
    { status: 'pending', createdAt: updatedAt },
    { status: 'in_progress', createdAt: updatedAt },
  ]);

  assert.equal(progress.currentStatus, 'In Progress');
  assert.deepEqual(progress.milestones.map(({ reached, current }) => [reached, current]), [
    [true, false], [true, false], [true, true], [false, false],
  ]);
  assert.equal(progress.milestones[1].reachedAt, updatedAt);
});

test('resolved complaints show every milestone as reached', () => {
  const progress = buildTrackingProgress('resolved', submittedAt, updatedAt, []);

  assert.equal(progress.currentStatus, 'Resolved');
  assert.ok(progress.milestones.every(({ reached }) => reached));
  assert.equal(progress.milestones[3].current, true);
});

test('rejected complaints retain their exact status and stop at review', () => {
  const progress = buildTrackingProgress('rejected', submittedAt, updatedAt, []);

  assert.equal(progress.currentStatus, 'Rejected');
  assert.deepEqual(progress.milestones.map(({ reached }) => reached), [true, true, false, false]);
});
