import { describe, it, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { AppError } from '../../utils/errors';
import { FriendsRepository } from './friends.repository';
import { FriendsService } from './friends.service';

describe('FriendsService', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('rechaza búsquedas con menos de 2 caracteres', async () => {
    await assert.rejects(
      () => FriendsService.searchTrainers('user-1', 'a'),
      (err: unknown) => err instanceof AppError && err.statusCode === 400
    );
  });

  it('devuelve resultados de búsqueda con estado de amistad correcto', async () => {
    mock.method(FriendsRepository, 'searchUsers', async () => [
      {
        id: 'user-2',
        username: 'Tai',
        bio: 'Tamer',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        digimons: [
          {
            digimonId: 'd-1',
            nickname: 'Agumon',
            level: 12,
            isWalking: true,
            species: { name: 'Agumon', spriteUrl: '/agumon.png' },
          },
        ],
      },
      {
        id: 'user-3',
        username: 'Matt',
        bio: '',
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
        digimons: [],
      },
    ]);

    mock.method(FriendsRepository, 'findFriendshipsForUsers', async () => [
      {
        id: 'fr-1',
        requesterId: 'user-1',
        addresseeId: 'user-2',
        status: 'PENDING',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    const results = await FriendsService.searchTrainers('user-1', 'Ta');
    assert.equal(results.length, 2);
    assert.equal(results[0].friendshipStatus, 'PENDING_SENT');
    assert.equal(results[0].level, 12);
    assert.equal(results[1].friendshipStatus, 'NONE');
    assert.equal(results[1].level, 1);
  });

  it('impide enviarse solicitud de amistad a uno mismo', async () => {
    await assert.rejects(
      () => FriendsService.sendRequest('user-1', 'user-1'),
      (err: unknown) => err instanceof AppError && err.statusCode === 400
    );
  });

  it('impide aceptar una solicitud que pertenece a otro destinatario', async () => {
    mock.method(FriendsRepository, 'findById', async () => ({
      id: 'fr-1',
      requesterId: 'user-1',
      addresseeId: 'user-2',
      status: 'PENDING',
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    await assert.rejects(
      () => FriendsService.acceptRequest('user-3', 'fr-1'),
      (err: unknown) => err instanceof AppError && err.statusCode === 403
    );
  });

  it('acepta una solicitud pendiente cuando coincide el destinatario', async () => {
    const now = new Date();
    mock.method(FriendsRepository, 'findById', async () => ({
      id: 'fr-1',
      requesterId: 'user-1',
      addresseeId: 'user-2',
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    }));
    mock.method(FriendsRepository, 'updateStatus', async (_id: string, status: string) => ({
      id: 'fr-1',
      requesterId: 'user-1',
      addresseeId: 'user-2',
      status,
      createdAt: now,
      updatedAt: now,
    }));

    const res = await FriendsService.acceptRequest('user-2', 'fr-1');
    assert.equal(res.status, 'ACCEPTED');
  });
});
