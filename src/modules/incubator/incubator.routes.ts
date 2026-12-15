import { Router } from 'express';
import { authMiddleware } from '../../middleware/authMiddleware';
import { IncubatorController } from './incubator.controller';

const router = Router();

router.get('/', authMiddleware, IncubatorController.getState);
router.get('/starters', authMiddleware, IncubatorController.getStarters);
router.post('/starter', authMiddleware, IncubatorController.claimStarter);
router.post('/place', authMiddleware, IncubatorController.placeEgg);
router.post('/steps', authMiddleware, IncubatorController.contributeSteps);
router.post('/hatch', authMiddleware, IncubatorController.hatchEgg);

export default router;