import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AppError } from '../../utils/errors';
import { SyncService, applyExpAndLevelUp } from './sync.service';
import type {
  SyncRepositoryPort,
  SyncedDigimonSummary,
  WalkSyncRequestDto,
  WalkSyncResponseDto,
} from './sync.types';

class InMemorySyncRepository implements SyncRepositoryPort {
  private readonly logs = new Map<string, { userId: string; payload: WalkSyncRequestDto }>();
  private readonly activeDigimon = new Map<string, SyncedDigimonSummary>();

  constructor(initialDigimons: Record<string, SyncedDigimonSummary>) {
    for (const [userId, digi] of Object.entries(initialDigimons)) {
      this.activeDigimon.set(userId, { ...digi });
    }
  }

  public getLogCount(): number {
    return this.logs.size;
  }

  public async syncWalkSession(
    userId: string,
    payload: WalkSyncRequestDto
  ): Promise<WalkSyncResponseDto> {
    const existing = this.logs.get(payload.sessionId);
    const digi = this.activeDigimon.get(userId) ?? null;

    if (existing) {
      if (existing.userId !== userId) {
        throw new AppError('El sessionId ya pertenece a otro usuario', 409);
      }

      return {
        success: true,
        message: 'Walk session already synchronized',
        syncedSessionId: payload.sessionId,
        updatedDigimon: digi ? { ...digi } : null,
      };
    }

    this.logs.set(payload.sessionId, { userId, payload });

    if (digi) {
      const next = applyExpAndLevelUp(digi.level, digi.currentExp, payload.expGained);
      digi.level = next.level;
      digi.currentExp = next.currentExp;
      digi.friendship = Math.min(100, digi.friendship + payload.friendshipGained);
    }

    return {
      success: true,
      message: 'Walk session synchronized successfully',
      syncedSessionId: payload.sessionId,
      updatedDigimon: digi ? { ...digi } : null,
    };
  }
}

describe('SyncService - Sincronización Offline-First Walker [SUB-18-3]', () => {
  it('sincroniza una sesión nueva, suma EXP/amistad y aplica subida de nivel', async () => {
    const repo = new InMemorySyncRepository({
      user_1: { id: 'digi_1', level: 2, currentExp: 150, friendship: 60 },
    });
    const service = new SyncService(repo);

    const res = await service.syncWalker('user_1', {
      sessionId: 'sess_abc_001',
      stepsCount: 1250,
      startTime: 1718000000000,
      endTime: 1718003600000,
      expGained: 125,
      friendshipGained: 15,
    });

    assert.equal(res.success, true);
    assert.equal(res.message, 'Walk session synchronized successfully');
    assert.equal(res.syncedSessionId, 'sess_abc_001');
    assert.deepEqual(res.updatedDigimon, {
      id: 'digi_1',
      level: 3,
      currentExp: 75,
      friendship: 75,
    });
    assert.equal(repo.getLogCount(), 1);
  });

  it('garantiza idempotencia: reenviar el mismo sessionId devuelve 200 sin duplicar EXP ni amistad', async () => {
    const repo = new InMemorySyncRepository({
      user_1: { id: 'digi_1', level: 5, currentExp: 200, friendship: 50 },
    });
    const service = new SyncService(repo);

    const payload: WalkSyncRequestDto = {
      sessionId: 'sess_dup_001',
      stepsCount: 1000,
      startTime: 1718000000000,
      endTime: 1718003600000,
      expGained: 140,
      friendshipGained: 15,
    };

    const first = await service.syncWalker('user_1', payload);
    const second = await service.syncWalker('user_1', payload);

    assert.equal(first.message, 'Walk session synchronized successfully');
    assert.equal(second.success, true);
    assert.equal(second.message, 'Walk session already synchronized');
    assert.deepEqual(second.updatedDigimon, first.updatedDigimon);
    assert.equal(repo.getLogCount(), 1);
  });

  it('acota la amistad al máximo de 100', async () => {
    const repo = new InMemorySyncRepository({
      user_1: { id: 'digi_1', level: 1, currentExp: 10, friendship: 95 },
    });
    const service = new SyncService(repo);

    const res = await service.syncWalker('user_1', {
      sessionId: 'sess_cap_001',
      stepsCount: 500,
      startTime: 1718000000000,
      endTime: 1718001000000,
      expGained: 20,
      friendshipGained: 25,
    });

    assert.equal(res.updatedDigimon?.friendship, 100);
  });

  it('rechaza payloads inválidos con HTTP 400', async () => {
    const repo = new InMemorySyncRepository({});
    const service = new SyncService(repo);

    await assert.rejects(
      () =>
        service.syncWalker('user_1', {
          sessionId: '',
          stepsCount: 100,
          startTime: 100,
          endTime: 200,
          expGained: 10,
          friendshipGained: 5,
        }),
      (err: unknown) => err instanceof AppError && err.statusCode === 400
    );

    await assert.rejects(
      () =>
        service.syncWalker('user_1', {
          sessionId: 'sess_bad_time',
          stepsCount: 100,
          startTime: 500,
          endTime: 200,
          expGained: 10,
          friendshipGained: 5,
        }),
      (err: unknown) => err instanceof AppError && err.statusCode === 400
    );
  });
});
