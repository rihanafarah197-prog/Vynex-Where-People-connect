import { Router } from 'express';
import requireAuth from '../middleware/requireAuth.js';
import { getOverview } from '../controllers/workspace.controller.js';
const router = Router();
router.use(requireAuth);
router.get('/overview', (req, res, next) => getOverview(req, res).catch(next));
export default router;
