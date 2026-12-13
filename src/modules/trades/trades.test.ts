import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AppError } from '../../utils/errors';
import { TradesService, resolveMonthlyTradesLeft } from './trades.service';
import {
  MONTHLY_WEB_TRADES_LIMIT,
  type CreateTradeOfferDto,
  type PendingTradesResponse,
  type TradeDigimonPreview,
  type TradeOfferView,
  type TradePartnerDto,
  type TradesRepositoryPort,
} from './trades.types';

interface MemUser {
  id: string;
  username: string;
  monthlyWebTradesLeft: number;
  lastTradeResetDate: Date | null;
}

interface MemDigimon extends TradeDigimonPreview {
  userId: string;
  isWalking: boolean;
}

interface MemTrade {
  id: string;
  senderUserId: string;
  receiverUserId: string;
  senderDigimonId: string;
  receiverDigimonId: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';
  createdAt: Date;
  completedAt: Date | null;
}

class InMemoryTradesRepository implements TradesRepositoryPort {
  private readonly users = new Map<string, MemUser>();
  private readonly digimons = new Map<string, MemDigimon>();
  private readonly trades = new Map<string, MemTrade>();
  private seq = 1;

  constructor(users: MemUser[], digimons: MemDigimon[]) {
    for (const u of users) this.users.set(u.id, { ...u });
    for (const d of digimons) this.digimons.set(d.id, { ...d });
  }

  public getOwner(digimonId: string): string | undefined {
    return this.digimons.get(digimonId)?.userId;
  }

  private toView(t: MemTrade): TradeOfferView {
    const sender = this.users.get(t.senderUserId)!;
    const receiver = this.users.get(t.receiverUserId)!;
    return {
      id: t.id,
      status: t.status,
      tradeType: 'WEB',
      createdAt: t.createdAt.toISOString(),
      completedAt: t.completedAt ? t.completedAt.toISOString() : null,
      senderUser: { id: sender.id, username: sender.username },
      receiverUser: { id: receiver.id, username: receiver.username },
      senderDigimon: this.digimons.get(t.senderDigimonId) ?? null,
      receiverDigimon: this.digimons.get(t.receiverDigimonId) ?? null,
    };
  }

  public async createOffer(
    userId: string,
    payload: CreateTradeOfferDto
  ): Promise<TradeOfferView> {
    const sender = this.users.get(userId);
    const receiver = this.users.get(payload.receiverUserId);
    if (!sender) throw new AppError('Usuario no encontrado', 404);
    if (!receiver) throw new AppError('Entrenador receptor no encontrado', 404);

    const senderQuota = resolveMonthlyTradesLeft(
      sender.monthlyWebTradesLeft,
      sender.lastTradeResetDate
    );
    if (senderQuota.left <= 0) {
      throw new AppError(
        'Has alcanzado el límite de 3 intercambios completados este mes.',
        400
      );
    }

    const senderDigi = this.digimons.get(payload.senderDigimonId);
    if (!senderDigi || senderDigi.userId !== userId) {
      throw new AppError('El Digimon ofrecido no pertenece a tu cuenta', 403);
    }
    if (senderDigi.isWalking) {
      throw new AppError('No puedes ofrecer un Digimon que está andando en el móvil', 409);
    }

    const receiverDigi = this.digimons.get(payload.receiverDigimonId);
    if (!receiverDigi || receiverDigi.userId !== payload.receiverUserId) {
      throw new AppError('El Digimon solicitado no pertenece al entrenador receptor', 404);
    }
    if (receiverDigi.isWalking) {
      throw new AppError('El Digimon solicitado está andando en el móvil', 409);
    }

    const trade: MemTrade = {
      id: `trade_${this.seq++}`,
      senderUserId: userId,
      receiverUserId: payload.receiverUserId,
      senderDigimonId: payload.senderDigimonId,
      receiverDigimonId: payload.receiverDigimonId,
      status: 'PENDING',
      createdAt: new Date(),
      completedAt: null,
    };
    this.trades.set(trade.id, trade);
    return this.toView(trade);
  }

