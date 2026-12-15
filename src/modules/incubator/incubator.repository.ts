import { prisma } from '../../config/db';
import { AppError } from '../../utils/errors';
import type { UserDigimonWithSpecies } from '../digimon/digimon.repository';
import { IncubatorCalculator } from './incubatorCalculator';
import {
  DEFAULT_HATCH_MINUTES,
  MAX_INCUBATOR_SLOTS,
  MS_PER_MINUTE,
  STARTER_EGG_IDS,
  STARTER_HATCH_MINUTES,
} from './incubator.types';

export class IncubatorRepository {
  public static async ensureUserSlots(userId: string) {
    const slotNumbers = Array.from({ length: MAX_INCUBATOR_SLOTS }, (_, i) => i + 1);
    await prisma.incubatorSlot.createMany({
      data: slotNumbers.map((slotNumber) => ({
        userId,
        slotNumber,
      })),
      skipDuplicates: true,
    });

    return prisma.incubatorSlot.findMany({
      where: { userId, slotNumber: { lte: MAX_INCUBATOR_SLOTS } },
      orderBy: { slotNumber: 'asc' },
    });
  }

  public static async countUserDigimons(userId: string): Promise<number> {
    return prisma.userDigimon.count({ where: { userId } });
  }

  public static async findEggItemsWithPools(itemIds: string[]) {
    if (itemIds.length === 0) return [];
    return prisma.item.findMany({
      where: { itemId: { in: itemIds } },
      include: {
        eggPools: {
          include: { species: true },
          orderBy: { weight: 'desc' },
        },
      },
    });
  }

  public static async findStarterEggsWithPools() {
    return prisma.item.findMany({
      where: { itemId: { in: [...STARTER_EGG_IDS] } },
      include: {
        eggPools: {
          include: { species: true },
          orderBy: { weight: 'desc' },
        },
      },
    });
  }

  public static async executeClaimStarterTransaction(
    userId: string,
    eggItemId: string,
    now: Date = new Date()
  ) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;

      const [digimonCount, occupiedSlots] = await Promise.all([
        tx.userDigimon.count({ where: { userId } }),
        tx.incubatorSlot.count({
          where: { userId, eggItemId: { not: null } },
        }),
      ]);

      if (digimonCount > 0 || occupiedSlots > 0) {
        throw new AppError('Tu cuenta ya ha recibido su huevo inicial', 409);
      }

      const eggItem = await tx.item.findUnique({ where: { itemId: eggItemId } });
      if (!eggItem) {
        throw new AppError('El huevo inicial seleccionado no existe', 404);
      }

      const hatchReadyAt = new Date(now.getTime() + STARTER_HATCH_MINUTES * MS_PER_MINUTE);

