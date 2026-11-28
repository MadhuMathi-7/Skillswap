import React from 'react';

export default function StatCard({ title, value, unit, icon, color = 'var(--primary)' }) {
  return (
    <div className="stat-card" style={{ borderLeft: `4px solid ${color}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="stat-title">{title}</span>
        {icon && <span style={{ fontSize: '1.4rem' }}>{icon}</span>}
      </div>
      <div className="stat-value">
        {value}
        {unit && <span style={{ fontSize: '1rem', fontWeight: 500, color: 'var(--text-muted)', marginLeft: '0.3rem' }}>{unit}</span>}
      </div>
    </div>
  );
}
