import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export default async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Authentication required.' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Session expired. Please sign in again.' });
  }

  try {
    const user = await User.findById(payload.sub).select('role isActive');
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'This account is no longer active.' });
    }
    req.auth = { sub: payload.sub, role: user.role };
    next();
  } catch (err) {
    next(err);
  }
}