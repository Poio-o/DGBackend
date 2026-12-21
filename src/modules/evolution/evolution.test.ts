import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EvolutionRepository } from './evolution.repository';
import { EvolutionService } from './evolution.service';

describe('EvolutionService', () => {
  it('permite consultar y evolucionar un Digimon asignado al móvil', async () => {
    const originalFindDigimon = EvolutionRepository.findDigimonWithEvolutions;
    const originalGetInventory = EvolutionRepository.getUserInventoryQuantities;
    const originalGetUnlocked = EvolutionRepository.getUnlockedSpeciesSet;
    const originalExecuteEvolution = EvolutionRepository.executeEvolutionTransaction;

    const targetSpecies = {
      speciesId: 'target-species',
      name: 'Target',
      generation: 'Adult',
      attribute: 'Vaccine',
      type: 'Beast',
      spriteUrl: '/target.png',
      fullImageUrl: null,
      baseHp: 10,
      baseSp: 10,
      baseAtk: 10,
      baseDef: 10,
      baseInt: 10,
      baseSpi: 10,
      baseSpd: 10,
      description: null,
    };

    const digimon = {
      digimonId: 'walking-digimon',
      userId: 'user-1',
      speciesId: 'current-species',
      nickname: null,
      level: 1,
      friendship: 0,
      isWalking: true,
      baseHp: 10,
      baseSp: 10,
      baseAtk: 10,
      baseDef: 10,
      baseInt: 10,
      baseSpi: 10,
      baseSpd: 10,
      npHp: 0,
      npSp: 0,
      npAtk: 0,
      npDef: 0,
      npInt: 0,
      npSpi: 0,
      npSpd: 0,
      bonusHp: 0,
      bonusSp: 0,
      bonusAtk: 0,
      bonusDef: 0,
      bonusInt: 0,
      bonusSpi: 0,
      bonusSpd: 0,
      species: {
        name: 'Current',
        evolutionsFrom: [
          {
            id: 1,
            fromSpeciesId: 'current-species',
            toSpeciesId: targetSpecies.speciesId,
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
            toSpecies: targetSpecies,
          },
        ],
        evolutionsTo: [],
      },
    };

    EvolutionRepository.findDigimonWithEvolutions = async () => digimon as never;
    EvolutionRepository.getUserInventoryQuantities = async () => new Map();
    EvolutionRepository.getUnlockedSpeciesSet = async () =>
      new Set([targetSpecies.speciesId]);
    EvolutionRepository.executeEvolutionTransaction = async () =>
      ({
        ...digimon,
        speciesId: targetSpecies.speciesId,
        nickname: targetSpecies.name,
        currentExp: 0,
        hunger: 100,
        fatigue: 0,
        isFarmWalking: false,
        farmMap: 'default',
        species: targetSpecies,
      }) as never;

    try {
      const result = await EvolutionService.getAvailableEvolutions('user-1', 'walking-digimon');

      assert.equal(result.evolutions.length, 1);
      assert.equal(result.evolutions[0].toSpeciesId, targetSpecies.speciesId);

      const evolved = await EvolutionService.evolveDigimon(
        'user-1',
        'walking-digimon',
        targetSpecies.speciesId
      );
      assert.equal(evolved.newSpeciesId, targetSpecies.speciesId);
      assert.equal(evolved.digimon.isWalking, true);
    } finally {
      EvolutionRepository.findDigimonWithEvolutions = originalFindDigimon;
      EvolutionRepository.getUserInventoryQuantities = originalGetInventory;
      EvolutionRepository.getUnlockedSpeciesSet = originalGetUnlocked;
      EvolutionRepository.executeEvolutionTransaction = originalExecuteEvolution;
    }
  });
});
