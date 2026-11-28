import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import RequestRow from '../components/RequestRow';
import Loading from '../components/Loading';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';

export default function Requests() {
  const { refreshMe } = useAuth();
  const [activeTab, setActiveTab] = useState('incoming'); // 'incoming' | 'outgoing'
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [processingId, setProcessingId] = useState(null);

  const fetchRequests = async (tab = activeTab) => {
    setLoading(true);
    setError(null);
    setActionError('');
    try {
      const data = await apiRequest(`/requests?role=${tab}`);
      setRequests(data);
    } catch (err) {
      setError(err.message || 'Failed to load requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests(activeTab);
  }, [activeTab]);

  const handleAction = async (requestId, action) => {
    setProcessingId(requestId);
    setActionError('');
    setActionSuccess('');
    try {
      await apiRequest(`/requests/${requestId}/${action}`, {
        method: 'POST',
      });
      setActionSuccess(`Request successfully ${action === 'complete' ? 'completed' : `${action}ed`}!`);

      // If complete, refresh balance immediately
      if (action === 'complete') {
        await refreshMe();
      }

      await fetchRequests(activeTab);
    } catch (err) {
      setActionError(err.message || `Failed to ${action} request`);
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Session Requests</h1>
          <p className="page-subtitle">Track and manage your incoming and outgoing session requests</p>
        </div>
      </div>

      <div className="tabs">
        <button
          className={`tab-btn ${activeTab === 'incoming' ? 'active' : ''}`}
          onClick={() => setActiveTab('incoming')}
        >
          Incoming (Teaching)
        </button>
        <button
          className={`tab-btn ${activeTab === 'outgoing' ? 'active' : ''}`}
          onClick={() => setActiveTab('outgoing')}
        >
          Outgoing (Learning)
        </button>
      </div>

      {actionSuccess && (
        <div style={{ backgroundColor: '#dcfce7', border: '1px solid #bbf7d0', color: '#166534', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', marginBottom: '1rem', fontSize: '0.9rem' }}>
          {actionSuccess}
        </div>
      )}

      {actionError && <div className="form-error-banner">{actionError}</div>}

      {loading && <Loading message={`Loading ${activeTab} requests...`} />}

      {error && <ErrorMessage message={error} onRetry={() => fetchRequests(activeTab)} />}

      {!loading && !error && requests.length === 0 && (
        <EmptyState
          message={
            activeTab === 'incoming'
              ? 'No incoming session requests from other members yet.'
              : 'You have not sent any session requests yet.'
          }
        />
      )}

      {!loading && !error && requests.length > 0 && (
        <div>
          {requests.map((req) => (
            <RequestRow
              key={req._id}
              request={req}
              role={activeTab}
              onAction={handleAction}
              processingId={processingId}
            />
          ))}
        </div>
      )}
    </div>
  );
}
