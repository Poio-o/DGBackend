import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { defaultTradesService } from './trades.service';

export class TradesController {
  public static async createOffer(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) {
        throw new AppError('No autenticado', 401);
      }

      const trade = await defaultTradesService.createOffer(userId, req.body ?? {});

      res.status(201).json({
        status: 'success',
        message: 'Oferta de intercambio enviada',
        data: trade,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async getPending(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) {
        throw new AppError('No autenticado', 401);
      }

      const data = await defaultTradesService.getPendingTrades(userId);

      res.status(200).json({
        status: 'success',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async accept(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) {
        throw new AppError('No autenticado', 401);
      }

      const result = await defaultTradesService.acceptTrade(
        userId,
        req.body?.tradeId
      );

      res.status(200).json({
        status: 'success',
        message: 'Intercambio completado correctamente',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async reject(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) {
        throw new AppError('No autenticado', 401);
      }

      const trade = await defaultTradesService.rejectTrade(
        userId,
        req.body?.tradeId
      );

      res.status(200).json({
        status: 'success',
        message: 'Intercambio actualizado',
        data: trade,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async searchPartners(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) {
        throw new AppError('No autenticado', 401);
      }

      const partners = await defaultTradesService.searchPartners(
        userId,
        req.query.username
      );

      res.status(200).json({
        status: 'success',
        data: partners,
      });
    } catch (error) {
      next(error);
    }
  }
}
