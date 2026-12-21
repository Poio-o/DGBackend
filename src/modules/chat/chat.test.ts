import { describe, it, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { AppError } from '../../utils/errors';
import { FriendsRepository } from '../friends/friends.repository';
import { ChatRepository } from './chat.repository';
import { ChatService } from './chat.service';

describe('ChatService', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('bloquea enviar mensajes si los usuarios no son amigos (403)', async () => {
    mock.method(FriendsRepository, 'areFriends', async () => false);

    await assert.rejects(
      () => ChatService.sendMessage('user-1', 'user-2', 'Hola!'),
      (err: unknown) => err instanceof AppError && err.statusCode === 403
    );
  });

  it('rechaza mensajes vacíos', async () => {
    mock.method(FriendsRepository, 'areFriends', async () => true);

    await assert.rejects(
      () => ChatService.sendMessage('user-1', 'user-2', '   '),
      (err: unknown) => err instanceof AppError && err.statusCode === 400
    );
  });

  it('envía un mensaje válido entre amigos', async () => {
    const now = new Date();
    mock.method(FriendsRepository, 'areFriends', async () => true);
    mock.method(
      ChatRepository,
      'createMessage',
      async (senderId: string, receiverId: string, content: string) => ({
        id: 'msg-1',
        senderId,
        receiverId,
        content,
        isRead: false,
        createdAt: now,
      })
    );

    const msg = await ChatService.sendMessage('user-1', 'user-2', '  ¿Intercambiamos?  ');
    assert.equal(msg.id, 'msg-1');
    assert.equal(msg.content, '¿Intercambiamos?');
    assert.equal(msg.isRead, false);
  });

  it('marca como leídos y devuelve el historial de chat entre amigos', async () => {
    const now = new Date();
    mock.method(FriendsRepository, 'areFriends', async () => true);
    const markReadMock = mock.method(ChatRepository, 'markConversationAsRead', async () => ({
      count: 1,
    }));
    mock.method(ChatRepository, 'getConversationMessages', async () => [
      {
        id: 'msg-1',
        senderId: 'user-2',
        receiverId: 'user-1',
        content: 'Buenas',
        isRead: false,
        createdAt: now,
      },
    ]);

    const history = await ChatService.getHistory('user-1', 'user-2', 25);
    assert.equal(markReadMock.mock.callCount(), 1);
    assert.equal(history.length, 1);
    assert.equal(history[0].content, 'Buenas');
  });
});