      await tx.incubatorSlot.upsert({
        where: { userId_slotNumber: { userId, slotNumber: 1 } },
        update: {
          eggItemId,
          placedAt: now,
          hatchReadyAt,
          stepsContributed: 0,
        },
        create: {
          userId,
          slotNumber: 1,
          eggItemId,
          placedAt: now,
          hatchReadyAt,
          stepsContributed: 0,
        },
      });
    });
  }

  public static async executePlaceEggTransaction(
    userId: string,
    eggItemId: string,
    requestedSlotNumber?: number,
    now: Date = new Date()
  ): Promise<number> {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;

      const slotNumbers = Array.from({ length: MAX_INCUBATOR_SLOTS }, (_, i) => i + 1);
      await tx.incubatorSlot.createMany({
        data: slotNumbers.map((slotNumber) => ({ userId, slotNumber })),
        skipDuplicates: true,
      });

      const slots = await tx.incubatorSlot.findMany({
        where: { userId, slotNumber: { lte: MAX_INCUBATOR_SLOTS } },
        orderBy: { slotNumber: 'asc' },
      });

      const targetSlot = requestedSlotNumber
        ? slots.find((s) => s.slotNumber === requestedSlotNumber)
        : slots.find((s) => s.eggItemId === null);

      if (!targetSlot) {
        throw new AppError('No tienes ranuras de incubación libres (máximo 4)', 409);
      }
      if (targetSlot.eggItemId !== null) {
        throw new AppError(`La ranura ${targetSlot.slotNumber} ya está ocupada`, 409);
      }

      const eggItem = await tx.item.findUnique({ where: { itemId: eggItemId } });
      if (!eggItem || (eggItem.category !== 'HUEVO' && eggItem.category !== 'EGG')) {
        throw new AppError('El objeto seleccionado no es un Digihuevo incubable', 400);
      }

      const invRow = await tx.userInventory.findUnique({
        where: { userId_itemId: { userId, itemId: eggItemId } },
      });
      if (!invRow || invRow.quantity < 1) {
        throw new AppError('No dispones de este huevo en tu inventario', 409);
      }

      if (invRow.quantity === 1) {
        await tx.userInventory.delete({ where: { id: invRow.id } });
      } else {
        await tx.userInventory.update({
          where: { id: invRow.id },
          data: { quantity: { decrement: 1 } },
        });
      }

      const durationMin = eggItem.hatchDurationMinutes || DEFAULT_HATCH_MINUTES;
      const hatchReadyAt = new Date(now.getTime() + durationMin * MS_PER_MINUTE);

      await tx.incubatorSlot.update({
        where: { id: targetSlot.id },
        data: {
          eggItemId,
          placedAt: now,
          hatchReadyAt,
          stepsContributed: 0,
        },
      });

      return targetSlot.slotNumber;
    });
  }

  public static async executeContributeStepsTransaction(
    userId: string,
    usableSteps: number,
    now: Date = new Date()
  ): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;

      const activeSlots = await tx.incubatorSlot.findMany({
        where: {
          userId,
          slotNumber: { lte: MAX_INCUBATOR_SLOTS },
          eggItemId: { not: null },
          hatchReadyAt: { not: null },
        },
      });

      for (const slot of activeSlots) {
        if (!slot.hatchReadyAt) continue;
        const nextReadyAt = IncubatorCalculator.applyStepsToHatchDate(
          slot.hatchReadyAt,
          usableSteps,
          now
        );
        await tx.incubatorSlot.update({
          where: { id: slot.id },
          data: {
            hatchReadyAt: nextReadyAt,
            stepsContributed: { increment: usableSteps },
          },
        });
      }
    });
  }

  public static async executeHatchTransaction(
    userId: string,
    slotNumber: number,
    now: Date = new Date()
  ): Promise<{ eggItemId: string; createdDigimon: UserDigimonWithSpecies }> {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;

      const slot = await tx.incubatorSlot.findUnique({
        where: { userId_slotNumber: { userId, slotNumber } },
      });
      if (!slot || !slot.eggItemId || !slot.hatchReadyAt) {
        throw new AppError(`No hay ningún huevo en la ranura ${slotNumber}`, 404);
      }

      if (slot.hatchReadyAt.getTime() > now.getTime()) {
        throw new AppError('El huevo todavía no ha completado su tiempo de incubación', 409);
      }

      const poolEntries = await tx.eggPool.findMany({
        where: { eggItemId: slot.eggItemId },
        include: { species: true },
      });

      const candidates = poolEntries.map((entry) => ({
        speciesId: entry.speciesId,
        generation: entry.species.generation,
        weight: entry.weight,
        species: entry.species,
      }));

      const chosen = IncubatorCalculator.pickRandomSpeciesFromPool(candidates);

      const createdDigimon = await tx.userDigimon.create({
        data: {
          userId,
          speciesId: chosen.species.speciesId,
          nickname: chosen.species.name,
          level: 1,
          currentExp: 0,
          friendship: 20,
          baseHp: chosen.species.baseHp,
          baseSp: chosen.species.baseSp,
          baseAtk: chosen.species.baseAtk,
          baseDef: chosen.species.baseDef,
          baseInt: chosen.species.baseInt,
          baseSpi: chosen.species.baseSpi,
          baseSpd: chosen.species.baseSpd,
          npHp: IncubatorCalculator.randomNp(),
          npSp: IncubatorCalculator.randomNp(),
          npAtk: IncubatorCalculator.randomNp(),
          npDef: IncubatorCalculator.randomNp(),
          npInt: IncubatorCalculator.randomNp(),
          npSpi: IncubatorCalculator.randomNp(),
          npSpd: IncubatorCalculator.randomNp(),
          isWalking: false,
          isFarmWalking: true,
          farmMap: 'default',
        },
        include: { species: true },
      });

      await tx.userEncyclopedia.upsert({
        where: {
          userId_speciesId: { userId, speciesId: chosen.species.speciesId },
        },
        update: { isUnlocked: true, unlockedAt: now },
        create: {
          userId,
          speciesId: chosen.species.speciesId,
          isUnlocked: true,
          unlockedAt: now,
        },
      });

      await tx.incubatorSlot.update({
        where: { id: slot.id },
        data: {
          eggItemId: null,
          placedAt: null,
          hatchReadyAt: null,
          stepsContributed: 0,
        },
      });

      return { eggItemId: slot.eggItemId, createdDigimon };
    });
  }
}