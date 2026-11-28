import React from 'react';
import StatusBadge from './StatusBadge';

export default function RequestRow({ request, role, onAction, processingId }) {
  const isIncoming = role === 'incoming';
  const otherPerson = isIncoming ? request.requester : request.provider;
  const otherRoleLabel = isIncoming ? 'Requested by' : 'Instructor';
  const isBusy = processingId === request._id;

  // State machine button visibility logic
  // Incoming (Provider role):
  // - pending: Accept, Decline
  // - accepted: Cancel
  //
  // Outgoing (Requester role):
  // - pending: Cancel
  // - accepted: Confirm Complete, Cancel

  return (
    <div className="card" style={{ marginBottom: '1rem', padding: '1rem 1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
        <div>
          <h3 style={{ fontSize: '1.15rem', color: 'var(--text-main)', marginBottom: '0.2rem' }}>
            {request.offer?.title || 'Offer'}
          </h3>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {otherRoleLabel}: <strong>{otherPerson?.name || 'User'}</strong> ({otherPerson?.email})
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
            {request.hours} {request.hours === 1 ? 'hr' : 'hrs'}
          </span>
          <StatusBadge status={request.status} />
        </div>
      </div>

      <p style={{ fontSize: '0.9rem', backgroundColor: '#f8fafc', padding: '0.6rem 0.8rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', margin: '0.5rem 0', whiteSpace: 'pre-line' }}>
        <strong>Message:</strong> {request.message}
      </p>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <span className="text-muted" style={{ fontSize: '0.8rem' }}>
          Requested on {new Date(request.createdAt).toLocaleDateString()}
        </span>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {isIncoming && request.status === 'pending' && (
            <>
              <button
                className="btn btn-success btn-sm"
                onClick={() => onAction(request._id, 'accept')}
                disabled={isBusy}
              >
                {isBusy ? 'Processing...' : 'Accept'}
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => onAction(request._id, 'decline')}
                disabled={isBusy}
              >
                {isBusy ? 'Processing...' : 'Decline'}
              </button>
            </>
          )}

          {isIncoming && request.status === 'accepted' && (
            <button
              className="btn btn-outline-danger btn-sm"
              onClick={() => onAction(request._id, 'cancel')}
              disabled={isBusy}
            >
              {isBusy ? 'Processing...' : 'Cancel Session'}
            </button>
          )}

          {!isIncoming && request.status === 'pending' && (
            <button
              className="btn btn-outline-danger btn-sm"
              onClick={() => onAction(request._id, 'cancel')}
              disabled={isBusy}
            >
              {isBusy ? 'Processing...' : 'Cancel Request'}
            </button>
          )}

          {!isIncoming && request.status === 'accepted' && (
            <>
              <button
                className="btn btn-success btn-sm"
                onClick={() => onAction(request._id, 'complete')}
                disabled={isBusy}
                title="Transfer hours to instructor and complete session"
              >
                {isBusy ? 'Processing...' : 'Confirm Complete'}
              </button>
              <button
                className="btn btn-outline-danger btn-sm"
                onClick={() => onAction(request._id, 'cancel')}
                disabled={isBusy}
              >
                {isBusy ? 'Processing...' : 'Cancel Session'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
