import { Router } from 'express';
import { authMiddleware } from '../../middleware/authMiddleware';
import { TradesController } from './trades.controller';

const router = Router();

router.post('/offer', authMiddleware, TradesController.createOffer);
router.get('/pending', authMiddleware, TradesController.getPending);
router.post('/accept', authMiddleware, TradesController.accept);
router.post('/reject', authMiddleware, TradesController.reject);
router.get('/partners', authMiddleware, TradesController.searchPartners);

export default router;
