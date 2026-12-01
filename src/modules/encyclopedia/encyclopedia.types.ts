export interface EncyclopediaBaseStats {
  hp: number;
  sp: number;
  atk: number;
  def: number;
  int: number;
  spi: number;
  spd: number;
}

export interface EncyclopediaEvolutionRef {
  pathId: number;
  speciesId: string;
  speciesName: string; // ??? si no está desbloqueada
  spriteUrl: string;
  isUnlocked: boolean;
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
  };
}

export interface EncyclopediaEntryDto {
  speciesId: string;
  isUnlocked: boolean;
  unlockedAt: string | null;
  name: string; // ??? si no está desbloqueada
  generation: string;
  attribute: string;
  type: string;
  spriteUrl: string;
  fullImageUrl: string | null;
  description: string | null;
  baseStats: EncyclopediaBaseStats | null;
  preEvolutions: EncyclopediaEvolutionRef[];
  evolutions: EncyclopediaEvolutionRef[];
}

export interface EncyclopediaSummary {
  totalSpecies: number;
  discoveredCount: number;
  completionPercentage: number;
}

export interface EncyclopediaResponse {
  summary: EncyclopediaSummary;
  entries: EncyclopediaEntryDto[];
}