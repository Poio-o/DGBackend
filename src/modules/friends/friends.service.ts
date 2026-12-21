import { AppError } from '../../utils/errors';
import { FriendsRepository } from './friends.repository';
import type {
  FriendDigimonSummary,
  FriendProfileDto,
  FriendRequestDto,
  FriendRequestsListDto,
  FriendshipActionResultDto,
  FriendshipRelationStatus,
  TrainerSearchResultDto,
} from './friends.types';

interface UserSummaryRow {
  id: string;
  username: string;
  bio: string;
  createdAt: Date;
  digimons: Array<{
    digimonId: string;
    nickname: string;
    level: number;
    isWalking: boolean;
    species: {
      name: string;
      spriteUrl: string;
    };
  }>;
}

function computeTrainerLevel(digimons: UserSummaryRow['digimons']): number {
  if (digimons.length === 0) return 1;
  return digimons.reduce((max, d) => Math.max(max, d.level), 1);
}

function mapDigimons(digimons: UserSummaryRow['digimons']): FriendDigimonSummary[] {
  return digimons.map((d) => ({
    id: d.digimonId,
    nickname: d.nickname || d.species.name,
    level: d.level,
    spriteUrl: d.species.spriteUrl,
  }));
}

export class FriendsService {
  public static async getMyFriends(userId: string): Promise<FriendProfileDto[]> {
    const [friendships, unreadMap] = await Promise.all([
      FriendsRepository.findAcceptedFriendships(userId),
      FriendsRepository.countUnreadMessagesBySender(userId),
    ]);

    return friendships.map((f) => {
      const friendUser = (f.requesterId === userId ? f.addressee : f.requester) as UserSummaryRow;
      const favoriteDigimons = mapDigimons(friendUser.digimons);
      return {
        uid: friendUser.id,
        username: friendUser.username,
        bio: friendUser.bio,
        level: computeTrainerLevel(friendUser.digimons),
        createdAt: friendUser.createdAt.toISOString(),
        friendshipId: f.id,
        favoriteDigimonName: favoriteDigimons[0]?.nickname ?? '',
        teamSprites: favoriteDigimons.map((d) => d.spriteUrl),
        favoriteDigimons,
        unreadMessages: unreadMap.get(friendUser.id) ?? 0,
      };
    });
  }

  public static async getPendingRequests(userId: string): Promise<FriendRequestsListDto> {
    const { incoming, outgoing } = await FriendsRepository.findPendingRequests(userId);

    const mapIncoming = (row: (typeof incoming)[number]): FriendRequestDto => {
      const requester = row.requester as UserSummaryRow;
      return {
        requestId: row.id,
        fromUid: requester.id,
        toUid: row.addresseeId,
        username: requester.username,
        bio: requester.bio,
        level: computeTrainerLevel(requester.digimons),
        createdAt: row.createdAt.toISOString(),
      };
    };

    const mapOutgoing = (row: (typeof outgoing)[number]): FriendRequestDto => {
      const addressee = row.addressee as UserSummaryRow;
      return {
        requestId: row.id,
        fromUid: row.requesterId,
        toUid: addressee.id,
        username: addressee.username,
        bio: addressee.bio,
        level: computeTrainerLevel(addressee.digimons),
        createdAt: row.createdAt.toISOString(),
      };
    };

    return {
      incoming: incoming.map(mapIncoming),
      outgoing: outgoing.map(mapOutgoing),
    };
  }

  public static async searchTrainers(
    currentUserId: string,
    rawQuery: string
  ): Promise<TrainerSearchResultDto[]> {
    const query = rawQuery.trim();
    if (query.length < 2) {
      throw new AppError('Introduce al menos 2 caracteres para buscar entrenadores', 400);
    }

    const users = (await FriendsRepository.searchUsers(currentUserId, query)) as UserSummaryRow[];
    const friendships = await FriendsRepository.findFriendshipsForUsers(
      currentUserId,
      users.map((u) => u.id)
    );

    return users.map((u) => {
      const rel = friendships.find(
        (f) =>
          (f.requesterId === currentUserId && f.addresseeId === u.id) ||
          (f.addresseeId === currentUserId && f.requesterId === u.id)
      );

      let friendshipStatus: FriendshipRelationStatus = 'NONE';
      if (rel) {
        if (rel.status === 'ACCEPTED') {
          friendshipStatus = 'ACCEPTED';
        } else if (rel.status === 'PENDING') {
          friendshipStatus =
            rel.requesterId === currentUserId ? 'PENDING_SENT' : 'PENDING_RECEIVED';
        }
      }

      return {
        uid: u.id,
        username: u.username,
        bio: u.bio,
        level: computeTrainerLevel(u.digimons),
        teamSprites: u.digimons.map((d) => d.species.spriteUrl),
        friendshipStatus,
        friendshipId: rel && rel.status !== 'REJECTED' ? rel.id : null,
      };
    });
  }

