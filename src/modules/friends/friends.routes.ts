import { Router } from 'express';
import { authMiddleware } from '../../middleware/authMiddleware';
import { FriendsController } from './friends.controller';

const router = Router();

router.get('/', authMiddleware, FriendsController.getMyFriends);
router.get('/requests', authMiddleware, FriendsController.getPendingRequests);
router.get('/search', authMiddleware, FriendsController.searchTrainers);
router.post('/request', authMiddleware, FriendsController.sendRequest);
router.post('/requests/:id/accept', authMiddleware, FriendsController.acceptRequest);
router.post('/requests/:id/reject', authMiddleware, FriendsController.rejectRequest);
router.delete('/:friendId', authMiddleware, FriendsController.removeFriend);

export default router;
