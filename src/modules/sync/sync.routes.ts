import { Router } from 'express';
import { authMiddleware } from '../../middleware/authMiddleware';
import { SyncController } from './sync.controller';

const router = Router();

router.post('/walker', authMiddleware, SyncController.syncWalker);

export default router;
