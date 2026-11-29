import type { DigimonTotalStats } from '../raising/raising.types';
import type { UserDigimonSummary } from '../digimon/digimon.types';

export type EvolutionDirection = 'evolve' | 'de-evolve';

export type EvolutionRequirementField =
  | 'level'
  | 'friendship'
  | 'hp'
  | 'sp'
  | 'atk'
  | 'def'
  | 'int'
  | 'spi'
  | 'spd'
  | 'item'
  | 'encyclopedia';

export interface EvolutionMissingRequirement {
  field: EvolutionRequirementField;
  label: string;
  required: number | string;
  current: number | string;
  missingAmount?: number;
}

export interface EvolutionSpeciesInfo {
  speciesId: string;
  name: string;
  generation: string;
  attribute: string;
  type: string;
  spriteUrl: string;
  fullImageUrl: string | null;
  baseHp: number;
  baseSp: number;
  baseAtk: number;
  baseDef: number;
  baseInt: number;
  baseSpi: number;
  baseSpd: number;
  description: string | null;
}

export interface EvolutionPathInput {
  id: number;
  fromSpeciesId: string;
  toSpeciesId: string;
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
  toSpecies: EvolutionSpeciesInfo;
}

export interface DeEvolutionPathInput {
  id: number;
  fromSpeciesId: string;
  toSpeciesId: string;
  fromSpecies: EvolutionSpeciesInfo;
}

export interface EvolutionBranchEvaluation {
  pathId: number;
  direction: EvolutionDirection;
  toSpeciesId: string;
  toSpeciesName: string;
  toGeneration: string;
  toAttribute: string;
  toType: string;
  toSpriteUrl: string;
  toFullImageUrl: string;
  toDescription: string;
  toBaseStats: {
    hp: number;
    sp: number;
    atk: number;
    def: number;
    int: number;
    spi: number;
    spd: number;
  };
  isUnlocked: boolean; 
  canEvolve: boolean;
  priorityScore: number;
  requirements: {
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
    requiresUnlockedEncyclopedia?: boolean;
  };
  missing: EvolutionMissingRequirement[];
}

export interface DigimonEvolutionsResponse {
  digimonId: string;
  currentSpeciesId: string;
  currentSpeciesName: string;
  currentTotalStats: DigimonTotalStats;
  evolutions: EvolutionBranchEvaluation[];
  deEvolutions: EvolutionBranchEvaluation[];
}

export interface EvolveRequestDto {
  targetSpeciesId?: string;
  direction?: EvolutionDirection;
}

export interface EvolveResult {
  direction: EvolutionDirection;
  previousSpeciesId: string;
  previousSpeciesName: string;
  newSpeciesId: string;
  newSpeciesName: string;
  consumedItemId: string | null;
  encyclopediaUnlocked: boolean;
  digimon: UserDigimonSummary;
}