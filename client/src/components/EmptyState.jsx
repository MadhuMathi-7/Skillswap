import React from 'react';

export default function EmptyState({ message = 'No items found.', actionText, onAction }) {
  return (
    <div className="state-container empty-state">
      <div className="empty-icon">📭</div>
      <p>{message}</p>
      {actionText && onAction && (
        <button className="btn btn-primary" onClick={onAction}>
          {actionText}
        </button>
      )}
    </div>
  );
}
