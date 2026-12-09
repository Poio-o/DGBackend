import { AppError } from '../../utils/errors';
import { SyncPrismaRepository } from './sync.repository';
import type {
  SyncRepositoryPort,
  WalkSyncRequestDto,
  WalkSyncResponseDto,
} from './sync.types';

export function applyExpAndLevelUp(
  level: number,
  currentExp: number,
  expGained: number
): { level: number; currentExp: number } {
  let nextLevel = Math.max(1, Math.floor(level));
  let totalExp = Math.max(0, Math.floor(currentExp)) + Math.max(0, Math.floor(expGained));

  while (totalExp >= nextLevel * 100) {
    totalExp -= nextLevel * 100;
    nextLevel += 1;
  }

  return { level: nextLevel, currentExp: totalExp };
}

function assertNonNegativeInt(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value < 0) {
    throw new AppError(`${fieldName} debe ser un entero mayor o igual a 0`, 400);
  }
  return value;
}

export class SyncService {
  private readonly repository: SyncRepositoryPort;

  constructor(repository: SyncRepositoryPort = new SyncPrismaRepository()) {
    this.repository = repository;
  }

  public async syncWalker(
    userId: string,
    rawPayload: Partial<WalkSyncRequestDto>
  ): Promise<WalkSyncResponseDto> {
    const sessionId =
      typeof rawPayload?.sessionId === 'string' ? rawPayload.sessionId.trim() : '';

    if (!sessionId) {
      throw new AppError('sessionId es obligatorio', 400);
    }
    if (sessionId.length > 50) {
      throw new AppError('sessionId no puede superar los 50 caracteres', 400);
    }

    const stepsCount = assertNonNegativeInt(rawPayload.stepsCount, 'stepsCount');
    const startTime = assertNonNegativeInt(rawPayload.startTime, 'startTime');
    const endTime = assertNonNegativeInt(rawPayload.endTime, 'endTime');
    if (endTime < startTime) {
      throw new AppError('endTime no puede ser menor que startTime', 400);
    }

    const expGained = assertNonNegativeInt(rawPayload.expGained, 'expGained');
    const friendshipGained = assertNonNegativeInt(
      rawPayload.friendshipGained,
      'friendshipGained'
    );

    return this.repository.syncWalkSession(userId, {
      sessionId,
      stepsCount,
      startTime,
      endTime,
      expGained,
      friendshipGained,
    });
  }
}

export const defaultSyncService = new SyncService();
