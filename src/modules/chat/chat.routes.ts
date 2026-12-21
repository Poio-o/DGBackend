import { Router } from 'express';
import { authMiddleware } from '../../middleware/authMiddleware';
import { ChatController } from './chat.controller';

const router = Router();

router.get('/:friendId', authMiddleware, ChatController.getHistory);
router.post('/:friendId', authMiddleware, ChatController.sendMessage);

export default router;
