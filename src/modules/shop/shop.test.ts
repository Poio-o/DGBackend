import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AppError } from '../../utils/errors';
import { ShopService } from './shop.service';
import type {
  BuyItemResponseDto,
  GrantedInventoryItemDto,
  ShopItemRecord,
  ShopRepositoryPort,
  UserBalanceDto,
} from './shop.types';

class InMemoryShopRepository implements ShopRepositoryPort {
  private readonly items = new Map<string, ShopItemRecord>();
  private readonly users = new Map<string, UserBalanceDto>();
  private readonly inventory = new Map<string, number>();
  private lockQueue: Promise<void> = Promise.resolve();

  constructor(
    initialItems: ShopItemRecord[],
    initialUsers: Record<string, UserBalanceDto>
  ) {
    for (const item of initialItems) {
      this.items.set(item.itemId, item);
    }
    for (const [userId, balance] of Object.entries(initialUsers)) {
      this.users.set(userId, { ...balance });
    }
  }

  public getInventoryQty(userId: string, itemId: string): number {
    return this.inventory.get(`${userId}:${itemId}`) ?? 0;
  }

  public async findAllItems(): Promise<ShopItemRecord[]> {
    return Array.from(this.items.values());
  }

  public async findUserBalance(userId: string): Promise<UserBalanceDto | null> {
    const user = this.users.get(userId);
    return user ? { ...user } : null;
  }

  public async executePurchaseTransaction(
    userId: string,
    itemId: string,
    quantity: number
  ): Promise<BuyItemResponseDto> {
    let release!: () => void;
    const prevLock = this.lockQueue;
    this.lockQueue = new Promise<void>((resolve) => {
      release = resolve;
    });

    await prevLock;
    try {
      const user = this.users.get(userId);
      if (!user) throw new AppError('Usuario no encontrado', 404);

      const item = this.items.get(itemId);
      if (!item) throw new AppError('Producto no encontrado en la tienda', 404);

      await new Promise((resolve) => setTimeout(resolve, 10));

      const totalCost = item.price * quantity;
      const available =
        item.currencyType === 'PREMIUM' ? user.premiumCurrency : user.freeCurrency;

      if (available < totalCost) {
        const label = item.currencyType === 'PREMIUM' ? 'Digirubíes' : 'Bits';
        throw new AppError(
          `Saldo insuficiente de ${label}. Necesitas ${totalCost} y tienes ${available}.`,
          400
        );
      }

      if (item.currencyType === 'PREMIUM') {
        user.premiumCurrency -= totalCost;
      } else {
        user.freeCurrency -= totalCost;
      }

      const grants =
        item.bundleItems && item.bundleItems.length > 0
          ? item.bundleItems.map((entry) => ({
              itemId: entry.itemId,
              quantity: entry.quantity * quantity,
            }))
          : [{ itemId: item.itemId, quantity }];

      const grantedItems: GrantedInventoryItemDto[] = [];
      for (const grant of grants) {
        const target = this.items.get(grant.itemId);
        if (!target) {
          throw new AppError(`El objeto incluido (${grant.itemId}) no existe en el catálogo`, 500);
        }
        const key = `${userId}:${grant.itemId}`;
        const currentQty = this.inventory.get(key) ?? 0;
        const nextQty = currentQty + grant.quantity;
        if (nextQty > target.maxStack) {
          throw new AppError(
            `No puedes llevar más de ${target.maxStack} unidades de ${target.name}.`,
            400
          );
        }
        this.inventory.set(key, nextQty);
        grantedItems.push({
          itemId: grant.itemId,
          quantityAdded: grant.quantity,
          newTotalQuantity: nextQty,
        });
      }

      return {
        purchasedItemId: item.itemId,
        quantity,
        currencyType: item.currencyType,
        totalCost,
        balance: { ...user },
        grantedItems,
      };
    } finally {
      release();
    }
  }
}

function createSampleCatalog(): ShopItemRecord[] {
  return [
    {
      itemId: 'meat_giant',
      name: 'Carne Gigante',
      category: 'COMIDA',
      description: 'Carne jugosa',
      iconUrl: '/assets/shop/meat_giant.png',
      isStackable: true,
      maxStack: 99,
      usablePlatform: 'AMBAS',
      price: 100,
      currencyType: 'FREE',
      bundleItems: null,
    },
    {
      itemId: 'apple_digital',
      name: 'Manzana Digital',
      category: 'COMIDA',
      description: 'Fruta refrescante',
      iconUrl: '/assets/shop/apple_digital.png',
      isStackable: true,
      maxStack: 99,
      usablePlatform: 'AMBAS',
      price: 50,
      currencyType: 'FREE',
      bundleItems: null,
    },
    {
      itemId: 'fish_digital',
      name: 'Pescado Digi',
      category: 'COMIDA',
      description: 'Pescado fresco',
      iconUrl: '/assets/shop/fish_digital.png',
      isStackable: true,
      maxStack: 99,
      usablePlatform: 'AMBAS',
      price: 40,
      currencyType: 'FREE',
      bundleItems: null,
    },
    {
      itemId: 'pack_farmer_starter',
      name: 'Paquete del granjero principiante',
      category: 'PAQUETE_INICIO',
      description: '10 carnes, 15 manzanas, 20 pescados',
      iconUrl: '/assets/shop/pack_farmer_starter.png',
      isStackable: true,
      maxStack: 99,
      usablePlatform: 'WEB',
      price: 250,
      currencyType: 'PREMIUM',
      bundleItems: [
        { itemId: 'meat_giant', quantity: 10 },
        { itemId: 'apple_digital', quantity: 15 },
        { itemId: 'fish_digital', quantity: 20 },
      ],
    },
  ];
}

