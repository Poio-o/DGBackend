import { AppError } from '../../utils/errors';
import { calculateTotalStats } from '../raising/raising.types';
import { VALID_FARM_MAPS, type FarmMapId, type UserDigimonSummary } from '../digimon/digimon.types';
import type { UserDigimonWithSpecies } from '../digimon/digimon.repository';
import { EvolutionCalculator } from './evolutionCalculator';
import { EvolutionRepository } from './evolution.repository';
import type {
  DigimonEvolutionsResponse,
  EvolutionDirection,
  EvolveResult,
} from './evolution.types';

export class EvolutionService {
  private static toUserDigimonSummary(d: UserDigimonWithSpecies): UserDigimonSummary {
    return {
      id: d.digimonId,
      userId: d.userId,
      speciesId: d.speciesId,
      nickname: d.nickname ?? d.species.name,
      level: d.level,
      currentExp: d.currentExp,
      maxExp: d.level * 100,
      friendship: d.friendship,
      hunger: d.hunger,
      fatigue: d.fatigue,
      isWalking: d.isWalking,
      isFarmWalking: d.isFarmWalking,
      farmMap: VALID_FARM_MAPS.includes((d as unknown as { farmMap?: FarmMapId }).farmMap as FarmMapId)
        ? ((d as unknown as { farmMap: FarmMapId }).farmMap)
        : 'default',
      speciesName: d.species.name,
      generation: d.species.generation,
      attribute: d.species.attribute,
      type: d.species.type,
      spriteUrl: d.species.spriteUrl,
      fullImageUrl: d.species.fullImageUrl || d.species.spriteUrl,
      description: d.species.description || '',
      baseHp: d.baseHp,
      baseSp: d.baseSp,
      baseAtk: d.baseAtk,
      baseDef: d.baseDef,
      baseInt: d.baseInt,
      baseSpi: d.baseSpi,
      baseSpd: d.baseSpd,
      npHp: d.npHp,
      npSp: d.npSp,
      npAtk: d.npAtk,
      npDef: d.npDef,
      npInt: d.npInt,
      npSpi: d.npSpi,
      npSpd: d.npSpd,
      bonusHp: d.bonusHp,
      bonusSp: d.bonusSp,
      bonusAtk: d.bonusAtk,
      bonusDef: d.bonusDef,
      bonusInt: d.bonusInt,
      bonusSpi: d.bonusSpi,
      bonusSpd: d.bonusSpd,
      totalStats: calculateTotalStats(d),
    };
  }

  public static async getAvailableEvolutions(
    userId: string,
    digimonId: string
  ): Promise<DigimonEvolutionsResponse> {
    const digimon = await EvolutionRepository.findDigimonWithEvolutions(digimonId);
    if (!digimon) {
      throw new AppError('Digimon no encontrado', 404);
    }
    if (digimon.userId !== userId) {
      throw new AppError('No tienes permiso para consultar este Digimon', 403);
    }
    if (digimon.isWalking) {
      throw new AppError('Este Digimon está asignado al móvil', 409);
    }

    const forwardPaths = digimon.species.evolutionsFrom;
    const backwardPaths = digimon.species.evolutionsTo;

    const allTargetIds = [
      ...forwardPaths.map((p) => p.toSpeciesId),
      ...backwardPaths.map((p) => p.fromSpeciesId),
    ];

    const requiredItemIds = forwardPaths
      .map((p) => p.requiredItemId)
      .filter((id): id is string => Boolean(id));

    const [inventoryMap, unlockedSet] = await Promise.all([
      EvolutionRepository.getUserInventoryQuantities(userId, requiredItemIds),
      EvolutionRepository.getUnlockedSpeciesSet(userId, allTargetIds),
    ]);

    const evolutions = EvolutionCalculator.evaluateAllBranches(
      digimon,
      forwardPaths,
      inventoryMap,
      unlockedSet
    );

    const deEvolutions = backwardPaths.map((p) =>
      EvolutionCalculator.evaluateDeEvolutionBranch(p, unlockedSet)
    );

    return {
      digimonId: digimon.digimonId,
      currentSpeciesId: digimon.speciesId,
      currentSpeciesName: digimon.species.name,
      currentTotalStats: calculateTotalStats(digimon),
      evolutions,
      deEvolutions,
    };
  }

