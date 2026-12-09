export type CurrencyType = 'FREE' | 'PREMIUM';

export interface BundleItemEntry {
  itemId: string;
  quantity: number;
  name?: string;
}

export interface ShopItemRecord {
  itemId: string;
  name: string;
  category: string;
  description: string;
  iconUrl: string;
  isStackable: boolean;
  maxStack: number;
  usablePlatform: string;
  price: number;
  currencyType: CurrencyType;
  bundleItems: BundleItemEntry[] | null;
}

export interface ShopItemDto {
  itemId: string;
  name: string;
  category: string;
  description: string;
  iconUrl: string;
  isStackable: boolean;
  maxStack: number;
  usablePlatform: string;
  price: number;
  currencyType: CurrencyType;
  bundleItems: BundleItemEntry[] | null;
}

export interface UserBalanceDto {
  freeCurrency: number;
  premiumCurrency: number;
}

export interface BuyItemRequestDto {
  itemId: string;
  quantity?: number;
}

export interface GrantedInventoryItemDto {
  itemId: string;
  quantityAdded: number;
  newTotalQuantity: number;
}

export interface BuyItemResponseDto {
  purchasedItemId: string;
  quantity: number;
  currencyType: CurrencyType;
  totalCost: number;
  balance: UserBalanceDto;
  grantedItems: GrantedInventoryItemDto[];
}

export interface ShopRepositoryPort {
  findAllItems(): Promise<ShopItemRecord[]>;
  findUserBalance(userId: string): Promise<UserBalanceDto | null>;
  executePurchaseTransaction(
    userId: string,
    itemId: string,
    quantity: number
  ): Promise<BuyItemResponseDto>;
}
