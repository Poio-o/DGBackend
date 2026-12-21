import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { ChatService } from './chat.service';

export class ChatController {
  public static async getHistory(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const friendId = typeof req.params.friendId === 'string' ? req.params.friendId : '';
      const rawLimit =
        typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;

      const data = await ChatService.getHistory(userId, friendId, rawLimit);
      res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  }

  public static async sendMessage(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.sub;
      if (!userId) throw new AppError('No autenticado', 401);

      const friendId = typeof req.params.friendId === 'string' ? req.params.friendId : '';
      const { content } = req.body ?? {};

      const data = await ChatService.sendMessage(userId, friendId, content);
      res.status(201).json({
        status: 'success',
        message: 'Mensaje enviado',
        data,
      });
    } catch (error) {
      next(error);
    }
  }
}