  public async getPendingTrades(userId: string): Promise<PendingTradesResponse> {
    const user = this.users.get(userId)!;
    const quota = resolveMonthlyTradesLeft(
      user.monthlyWebTradesLeft,
      user.lastTradeResetDate
    );
    const list = Array.from(this.trades.values())
      .filter((t) => t.senderUserId === userId || t.receiverUserId === userId)
      .map((t) => this.toView(t));

    return {
      monthlyWebTradesLeft: quota.left,
      monthlyWebTradesLimit: MONTHLY_WEB_TRADES_LIMIT,
      incoming: list.filter((t) => t.status === 'PENDING' && t.receiverUser.id === userId),
      outgoing: list.filter((t) => t.status === 'PENDING' && t.senderUser.id === userId),
      history: list.filter((t) => t.status !== 'PENDING'),
    };
  }

  public async acceptTrade(
    userId: string,
    tradeId: string
  ): Promise<{ trade: TradeOfferView; monthlyWebTradesLeft: number }> {
    const trade = this.trades.get(tradeId);
    if (!trade) throw new AppError('Intercambio no encontrado', 404);
    if (trade.receiverUserId !== userId) {
      throw new AppError('Solo el receptor puede aceptar este intercambio', 403);
    }
    if (trade.status !== 'PENDING') {
      throw new AppError('Este intercambio ya no está pendiente', 409);
    }

    const sender = this.users.get(trade.senderUserId)!;
    const receiver = this.users.get(trade.receiverUserId)!;

    const sQuota = resolveMonthlyTradesLeft(
      sender.monthlyWebTradesLeft,
      sender.lastTradeResetDate
    );
    const rQuota = resolveMonthlyTradesLeft(
      receiver.monthlyWebTradesLeft,
      receiver.lastTradeResetDate
    );
    if (rQuota.left <= 0 || sQuota.left <= 0) {
      throw new AppError('Límite mensual de intercambios alcanzado', 400);
    }

    const sDigi = this.digimons.get(trade.senderDigimonId)!;
    const rDigi = this.digimons.get(trade.receiverDigimonId)!;
    if (sDigi.isWalking || rDigi.isWalking) {
      throw new AppError('Una de las criaturas está andando en el móvil', 409);
    }

    sDigi.userId = receiver.id;
    rDigi.userId = sender.id;
    sender.monthlyWebTradesLeft = sQuota.left - 1;
    sender.lastTradeResetDate = new Date();
    receiver.monthlyWebTradesLeft = rQuota.left - 1;
    receiver.lastTradeResetDate = new Date();
    trade.status = 'ACCEPTED';
    trade.completedAt = new Date();

    return {
      trade: this.toView(trade),
      monthlyWebTradesLeft: receiver.monthlyWebTradesLeft,
    };
  }

  public async rejectTrade(userId: string, tradeId: string): Promise<TradeOfferView> {
    const trade = this.trades.get(tradeId);
    if (!trade) throw new AppError('Intercambio no encontrado', 404);
    if (trade.receiverUserId !== userId && trade.senderUserId !== userId) {
      throw new AppError('No tienes permiso', 403);
    }
    if (trade.status !== 'PENDING') {
      throw new AppError('Este intercambio ya fue procesado', 409);
    }
    trade.status = trade.receiverUserId === userId ? 'REJECTED' : 'CANCELLED';
    trade.completedAt = new Date();
    return this.toView(trade);
  }

  public async searchPartners(
    userId: string,
    usernameQuery: string
  ): Promise<TradePartnerDto[]> {
    return Array.from(this.users.values())
      .filter(
        (u) =>
          u.id !== userId &&
          u.username.toLowerCase().includes(usernameQuery.toLowerCase())
      )
      .map((u) => ({
        id: u.id,
        username: u.username,
        digimons: Array.from(this.digimons.values()).filter(
          (d) => d.userId === u.id && !d.isWalking
        ),
      }));
  }
}

function makeDigimon(id: string, userId: string, name: string, isWalking = false): MemDigimon {
  return {
    id,
    userId,
    speciesId: `sp_${name.toLowerCase()}`,
    speciesName: name,
    nickname: name,
    level: 10,
    generation: 'Rookie',
    attribute: 'Vaccine',
    type: 'Dragon',
    spriteUrl: '',
    isWalking,
    totalStats: {
      totalHp: 1000,
      totalSp: 400,
      totalAtk: 500,
      totalDef: 450,
      totalInt: 300,
      totalSpi: 350,
      totalSpd: 420,
    },
  };
}

