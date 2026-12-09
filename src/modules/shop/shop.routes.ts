import { Router } from 'express';
import { authMiddleware } from '../../middleware/authMiddleware';
import { ShopController } from './shop.controller';

export const shopRouter = Router();
shopRouter.get('/items', authMiddleware, ShopController.getItems);
shopRouter.post('/buy', authMiddleware, ShopController.buyItem);

export const userBalanceRouter = Router();
userBalanceRouter.get('/balance', authMiddleware, ShopController.getBalance);
