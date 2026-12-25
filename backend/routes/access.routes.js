import { Router } from 'express';
import { createAccessRequest, registerApprovedUser } from '../controllers/access.controller.js';
const router = Router();
router.post('/request', createAccessRequest);
router.post('/register', registerApprovedUser);
export default router;
