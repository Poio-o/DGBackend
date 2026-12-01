import { prisma } from '../../config/db';
import { AppError } from '../../utils/errors';
import type {
  BundleItemEntry,
  BuyItemResponseDto,
  CurrencyType,
  GrantedInventoryItemDto,
  ShopItemRecord,
  ShopRepositoryPort,
  UserBalanceDto,
} from './shop.types';

function normalizeCurrencyType(raw: unknown): CurrencyType {
  return raw === 'PREMIUM' ? 'PREMIUM' : 'FREE';
}

function parseBundleItems(raw: unknown): BundleItemEntry[] | null {
  if (!Array.isArray(raw)) return null;
  const parsed: BundleItemEntry[] = [];
  for (const entry of raw) {
    if (
      entry &&
      typeof entry === 'object' &&
      typeof (entry as { itemId?: unknown }).itemId === 'string' &&
      typeof (entry as { quantity?: unknown }).quantity === 'number'
    ) {
      parsed.push({
        itemId: (entry as { itemId: string }).itemId,
        quantity: (entry as { quantity: number }).quantity,
      });
    }
  }
  return parsed.length > 0 ? parsed : null;
}

function toShopItemRecord(row: Record<string, unknown>): ShopItemRecord {
  return {
    itemId: String(row.itemId),
    name: String(row.name),
    category: String(row.category),
    description: String(row.description),
    iconUrl: String(row.iconUrl),
    isStackable: Boolean(row.isStackable),
    maxStack: Number(row.maxStack),
    usablePlatform: String(row.usablePlatform),
    price: Number(row.price),
    currencyType: normalizeCurrencyType(row.currencyType),
    bundleItems: parseBundleItems(row.bundleItems),
  };
}

export class ShopPrismaRepository implements ShopRepositoryPort {
  public async findAllItems(): Promise<ShopItemRecord[]> {
    const rows = await prisma.item.findMany({
      orderBy: [{ category: 'asc' }, { price: 'asc' }],
    });
    return rows.map((row) => toShopItemRecord(row as unknown as Record<string, unknown>));
  }

  public async findUserBalance(userId: string): Promise<UserBalanceDto | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { freeCurrency: true, premiumCurrency: true },
    });
    if (!user) return null;
    return {
      freeCurrency: user.freeCurrency,
      premiumCurrency: user.premiumCurrency,
    };
  }

  public async executePurchaseTransaction(
    userId: string,
    itemId: string,
    quantity: number
  ): Promise<BuyItemResponseDto> {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, freeCurrency: true, premiumCurrency: true },
      });

      if (!user) {
        throw new AppError('Usuario no encontrado', 404);
      }

      const rawItem = await tx.item.findUnique({
        where: { itemId },
      });

      if (!rawItem) {
        throw new AppError('Producto no encontrado en la tienda', 404);
      }

      const item = toShopItemRecord(rawItem as unknown as Record<string, unknown>);
      if (item.price < 0) {
        throw new AppError('El precio del producto no es válido', 400);
      }

      const totalCost = item.price * quantity;
      const availableBalance =
        item.currencyType === 'PREMIUM' ? user.premiumCurrency : user.freeCurrency;

      if (availableBalance < totalCost) {
        const currencyLabel = item.currencyType === 'PREMIUM' ? 'Digirubíes' : 'Bits';
        throw new AppError(
          `Saldo insuficiente de ${currencyLabel}. Necesitas ${totalCost} y tienes ${availableBalance}.`,
          400
        );
      }

      const updatedUser = await tx.user.update({
        where: { id: userId },
        data:
          item.currencyType === 'PREMIUM'
            ? { premiumCurrency: { decrement: totalCost } }
            : { freeCurrency: { decrement: totalCost } },
        select: { freeCurrency: true, premiumCurrency: true },
      });

      const itemsToGrant =
        item.bundleItems && item.bundleItems.length > 0
          ? item.bundleItems.map((entry) => ({
              itemId: entry.itemId,
              quantity: entry.quantity * quantity,
            }))
          : [{ itemId: item.itemId, quantity }];

      const grantedItems: GrantedInventoryItemDto[] = [];

      for (const grant of itemsToGrant) {
        const catalogTarget = await tx.item.findUnique({
          where: { itemId: grant.itemId },
          select: { itemId: true, name: true, maxStack: true },
        });

        if (!catalogTarget) {
          throw new AppError(`El objeto incluido (${grant.itemId}) no existe en el catálogo`, 500);
        }

        const existingInv = await tx.userInventory.findUnique({
          where: {
            userId_itemId: {
              userId,
              itemId: grant.itemId,
            },
          },
        });

        const currentQty = existingInv?.quantity ?? 0;
        const nextQty = currentQty + grant.quantity;

        if (nextQty > catalogTarget.maxStack) {
          throw new AppError(
            `No puedes llevar más de ${catalogTarget.maxStack} unidades de ${catalogTarget.name}.`,
            400
          );
        }

        const savedInv = await tx.userInventory.upsert({
          where: {
            userId_itemId: {
              userId,
              itemId: grant.itemId,
            },
          },
          update: { quantity: nextQty },
          create: {
            userId,
            itemId: grant.itemId,
            quantity: grant.quantity,
          },
        });

        grantedItems.push({
          itemId: grant.itemId,
          quantityAdded: grant.quantity,
          newTotalQuantity: savedInv.quantity,
        });
      }

      return {
        purchasedItemId: item.itemId,
        quantity,
        currencyType: item.currencyType,
        totalCost,
        balance: {
          freeCurrency: updatedUser.freeCurrency,
          premiumCurrency: updatedUser.premiumCurrency,
        },
        grantedItems,
      };
    });
  }
}
