import {Router} from 'express';
import {login,forgotPassword,resetPassword,me} from '../controllers/auth.controller.js';
import requireAuth from '../middleware/requireAuth.js';
const router=Router();
router.post('/login',login);router.post('/forgot-password',forgotPassword);router.post('/reset-password',resetPassword);router.get('/me',requireAuth,me);
export default router;
