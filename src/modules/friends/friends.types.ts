export type FriendshipRelationStatus =
  | 'NONE'
  | 'PENDING_SENT'
  | 'PENDING_RECEIVED'
  | 'ACCEPTED';

export interface FriendDigimonSummary {
  id: string;
  nickname: string;
  level: number;
  spriteUrl: string;
}

export interface FriendProfileDto {
  uid: string;
  username: string;
  bio: string;
  level: number;
  createdAt: string;
  friendshipId: string;
  favoriteDigimonName: string;
  teamSprites: string[];
  favoriteDigimons: FriendDigimonSummary[];
  unreadMessages: number;
}

export interface FriendRequestDto {
  requestId: string;
  fromUid: string;
  toUid: string;
  username: string;
  bio: string;
  level: number;
  createdAt: string;
}

export interface FriendRequestsListDto {
  incoming: FriendRequestDto[];
  outgoing: FriendRequestDto[];
}

export interface TrainerSearchResultDto {
  uid: string;
  username: string;
  bio: string;
  level: number;
  teamSprites: string[];
  friendshipStatus: FriendshipRelationStatus;
  friendshipId: string | null;
}

export interface FriendshipActionResultDto {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}
