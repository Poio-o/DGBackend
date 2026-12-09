import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { defaultSyncService } from './sync.service';

export class SyncController {
  public static async syncWalker(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) {
        throw new AppError('No autenticado', 401);
      }

      const result = await defaultSyncService.syncWalker(userId, req.body ?? {});
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
}
