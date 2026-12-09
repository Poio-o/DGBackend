export interface WalkSyncRequestDto {
  sessionId: string;
  stepsCount: number;
  startTime: number;
  endTime: number;
  expGained: number;
  friendshipGained: number;
}

export interface SyncedDigimonSummary {
  id: string;
  level: number;
  currentExp: number;
  friendship: number;
}

export interface WalkSyncResponseDto {
  success: boolean;
  message: string;
  syncedSessionId: string;
  updatedDigimon: SyncedDigimonSummary | null;
}

export interface SyncRepositoryPort {
  syncWalkSession(
    userId: string,
    payload: WalkSyncRequestDto
  ): Promise<WalkSyncResponseDto>;
}
