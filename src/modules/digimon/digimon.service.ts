import { AppError } from '../../utils/errors';
import { DigimonRepository, type UserDigimonWithSpecies } from './digimon.repository';
import { calculateTotalStats } from '../raising/raising.types';
import type {
  FarmMapId,
  UpdateDigimonDto,
  UpdateDigimonResponse,
  UpdateNicknameResponse,
  UserDigimonSummary,
} from './digimon.types';
import { MAX_WALKING_DIGIMONS, VALID_FARM_MAPS } from './digimon.types';

export class DigimonService {
  private static calculateMaxExp(level: number): number {
    return level * 100;
  }

  private static toUserDigimonSummary(
    d: UserDigimonWithSpecies
  ): UserDigimonSummary {
    const totalStats = calculateTotalStats(d);

    return {
      id: d.digimonId,
      userId: d.userId,
      speciesId: d.speciesId,
      nickname: d.nickname ?? d.species.name,
      level: d.level,
      currentExp: d.currentExp,
      maxExp: DigimonService.calculateMaxExp(d.level),
      friendship: d.friendship,
      hunger: d.hunger,
      fatigue: d.fatigue,
      weight: d.weight,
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

      totalStats,
    };
  }

  public static async getMyDigimons(
    userId: string
  ): Promise<UserDigimonSummary[]> {
    const digimons = await DigimonRepository.findManyByUserId(userId);
    return digimons.map(DigimonService.toUserDigimonSummary);
  }

  public static async setWalkingRoster(
    userId: string,
    rawDigimonIds: unknown
  ): Promise<UserDigimonSummary[]> {
    if (!Array.isArray(rawDigimonIds)) {
      throw new AppError('digimonIds debe ser una lista', 400);
    }
    if (rawDigimonIds.length > MAX_WALKING_DIGIMONS) {
      throw new AppError(
        `Solo puedes seleccionar ${MAX_WALKING_DIGIMONS} Digimons para el móvil`,
        400
      );
    }

    const digimonIds = rawDigimonIds.map((id) => {
      if (typeof id !== 'string' || id.trim() === '') {
        throw new AppError('Cada identificador de Digimon debe ser válido', 400);
      }
      return id.trim();
    });
    if (new Set(digimonIds).size !== digimonIds.length) {
      throw new AppError('No puedes repetir Digimons en la selección', 400);
    }

    const digimons = await DigimonRepository.setWalkingRoster(userId, digimonIds);
    return digimons.map(DigimonService.toUserDigimonSummary);
  }

  public static async updateDigimon(
    userId: string,
    digimonId: string,
    payload: UpdateDigimonDto
  ): Promise<UpdateDigimonResponse> {
    const updateData: {
      nickname?: string | null;
      isWalking?: boolean;
      isFarmWalking?: boolean;
      farmMap?: FarmMapId;
    } = {};

    if (payload.nickname !== undefined) {
      if (payload.nickname !== null && typeof payload.nickname !== 'string') {
        throw new AppError('Mote inválido', 400);
      }
      const trimmed = payload.nickname?.trim() ?? '';
      if (trimmed.length > 50) {
        throw new AppError('El mote no puede exceder los 50 caracteres', 400);
      }
      updateData.nickname = trimmed || null;
    }

    if (payload.isWalking !== undefined) {
      if (typeof payload.isWalking !== 'boolean') {
        throw new AppError('El estado de isWalking debe ser booleano', 400);
      }
      updateData.isWalking = payload.isWalking;
    }

    if (payload.isFarmWalking !== undefined) {
      if (typeof payload.isFarmWalking !== 'boolean') {
        throw new AppError('El estado de isFarmWalking debe ser booleano', 400);
      }
      updateData.isFarmWalking = payload.isFarmWalking;
    }

    if (payload.farmMap !== undefined) {
      if (typeof payload.farmMap !== 'string' || !VALID_FARM_MAPS.includes(payload.farmMap as FarmMapId)) {
        throw new AppError('Mapa de granja inválido', 400);
      }
      updateData.farmMap = payload.farmMap as FarmMapId;
    }

    if (
      updateData.nickname === undefined &&
      updateData.isWalking === undefined &&
      updateData.isFarmWalking === undefined &&
      updateData.farmMap === undefined
    ) {
      throw new AppError('No se proporcionaron campos válidos para actualizar', 400);
    }

    const existing = await DigimonRepository.findById(digimonId);
    if (!existing) {
      throw new AppError('Digimon no encontrado', 404);
    }

    if (existing.userId !== userId) {
      throw new AppError('No tienes permiso para modificar este Digimon', 403);
    }

    const updated = await DigimonRepository.updateDigimon(
      userId,
      digimonId,
      updateData
    );
    const updatedMap = (updated as unknown as { farmMap?: FarmMapId }).farmMap;
    return {
      id: updated.digimonId,
      nickname: updated.nickname ?? existing.species.name,
      isWalking: updated.isWalking,
      isFarmWalking: updated.isFarmWalking,
      farmMap: VALID_FARM_MAPS.includes(updatedMap as FarmMapId) ? (updatedMap as FarmMapId) : 'default',
    };
  }

  public static async updateNickname(
    userId: string,
    digimonId: string,
    rawNickname: string | null
  ): Promise<UpdateNicknameResponse> {
    const updated = await DigimonService.updateDigimon(userId, digimonId, {
      nickname: rawNickname,
    });
    return {
      id: updated.id,
      nickname: updated.nickname,
    };
  }
}
