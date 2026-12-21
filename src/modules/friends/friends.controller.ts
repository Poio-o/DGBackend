import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { FriendsService } from './friends.service';

export class FriendsController {
  public static async getMyFriends(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const data = await FriendsService.getMyFriends(userId);
      res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  }

  public static async getPendingRequests(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const data = await FriendsService.getPendingRequests(userId);
      res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  }

  public static async searchTrainers(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const query = typeof req.query.q === 'string' ? req.query.q : '';
      const data = await FriendsService.searchTrainers(userId, query);
      res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  }

  public static async sendRequest(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const { targetUserId, uid, addresseeId } = req.body ?? {};
      const resolvedTarget =
        typeof targetUserId === 'string'
          ? targetUserId
          : typeof uid === 'string'
            ? uid
            : typeof addresseeId === 'string'
              ? addresseeId
              : '';

      const data = await FriendsService.sendRequest(userId, resolvedTarget);
      res.status(201).json({
        status: 'success',
        message: 'Solicitud de amistad enviada',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async acceptRequest(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const requestId = typeof req.params.id === 'string' ? req.params.id : '';
      const data = await FriendsService.acceptRequest(userId, requestId);
      res.status(200).json({
        status: 'success',
        message: 'Solicitud de amistad aceptada',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async rejectRequest(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const requestId = typeof req.params.id === 'string' ? req.params.id : '';
      const data = await FriendsService.rejectRequest(userId, requestId);
      res.status(200).json({
        status: 'success',
        message: 'Solicitud de amistad rechazada',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async removeFriend(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const friendId = typeof req.params.friendId === 'string' ? req.params.friendId : '';
      await FriendsService.removeFriend(userId, friendId);
      res.status(200).json({
        status: 'success',
        message: 'Amigo eliminado correctamente',
      });
    } catch (error) {
      next(error);
    }
  }
}
