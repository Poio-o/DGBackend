import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { defaultShopService } from './shop.service';

export class ShopController {
  public static async getItems(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const category =
        typeof req.query.category === 'string' ? req.query.category : undefined;
      const items = await defaultShopService.getShopItems(category);

      res.status(200).json({
        status: 'success',
        data: items,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async getBalance(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) {
        throw new AppError('No autenticado', 401);
      }

      const balance = await defaultShopService.getUserBalance(userId);

      res.status(200).json({
        status: 'success',
        data: balance,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async buyItem(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) {
        throw new AppError('No autenticado', 401);
      }

      const { itemId, quantity } = req.body ?? {};
      const result = await defaultShopService.buyItem(userId, { itemId, quantity });

      res.status(200).json({
        status: 'success',
        message: 'Compra realizada correctamente',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}
