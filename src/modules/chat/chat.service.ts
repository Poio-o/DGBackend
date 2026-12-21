import { AppError } from '../../utils/errors';
import { FriendsRepository } from '../friends/friends.repository';
import { ChatRepository } from './chat.repository';
import type { DirectMessageDto } from './chat.types';

const MAX_MESSAGE_LENGTH = 1000;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

export class ChatService {
  private static async assertFriends(userId: string, friendId: string): Promise<string> {
    const trimmed = friendId.trim();
    if (!trimmed) {
      throw new AppError('Identificador de amigo inválido', 400);
    }
    if (trimmed === userId) {
      throw new AppError('No puedes chatear contigo mismo', 400);
    }

    const areFriends = await FriendsRepository.areFriends(userId, trimmed);
    if (!areFriends) {
      throw new AppError('Solo puedes chatear con usuarios que sean tus amigos', 403);
    }

    return trimmed;
  }

  public static async getHistory(
    userId: string,
    friendId: string,
    rawLimit?: number
  ): Promise<DirectMessageDto[]> {
    const targetId = await this.assertFriends(userId, friendId);
    const limit =
      typeof rawLimit === 'number' && Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(Math.floor(rawLimit), MAX_LIMIT)
        : DEFAULT_LIMIT;

    await ChatRepository.markConversationAsRead(userId, targetId);
    const messages = await ChatRepository.getConversationMessages(userId, targetId, limit);

    return messages.map(this.toDto);
  }

  public static async sendMessage(
    userId: string,
    friendId: string,
    rawContent: unknown
  ): Promise<DirectMessageDto> {
    const targetId = await this.assertFriends(userId, friendId);

    if (typeof rawContent !== 'string') {
      throw new AppError('El mensaje debe ser un texto válido', 400);
    }
    const content = rawContent.trim();
    if (!content) {
      throw new AppError('El mensaje no puede estar vacío', 400);
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      throw new AppError(
        `El mensaje no puede superar los ${MAX_MESSAGE_LENGTH} caracteres`,
        400
      );
    }

    const created = await ChatRepository.createMessage(userId, targetId, content);
    return this.toDto(created);
  }

  private static toDto(row: {
    id: string;
    senderId: string;
    receiverId: string;
    content: string;
    isRead: boolean;
    createdAt: Date;
  }): DirectMessageDto {
    return {
      id: row.id,
      senderId: row.senderId,
      receiverId: row.receiverId,
      content: row.content,
      isRead: row.isRead,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
