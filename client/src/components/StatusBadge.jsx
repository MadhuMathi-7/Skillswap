import React from 'react';

export default function StatusBadge({ status }) {
  const norm = (status || '').toLowerCase();
  return (
    <span className={`badge badge-${norm}`}>
      {status ? status.charAt(0).toUpperCase() + status.slice(1) : ''}
    </span>
  );
}