  public static async evolveDigimon(
    userId: string,
    digimonId: string,
    targetSpeciesId?: string,
    direction: EvolutionDirection = 'evolve'
  ): Promise<EvolveResult> {
    const digimon = await EvolutionRepository.findDigimonWithEvolutions(digimonId);
    if (!digimon) {
      throw new AppError('Digimon no encontrado', 404);
    }
    if (digimon.userId !== userId) {
      throw new AppError('No tienes permiso para evolucionar este Digimon', 403);
    }
    if (digimon.isWalking) {
      throw new AppError('Este Digimon está asignado al móvil', 409);
    }

    if (direction === 'de-evolve') {
      const backwardPaths = digimon.species.evolutionsTo;
      if (backwardPaths.length === 0) {
        throw new AppError(`${digimon.species.name} no tiene dedigievoluciones disponibles`, 400);
      }

      const unlockedSet = await EvolutionRepository.getUnlockedSpeciesSet(
        userId,
        backwardPaths.map((p) => p.fromSpeciesId)
      );

      const evaluations = backwardPaths.map((p) =>
        EvolutionCalculator.evaluateDeEvolutionBranch(p, unlockedSet)
      );

      const chosenEval = targetSpeciesId
        ? evaluations.find((e) => e.toSpeciesId === targetSpeciesId)
        : evaluations.find((e) => e.canEvolve);

      if (!chosenEval) {
        throw new AppError('Dedigievolución no válida para esta especie', 404);
      }
      if (!chosenEval.canEvolve) {
        throw new AppError(
          'Debes haber registrado previamente esa especie en tu Digipedia para dedigievolucionar',
          400,
          { missing: chosenEval.missing }
        );
      }

      const path = backwardPaths.find((p) => p.fromSpeciesId === chosenEval.toSpeciesId)!;
      const updated = await EvolutionRepository.executeEvolutionTransaction({
        userId,
        digimonId: digimon.digimonId,
        currentNickname: digimon.nickname,
        currentSpeciesName: digimon.species.name,
        nextSpecies: path.fromSpecies,
        requiredItemId: null,
      });

      return {
        direction: 'de-evolve',
        previousSpeciesId: digimon.speciesId,
        previousSpeciesName: digimon.species.name,
        newSpeciesId: updated.speciesId,
        newSpeciesName: updated.species.name,
        consumedItemId: null,
        encyclopediaUnlocked: true,
        digimon: this.toUserDigimonSummary(updated),
      };
    }

    const forwardPaths = digimon.species.evolutionsFrom;
    if (forwardPaths.length === 0) {
      throw new AppError(`${digimon.species.name} no tiene evoluciones disponibles`, 400);
    }

    const requiredItemIds = forwardPaths
      .map((p) => p.requiredItemId)
      .filter((id): id is string => Boolean(id));

    const [inventoryMap, unlockedSet] = await Promise.all([
      EvolutionRepository.getUserInventoryQuantities(userId, requiredItemIds),
      EvolutionRepository.getUnlockedSpeciesSet(
        userId,
        forwardPaths.map((p) => p.toSpeciesId)
      ),
    ]);

    const evaluations = EvolutionCalculator.evaluateAllBranches(
      digimon,
      forwardPaths,
      inventoryMap,
      unlockedSet
    );

    let chosenSpeciesId: string;

    if (targetSpeciesId) {
      const targetEval = evaluations.find((e) => e.toSpeciesId === targetSpeciesId);
      if (!targetEval) {
        throw new AppError(
          `La especie '${targetSpeciesId}' no es una evolución válida para ${digimon.species.name}`,
          404
        );
      }
      if (!targetEval.canEvolve) {
        throw new AppError(
          `Requisitos insuficientes para evolucionar a ${targetEval.toSpeciesName}`,
          400,
          {
            targetSpeciesId: targetEval.toSpeciesId,
            missing: targetEval.missing,
          }
        );
      }
      chosenSpeciesId = targetEval.toSpeciesId;
    } else {
      const unlocked = evaluations.filter((e) => e.canEvolve);
      if (unlocked.length === 0) {
        throw new AppError(
          `${digimon.nickname ?? digimon.species.name} aún no cumple los requisitos mínimos para ninguna evolución`,
          400,
          {
            branches: evaluations.map((e) => ({
              toSpeciesId: e.toSpeciesId,
              toSpeciesName: e.toSpeciesName,
              missing: e.missing,
            })),
          }
        );
      }
      chosenSpeciesId = unlocked[0].toSpeciesId;
    }

    const chosenPath = forwardPaths.find((p) => p.toSpeciesId === chosenSpeciesId)!;
    const updated = await EvolutionRepository.executeEvolutionTransaction({
      userId,
      digimonId: digimon.digimonId,
      currentNickname: digimon.nickname,
      currentSpeciesName: digimon.species.name,
      nextSpecies: chosenPath.toSpecies,
      requiredItemId: chosenPath.requiredItemId,
    });

    return {
      direction: 'evolve',
      previousSpeciesId: digimon.speciesId,
      previousSpeciesName: digimon.species.name,
      newSpeciesId: updated.speciesId,
      newSpeciesName: updated.species.name,
      consumedItemId: chosenPath.requiredItemId,
      encyclopediaUnlocked: true,
      digimon: this.toUserDigimonSummary(updated),
    };
  }
}