import express from 'express';
import { getMyLedger, getMyDashboard } from '../controllers/me.js';
import { authenticate } from '../middleware/authenticate.js';

const router = express.Router();

router.use(authenticate);

router.get('/ledger', getMyLedger);
router.get('/dashboard', getMyDashboard);

export default router;
