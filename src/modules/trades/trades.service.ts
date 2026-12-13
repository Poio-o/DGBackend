import { AppError } from '../../utils/errors';
import { TradesPrismaRepository } from './trades.repository';
import {
  MONTHLY_WEB_TRADES_LIMIT,
  type CreateTradeOfferDto,
  type PendingTradesResponse,
  type TradeOfferView,
  type TradePartnerDto,
  type TradesRepositoryPort,
} from './trades.types';

export function resolveMonthlyTradesLeft(
  storedLeft: number,
  lastResetDate: Date | null,
  now: Date = new Date()
): { left: number; needsReset: boolean } {
  if (!lastResetDate) {
    return { left: MONTHLY_WEB_TRADES_LIMIT, needsReset: true };
  }

  const sameMonth =
    lastResetDate.getUTCFullYear() === now.getUTCFullYear() &&
    lastResetDate.getUTCMonth() === now.getUTCMonth();

  if (!sameMonth) {
    return { left: MONTHLY_WEB_TRADES_LIMIT, needsReset: true };
  }

  return {
    left: Math.max(0, Math.min(MONTHLY_WEB_TRADES_LIMIT, storedLeft)),
    needsReset: false,
  };
}

export class TradesService {
  private readonly repository: TradesRepositoryPort;

  constructor(repository: TradesRepositoryPort = new TradesPrismaRepository()) {
    this.repository = repository;
  }

  public async createOffer(
    userId: string,
    rawPayload: Partial<CreateTradeOfferDto>
  ): Promise<TradeOfferView> {
    const receiverUserId =
      typeof rawPayload?.receiverUserId === 'string'
        ? rawPayload.receiverUserId.trim()
        : '';
    const senderDigimonId =
      typeof rawPayload?.senderDigimonId === 'string'
        ? rawPayload.senderDigimonId.trim()
        : '';
    const receiverDigimonId =
      typeof rawPayload?.receiverDigimonId === 'string'
        ? rawPayload.receiverDigimonId.trim()
        : '';

    if (!receiverUserId || !senderDigimonId || !receiverDigimonId) {
      throw new AppError(
        'Debes indicar el entrenador receptor, tu Digimon y el Digimon solicitado',
        400
      );
    }

    if (receiverUserId === userId) {
      throw new AppError('No puedes enviarte un intercambio a ti mismo', 400);
    }

    if (senderDigimonId === receiverDigimonId) {
      throw new AppError('No puedes intercambiar el mismo Digimon', 400);
    }

    return this.repository.createOffer(userId, {
      receiverUserId,
      senderDigimonId,
      receiverDigimonId,
    });
  }

  public async getPendingTrades(userId: string): Promise<PendingTradesResponse> {
    return this.repository.getPendingTrades(userId);
  }

  public async acceptTrade(
    userId: string,
    rawTradeId: unknown
  ): Promise<{ trade: TradeOfferView; monthlyWebTradesLeft: number }> {
    const tradeId = typeof rawTradeId === 'string' ? rawTradeId.trim() : '';
    if (!tradeId) {
      throw new AppError('El identificador del intercambio es obligatorio', 400);
    }
    return this.repository.acceptTrade(userId, tradeId);
  }

  public async rejectTrade(
    userId: string,
    rawTradeId: unknown
  ): Promise<TradeOfferView> {
    const tradeId = typeof rawTradeId === 'string' ? rawTradeId.trim() : '';
    if (!tradeId) {
      throw new AppError('El identificador del intercambio es obligatorio', 400);
    }
    return this.repository.rejectTrade(userId, tradeId);
  }

  public async searchPartners(
    userId: string,
    rawQuery: unknown
  ): Promise<TradePartnerDto[]> {
    const query = typeof rawQuery === 'string' ? rawQuery.trim() : '';
    return this.repository.searchPartners(userId, query);
  }
}

export const defaultTradesService = new TradesService();
