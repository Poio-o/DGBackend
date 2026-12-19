export interface WalkDigimonRewardDto {
  digimonId: string;
  expGained: number;
  friendshipGained: number;
}

export interface WalkDropRewardDto {
  itemId: string;
  quantity: number;
}

export interface WalkSyncRequestDto {
  sessionId: string;
  stepsCount: number;
  startTime: number;
  endTime: number;
  expGained: number;
  friendshipGained: number;
  digimonRewards?: WalkDigimonRewardDto[];
  drops?: WalkDropRewardDto[];
}

export interface SyncedDigimonSummary {
  id: string;
  level: number;
  currentExp: number;
  friendship: number;
}

export interface SyncedDropSummary {
  itemId: string;
  addedQuantity: number;
  newQuantity: number;
}

export interface WalkSyncResponseDto {
  success: boolean;
  message: string;
  syncedSessionId: string;
  updatedDigimon: SyncedDigimonSummary | null;
  updatedDigimons?: SyncedDigimonSummary[];
  syncedDrops?: SyncedDropSummary[];
}

export interface SyncRepositoryPort {
  syncWalkSession(
    userId: string,
    payload: WalkSyncRequestDto
  ): Promise<WalkSyncResponseDto>;
}