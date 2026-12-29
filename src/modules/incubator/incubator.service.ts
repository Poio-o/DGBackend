import { AppError } from '../../utils/errors';
import { calculateTotalStats } from '../raising/raising.types';
import { VALID_FARM_MAPS, type FarmMapId, type UserDigimonSummary } from '../digimon/digimon.types';
import type { UserDigimonWithSpecies } from '../digimon/digimon.repository';
import { IncubatorCalculator } from './incubatorCalculator';
import { IncubatorRepository } from './incubator.repository';
import {
  DEFAULT_HATCH_MINUTES,
  MAX_INCUBATOR_SLOTS,
  STARTER_EGG_IDS,
  STARTER_HATCH_MINUTES,
  type EggPoolPreviewDto,
  type HatchResultDto,
  type IncubatorSlotDto,
  type IncubatorStateResponse,
  type StarterEggOptionDto,
} from './incubator.types';

export class IncubatorService {
  private static toUserDigimonSummary(d: UserDigimonWithSpecies): UserDigimonSummary {
    const farmMapRaw = (d as unknown as { farmMap?: FarmMapId }).farmMap;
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
      weight: d.weight,
      isWalking: d.isWalking,
      isFarmWalking: d.isFarmWalking,
      farmMap: VALID_FARM_MAPS.includes(farmMapRaw as FarmMapId) ? (farmMapRaw as FarmMapId) : 'default',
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

  private static mapPoolPreview(
    eggPools: Array<{ weight: number; species: { speciesId: string; name: string; generation: string; spriteUrl: string } }>
  ): EggPoolPreviewDto[] {
    return eggPools.map((p) => ({
      speciesId: p.species.speciesId,
      speciesName: p.species.name,
      generation: p.species.generation,
      spriteUrl: p.species.spriteUrl,
      weight: p.weight,
    }));
  }

  public static async getIncubatorState(
    userId: string,
    now: Date = new Date()
  ): Promise<IncubatorStateResponse> {
    const [rawSlots, digimonCount] = await Promise.all([
      IncubatorRepository.ensureUserSlots(userId),
      IncubatorRepository.countUserDigimons(userId),
    ]);

    const eggIds = Array.from(
      new Set(rawSlots.map((s) => s.eggItemId).filter((id): id is string => Boolean(id)))
    );
    const itemsWithPools = await IncubatorRepository.findEggItemsWithPools(eggIds);
    const itemMap = new Map(itemsWithPools.map((item) => [item.itemId, item]));

    const slots: IncubatorSlotDto[] = rawSlots.map((slot) => {
      const item = slot.eggItemId ? itemMap.get(slot.eggItemId) : undefined;
      const totalMinutes =
        slot.placedAt && slot.hatchReadyAt
          ? Math.max(1, Math.round((slot.hatchReadyAt.getTime() - slot.placedAt.getTime() + slot.stepsContributed / 100 * 60000) / 60000))
          : item?.hatchDurationMinutes ?? DEFAULT_HATCH_MINUTES;

      const timing = IncubatorCalculator.computeSlotTiming({
        eggItemId: slot.eggItemId,
        placedAt: slot.placedAt,
        hatchReadyAt: slot.hatchReadyAt,
        durationMinutes: totalMinutes,
        now,
      });

      return {
        slotNumber: slot.slotNumber,
        status: timing.status,
        eggItemId: slot.eggItemId,
        eggName: item?.name ?? slot.eggItemId,
        eggDescription: item?.description ?? null,
        eggIconUrl: item?.iconUrl ?? null,
        placedAt: slot.placedAt?.toISOString() ?? null,
        hatchReadyAt: slot.hatchReadyAt?.toISOString() ?? null,
        stepsContributed: slot.stepsContributed,
        remainingSeconds: timing.remainingSeconds,
        totalDurationSeconds: timing.totalDurationSeconds,
        progressPercent: timing.progressPercent,
        possibleSpecies: item ? this.mapPoolPreview(item.eggPools) : [],
      };
    });

    const hasActiveEgg = rawSlots.some((s) => s.eggItemId !== null);
    return {
      maxSlots: MAX_INCUBATOR_SLOTS,
      needsStarter: digimonCount === 0 && !hasActiveEgg,
      slots,
    };
  }

  public static async getStarterEggs(): Promise<StarterEggOptionDto[]> {
    const items = await IncubatorRepository.findStarterEggsWithPools();
    return items.map((item) => ({
      itemId: item.itemId,
      name: item.name,
      description: item.description,
      iconUrl: item.iconUrl,
      hatchDurationMinutes: STARTER_HATCH_MINUTES,
      possibleSpecies: this.mapPoolPreview(item.eggPools),
    }));
  }

  public static async claimStarterEgg(userId: string, rawEggItemId: unknown): Promise<IncubatorStateResponse> {
    const eggItemId = typeof rawEggItemId === 'string' ? rawEggItemId.trim() : '';
    if (!STARTER_EGG_IDS.includes(eggItemId as (typeof STARTER_EGG_IDS)[number])) {
      throw new AppError('Debes elegir uno de los 3 Digihuevos iniciales válidos', 400);
    }

    await IncubatorRepository.executeClaimStarterTransaction(userId, eggItemId);
    return this.getIncubatorState(userId);
  }

  public static async placeEgg(
    userId: string,
    payload: { slotNumber?: unknown; eggItemId?: unknown }
  ): Promise<IncubatorStateResponse> {
    const eggItemId = typeof payload.eggItemId === 'string' ? payload.eggItemId.trim() : '';
    if (!eggItemId) {
      throw new AppError('El identificador del huevo (eggItemId) es obligatorio', 400);
    }

    let slotNumber: number | undefined;
    if (payload.slotNumber !== undefined) {
      if (
        typeof payload.slotNumber !== 'number' ||
        !Number.isInteger(payload.slotNumber) ||
        payload.slotNumber < 1 ||
        payload.slotNumber > MAX_INCUBATOR_SLOTS
      ) {
        throw new AppError(`El número de ranura debe estar entre 1 y ${MAX_INCUBATOR_SLOTS}`, 400);
      }
      slotNumber = payload.slotNumber;
    }

    await IncubatorRepository.executePlaceEggTransaction(userId, eggItemId, slotNumber);
    return this.getIncubatorState(userId);
  }

  public static async contributeSteps(userId: string, rawSteps: unknown): Promise<IncubatorStateResponse> {
    if (typeof rawSteps !== 'number' || !Number.isInteger(rawSteps) || rawSteps < 100 || rawSteps > 200_000) {
      throw new AppError('Los pasos deben ser un entero entre 100 y 200.000', 400);
    }

    const usableSteps = IncubatorCalculator.getUsableSteps(rawSteps);
    await IncubatorRepository.executeContributeStepsTransaction(userId, usableSteps);
    return this.getIncubatorState(userId);
  }

  public static async hatchSlot(userId: string, rawSlotNumber: unknown): Promise<HatchResultDto> {
    if (
      typeof rawSlotNumber !== 'number' ||
      !Number.isInteger(rawSlotNumber) ||
      rawSlotNumber < 1 ||
      rawSlotNumber > MAX_INCUBATOR_SLOTS
    ) {
      throw new AppError(`La ranura debe estar entre 1 y ${MAX_INCUBATOR_SLOTS}`, 400);
    }

    const { eggItemId, createdDigimon } = await IncubatorRepository.executeHatchTransaction(
      userId,
      rawSlotNumber
    );

    return {
      slotNumber: rawSlotNumber,
      eggItemId,
      digimon: this.toUserDigimonSummary(createdDigimon),
    };
  }
}