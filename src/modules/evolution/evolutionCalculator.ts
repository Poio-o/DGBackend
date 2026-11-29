import {
  calculateTotalStats,
  type DigimonStatsInput,
  type DigimonTotalStats,
} from '../raising/raising.types';
import type {
  DeEvolutionPathInput,
  EvolutionBranchEvaluation,
  EvolutionMissingRequirement,
  EvolutionPathInput,
  EvolutionSpeciesInfo,
} from './evolution.types';

export interface EvaluableDigimonState extends DigimonStatsInput {
  friendship: number;
}

export class EvolutionCalculator {
  private static mapSpeciesPreview(
    species: EvolutionSpeciesInfo,
    isUnlocked: boolean
  ) {
    return {
      toSpeciesId: species.speciesId,
      toSpeciesName: isUnlocked ? species.name : '???',
      toGeneration: isUnlocked ? species.generation : '?',
      toAttribute: isUnlocked ? species.attribute : '?',
      toType: isUnlocked ? species.type : '?',
      toSpriteUrl: species.spriteUrl,
      toFullImageUrl: species.fullImageUrl || species.spriteUrl,
      toDescription: isUnlocked
        ? species.description || 'Sin descripción disponible.'
        : 'Especie aún no registrada en tu Digipedia.',
      toBaseStats: isUnlocked
        ? {
            hp: species.baseHp,
            sp: species.baseSp,
            atk: species.baseAtk,
            def: species.baseDef,
            int: species.baseInt,
            spi: species.baseSpi,
            spd: species.baseSpd,
          }
        : { hp: 0, sp: 0, atk: 0, def: 0, int: 0, spi: 0, spd: 0 },
      isUnlocked,
    };
  }

  public static evaluateBranch(
    digimon: EvaluableDigimonState,
    path: EvolutionPathInput,
    inventoryQuantities: Map<string, number> = new Map(),
    unlockedSpeciesIds: Set<string> = new Set()
  ): EvolutionBranchEvaluation {
    const totals: DigimonTotalStats = calculateTotalStats(digimon);
    const missing: EvolutionMissingRequirement[] = [];

    const numericChecks: Array<{
      field: EvolutionMissingRequirement['field'];
      label: string;
      required: number;
      current: number;
    }> = [
      { field: 'level', label: 'Nivel', required: path.minLevel, current: digimon.level },
      { field: 'friendship', label: 'Amistad', required: path.minFriendship, current: digimon.friendship },
      { field: 'hp', label: 'HP Total', required: path.minHp, current: totals.totalHp },
      { field: 'sp', label: 'SP Total', required: path.minSp, current: totals.totalSp },
      { field: 'atk', label: 'ATK Total', required: path.minAtk, current: totals.totalAtk },
      { field: 'def', label: 'DEF Total', required: path.minDef, current: totals.totalDef },
      { field: 'int', label: 'INT Total', required: path.minInt, current: totals.totalInt },
      { field: 'spi', label: 'SPI Total', required: path.minSpi, current: totals.totalSpi },
      { field: 'spd', label: 'SPD Total', required: path.minSpd, current: totals.totalSpd },
    ];

    for (const check of numericChecks) {
      if (check.required > 0 && check.current < check.required) {
        missing.push({
          field: check.field,
          label: check.label,
          required: check.required,
          current: check.current,
          missingAmount: check.required - check.current,
        });
      }
    }

    if (path.requiredItemId) {
      const owned = inventoryQuantities.get(path.requiredItemId) ?? 0;
      if (owned < 1) {
        missing.push({
          field: 'item',
          label: `Objeto (${path.requiredItemId})`,
          required: 1,
          current: 0,
          missingAmount: 1,
        });
      }
    }

    const priorityScore =
      path.minLevel * 100 +
      path.minFriendship * 10 +
      path.minHp +
      path.minSp +
      path.minAtk +
      path.minDef +
      path.minInt +
      path.minSpi +
      path.minSpd +
      (path.requiredItemId ? 500 : 0);

    const isUnlocked = unlockedSpeciesIds.has(path.toSpeciesId);

    return {
      pathId: path.id,
      direction: 'evolve',
      ...this.mapSpeciesPreview(path.toSpecies, isUnlocked),
      canEvolve: missing.length === 0,
      priorityScore,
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
      missing,
    };
  }

  public static evaluateDeEvolutionBranch(
    path: DeEvolutionPathInput,
    unlockedSpeciesIds: Set<string> = new Set()
  ): EvolutionBranchEvaluation {
    const isUnlocked = unlockedSpeciesIds.has(path.fromSpeciesId);
    const missing: EvolutionMissingRequirement[] = [];

    if (!isUnlocked) {
      missing.push({
        field: 'encyclopedia',
        label: 'Digipedia (Especie vista)',
        required: 'Desbloqueada',
        current: 'No vista',
      });
    }

    return {
      pathId: path.id,
      direction: 'de-evolve',
      ...this.mapSpeciesPreview(path.fromSpecies, isUnlocked),
      canEvolve: isUnlocked,
      priorityScore: 0,
      requirements: {
        minLevel: 1,
        minFriendship: 0,
        minHp: 0,
        minSp: 0,
        minAtk: 0,
        minDef: 0,
        minInt: 0,
        minSpi: 0,
        minSpd: 0,
        requiredItemId: null,
        requiresUnlockedEncyclopedia: true,
      },
      missing,
    };
  }

  public static evaluateAllBranches(
    digimon: EvaluableDigimonState,
    paths: EvolutionPathInput[],
    inventoryQuantities: Map<string, number> = new Map(),
    unlockedSpeciesIds: Set<string> = new Set()
  ): EvolutionBranchEvaluation[] {
    return paths
      .map((path) => this.evaluateBranch(digimon, path, inventoryQuantities, unlockedSpeciesIds))
      .sort((a, b) => {
        if (a.canEvolve !== b.canEvolve) return a.canEvolve ? -1 : 1;
        if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
        return a.toSpeciesId.localeCompare(b.toSpeciesId);
      });
  }
}