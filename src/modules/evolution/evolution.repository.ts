import { prisma } from '../../config/db';
import type { Prisma } from '@prisma/client';
import { AppError } from '../../utils/errors';
import type { UserDigimonWithSpecies } from '../digimon/digimon.repository';
import type { EvolutionSpeciesInfo } from './evolution.types';

export type DigimonWithEvolutionContext = Prisma.UserDigimonGetPayload<{
  include: {
    species: {
      include: {
        evolutionsFrom: {
          include: {
            toSpecies: true;
          };
        };
        evolutionsTo: {
          include: {
            fromSpecies: true;
          };
        };
      };
    };
  };
}>;

export class EvolutionRepository {
  public static async findDigimonWithEvolutions(
    digimonId: string
  ): Promise<DigimonWithEvolutionContext | null> {
    return prisma.userDigimon.findUnique({
      where: { digimonId },
      include: {
        species: {
          include: {
            evolutionsFrom: {
              include: { toSpecies: true },
            },
            evolutionsTo: {
              include: { fromSpecies: true },
            },
          },
        },
      },
    });
  }

  public static async getUserInventoryQuantities(
    userId: string,
    itemIds: string[]
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (itemIds.length === 0) return map;

    const rows = await prisma.userInventory.findMany({
      where: { userId, itemId: { in: itemIds } },
      select: { itemId: true, quantity: true },
    });

    for (const row of rows) {
      map.set(row.itemId, row.quantity);
    }
    return map;
  }

  public static async getUnlockedSpeciesSet(
    userId: string,
    speciesIds: string[]
  ): Promise<Set<string>> {
    if (speciesIds.length === 0) return new Set();

    const rows = await prisma.userEncyclopedia.findMany({
      where: {
        userId,
        speciesId: { in: speciesIds },
        isUnlocked: true,
      },
      select: { speciesId: true },
    });

    return new Set(rows.map((r) => r.speciesId));
  }

  public static async executeEvolutionTransaction(params: {
    userId: string;
    digimonId: string;
    currentNickname: string | null;
    currentSpeciesName: string;
    nextSpecies: EvolutionSpeciesInfo;
    requiredItemId: string | null;
  }): Promise<UserDigimonWithSpecies> {
    const {
      userId,
      digimonId,
      currentNickname,
      currentSpeciesName,
      nextSpecies,
      requiredItemId,
    } = params;

    const nextNickname =
      currentNickname === currentSpeciesName ? nextSpecies.name : currentNickname;

    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;

      const currentDigimon = await tx.userDigimon.findUnique({
        where: { digimonId },
        select: { userId: true, isWalking: true },
      });
      if (!currentDigimon || currentDigimon.userId !== userId) {
        throw new AppError('Digimon no encontrado', 404);
      }
      if (currentDigimon.isWalking) {
        throw new AppError('Este Digimon está asignado al móvil', 409);
      }

      if (requiredItemId) {
        const invRow = await tx.userInventory.findUnique({
          where: {
            userId_itemId: { userId, itemId: requiredItemId },
          },
        });

        if (!invRow || invRow.quantity < 1) {
          throw new Error(`Inventario insuficiente para el ítem ${requiredItemId}`);
        }

        if (invRow.quantity === 1) {
          await tx.userInventory.delete({ where: { id: invRow.id } });
        } else {
          await tx.userInventory.update({
            where: { id: invRow.id },
            data: { quantity: { decrement: 1 } },
          });
        }
      }

      const updatedDigimon = await tx.userDigimon.update({
        where: { digimonId },
        data: {
          speciesId: nextSpecies.speciesId,
          nickname: nextNickname,
          level: 1,
          currentExp: 0,
          baseHp: nextSpecies.baseHp,
          baseSp: nextSpecies.baseSp,
          baseAtk: nextSpecies.baseAtk,
          baseDef: nextSpecies.baseDef,
          baseInt: nextSpecies.baseInt,
          baseSpi: nextSpecies.baseSpi,
          baseSpd: nextSpecies.baseSpd,
        },
        include: { species: true },
      });

      await tx.userEncyclopedia.upsert({
        where: {
          userId_speciesId: { userId, speciesId: nextSpecies.speciesId },
        },
        update: { isUnlocked: true, unlockedAt: new Date() },
        create: {
          userId,
          speciesId: nextSpecies.speciesId,
          isUnlocked: true,
          unlockedAt: new Date(),
        },
      });

      return updatedDigimon;
    });
  }
}