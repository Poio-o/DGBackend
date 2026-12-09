import { prisma } from '../../config/db';
import { AppError } from '../../utils/errors';
import { applyExpAndLevelUp } from './sync.service';
import type {
  SyncRepositoryPort,
  SyncedDigimonSummary,
  WalkSyncRequestDto,
  WalkSyncResponseDto,
} from './sync.types';

export class SyncPrismaRepository implements SyncRepositoryPort {
  public async syncWalkSession(
    userId: string,
    payload: WalkSyncRequestDto
  ): Promise<WalkSyncResponseDto> {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;

      const existingLog = await tx.walkLog.findUnique({
        where: { sessionId: payload.sessionId },
        select: { sessionId: true, userId: true },
      });

      if (existingLog) {
        if (existingLog.userId !== userId) {
          throw new AppError('El sessionId ya pertenece a otro usuario', 409);
        }

        const activeDigimon = await tx.userDigimon.findFirst({
          where: { userId, isWalking: true },
          select: {
            digimonId: true,
            level: true,
            currentExp: true,
            friendship: true,
          },
        });

        return {
          success: true,
          message: 'Walk session already synchronized',
          syncedSessionId: existingLog.sessionId,
          updatedDigimon: activeDigimon
            ? {
                id: activeDigimon.digimonId,
                level: activeDigimon.level,
                currentExp: activeDigimon.currentExp,
                friendship: activeDigimon.friendship,
              }
            : null,
        };
      }

      await tx.walkLog.create({
        data: {
          sessionId: payload.sessionId,
          userId,
          stepsCount: payload.stepsCount,
          startTime: BigInt(payload.startTime),
          endTime: BigInt(payload.endTime),
          expGained: payload.expGained,
          friendshipGained: payload.friendshipGained,
        },
      });

      const activeDigimon = await tx.userDigimon.findFirst({
        where: { userId, isWalking: true },
        select: {
          digimonId: true,
          level: true,
          currentExp: true,
          friendship: true,
        },
      });

      let updatedDigimon: SyncedDigimonSummary | null = null;

      if (activeDigimon) {
        const { level, currentExp } = applyExpAndLevelUp(
          activeDigimon.level,
          activeDigimon.currentExp,
          payload.expGained
        );
        const friendship = Math.min(100, activeDigimon.friendship + payload.friendshipGained);

        const saved = await tx.userDigimon.update({
          where: { digimonId: activeDigimon.digimonId },
          data: {
            level,
            currentExp,
            friendship,
          },
          select: {
            digimonId: true,
            level: true,
            currentExp: true,
            friendship: true,
          },
        });

        updatedDigimon = {
          id: saved.digimonId,
          level: saved.level,
          currentExp: saved.currentExp,
          friendship: saved.friendship,
        };
      }

      return {
        success: true,
        message: 'Walk session synchronized successfully',
        syncedSessionId: payload.sessionId,
        updatedDigimon,
      };
    });
  }
}
