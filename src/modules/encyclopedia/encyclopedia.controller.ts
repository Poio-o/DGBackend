import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../../utils/errors';
import { EncyclopediaService } from './encyclopedia.service';

export class EncyclopediaController {
  public static async getEncyclopedia(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) {
        throw new AppError('No autenticado', 401);
      }

      const data = await EncyclopediaService.getUserEncyclopedia(userId);
      res.status(200).json({
        status: 'success',
        data,
      });
    } catch (error) {
      next(error);
    }
  }
}