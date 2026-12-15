import type { UserDigimonSummary } from '../digimon/digimon.types';

export const MAX_INCUBATOR_SLOTS = 4;
export const STARTER_EGG_IDS = ['egg_red', 'egg_sky_cloud', 'egg_green_stripped'] as const;
export const STARTER_HATCH_MINUTES = 2;
export const DEFAULT_HATCH_MINUTES = 360;
export const STEPS_PER_MINUTE_REDUCTION = 100;
export const MS_PER_MINUTE = 60 * 1000;

export type IncubatorSlotStatus = 'EMPTY' | 'INCUBATING' | 'READY';

export interface EggPoolPreviewDto {
  speciesId: string;
  speciesName: string;
  generation: string;
  spriteUrl: string;
  weight: number;
}

export interface IncubatorSlotDto {
  slotNumber: number;
  status: IncubatorSlotStatus;
  eggItemId: string | null;
  eggName: string | null;
  eggDescription: string | null;
  eggIconUrl: string | null;
  placedAt: string | null;
  hatchReadyAt: string | null;
  stepsContributed: number;
  remainingSeconds: number;
  totalDurationSeconds: number;
  progressPercent: number;
  possibleSpecies: EggPoolPreviewDto[];
}

export interface IncubatorStateResponse {
  maxSlots: number;
  needsStarter: boolean;
  slots: IncubatorSlotDto[];
}

export interface StarterEggOptionDto {
  itemId: string;
  name: string;
  description: string;
  iconUrl: string;
  hatchDurationMinutes: number;
  possibleSpecies: EggPoolPreviewDto[];
}

export interface PlaceEggDto {
  slotNumber?: number;
  eggItemId: string;
}

export interface ContributeStepsDto {
  steps: number;
}

export interface HatchEggDto {
  slotNumber: number;
}

export interface HatchResultDto {
  slotNumber: number;
  eggItemId: string;
  digimon: UserDigimonSummary;
}