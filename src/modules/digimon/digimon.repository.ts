import { prisma } from '../../config/db';
import type { Prisma } from '@prisma/client';
import { AppError } from '../../utils/errors';
import type { FarmMapId } from './digimon.types';
import { MAX_WALKING_DIGIMONS } from './digimon.types';

export type UserDigimonWithSpecies = Prisma.UserDigimonGetPayload<{
  include: { species: true };
}>;

export class DigimonRepository {
  public static async findManyByUserId(
    userId: string
  ): Promise<UserDigimonWithSpecies[]> {
    return prisma.userDigimon.findMany({
      where: { userId },
      include: { species: true },
    });
  }

  public static async countWalkingByUserId(userId: string): Promise<number> {
    return prisma.userDigimon.count({
      where: { userId, isWalking: true },
    });
  }
  
  public static async findById(digimonId: string) {
    return prisma.userDigimon.findUnique({
      where: { digimonId },
      include: { species: true },
    });
  }

  public static async updateDigimon(
    userId: string,
    digimonId: string,
    data: {
      nickname?: string | null;
      isWalking?: boolean;
      isFarmWalking?: boolean;
      farmMap?: FarmMapId;
    }
  ) {
    if (data.isWalking !== undefined || data.isFarmWalking !== undefined) {
      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;

        const currentDigimon = await tx.userDigimon.findUnique({
          where: { digimonId },
          select: { userId: true, isWalking: true },
        });
        if (!currentDigimon || currentDigimon.userId !== userId) {
          throw new AppError('Digimon no encontrado', 404);
        }

        if (data.isWalking) {
          const walkingCount = await tx.userDigimon.count({
            where: {
              userId,
              isWalking: true,
              digimonId: { not: digimonId },
            },
          });
          if (walkingCount >= MAX_WALKING_DIGIMONS) {
            throw new AppError(
              `No puedes asignar más de ${MAX_WALKING_DIGIMONS} Digimons al móvil`,
              409
            );
          }
        }

        if (
          data.isFarmWalking === true &&
          (data.isWalking ?? currentDigimon.isWalking)
        ) {
          throw new AppError(
            'Un Digimon asignado al móvil no puede caminar por la granja',
            409
          );
        }

        return tx.userDigimon.update({
          where: { digimonId },
          data: {
            ...data,
            ...(data.isWalking ? { isFarmWalking: false } : {}),
          },
        });
      });
    }

    return prisma.userDigimon.update({
      where: { digimonId },
      data,
    });
  }

  public static async setWalkingRoster(userId: string, digimonIds: string[]) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;

      const ownedDigimons = await tx.userDigimon.findMany({
        where: { userId, digimonId: { in: digimonIds } },
        select: { digimonId: true },
      });
      if (ownedDigimons.length !== digimonIds.length) {
        throw new AppError('Uno o más Digimons no pertenecen a tu cuenta', 404);
      }

      await tx.userDigimon.updateMany({
        where: { userId },
        data: { isWalking: false },
      });
      if (digimonIds.length > 0) {
        await tx.userDigimon.updateMany({
          where: { userId, digimonId: { in: digimonIds } },
          data: { isWalking: true, isFarmWalking: false },
        });
      }

      return tx.userDigimon.findMany({
        where: { userId },
        include: { species: true },
      });
    });
  }

  public static async updateNickname(
    digimonId: string,
    nickname: string | null
  ) {
    return prisma.userDigimon.update({
      where: { digimonId },
      data: { nickname },
    });
  }
}