  public static async sendRequest(
    requesterId: string,
    targetUserId: string
  ): Promise<FriendshipActionResultDto> {
    const trimmedTarget = targetUserId.trim();
    if (!trimmedTarget) {
      throw new AppError('Debes indicar el ID del entrenador destino', 400);
    }
    if (trimmedTarget === requesterId) {
      throw new AppError('No puedes enviarte una solicitud de amistad a ti mismo', 400);
    }

    const targetUser = await FriendsRepository.findUserById(trimmedTarget);
    if (!targetUser) {
      throw new AppError('Entrenador no encontrado', 404);
    }

    const existing = await FriendsRepository.findBetweenUsers(requesterId, trimmedTarget);
    if (existing) {
      if (existing.status === 'ACCEPTED') {
        throw new AppError('Ya eres amigo de este entrenador', 409);
      }
      if (existing.status === 'PENDING') {
        if (existing.requesterId === requesterId) {
          throw new AppError('Ya has enviado una solicitud pendiente a este entrenador', 409);
        }
        throw new AppError(
          'Este entrenador ya te ha enviado una solicitud. Acéptala desde tus solicitudes pendientes',
          409
        );
      }

      const reopened = await FriendsRepository.reopenRequest(
        existing.id,
        requesterId,
        trimmedTarget
      );
      return this.toActionDto(reopened);
    }

    const created = await FriendsRepository.createRequest(requesterId, trimmedTarget);
    return this.toActionDto(created);
  }

  public static async acceptRequest(
    userId: string,
    requestId: string
  ): Promise<FriendshipActionResultDto> {
    const existing = await FriendsRepository.findById(requestId);
    if (!existing) {
      throw new AppError('Solicitud de amistad no encontrada', 404);
    }
    if (existing.addresseeId !== userId) {
      throw new AppError('No tienes permiso para aceptar esta solicitud', 403);
    }
    if (existing.status !== 'PENDING') {
      throw new AppError('Esta solicitud ya no está pendiente', 409);
    }

    const updated = await FriendsRepository.updateStatus(requestId, 'ACCEPTED');
    return this.toActionDto(updated);
  }

  public static async rejectRequest(
    userId: string,
    requestId: string
  ): Promise<FriendshipActionResultDto> {
    const existing = await FriendsRepository.findById(requestId);
    if (!existing) {
      throw new AppError('Solicitud de amistad no encontrada', 404);
    }
    if (existing.addresseeId !== userId) {
      throw new AppError('No tienes permiso para rechazar esta solicitud', 403);
    }
    if (existing.status !== 'PENDING') {
      throw new AppError('Esta solicitud ya no está pendiente', 409);
    }

    const updated = await FriendsRepository.updateStatus(requestId, 'REJECTED');
    return this.toActionDto(updated);
  }

  public static async removeFriend(userId: string, friendId: string): Promise<void> {
    const trimmedFriendId = friendId.trim();
    if (!trimmedFriendId) {
      throw new AppError('Identificador de amigo inválido', 400);
    }

    const existing = await FriendsRepository.findBetweenUsers(userId, trimmedFriendId);
    if (!existing || existing.status !== 'ACCEPTED') {
      throw new AppError('Amistad no encontrada', 404);
    }

    await FriendsRepository.deleteById(existing.id);
  }

  private static toActionDto(row: {
    id: string;
    requesterId: string;
    addresseeId: string;
    status: string;
    createdAt: Date;
    updatedAt: Date;
  }): FriendshipActionResultDto {
    return {
      id: row.id,
      requesterId: row.requesterId,
      addresseeId: row.addresseeId,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
