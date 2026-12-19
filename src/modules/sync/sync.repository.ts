import { prisma } from '../../config/db';
import { AppError } from '../../utils/errors';
import { applyExpAndLevelUp } from './sync.service';
import type {
  SyncRepositoryPort,
  SyncedDigimonSummary,
  SyncedDropSummary,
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

        const walkingDigimons = await tx.userDigimon.findMany({
          where: { userId, isWalking: true },
          select: {
            digimonId: true,
            level: true,
            currentExp: true,
            friendship: true,
          },
        });

        const summaries: SyncedDigimonSummary[] = walkingDigimons.map((d) => ({
          id: d.digimonId,
          level: d.level,
          currentExp: d.currentExp,
          friendship: d.friendship,
        }));

        return {
          success: true,
          message: 'Walk session already synchronized',
          syncedSessionId: existingLog.sessionId,
          updatedDigimon: summaries[0] ?? null,
          updatedDigimons: summaries,
          syncedDrops: [],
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

      const updatedDigimons: SyncedDigimonSummary[] = [];

      if (payload.digimonRewards && payload.digimonRewards.length > 0) {
        for (const reward of payload.digimonRewards) {
          const target = await tx.userDigimon.findFirst({
            where: { digimonId: reward.digimonId, userId },
            select: {
              digimonId: true,
              level: true,
              currentExp: true,
              friendship: true,
            },
          });
          if (!target) continue;

          const { level, currentExp } = applyExpAndLevelUp(
            target.level,
            target.currentExp,
            reward.expGained
          );
          const friendship = Math.min(100, target.friendship + reward.friendshipGained);

          const saved = await tx.userDigimon.update({
            where: { digimonId: target.digimonId },
            data: { level, currentExp, friendship },
            select: {
              digimonId: true,
              level: true,
              currentExp: true,
              friendship: true,
            },
          });

          updatedDigimons.push({
            id: saved.digimonId,
            level: saved.level,
            currentExp: saved.currentExp,
            friendship: saved.friendship,
          });
        }
      } else {
        const activeDigimon = await tx.userDigimon.findFirst({
          where: { userId, isWalking: true },
          select: {
            digimonId: true,
            level: true,
            currentExp: true,
            friendship: true,
          },
        });

        if (activeDigimon) {
          const { level, currentExp } = applyExpAndLevelUp(
            activeDigimon.level,
            activeDigimon.currentExp,
            payload.expGained
          );
          const friendship = Math.min(100, activeDigimon.friendship + payload.friendshipGained);

          const saved = await tx.userDigimon.update({
            where: { digimonId: activeDigimon.digimonId },
            data: { level, currentExp, friendship },
            select: {
              digimonId: true,
              level: true,
              currentExp: true,
              friendship: true,
            },
          });

          updatedDigimons.push({
            id: saved.digimonId,
            level: saved.level,
            currentExp: saved.currentExp,
            friendship: saved.friendship,
          });
        }
      }

      const syncedDrops: SyncedDropSummary[] = [];
      if (payload.drops && payload.drops.length > 0) {
        const mergedDrops = new Map<string, number>();
        for (const drop of payload.drops) {
          mergedDrops.set(drop.itemId, (mergedDrops.get(drop.itemId) ?? 0) + drop.quantity);
        }

        const catalogItems = await tx.item.findMany({
          where: { itemId: { in: Array.from(mergedDrops.keys()) } },
          select: { itemId: true, maxStack: true },
        });
        const catalogMap = new Map(catalogItems.map((i) => [i.itemId, i.maxStack]));

        for (const [itemId, addedQuantity] of mergedDrops.entries()) {
          const maxStack = catalogMap.get(itemId);
          if (maxStack === undefined) continue;

          const existingInv = await tx.userInventory.findUnique({
            where: { userId_itemId: { userId, itemId } },
            select: { id: true, quantity: true },
          });

          const nextQuantity = Math.min(maxStack, (existingInv?.quantity ?? 0) + addedQuantity);

          if (existingInv) {
            await tx.userInventory.update({
              where: { id: existingInv.id },
              data: { quantity: nextQuantity },
            });
          } else {
            await tx.userInventory.create({
              data: { userId, itemId, quantity: nextQuantity },
            });
          }

          syncedDrops.push({
            itemId,
            addedQuantity,
            newQuantity: nextQuantity,
          });
        }
      }

      return {
        success: true,
        message: 'Walk session synchronized successfully',
        syncedSessionId: payload.sessionId,
        updatedDigimon: updatedDigimons[0] ?? null,
        updatedDigimons,
        syncedDrops,
      };
    });
  }
}