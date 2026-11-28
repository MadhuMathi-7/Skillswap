import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { LedgerEntry } from '../models/LedgerEntry.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { computeBalance } from '../utils/balance.js';

const generateToken = (userId) => {
  return jwt.sign(
    { sub: userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

export const register = asyncHandler(async (req, res, next) => {
  const { name, email, password, bio } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  // Check if email already exists
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    return next(new AppError('An account with this email already exists', 409));
  }

  // Hash password with 10 rounds
  const passwordHash = await bcrypt.hash(password, 10);

  // Create user
  let newUser;
  try {
    newUser = await User.create({
      name,
      email: normalizedEmail,
      passwordHash,
      bio: bio || '',
    });
  } catch (err) {
    if (err.code === 11000) {
      return next(new AppError('An account with this email already exists', 409));
    }
    throw err;
  }

  // Create signup LedgerEntry { type: 'signup', to: user, hours: 2 }
  // Notice: NO from and NO request fields (omit them, never set null)
  try {
    await LedgerEntry.create({
      type: 'signup',
      to: newUser._id,
      hours: 2,
    });
  } catch (err) {
    // If ledger insert fails, delete user and return 500 (since no transactions are allowed)
    await User.findByIdAndDelete(newUser._id);
    return next(new AppError('Failed to initialize account ledger entry', 500));
  }

  const token = generateToken(newUser._id);

  // Return { token, user } without passwordHash (User toJSON removes it)
  res.status(201).json({
    token,
    user: newUser,
  });
});

export const login = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  // Explicitly select passwordHash only during login
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) {
    return next(new AppError('Invalid email or password', 401));
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    return next(new AppError('Invalid email or password', 401));
  }

  const token = generateToken(user._id);

  res.status(200).json({
    token,
    user,
  });
});

export const getMe = asyncHandler(async (req, res, next) => {
  const { balance } = await computeBalance(req.user._id);
  res.status(200).json({
    user: req.user,
    balance,
  });
});
