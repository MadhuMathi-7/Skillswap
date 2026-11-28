import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, res, next) => {
  let token;
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  }

  if (!token) {
    return next(new AppError('Authentication token required', 401));
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return next(new AppError('Invalid or expired token', 401));
  }

  if (!decoded || !decoded.sub) {
    return next(new AppError('Invalid token payload', 401));
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    return next(new AppError('User belonging to this token no longer exists', 401));
  }

  // Attach req.user (plain object with id, name, email, etc.)
  req.user = user;
  next();
});
