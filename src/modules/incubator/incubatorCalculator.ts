import {
  DEFAULT_HATCH_MINUTES,
  MS_PER_MINUTE,
  STEPS_PER_MINUTE_REDUCTION,
  type IncubatorSlotStatus,
} from './incubator.types';

export interface WeightedSpeciesCandidate {
  speciesId: string;
  generation: string;
  weight: number;
}

export const ALLOWED_HATCH_GENERATIONS = new Set(['Baby I', 'Baby II']);

export class IncubatorCalculator {
  public static calculateReductionMs(steps: number): number {
    if (!Number.isFinite(steps) || steps <= 0) return 0;
    const blocks = Math.floor(steps / STEPS_PER_MINUTE_REDUCTION);
    return blocks * MS_PER_MINUTE;
  }

  public static getUsableSteps(steps: number): number {
    if (!Number.isFinite(steps) || steps <= 0) return 0;
    return Math.floor(steps / STEPS_PER_MINUTE_REDUCTION) * STEPS_PER_MINUTE_REDUCTION;
  }

  public static applyStepsToHatchDate(
    hatchReadyAt: Date,
    steps: number,
    now: Date = new Date()
  ): Date {
    const reductionMs = this.calculateReductionMs(steps);
    const reducedMs = hatchReadyAt.getTime() - reductionMs;
    return new Date(Math.max(now.getTime(), reducedMs));
  }

  public static computeSlotTiming(params: {
    eggItemId: string | null;
    placedAt: Date | null;
    hatchReadyAt: Date | null;
    durationMinutes?: number;
    now?: Date;
  }): {
    status: IncubatorSlotStatus;
    remainingSeconds: number;
    totalDurationSeconds: number;
    progressPercent: number;
  } {
    const now = params.now ?? new Date();
    if (!params.eggItemId || !params.placedAt || !params.hatchReadyAt) {
      return {
        status: 'EMPTY',
        remainingSeconds: 0,
        totalDurationSeconds: 0,
        progressPercent: 0,
      };
    }

    const totalMs = Math.max(
      MS_PER_MINUTE,
      (params.durationMinutes ?? DEFAULT_HATCH_MINUTES) * MS_PER_MINUTE
    );
    const remainingMs = Math.max(0, params.hatchReadyAt.getTime() - now.getTime());
    const remainingSeconds = Math.ceil(remainingMs / 1000);
    const totalDurationSeconds = Math.round(totalMs / 1000);

    if (remainingMs <= 0) {
      return {
        status: 'READY',
        remainingSeconds: 0,
        totalDurationSeconds,
        progressPercent: 100,
      };
    }

    const elapsedMs = Math.max(0, totalMs - remainingMs);
    const progressPercent = Math.min(99, Math.max(0, Math.round((elapsedMs / totalMs) * 100)));

    return {
      status: 'INCUBATING',
      remainingSeconds,
      totalDurationSeconds,
      progressPercent,
    };
  }

  public static pickRandomSpeciesFromPool<T extends WeightedSpeciesCandidate>(
    candidates: T[],
    rollFn: (totalWeight: number) => number = (total) => Math.random() * total
  ): T {
    const valid = candidates.filter(
      (c) => ALLOWED_HATCH_GENERATIONS.has(c.generation) && c.weight > 0
    );
    if (valid.length === 0) {
      throw new Error('No hay especies Baby I o Baby II válidas en la pool del huevo');
    }

    const totalWeight = valid.reduce((acc, c) => acc + c.weight, 0);
    let cursor = rollFn(totalWeight);

    for (const candidate of valid) {
      cursor -= candidate.weight;
      if (cursor < 0) {
        return candidate;
      }
    }

    return valid[valid.length - 1];
  }

  public static randomNp(): number {
    return Math.floor(Math.random() * 30) + 1;
  }
}