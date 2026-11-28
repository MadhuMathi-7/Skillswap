import mongoose from 'mongoose';
import { LedgerEntry } from '../models/LedgerEntry.js';

/**
 * Computes balance, totalEarned, and totalSpent for a user using aggregation over ledgerentries.
 * Balance is NEVER stored in the database.
 * 
 * Rules:
 * - Match { $or: [{ to: userId }, { from: userId }] }
 * - Group summing:
 *   - balance: +hours when to == userId, -hours when from == userId
 *   - totalEarned: +hours when to == userId and type == 'session' (earned from teaching)
 *   - totalSpent: +hours when from == userId (spent on learning)
 */
export const computeBalance = async (userId) => {
  const userObjectId = typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;

  const results = await LedgerEntry.aggregate([
    {
      $match: {
        $or: [
          { to: userObjectId },
          { from: userObjectId }
        ]
      }
    },
    {
      $group: {
        _id: null,
        balance: {
          $sum: {
            $cond: [
              { $eq: ['$to', userObjectId] },
              '$hours',
              { $multiply: ['$hours', -1] }
            ]
          }
        },
        totalEarned: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$to', userObjectId] },
                  { $eq: ['$type', 'session'] }
                ]
              },
              '$hours',
              0
            ]
          }
        },
        totalSpent: {
          $sum: {
            $cond: [
              { $eq: ['$from', userObjectId] },
              '$hours',
              0
            ]
          }
        }
      }
    }
  ]);

  if (!results || results.length === 0) {
    return {
      balance: 0,
      totalEarned: 0,
      totalSpent: 0
    };
  }

  return {
    balance: results[0].balance || 0,
    totalEarned: results[0].totalEarned || 0,
    totalSpent: results[0].totalSpent || 0
  };
};
