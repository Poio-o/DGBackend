import { prisma } from '../../config/db';

const USER_WITH_DIGIMONS_SELECT = {
  id: true,
  username: true,
  bio: true,
  createdAt: true,
  digimons: {
    select: {
      digimonId: true,
      nickname: true,
      level: true,
      isWalking: true,
      species: {
        select: {
          name: true,
          spriteUrl: true,
        },
      },
    },
    orderBy: [{ isWalking: 'desc' as const }, { level: 'desc' as const }],
    take: 4,
  },
};

export class FriendsRepository {
  public static async findUserById(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true },
    });
  }

  public static async searchUsers(currentUserId: string, query: string) {
    return prisma.user.findMany({
      where: {
        id: { not: currentUserId },
        OR: [
          { id: { equals: query } },
          { username: { contains: query, mode: 'insensitive' } },
        ],
      },
      select: USER_WITH_DIGIMONS_SELECT,
      take: 20,
      orderBy: { username: 'asc' },
    });
  }

  public static async findFriendshipsForUsers(currentUserId: string, targetUserIds: string[]) {
    if (targetUserIds.length === 0) return [];
    return prisma.friendship.findMany({
      where: {
        OR: [
          { requesterId: currentUserId, addresseeId: { in: targetUserIds } },
          { addresseeId: currentUserId, requesterId: { in: targetUserIds } },
        ],
      },
    });
  }

  public static async findAcceptedFriendships(userId: string) {
    return prisma.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      include: {
        requester: { select: USER_WITH_DIGIMONS_SELECT },
        addressee: { select: USER_WITH_DIGIMONS_SELECT },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  public static async countUnreadMessagesBySender(userId: string) {
    const rows = await prisma.directMessage.groupBy({
      by: ['senderId'],
      where: {
        receiverId: userId,
        isRead: false,
      },
      _count: { _all: true },
    });

    const map = new Map<string, number>();
    for (const row of rows) {
      map.set(row.senderId, row._count._all);
    }
    return map;
  }

  public static async findPendingRequests(userId: string) {
    const [incoming, outgoing] = await Promise.all([
      prisma.friendship.findMany({
        where: { addresseeId: userId, status: 'PENDING' },
        include: { requester: { select: USER_WITH_DIGIMONS_SELECT } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.friendship.findMany({
        where: { requesterId: userId, status: 'PENDING' },
        include: { addressee: { select: USER_WITH_DIGIMONS_SELECT } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return { incoming, outgoing };
  }

  public static async findBetweenUsers(userA: string, userB: string) {
    return prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: userA, addresseeId: userB },
          { requesterId: userB, addresseeId: userA },
        ],
      },
    });
  }

  public static async findById(id: string) {
    return prisma.friendship.findUnique({ where: { id } });
  }

  public static async createRequest(requesterId: string, addresseeId: string) {
    return prisma.friendship.create({
      data: {
        requesterId,
        addresseeId,
        status: 'PENDING',
      },
    });
  }

  public static async reopenRequest(
    id: string,
    requesterId: string,
    addresseeId: string
  ) {
    return prisma.friendship.update({
      where: { id },
      data: {
        requesterId,
        addresseeId,
        status: 'PENDING',
      },
    });
  }

  public static async updateStatus(id: string, status: 'ACCEPTED' | 'REJECTED') {
    return prisma.friendship.update({
      where: { id },
      data: { status },
    });
  }

  public static async deleteById(id: string) {
    return prisma.friendship.delete({ where: { id } });
  }

  public static async areFriends(userA: string, userB: string): Promise<boolean> {
    const row = await prisma.friendship.findFirst({
      where: {
        status: 'ACCEPTED',
        OR: [
          { requesterId: userA, addresseeId: userB },
          { requesterId: userB, addresseeId: userA },
        ],
      },
      select: { id: true },
    });
    return Boolean(row);
  }
}
