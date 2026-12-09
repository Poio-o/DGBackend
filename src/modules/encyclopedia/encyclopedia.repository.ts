import { prisma } from '../../config/db';
import type { Prisma } from '@prisma/client';

export type SpeciesWithEvolutionPaths = Prisma.DigimonSpeciesGetPayload<{
  include: {
    evolutionsFrom: {
      include: { toSpecies: true };
    };
    evolutionsTo: {
      include: { fromSpecies: true };
    };
  };
}>;

export class EncyclopediaRepository {
  public static async findAllSpeciesWithEvolutions(): Promise<SpeciesWithEvolutionPaths[]> {
    return prisma.digimonSpecies.findMany({
      include: {
        evolutionsFrom: {
          include: { toSpecies: true },
        },
        evolutionsTo: {
          include: { fromSpecies: true },
        },
      },
      orderBy: [{ generation: 'asc' }, { name: 'asc' }],
    });
  }

  public static async findUnlockedEntries(
    userId: string
  ): Promise<Map<string, Date | null>> {
    const rows = await prisma.userEncyclopedia.findMany({
      where: { userId, isUnlocked: true },
      select: { speciesId: true, unlockedAt: true },
    });

    const unlockedMap = new Map<string, Date | null>();
    for (const row of rows) {
      unlockedMap.set(row.speciesId, row.unlockedAt);
    }
    return unlockedMap;
  }

  public static async findOwnedSpeciesIds(userId: string): Promise<string[]> {
    const owned = await prisma.userDigimon.findMany({
      where: { userId },
      select: { speciesId: true },
      distinct: ['speciesId'],
    });
    return owned.map((d) => d.speciesId);
  }

  public static async syncMissingOwnedEntries(
    userId: string,
    speciesIds: string[]
  ): Promise<void> {
    if (speciesIds.length === 0) return;

    const now = new Date();
    await prisma.userEncyclopedia.createMany({
      data: speciesIds.map((speciesId) => ({
        userId,
        speciesId,
        isUnlocked: true,
        unlockedAt: now,
      })),
      skipDuplicates: true,
    });
  }
}