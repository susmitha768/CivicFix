export type TrackingStage = 'submitted' | 'under_review' | 'in_progress' | 'resolved';

export interface TrackingUpdate {
  status: string | null;
  createdAt: Date | string;
}

export interface TrackingMilestone {
  stage: TrackingStage;
  label: string;
  reached: boolean;
  current: boolean;
  reachedAt: string | null;
}

export interface TrackingProgress {
  currentStatus: string;
  milestones: TrackingMilestone[];
}

const stages: Array<{ stage: TrackingStage; label: string }> = [
  { stage: 'submitted', label: 'Submitted' },
  { stage: 'under_review', label: 'Under Review' },
  { stage: 'in_progress', label: 'In Progress' },
  { stage: 'resolved', label: 'Resolved' },
];

function stageIndex(status: string): number {
  switch (status.toLowerCase()) {
    case 'submitted': return 0;
    case 'pending': return 1;
    case 'assigned':
    case 'in_progress': return 2;
    case 'resolved': return 3;
    // Rejected reports stop at the review step; the exact status remains visible.
    case 'rejected': return 1;
    default: return 0;
  }
}

function stageForStatus(status: string): TrackingStage | undefined {
  switch (status.toLowerCase()) {
    case 'submitted': return 'submitted';
    case 'pending': return 'under_review';
    case 'assigned':
    case 'in_progress': return 'in_progress';
    case 'resolved': return 'resolved';
    default: return undefined;
  }
}

export function buildTrackingProgress(
  currentStatus: string,
  submittedAt: Date | string,
  updatedAt: Date | string,
  updates: TrackingUpdate[],
): TrackingProgress {
  const activeStage = stageIndex(currentStatus);
  const reachedDates = new Map<TrackingStage, string>();
  reachedDates.set('submitted', new Date(submittedAt).toISOString());

  for (const update of updates) {
    if (!update.status) continue;
    const stage = stageForStatus(update.status);
    if (stage && !reachedDates.has(stage)) {
      reachedDates.set(stage, new Date(update.createdAt).toISOString());
    }
  }

  const activeDateStage = stages[activeStage]?.stage;
  if (activeDateStage && !reachedDates.has(activeDateStage) && activeStage > 0) {
    reachedDates.set(activeDateStage, new Date(updatedAt).toISOString());
  }

  return {
    currentStatus: currentStatus.toLowerCase() === 'pending'
      ? 'Under Review'
      : currentStatus.toLowerCase() === 'in_progress' || currentStatus.toLowerCase() === 'assigned'
        ? 'In Progress'
        : currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1).replaceAll('_', ' '),
    milestones: stages.map(({ stage, label }, index) => ({
      stage,
      label,
      reached: index <= activeStage,
      current: index === activeStage,
      reachedAt: reachedDates.get(stage) ?? null,
    })),
  };
}
