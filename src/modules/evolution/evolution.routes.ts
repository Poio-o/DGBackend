import { Router } from 'express';
import { EvolutionController } from './evolution.controller';
import { authMiddleware } from '../../middleware/authMiddleware';

const router = Router();

router.get('/:id/evolutions', authMiddleware, EvolutionController.getEvolutions);
router.post('/:id/evolve', authMiddleware, EvolutionController.evolve);

export default router;