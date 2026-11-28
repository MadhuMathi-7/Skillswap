import mongoose from 'mongoose';
import { LEDGER_TYPE } from '../constants/index.js';

const ledgerEntrySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: Object.values(LEDGER_TYPE),
    },
    from: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      // Note: Omitted on signup entries, never set to null
    },
    to: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    hours: {
      type: Number,
      required: true,
      min: 1,
    },
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SessionRequest',
      // Note: Omitted on signup entries, never set to null
    },
  },
  {
    timestamps: true,
  }
);

// Rule: Unique PARTIAL index on request so that signup entries without request don't collide
ledgerEntrySchema.index(
  { request: 1 },
  {
    unique: true,
    partialFilterExpression: { request: { $type: 'objectId' } },
  }
);

ledgerEntrySchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export const LedgerEntry = mongoose.model('LedgerEntry', ledgerEntrySchema);
