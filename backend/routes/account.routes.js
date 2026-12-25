import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import requireAuth from '../middleware/requireAuth.js';
import User from '../models/User.js';

const router = Router();
router.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 30 }), requireAuth);
router.patch('/', async (req, res, next) => {
  try {
    const firstName = String(req.body.firstName || '').trim(), lastName = String(req.body.lastName || '').trim();
    if (!firstName || firstName.length > 80 || lastName.length > 80) return res.status(400).json({ message: 'Enter a first name. Names can be up to 80 characters.' });
    await User.findByIdAndUpdate(req.auth.sub, { firstName, lastName });
    res.json({ message: 'Name saved.' });
  } catch (err) { next(err); }
});
router.post('/password', async (req, res, next) => {
  try {
    const current = String(req.body.current || ''), password = String(req.body.password || '');
    if (password.length < 8) return res.status(400).json({ message: 'Use at least 8 characters.' });
    const user = await User.findById(req.auth.sub).select('+passwordHash');
    // 400, not 401, so the app does not treat a typo as an expired session
    if (!(await bcrypt.compare(current, user.passwordHash))) return res.status(400).json({ message: 'Current password is incorrect.' });
    user.passwordHash = await bcrypt.hash(password, 12);
    await user.save();
    res.json({ message: 'Password changed.' });
  } catch (err) { next(err); }
});
export default router;
