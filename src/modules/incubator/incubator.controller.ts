import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../../utils/errors';
import { IncubatorService } from './incubator.service';

export class IncubatorController {
  public static async getState(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const data = await IncubatorService.getIncubatorState(userId);
      res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  }

  public static async getStarters(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await IncubatorService.getStarterEggs();
      res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  }

  public static async claimStarter(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const data = await IncubatorService.claimStarterEgg(userId, req.body?.eggItemId);
      res.status(201).json({
        status: 'success',
        message: 'Huevo inicial colocado en la incubadora',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async placeEgg(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const data = await IncubatorService.placeEgg(userId, req.body ?? {});
      res.status(200).json({
        status: 'success',
        message: 'Huevo colocado en la incubadora',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async contributeSteps(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const data = await IncubatorService.contributeSteps(userId, req.body?.steps);
      res.status(200).json({
        status: 'success',
        message: 'Pasos aplicados a la incubadora',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async hatchEgg(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const data = await IncubatorService.hatchSlot(userId, req.body?.slotNumber);
      res.status(201).json({
        status: 'success',
        message: `¡Ha nacido ${data.digimon.speciesName}!`,
        data,
      });
    } catch (error) {
      next(error);
    }
  }
}