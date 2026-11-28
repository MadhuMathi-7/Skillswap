import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import LedgerTable from '../components/LedgerTable';
import Loading from '../components/Loading';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';

export default function History() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchLedger = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest('/me/ledger');
      setEntries(data);
    } catch (err) {
      setError(err.message || 'Failed to load ledger history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLedger();
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Time Bank Ledger</h1>
          <p className="page-subtitle">Complete chronological record of all your time credits and debits</p>
        </div>
      </div>

      {loading && <Loading message="Loading ledger history..." />}

      {error && <ErrorMessage message={error} onRetry={fetchLedger} />}

      {!loading && !error && entries.length === 0 && (
        <EmptyState message="No ledger entries found." />
      )}

      {!loading && !error && entries.length > 0 && <LedgerTable entries={entries} />}
    </div>
  );
}
