import { AppError } from '../../utils/errors';
import { ShopPrismaRepository } from './shop.repository';
import type {
  BuyItemRequestDto,
  BuyItemResponseDto,
  ShopItemDto,
  ShopRepositoryPort,
  UserBalanceDto,
} from './shop.types';

export class ShopService {
  private readonly repository: ShopRepositoryPort;

  constructor(repository: ShopRepositoryPort = new ShopPrismaRepository()) {
    this.repository = repository;
  }

  public async getShopItems(category?: string): Promise<ShopItemDto[]> {
    const allItems = await this.repository.findAllItems();
    const nameById = new Map(allItems.map((item) => [item.itemId, item.name]));

    const filtered = category
      ? allItems.filter((item) => item.category.toUpperCase() === category.trim().toUpperCase())
      : allItems;

    return filtered.map((item) => ({
      ...item,
      bundleItems: item.bundleItems
        ? item.bundleItems.map((entry) => ({
            ...entry,
            name: nameById.get(entry.itemId) ?? entry.itemId,
          }))
        : null,
    }));
  }

  public async getUserBalance(userId: string): Promise<UserBalanceDto> {
    const balance = await this.repository.findUserBalance(userId);
    if (!balance) {
      throw new AppError('Usuario no encontrado', 404);
    }
    return balance;
  }

  public async buyItem(
    userId: string,
    payload: BuyItemRequestDto
  ): Promise<BuyItemResponseDto> {
    const itemId = typeof payload?.itemId === 'string' ? payload.itemId.trim() : '';
    if (!itemId) {
      throw new AppError('El identificador del producto es obligatorio', 400);
    }

    const rawQty = payload.quantity ?? 1;
    if (
      typeof rawQty !== 'number' ||
      !Number.isInteger(rawQty) ||
      rawQty < 1 ||
      rawQty > 99
    ) {
      throw new AppError('La cantidad debe ser un número entero entre 1 y 99', 400);
    }

    return this.repository.executePurchaseTransaction(userId, itemId, rawQty);
  }
}

export const defaultShopService = new ShopService();
