import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import RequestForm from '../components/RequestForm';
import Loading from '../components/Loading';
import ErrorMessage from '../components/ErrorMessage';

export default function OfferDetail() {
  const { id } = useParams();
  const { user, balance } = useAuth();
  const navigate = useNavigate();

  const [offer, setOffer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const fetchOffer = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest(`/offers/${id}`);
      setOffer(data);
    } catch (err) {
      setError(err.message || 'Failed to load offer details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOffer();
  }, [id]);

  const handleRequestSubmit = async (requestData) => {
    setSubmitting(true);
    setFormError('');
    try {
      await apiRequest('/requests', {
        method: 'POST',
        body: {
          offerId: offer._id,
          hours: requestData.hours,
          message: requestData.message,
        },
      });
      setSuccessMessage('Session request sent successfully! You can track it in Requests.');
      setTimeout(() => {
        navigate('/requests');
      }, 1500);
    } catch (err) {
      setFormError(err.message || 'Failed to send session request');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loading message="Loading offer details..." />;
  if (error) return <ErrorMessage message={error} onRetry={fetchOffer} />;
  if (!offer) return <ErrorMessage message="Offer not found" />;

  const isOwner = user && offer.owner && user._id === offer.owner._id;

  return (
    <div style={{ maxWidth: '720px', margin: '0 auto' }}>
      <Link to="/offers" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '1rem', color: 'var(--text-muted)', textDecoration: 'none', fontSize: '0.9rem' }}>
        ← Back to Browse Offers
      </Link>

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <span className="badge badge-category">{offer.category}</span>
          <span className="text-muted" style={{ fontSize: '0.85rem' }}>
            Posted {new Date(offer.createdAt).toLocaleDateString()}
          </span>
        </div>

        <h1 style={{ fontSize: '1.8rem', marginBottom: '1rem' }}>{offer.title}</h1>

        <div style={{ marginBottom: '1.5rem' }}>
          <h4 style={{ fontSize: '0.95rem', color: 'var(--text-muted)', marginBottom: '0.5rem', textTransform: 'uppercase' }}>
            Description
          </h4>
          <p style={{ whiteSpace: 'pre-line', lineHeight: '1.6' }}>{offer.description}</p>
        </div>

        <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
          <h4 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '0.3rem' }}>Offered by</h4>
          <p style={{ fontWeight: 600, fontSize: '1.05rem', color: 'var(--text-main)' }}>
            {offer.owner?.name} {isOwner && '(You)'}
          </p>
          {offer.owner?.bio && (
            <p className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
              {offer.owner.bio}
            </p>
          )}
        </div>
      </div>

      {/* Request Section */}
      {!isOwner && (
        <div className="card">
          <h2 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>Request a Session</h2>
          <p className="text-muted" style={{ fontSize: '0.9rem', marginBottom: '1.25rem' }}>
            Your current balance: <strong>{balance} {balance === 1 ? 'hour' : 'hours'}</strong>
          </p>

          {successMessage && (
            <div style={{ backgroundColor: '#dcfce7', border: '1px solid #bbf7d0', color: '#166534', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', marginBottom: '1rem' }}>
              {successMessage}
            </div>
          )}

          {formError && <div className="form-error-banner">{formError}</div>}

          <RequestForm
            offer={offer}
            userBalance={balance}
            onSubmit={handleRequestSubmit}
            submitting={submitting}
          />
        </div>
      )}

      {isOwner && (
        <div className="card" style={{ backgroundColor: '#f1f5f9', textAlign: 'center', padding: '1.5rem' }}>
          <p className="text-muted">This is your own skill offer. You cannot request a session with yourself.</p>
          <Link to="/my-offers" className="btn btn-secondary btn-sm" style={{ marginTop: '0.75rem' }}>
            Manage in My Offers
          </Link>
        </div>
      )}
    </div>
  );
}
