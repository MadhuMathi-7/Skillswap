import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import Loading from '../components/Loading';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest('/me/dashboard');
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {user?.name}!</h1>
          <p className="page-subtitle">Here is your time bank overview and upcoming sessions</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link to="/offers" className="btn btn-primary">
            Browse Offers
          </Link>
          <Link to="/my-offers" className="btn btn-secondary">
            Manage My Offers
          </Link>
        </div>
      </div>

      {loading && <Loading message="Loading your dashboard..." />}

      {error && <ErrorMessage message={error} onRetry={fetchDashboard} />}

      {!loading && !error && data && (
        <>
          {/* Stat Cards */}
          <div className="stats-grid">
            <StatCard
              title="Time Bank Balance"
              value={data.balance}
              unit={data.balance === 1 ? 'hr' : 'hrs'}
              icon="⏳"
              color="var(--primary)"
            />
            <StatCard
              title="Total Hours Earned"
              value={data.totalEarned}
              unit={data.totalEarned === 1 ? 'hr' : 'hrs'}
              icon="🌱"
              color="var(--success)"
            />
            <StatCard
              title="Total Hours Spent"
              value={data.totalSpent}
              unit={data.totalSpent === 1 ? 'hr' : 'hrs'}
              icon="🎓"
              color="var(--warning)"
            />
            <StatCard
              title="Pending Requests"
              value={data.incomingPendingCount}
              unit={data.incomingPendingCount === 1 ? 'request' : 'requests'}
              icon="📬"
              color={data.incomingPendingCount > 0 ? 'var(--danger)' : 'var(--secondary)'}
            />
          </div>

          {/* Quick Notice for Incoming Requests */}
          {data.incomingPendingCount > 0 && (
            <div
              style={{
                backgroundColor: '#eff6ff',
                border: '1px solid #bfdbfe',
                padding: '1rem',
                borderRadius: 'var(--radius-md)',
                marginBottom: '2rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <div>
                <strong>You have {data.incomingPendingCount} pending session request(s)!</strong>
                <p className="text-muted" style={{ fontSize: '0.85rem', margin: 0 }}>
                  Other members are waiting to learn from your skill offers.
                </p>
              </div>
              <Link to="/requests" className="btn btn-primary btn-sm">
                Review Requests
              </Link>
            </div>
          )}

          {/* Upcoming Sessions Section */}
          <div style={{ marginTop: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ fontSize: '1.3rem' }}>Upcoming Accepted Sessions</h2>
              <Link to="/requests" style={{ fontSize: '0.9rem', color: 'var(--primary)', textDecoration: 'none' }}>
                View all requests →
              </Link>
            </div>

            {data.upcomingSessions && data.upcomingSessions.length > 0 ? (
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Skill Offer</th>
                      <th>Role</th>
                      <th>With</th>
                      <th>Hours</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.upcomingSessions.map((session) => {
                      const isTeacher = session.provider?._id === user?._id;
                      const otherUser = isTeacher ? session.requester : session.provider;

                      return (
                        <tr key={session._id}>
                          <td style={{ fontWeight: 600 }}>{session.offer?.title || 'Session'}</td>
                          <td>
                            <span
                              className="badge"
                              style={{
                                backgroundColor: isTeacher ? '#dcfce7' : '#dbeafe',
                                color: isTeacher ? '#166534' : '#1e40af',
                              }}
                            >
                              {isTeacher ? 'Teaching' : 'Learning'}
                            </span>
                          </td>
                          <td>{otherUser?.name || 'User'}</td>
                          <td>
                            {session.hours} {session.hours === 1 ? 'hr' : 'hrs'}
                          </td>
                          <td>
                            <StatusBadge status={session.status} />
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <Link to="/requests" className="btn btn-secondary btn-sm">
                              Manage
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                message="No upcoming accepted sessions at the moment."
                actionText="Browse Skills to Learn"
                onAction={() => (window.location.href = '/offers')}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
