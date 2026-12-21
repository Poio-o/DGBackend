import { prisma } from '../../config/db';

export class ChatRepository {
  public static async getConversationMessages(
    userId: string,
    friendId: string,
    limit: number
  ) {
    const messages = await prisma.directMessage.findMany({
      where: {
        OR: [
          { senderId: userId, receiverId: friendId },
          { senderId: friendId, receiverId: userId },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return messages.reverse();
  }

  public static async markConversationAsRead(userId: string, friendId: string) {
    return prisma.directMessage.updateMany({
      where: {
        senderId: friendId,
        receiverId: userId,
        isRead: false,
      },
      data: { isRead: true },
    });
  }

  public static async createMessage(
    senderId: string,
    receiverId: string,
    content: string
  ) {
    return prisma.directMessage.create({
      data: {
        senderId,
        receiverId,
        content,
      },
    });
  }
}
