import { AppError } from '../../utils/errors';
import { SyncPrismaRepository } from './sync.repository';
import type {
  SyncRepositoryPort,
  WalkDigimonRewardDto,
  WalkDropRewardDto,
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

function parseDigimonRewards(raw: unknown): WalkDigimonRewardDto[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) {
    throw new AppError('digimonRewards debe ser una lista', 400);
  }

  return raw.map((entry, idx) => {
    const item = entry as Partial<WalkDigimonRewardDto> | null;
    const digimonId = typeof item?.digimonId === 'string' ? item.digimonId.trim() : '';
    if (!digimonId) {
      throw new AppError(`digimonRewards[${idx}].digimonId es obligatorio`, 400);
    }
    return {
      digimonId,
      expGained: assertNonNegativeInt(item?.expGained, `digimonRewards[${idx}].expGained`),
      friendshipGained: assertNonNegativeInt(
        item?.friendshipGained,
        `digimonRewards[${idx}].friendshipGained`
      ),
    };
  });
}

function parseDrops(raw: unknown): WalkDropRewardDto[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) {
    throw new AppError('drops debe ser una lista', 400);
  }

  return raw.map((entry, idx) => {
    const item = entry as Partial<WalkDropRewardDto> | null;
    const itemId = typeof item?.itemId === 'string' ? item.itemId.trim() : '';
    if (!itemId) {
      throw new AppError(`drops[${idx}].itemId es obligatorio`, 400);
    }
    const quantity = assertNonNegativeInt(item?.quantity, `drops[${idx}].quantity`);
    if (quantity <= 0) {
      throw new AppError(`drops[${idx}].quantity debe ser mayor que 0`, 400);
    }
    return { itemId, quantity };
  });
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
    const digimonRewards = parseDigimonRewards(rawPayload.digimonRewards);
    const drops = parseDrops(rawPayload.drops);

    return this.repository.syncWalkSession(userId, {
      sessionId,
      stepsCount,
      startTime,
      endTime,
      expGained,
      friendshipGained,
      digimonRewards,
      drops,
    });
  }
}

export const defaultSyncService = new SyncService();