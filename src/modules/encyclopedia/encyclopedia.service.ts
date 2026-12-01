import { EncyclopediaRepository, type SpeciesWithEvolutionPaths } from './encyclopedia.repository';
import type {
  EncyclopediaEntryDto,
  EncyclopediaEvolutionRef,
  EncyclopediaResponse,
} from './encyclopedia.types';

export function buildEncyclopediaData(
  allSpecies: SpeciesWithEvolutionPaths[],
  unlockedMap: Map<string, Date | null>
): EncyclopediaResponse {
  const isSpeciesUnlocked = (speciesId: string): boolean => unlockedMap.has(speciesId);

  const mapEvolutionRef = (
    pathId: number,
    species: { speciesId: string; name: string; spriteUrl: string },
    path: {
      minLevel: number;
      minFriendship: number;
      minHp: number;
      minSp: number;
      minAtk: number;
      minDef: number;
      minInt: number;
      minSpi: number;
      minSpd: number;
      requiredItemId: string | null;
    }
  ): EncyclopediaEvolutionRef => {
    const unlocked = isSpeciesUnlocked(species.speciesId);
    return {
      pathId,
      speciesId: species.speciesId,
      speciesName: unlocked ? species.name : '???',
      spriteUrl: species.spriteUrl,
      isUnlocked: unlocked,
      requirements: {
        minLevel: path.minLevel,
        minFriendship: path.minFriendship,
        minHp: path.minHp,
        minSp: path.minSp,
        minAtk: path.minAtk,
        minDef: path.minDef,
        minInt: path.minInt,
        minSpi: path.minSpi,
        minSpd: path.minSpd,
        requiredItemId: path.requiredItemId,
      },
    };
  };

  const entries: EncyclopediaEntryDto[] = allSpecies.map((sp) => {
    const unlocked = isSpeciesUnlocked(sp.speciesId);
    const unlockedAt = unlockedMap.get(sp.speciesId) ?? null;

    return {
      speciesId: sp.speciesId,
      isUnlocked: unlocked,
      unlockedAt: unlocked && unlockedAt ? unlockedAt.toISOString() : null,
      name: unlocked ? sp.name : '???',
      generation: sp.generation,
      attribute: sp.attribute,
      type: sp.type,
      spriteUrl: sp.spriteUrl,
      fullImageUrl: unlocked ? (sp.fullImageUrl ?? sp.spriteUrl) : null,
      description: unlocked ? (sp.description ?? 'Sin descripción registrada.') : null,
      baseStats: unlocked
        ? {
            hp: sp.baseHp,
            sp: sp.baseSp,
            atk: sp.baseAtk,
            def: sp.baseDef,
            int: sp.baseInt,
            spi: sp.baseSpi,
            spd: sp.baseSpd,
          }
        : null,
      preEvolutions: unlocked
        ? sp.evolutionsTo.map((path) => mapEvolutionRef(path.id, path.fromSpecies, path))
        : [],
      evolutions: unlocked
        ? sp.evolutionsFrom.map((path) => mapEvolutionRef(path.id, path.toSpecies, path))
        : [],
    };
  });

  const totalSpecies = entries.length;
  const discoveredCount = entries.filter((e) => e.isUnlocked).length;
  const completionPercentage =
    totalSpecies > 0 ? Math.round((discoveredCount / totalSpecies) * 100) : 0;

  return {
    summary: {
      totalSpecies,
      discoveredCount,
      completionPercentage,
    },
    entries,
  };
}

export class EncyclopediaService {
  public static async getUserEncyclopedia(userId: string): Promise<EncyclopediaResponse> {
    const [allSpecies, unlockedMap, ownedSpeciesIds] = await Promise.all([
      EncyclopediaRepository.findAllSpeciesWithEvolutions(),
      EncyclopediaRepository.findUnlockedEntries(userId),
      EncyclopediaRepository.findOwnedSpeciesIds(userId),
    ]);

    const missingOwned = ownedSpeciesIds.filter((id) => !unlockedMap.has(id));
    if (missingOwned.length > 0) {
      await EncyclopediaRepository.syncMissingOwnedEntries(userId, missingOwned);
      const now = new Date();
      for (const id of missingOwned) {
        unlockedMap.set(id, now);
      }
    }

    return buildEncyclopediaData(allSpecies, unlockedMap);
  }
}