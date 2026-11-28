import dotenv from 'dotenv';
dotenv.config();

import app from './app.js';
import { connectDB } from './config/db.js';
import { LedgerEntry } from './models/LedgerEntry.js';

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  // Rule 5: Sync indexes on startup (especially partial unique index on LedgerEntry.request)
  try {
    await LedgerEntry.syncIndexes();
    console.log('LedgerEntry indexes synced successfully');
  } catch (err) {
    console.error('Error syncing indexes:', err);
  }

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();
