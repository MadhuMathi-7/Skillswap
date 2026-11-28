import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Landing() {
  const { isAuthenticated } = useAuth();

  return (
    <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
      <h1 style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '1rem' }}>
        Exchange Skills, Trade Time
      </h1>
      <p style={{ fontSize: '1.2rem', color: 'var(--text-muted)', maxWidth: '650px', margin: '0 auto 2rem' }}>
        Skillswap is a community time bank where hours are the currency. Teach a skill to earn hours, spend hours to learn from others. Everyone's hour is worth the same.
      </p>

      <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginBottom: '3rem', flexWrap: 'wrap' }}>
        {isAuthenticated ? (
          <Link to="/dashboard" className="btn btn-primary" style={{ padding: '0.75rem 1.5rem', fontSize: '1.1rem' }}>
            Go to Dashboard
          </Link>
        ) : (
          <>
            <Link to="/register" className="btn btn-primary" style={{ padding: '0.75rem 1.5rem', fontSize: '1.1rem' }}>
              Join Skillswap (Get 2 Free Hours)
            </Link>
            <Link to="/login" className="btn btn-secondary" style={{ padding: '0.75rem 1.5rem', fontSize: '1.1rem' }}>
              Sign In
            </Link>
          </>
        )}
      </div>

      <div className="cards-grid" style={{ marginTop: '3rem', textAlign: 'left' }}>
        <div className="card">
          <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🎁</div>
          <h3>2 Free Signup Hours</h3>
          <p className="text-muted" style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>
            Every new member receives 2 hours immediately upon registration to kickstart their learning journey.
          </p>
        </div>
        <div className="card">
          <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🤝</div>
          <h3>Peer-to-Peer Sessions</h3>
          <p className="text-muted" style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>
            Browse skills in Music, Languages, Tech, Cooking and more. Request 1 to 3 hour sessions easily.
          </p>
        </div>
        <div className="card">
          <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⚖️</div>
          <h3>Fair & Transparent Ledger</h3>
          <p className="text-muted" style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>
            All time transactions are strictly ledger-audited and computed on the fly. No hidden balance inflation.
          </p>
        </div>
      </div>
    </div>
  );
}
