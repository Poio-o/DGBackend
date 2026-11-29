import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../../utils/errors';
import { EvolutionService } from './evolution.service';
import type { EvolutionDirection } from './evolution.types';

export class EvolutionController {
  public static async getEvolutions(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const { id } = req.params;
      if (!id || typeof id !== 'string') {
        throw new AppError('Identificador de Digimon inválido', 400);
      }

      const data = await EvolutionService.getAvailableEvolutions(userId, id);
      res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  }

  public static async evolve(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const { id } = req.params;
      if (!id || typeof id !== 'string') {
        throw new AppError('Identificador de Digimon inválido', 400);
      }

      const { targetSpeciesId, direction } = req.body ?? {};
      const dir: EvolutionDirection = direction === 'de-evolve' ? 'de-evolve' : 'evolve';

      const result = await EvolutionService.evolveDigimon(userId, id, targetSpeciesId, dir);

      const actionLabel = dir === 'de-evolve' ? 'dedigievolucionado' : 'digievolucionado';
      res.status(200).json({
        status: 'success',
        message: `¡${result.previousSpeciesName} ha ${actionLabel} a ${result.newSpeciesName}!`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}