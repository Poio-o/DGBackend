import type { DigimonTotalStats } from '../raising/raising.types';

export const MONTHLY_WEB_TRADES_LIMIT = 3;

export type TradeStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';

export interface TradeDigimonPreview {
  id: string;
  speciesId: string;
  speciesName: string;
  nickname: string;
  level: number;
  generation: string;
  attribute: string;
  type: string;
  spriteUrl: string;
  totalStats: DigimonTotalStats;
}

export interface TradeUserRef {
  id: string;
  username: string;
}

export interface TradeOfferView {
  id: string;
  status: TradeStatus;
  tradeType: string;
  createdAt: string;
  completedAt: string | null;
  senderUser: TradeUserRef;
  receiverUser: TradeUserRef;
  senderDigimon: TradeDigimonPreview | null;
  receiverDigimon: TradeDigimonPreview | null;
}

export interface PendingTradesResponse {
  monthlyWebTradesLeft: number;
  monthlyWebTradesLimit: number;
  incoming: TradeOfferView[];
  outgoing: TradeOfferView[];
  history: TradeOfferView[];
}

export interface CreateTradeOfferDto {
  receiverUserId: string;
  senderDigimonId: string;
  receiverDigimonId: string;
}

export interface TradeActionDto {
  tradeId: string;
}

export interface TradePartnerDto {
  id: string;
  username: string;
  digimons: TradeDigimonPreview[];
}

export interface TradesRepositoryPort {
  createOffer(userId: string, payload: CreateTradeOfferDto): Promise<TradeOfferView>;
  getPendingTrades(userId: string): Promise<PendingTradesResponse>;
  acceptTrade(
    userId: string,
    tradeId: string
  ): Promise<{ trade: TradeOfferView; monthlyWebTradesLeft: number }>;
  rejectTrade(userId: string, tradeId: string): Promise<TradeOfferView>;
  searchPartners(userId: string, usernameQuery: string): Promise<TradePartnerDto[]>;
}
