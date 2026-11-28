import { LedgerEntry } from '../models/LedgerEntry.js';
import { SessionRequest } from '../models/SessionRequest.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { computeBalance } from '../utils/balance.js';
import { REQUEST_STATUS } from '../constants/index.js';

/**
 * GET /me/ledger
 * Rule 12: lists entries newest first, populated with from/to names, and labelled for user as signup / earned / spent.
 */
export const getMyLedger = asyncHandler(async (req, res, next) => {
  const userId = req.user._id;

  const entries = await LedgerEntry.find({
    $or: [{ to: userId }, { from: userId }],
  })
    .populate('from', 'name email')
    .populate('to', 'name email')
    .populate({
      path: 'request',
      select: 'offer hours',
      populate: { path: 'offer', select: 'title category' },
    })
    .sort({ createdAt: -1 });

  const formattedEntries = entries.map((entry) => {
    let label = 'unknown';
    let sign = '+';

    if (entry.type === 'signup') {
      label = 'signup';
      sign = '+';
    } else if (entry.type === 'session') {
      if (entry.to._id.toString() === userId.toString()) {
        label = 'earned';
        sign = '+';
      } else {
        label = 'spent';
        sign = '-';
      }
    }

    return {
      _id: entry._id,
      type: entry.type,
      label,
      sign,
      hours: entry.hours,
      from: entry.from ? { _id: entry.from._id, name: entry.from.name } : null,
      to: entry.to ? { _id: entry.to._id, name: entry.to.name } : null,
      offerTitle: entry.request?.offer?.title || null,
      createdAt: entry.createdAt,
    };
  });

  res.status(200).json(formattedEntries);
});

/**
 * GET /me/dashboard
 * Rule 13: returns { balance, totalEarned, totalSpent, incomingPendingCount, upcomingSessions }
 * upcomingSessions: accepted requests where I'm requester or provider
 */
export const getMyDashboard = asyncHandler(async (req, res, next) => {
  const userId = req.user._id;

  const { balance, totalEarned, totalSpent } = await computeBalance(userId);

  const incomingPendingCount = await SessionRequest.countDocuments({
    provider: userId,
    status: REQUEST_STATUS.PENDING,
  });

  const upcomingSessions = await SessionRequest.find({
    $or: [{ requester: userId }, { provider: userId }],
    status: REQUEST_STATUS.ACCEPTED,
  })
    .populate('offer', 'title category')
    .populate('provider', 'name email')
    .populate('requester', 'name email')
    .sort({ updatedAt: -1 });

  res.status(200).json({
    balance,
    totalEarned,
    totalSpent,
    incomingPendingCount,
    upcomingSessions,
  });
});
