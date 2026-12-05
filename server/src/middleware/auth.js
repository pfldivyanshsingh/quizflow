
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export async function protect(req, res, next) {
  try {
    const token =
      req.cookies?.token ||
      req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ message: 'Please log in' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = await User.findById(decoded.id)
      .select('_id name email role');

    if (!req.user) {
      return res.status(401).json({ message: 'Account not found' });
    }

    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired session' });
  }
}


// Allows both logged-in users and guests.
// If a valid token exists, req.user contains the user.
// Otherwise, req.user remains null.
export async function optionalAuth(req, res, next) {
  try {
    req.user = null;

    const token =
      req.cookies?.token ||
      req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = await User.findById(decoded.id)
      .select('_id name email role');

    if (!req.user) {
      return res.status(401).json({ message: 'Account not found' });
    }

    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired session' });
  }
}


export const allow = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({
      message: 'You do not have permission'
    });
  }

  next();
};
