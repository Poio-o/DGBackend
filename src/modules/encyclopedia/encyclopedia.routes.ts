import { Router } from 'express';
import { authMiddleware } from '../../middleware/authMiddleware';
import { EncyclopediaController } from './encyclopedia.controller';

const router = Router();

router.get('/', authMiddleware, EncyclopediaController.getEncyclopedia);

export default router;