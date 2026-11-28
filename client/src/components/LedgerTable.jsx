import React from 'react';

export default function LedgerTable({ entries }) {
  return (
    <div className="table-responsive">
      <table className="table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Type</th>
            <th>Description</th>
            <th>From / To</th>
            <th style={{ textAlign: 'right' }}>Hours</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const isPositive = entry.sign === '+';
            return (
              <tr key={entry._id}>
                <td style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  {new Date(entry.createdAt).toLocaleDateString()}{' '}
                  <span style={{ fontSize: '0.75rem' }}>
                    {new Date(entry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </td>
                <td>
                  <span
                    className="badge"
                    style={{
                      backgroundColor:
                        entry.label === 'signup'
                          ? '#fef3c7'
                          : entry.label === 'earned'
                          ? '#dcfce7'
                          : '#fee2e2',
                      color:
                        entry.label === 'signup'
                          ? '#92400e'
                          : entry.label === 'earned'
                          ? '#166534'
                          : '#991b1b',
                    }}
                  >
                    {entry.label.toUpperCase()}
                  </span>
                </td>
                <td>
                  {entry.label === 'signup' && 'Welcome bonus credits'}
                  {entry.label === 'earned' && `Taught: ${entry.offerTitle || 'Session'}`}
                  {entry.label === 'spent' && `Learned: ${entry.offerTitle || 'Session'}`}
                </td>
                <td style={{ fontSize: '0.85rem' }}>
                  {entry.label === 'signup' && <span className="text-muted">System</span>}
                  {entry.label === 'earned' && `From: ${entry.from?.name || 'User'}`}
                  {entry.label === 'spent' && `To: ${entry.to?.name || 'Instructor'}`}
                </td>
                <td
                  style={{
                    textAlign: 'right',
                    fontWeight: 700,
                    color: isPositive ? 'var(--success)' : 'var(--danger)',
                    fontSize: '0.95rem',
                  }}
                >
                  {entry.sign}
                  {entry.hours} {entry.hours === 1 ? 'hr' : 'hrs'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
