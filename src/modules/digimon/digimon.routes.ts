import { Router } from 'express';
import { DigimonController } from './digimon.controller';
import { authMiddleware } from '../../middleware/authMiddleware';

const router = Router();

router.get('/mine', authMiddleware, DigimonController.getMyDigimons);
router.put('/mine/walking', authMiddleware, DigimonController.setWalkingRoster);
router.patch('/:id', authMiddleware, DigimonController.updateDigimon);

export default router;