describe('TradesService - Intercambio Online y Límite Mensual [SUB-20-1]', () => {
  it('resetea automáticamente el cupo a 3/3 al cambiar de mes', () => {
    const jan = new Date(Date.UTC(2026, 0, 15));
    const feb = new Date(Date.UTC(2026, 1, 1));

    const sameMonth = resolveMonthlyTradesLeft(0, jan, new Date(Date.UTC(2026, 0, 28)));
    assert.deepEqual(sameMonth, { left: 0, needsReset: false });

    const nextMonth = resolveMonthlyTradesLeft(0, jan, feb);
    assert.deepEqual(nextMonth, { left: 3, needsReset: true });
  });

  it('intercambia la titularidad de ambos Digimons al aceptar y descuenta 1 intercambio a ambos', async () => {
    const now = new Date();
    const repo = new InMemoryTradesRepository(
      [
        { id: 'u1', username: 'tai', monthlyWebTradesLeft: 3, lastTradeResetDate: now },
        { id: 'u2', username: 'matt', monthlyWebTradesLeft: 2, lastTradeResetDate: now },
      ],
      [
        makeDigimon('d1', 'u1', 'Agumon'),
        makeDigimon('d2', 'u2', 'Gabumon'),
      ]
    );
    const service = new TradesService(repo);

    const offer = await service.createOffer('u1', {
      receiverUserId: 'u2',
      senderDigimonId: 'd1',
      receiverDigimonId: 'd2',
    });

    assert.equal(offer.status, 'PENDING');

    const accepted = await service.acceptTrade('u2', offer.id);
    assert.equal(accepted.trade.status, 'ACCEPTED');
    assert.equal(accepted.monthlyWebTradesLeft, 1);
    assert.equal(repo.getOwner('d1'), 'u2');
    assert.equal(repo.getOwner('d2'), 'u1');
  });

  it('bloquea con HTTP 409 si alguno de los Digimons está en paseo móvil (isWalking)', async () => {
    const now = new Date();
    const repo = new InMemoryTradesRepository(
      [
        { id: 'u1', username: 'tai', monthlyWebTradesLeft: 3, lastTradeResetDate: now },
        { id: 'u2', username: 'matt', monthlyWebTradesLeft: 3, lastTradeResetDate: now },
      ],
      [
        makeDigimon('d1', 'u1', 'Agumon', true),
        makeDigimon('d2', 'u2', 'Gabumon', false),
      ]
    );
    const service = new TradesService(repo);

    await assert.rejects(
      () =>
        service.createOffer('u1', {
          receiverUserId: 'u2',
          senderDigimonId: 'd1',
          receiverDigimonId: 'd2',
        }),
      (err: unknown) => err instanceof AppError && err.statusCode === 409
    );
  });

  it('bloquea con HTTP 400 si el usuario ya consumió sus 3 intercambios del mes', async () => {
    const now = new Date();
    const repo = new InMemoryTradesRepository(
      [
        { id: 'u1', username: 'tai', monthlyWebTradesLeft: 0, lastTradeResetDate: now },
        { id: 'u2', username: 'matt', monthlyWebTradesLeft: 3, lastTradeResetDate: now },
      ],
      [
        makeDigimon('d1', 'u1', 'Agumon'),
        makeDigimon('d2', 'u2', 'Gabumon'),
      ]
    );
    const service = new TradesService(repo);

    await assert.rejects(
      () =>
        service.createOffer('u1', {
          receiverUserId: 'u2',
          senderDigimonId: 'd1',
          receiverDigimonId: 'd2',
        }),
      (err: unknown) => err instanceof AppError && err.statusCode === 400
    );
  });

  it('permite rechazar al receptor y cancelar al emisor', async () => {
    const now = new Date();
    const repo = new InMemoryTradesRepository(
      [
        { id: 'u1', username: 'tai', monthlyWebTradesLeft: 3, lastTradeResetDate: now },
        { id: 'u2', username: 'matt', monthlyWebTradesLeft: 3, lastTradeResetDate: now },
      ],
      [
        makeDigimon('d1', 'u1', 'Agumon'),
        makeDigimon('d2', 'u2', 'Gabumon'),
      ]
    );
    const service = new TradesService(repo);

    const o1 = await service.createOffer('u1', {
      receiverUserId: 'u2',
      senderDigimonId: 'd1',
      receiverDigimonId: 'd2',
    });
    const rejected = await service.rejectTrade('u2', o1.id);
    assert.equal(rejected.status, 'REJECTED');

    const o2 = await service.createOffer('u1', {
      receiverUserId: 'u2',
      senderDigimonId: 'd1',
      receiverDigimonId: 'd2',
    });
    const cancelled = await service.rejectTrade('u1', o2.id);
    assert.equal(cancelled.status, 'CANCELLED');
  });
});
