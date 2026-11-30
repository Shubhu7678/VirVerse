import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { COOKIE_NAME } from '../utils/token.js';
import { reportError, setMonitoringUser } from '../config/monitoring.js';

const ACTIVE_WRITE_INTERVAL_MS = 60 * 1000;

export default async function protect(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) return res.status(401).json({ message: 'Not authenticated' });

    const { id, iat } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(id);
    if (!user) return res.status(401).json({ message: 'Not authenticated' });
    if (user.disabled) return res.status(401).json({ message: 'This account is disabled. Contact your admin.' });
    // A password reset signs out every session that was created before it.
    if (user.passwordChangedAt && iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
      return res.status(401).json({ message: 'Your password was changed. Please sign in again.' });
    }
    if (user.isDemo && (!user.demoExpiresAt || user.demoExpiresAt <= new Date())) {
      return res.status(401).json({ message: 'This demo session has expired. Start a new demo to continue.' });
    }

    // Throttled so a busy session does not write on every request.
    const now = Date.now();
    if (!user.isDemo && (!user.lastActiveAt || now - user.lastActiveAt.getTime() > ACTIVE_WRITE_INTERVAL_MS)) {
      user.lastActiveAt = new Date(now);
      User.updateOne({ _id: user._id }, { lastActiveAt: user.lastActiveAt }).catch(() => {});
    }

    req.user = user;
    setMonitoringUser(user._id);
    next();
  } catch (err) {
    // A bad or expired token is normal. Anything else (like the database being down) would otherwise look like a sign-out.
    if (!['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError'].includes(err?.name)) reportError(err, { where: 'sign-in check' });
    res.status(401).json({ message: 'Invalid or expired session' });
  }
}
