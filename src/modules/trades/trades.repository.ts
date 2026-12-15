import { prisma } from '../../config/db';
import { AppError } from '../../utils/errors';
import { calculateTotalStats } from '../raising/raising.types';
import type { UserDigimonWithSpecies } from '../digimon/digimon.repository';
import { resolveMonthlyTradesLeft } from './trades.service';
import {
  MONTHLY_WEB_TRADES_LIMIT,
  type CreateTradeOfferDto,
  type PendingTradesResponse,
  type TradeDigimonPreview,
  type TradeOfferView,
  type TradePartnerDto,
  type TradeStatus,
  type TradesRepositoryPort,
} from './trades.types';

function toDigimonPreview(d: UserDigimonWithSpecies): TradeDigimonPreview {
  return {
    id: d.digimonId,
    speciesId: d.speciesId,
    speciesName: d.species.name,
    nickname: d.nickname ?? d.species.name,
    level: d.level,
    generation: d.species.generation,
    attribute: d.species.attribute,
    type: d.species.type,
    spriteUrl: d.species.spriteUrl,
    totalStats: calculateTotalStats(d),
  };
}

export class TradesPrismaRepository implements TradesRepositoryPort {
  private async hydrateTrades(
    trades: {
      id: string;
      status: string;
      tradeType: string;
      createdAt: Date;
      completedAt: Date | null;
      senderUserId: string;
      receiverUserId: string;
      senderDigimonId: string;
      receiverDigimonId: string;
      sender: { id: string; username: string };
      receiver: { id: string; username: string };
    }[]
  ): Promise<TradeOfferView[]> {
    if (trades.length === 0) return [];

    const digimonIds = Array.from(
      new Set(trades.flatMap((t) => [t.senderDigimonId, t.receiverDigimonId]))
    );

    const digimons = await prisma.userDigimon.findMany({
      where: { digimonId: { in: digimonIds } },
      include: { species: true },
    });

    const previewMap = new Map(
      digimons.map((d) => [d.digimonId, toDigimonPreview(d)])
    );

    return trades.map((t) => ({
      id: t.id,
      status: t.status as TradeStatus,
      tradeType: t.tradeType,
      createdAt: t.createdAt.toISOString(),
      completedAt: t.completedAt ? t.completedAt.toISOString() : null,
      senderUser: { id: t.sender.id, username: t.sender.username },
      receiverUser: { id: t.receiver.id, username: t.receiver.username },
      senderDigimon: previewMap.get(t.senderDigimonId) ?? null,
      receiverDigimon: previewMap.get(t.receiverDigimonId) ?? null,
    }));
  }