describe('ShopService - Economía y Compras Seguras [SUB-14-2]', () => {
  it('devuelve el catálogo enriquecido con nombres de los objetos de cada paquete', async () => {
    const repo = new InMemoryShopRepository(createSampleCatalog(), {
      user_1: { freeCurrency: 500, premiumCurrency: 300 },
    });
    const service = new ShopService(repo);

    const packs = await service.getShopItems('PAQUETE_INICIO');
    assert.equal(packs.length, 1);
    assert.equal(packs[0].currencyType, 'PREMIUM');
    assert.deepEqual(packs[0].bundleItems, [
      { itemId: 'meat_giant', quantity: 10, name: 'Carne Gigante' },
      { itemId: 'apple_digital', quantity: 15, name: 'Manzana Digital' },
      { itemId: 'fish_digital', quantity: 20, name: 'Pescado Digi' },
    ]);
  });

  it('descuenta Bits en compras FREE y añade las unidades al inventario', async () => {
    const repo = new InMemoryShopRepository(createSampleCatalog(), {
      user_1: { freeCurrency: 500, premiumCurrency: 0 },
    });
    const service = new ShopService(repo);

    const result = await service.buyItem('user_1', { itemId: 'meat_giant', quantity: 3 });

    assert.equal(result.currencyType, 'FREE');
    assert.equal(result.totalCost, 300);
    assert.deepEqual(result.balance, { freeCurrency: 200, premiumCurrency: 0 });
    assert.equal(repo.getInventoryQty('user_1', 'meat_giant'), 3);
  });

  it('descuenta Digirubíes al comprar un paquete de inicio y entrega todo su contenido', async () => {
    const repo = new InMemoryShopRepository(createSampleCatalog(), {
      user_1: { freeCurrency: 500, premiumCurrency: 300 },
    });
    const service = new ShopService(repo);

    const result = await service.buyItem('user_1', {
      itemId: 'pack_farmer_starter',
      quantity: 1,
    });

    assert.equal(result.currencyType, 'PREMIUM');
    assert.equal(result.totalCost, 250);
    assert.deepEqual(result.balance, { freeCurrency: 500, premiumCurrency: 50 });
    assert.equal(repo.getInventoryQty('user_1', 'meat_giant'), 10);
    assert.equal(repo.getInventoryQty('user_1', 'apple_digital'), 15);
    assert.equal(repo.getInventoryQty('user_1', 'fish_digital'), 20);
  });

  it('rechaza con HTTP 400 si el saldo es insuficiente sin modificar el saldo ni el inventario', async () => {
    const repo = new InMemoryShopRepository(createSampleCatalog(), {
      user_1: { freeCurrency: 50, premiumCurrency: 100 },
    });
    const service = new ShopService(repo);

    await assert.rejects(
      () => service.buyItem('user_1', { itemId: 'pack_farmer_starter', quantity: 1 }),
      (err: unknown) => err instanceof AppError && err.statusCode === 400
    );

    const balance = await service.getUserBalance('user_1');
    assert.deepEqual(balance, { freeCurrency: 50, premiumCurrency: 100 });
    assert.equal(repo.getInventoryQty('user_1', 'meat_giant'), 0);
  });

  it('evita doble gasto ante compras concurrentes paralelas', async () => {
    const repo = new InMemoryShopRepository(createSampleCatalog(), {
      user_1: { freeCurrency: 500, premiumCurrency: 250 },
    });
    const service = new ShopService(repo);

    const outcomes = await Promise.allSettled([
      service.buyItem('user_1', { itemId: 'pack_farmer_starter', quantity: 1 }),
      service.buyItem('user_1', { itemId: 'pack_farmer_starter', quantity: 1 }),
      service.buyItem('user_1', { itemId: 'pack_farmer_starter', quantity: 1 }),
      service.buyItem('user_1', { itemId: 'pack_farmer_starter', quantity: 1 }),
      service.buyItem('user_1', { itemId: 'pack_farmer_starter', quantity: 1 }),
    ]);

    const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
    const rejected = outcomes.filter((o) => o.status === 'rejected');

    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 4);

    const balance = await service.getUserBalance('user_1');
    assert.deepEqual(balance, { freeCurrency: 500, premiumCurrency: 0 });
    assert.equal(repo.getInventoryQty('user_1', 'meat_giant'), 10);
  });
});
