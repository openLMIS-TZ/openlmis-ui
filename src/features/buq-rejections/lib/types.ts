export type RejectionStage = 'AUTHORIZED' | 'IN_APPROVAL' | 'APPROVED';

export type CorrectiveAction = 'PENDING_CORRECTION' | 'RESUBMITTED' | 'RESOLVED' | 'REJECTED_AGAIN';

/** One rejection of a BUQ. Dates and day counts are set only where the correction reached that step. */
export type BuqRejectionItem = {
  rejectionId: string;
  bottomUpQuantificationId: string;
  rejectionNumber: number;
  rejectionCount: number;
  rejectedDate: string;
  rejectedByName: string | null;
  rejectedByUsername: string | null;
  rejectedFromStatus: RejectionStage | null;
  supervisoryNodeName: string | null;
  facilityCode: string | null;
  facilityName: string | null;
  regionName: string | null;
  districtName: string | null;
  processingPeriodName: string | null;
  currentStatus: string | null;
  reasons: readonly { id: string; name: string | null }[];
  generalComments: string | null;
  correctiveActionStatus: CorrectiveAction;
  resubmittedDate: string | null;
  resolvedDate: string | null;
  nextRejectedDate: string | null;
  daysPending: number | null;
  daysToCorrect: number | null;
};

export type BuqRejectionSummary = {
  totalRejections: number;
  overdueDays: number;
  pendingOverdue: number;
  byCorrectiveActionStatus: Partial<Record<CorrectiveAction, number>>;
};