  public async createOffer(
    userId: string,
    payload: CreateTradeOfferDto
  ): Promise<TradeOfferView> {
    const now = new Date();

    const created = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;

      const sender = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          username: true,
          monthlyWebTradesLeft: true,
          lastTradeResetDate: true,
        },
      });
      if (!sender) {
        throw new AppError('Usuario no encontrado', 404);
      }

      const senderQuota = resolveMonthlyTradesLeft(
        sender.monthlyWebTradesLeft,
        sender.lastTradeResetDate,
        now
      );
      if (senderQuota.left <= 0) {
        throw new AppError(
          'Has alcanzado el límite de 3 intercambios completados este mes.',
          400
        );
      }

      if (senderQuota.needsReset) {
        await tx.user.update({
          where: { id: userId },
          data: {
            monthlyWebTradesLeft: MONTHLY_WEB_TRADES_LIMIT,
            lastTradeResetDate: now,
          },
        });
      }

      const receiver = await tx.user.findUnique({
        where: { id: payload.receiverUserId },
        select: {
          id: true,
          username: true,
          monthlyWebTradesLeft: true,
          lastTradeResetDate: true,
        },
      });
      if (!receiver) {
        throw new AppError('Entrenador receptor no encontrado', 404);
      }

      const receiverQuota = resolveMonthlyTradesLeft(
        receiver.monthlyWebTradesLeft,
        receiver.lastTradeResetDate,
        now
      );
      if (receiverQuota.left <= 0) {
        throw new AppError(
          `${receiver.username} ya alcanzó su límite de 3 intercambios este mes.`,
          400
        );
      }

      const senderDigimon = await tx.userDigimon.findUnique({
        where: { digimonId: payload.senderDigimonId },
      });
      if (!senderDigimon || senderDigimon.userId !== userId) {
        throw new AppError('El Digimon ofrecido no pertenece a tu cuenta', 403);
      }
      if (senderDigimon.isWalking) {
        throw new AppError(
          'No puedes ofrecer un Digimon que está andando en el móvil',
          409
        );
      }

      const receiverDigimon = await tx.userDigimon.findUnique({
        where: { digimonId: payload.receiverDigimonId },
      });
      if (!receiverDigimon || receiverDigimon.userId !== payload.receiverUserId) {
        throw new AppError(
          'El Digimon solicitado no pertenece al entrenador receptor',
          404
        );
      }
      if (receiverDigimon.isWalking) {
        throw new AppError(
          'El Digimon solicitado está andando en el móvil y no puede intercambiarse',
          409
        );
      }

      const duplicate = await tx.trade.findFirst({
        where: {
          senderUserId: userId,
          receiverUserId: payload.receiverUserId,
          senderDigimonId: payload.senderDigimonId,
          receiverDigimonId: payload.receiverDigimonId,
          status: 'PENDING',
        },
      });
      if (duplicate) {
        throw new AppError('Ya existe una oferta pendiente idéntica', 409);
      }

      return tx.trade.create({
        data: {
          senderUserId: userId,
          receiverUserId: payload.receiverUserId,
          senderDigimonId: payload.senderDigimonId,
          receiverDigimonId: payload.receiverDigimonId,
          tradeType: 'WEB',
          status: 'PENDING',
        },
        include: {
          sender: { select: { id: true, username: true } },
          receiver: { select: { id: true, username: true } },
        },
      });
    });

    const [view] = await this.hydrateTrades([created]);
    return view;
  }

  public async getPendingTrades(userId: string): Promise<PendingTradesResponse> {
    const now = new Date();
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { monthlyWebTradesLeft: true, lastTradeResetDate: true },
    });
    if (!user) {
      throw new AppError('Usuario no encontrado', 404);
    }

    const quota = resolveMonthlyTradesLeft(
      user.monthlyWebTradesLeft,
      user.lastTradeResetDate,
      now
    );

    if (quota.needsReset) {
      await prisma.user.update({
        where: { id: userId },
        data: {
          monthlyWebTradesLeft: MONTHLY_WEB_TRADES_LIMIT,
          lastTradeResetDate: now,
        },
      });
    }

    const allTrades = await prisma.trade.findMany({
      where: {
        OR: [{ senderUserId: userId }, { receiverUserId: userId }],
      },
      include: {
        sender: { select: { id: true, username: true } },
        receiver: { select: { id: true, username: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });

    const hydrated = await this.hydrateTrades(allTrades);

    return {
      monthlyWebTradesLeft: quota.left,
      monthlyWebTradesLimit: MONTHLY_WEB_TRADES_LIMIT,
      incoming: hydrated.filter(
        (t) => t.status === 'PENDING' && t.receiverUser.id === userId
      ),
      outgoing: hydrated.filter(
        (t) => t.status === 'PENDING' && t.senderUser.id === userId
      ),
      history: hydrated.filter((t) => t.status !== 'PENDING').slice(0, 15),
    };
  }

  public async acceptTrade(
    userId: string,
    tradeId: string
  ): Promise<{ trade: TradeOfferView; monthlyWebTradesLeft: number }> {
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const initialTrade = await tx.trade.findUnique({
        where: { id: tradeId },
      });

      if (!initialTrade) {
        throw new AppError('Intercambio no encontrado', 404);
      }
      if (initialTrade.receiverUserId !== userId) {
        throw new AppError('Solo el receptor puede aceptar este intercambio', 403);
      }
      if (initialTrade.status !== 'PENDING') {
        throw new AppError('Este intercambio ya no está pendiente', 409);
      }

      const [firstId, secondId] = [
        initialTrade.senderUserId,
        initialTrade.receiverUserId,
      ].sort();

      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${firstId} FOR UPDATE`;
      if (secondId !== firstId) {
        await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${secondId} FOR UPDATE`;
      }

      const trade = await tx.trade.findUnique({
        where: { id: tradeId },
      });
      if (!trade || trade.status !== 'PENDING') {
        throw new AppError('Este intercambio ya no está pendiente', 409);
      }

      const [sender, receiver] = await Promise.all([
        tx.user.findUnique({
          where: { id: trade.senderUserId },
          select: {
            id: true,
            username: true,
            monthlyWebTradesLeft: true,
            lastTradeResetDate: true,
          },
        }),
        tx.user.findUnique({
          where: { id: trade.receiverUserId },
          select: {
            id: true,
            username: true,
            monthlyWebTradesLeft: true,
            lastTradeResetDate: true,
          },
        }),
      ]);

      if (!sender || !receiver) {
        throw new AppError('Uno de los entrenadores ya no existe', 404);
      }

      const senderQuota = resolveMonthlyTradesLeft(
        sender.monthlyWebTradesLeft,
        sender.lastTradeResetDate,
        now
      );
      const receiverQuota = resolveMonthlyTradesLeft(
        receiver.monthlyWebTradesLeft,
        receiver.lastTradeResetDate,
        now
      );

      if (receiverQuota.left <= 0) {
        throw new AppError(
          'Has alcanzado el límite de 3 intercambios completados este mes.',
          400
        );
      }
      if (senderQuota.left <= 0) {
        throw new AppError(
          `${sender.username} ya alcanzó su límite de 3 intercambios este mes.`,
          400
        );
      }

      const [senderDigimon, receiverDigimon] = await Promise.all([
        tx.userDigimon.findUnique({ where: { digimonId: trade.senderDigimonId } }),
        tx.userDigimon.findUnique({ where: { digimonId: trade.receiverDigimonId } }),
      ]);

      if (!senderDigimon || senderDigimon.userId !== trade.senderUserId) {
        throw new AppError('El Digimon ofrecido ya no pertenece al emisor', 409);
      }
      if (!receiverDigimon || receiverDigimon.userId !== trade.receiverUserId) {
        throw new AppError('El Digimon solicitado ya no te pertenece', 409);
      }
      if (senderDigimon.isWalking || receiverDigimon.isWalking) {
        throw new AppError(
          'No se puede completar el intercambio mientras una de las criaturas está andando en el móvil',
          409
        );
      }

      await Promise.all([
        tx.userDigimon.update({
          where: { digimonId: senderDigimon.digimonId },
          data: {
            userId: trade.receiverUserId,
            isFarmWalking: false,
            farmMap: 'default',
          },
        }),
        tx.userDigimon.update({
          where: { digimonId: receiverDigimon.digimonId },
          data: {
            userId: trade.senderUserId,
            isFarmWalking: false,
            farmMap: 'default',
          },
        }),
      ]);

      const nextSenderLeft = senderQuota.left - 1;
      const nextReceiverLeft = receiverQuota.left - 1;

      await Promise.all([
        tx.user.update({
          where: { id: sender.id },
          data: {
            monthlyWebTradesLeft: nextSenderLeft,
            lastTradeResetDate: now,
          },
        }),
        tx.user.update({
          where: { id: receiver.id },
          data: {
            monthlyWebTradesLeft: nextReceiverLeft,
            lastTradeResetDate: now,
          },
        }),
        tx.userEncyclopedia.createMany({
          data: [
            { userId: trade.receiverUserId, speciesId: senderDigimon.speciesId },
            { userId: trade.senderUserId, speciesId: receiverDigimon.speciesId },
          ],
          skipDuplicates: true,
        }),
      ]);

      const updatedTrade = await tx.trade.update({
        where: { id: trade.id },
        data: {
          status: 'ACCEPTED',
          completedAt: now,
        },
        include: {
          sender: { select: { id: true, username: true } },
          receiver: { select: { id: true, username: true } },
        },
      });

      return {
        updatedTrade,
        nextReceiverLeft,
      };
    });

    const [view] = await this.hydrateTrades([result.updatedTrade]);
    return {
      trade: view,
      monthlyWebTradesLeft: result.nextReceiverLeft,
    };
  }

  public async rejectTrade(
    userId: string,
    tradeId: string
  ): Promise<TradeOfferView> {
    const trade = await prisma.trade.findUnique({
      where: { id: tradeId },
    });

    if (!trade) {
      throw new AppError('Intercambio no encontrado', 404);
    }

    const isReceiver = trade.receiverUserId === userId;
    const isSender = trade.senderUserId === userId;

    if (!isReceiver && !isSender) {
      throw new AppError('No tienes permiso para modificar este intercambio', 403);
    }

    if (trade.status !== 'PENDING') {
      throw new AppError('Este intercambio ya fue procesado', 409);
    }

    const nextStatus: TradeStatus = isReceiver ? 'REJECTED' : 'CANCELLED';

    const updated = await prisma.trade.update({
      where: { id: tradeId },
      data: {
        status: nextStatus,
        completedAt: new Date(),
      },
      include: {
        sender: { select: { id: true, username: true } },
        receiver: { select: { id: true, username: true } },
      },
    });

    const [view] = await this.hydrateTrades([updated]);
    return view;
  }

  public async searchPartners(
    userId: string,
    usernameQuery: string
  ): Promise<TradePartnerDto[]> {
    const users = await prisma.user.findMany({
      where: {
        id: { not: userId },
        ...(usernameQuery
          ? {
              username: {
                contains: usernameQuery,
                mode: 'insensitive',
              },
            }
          : {}),
      },
      select: {
        id: true,
        username: true,
        digimons: {
          where: { isWalking: false },
          include: { species: true },
          take: 20,
        },
      },
      take: 10,
      orderBy: { username: 'asc' },
    });

    return users.map((u) => ({
      id: u.id,
      username: u.username,
      digimons: u.digimons.map(toDigimonPreview),
    }));
  }
}
