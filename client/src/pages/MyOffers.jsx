import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import OfferCard from '../components/OfferCard';
import OfferForm from '../components/OfferForm';
import Loading from '../components/Loading';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';

export default function MyOffers() {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingOffer, setEditingOffer] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchMyOffers = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest('/offers/my');
      setOffers(data);
    } catch (err) {
      setError(err.message || 'Failed to load your offers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyOffers();
  }, []);

  const handleCreateOffer = async (formData) => {
    setSubmitting(true);
    setFormError('');
    try {
      await apiRequest('/offers', {
        method: 'POST',
        body: formData,
      });
      setShowCreateModal(false);
      fetchMyOffers();
    } catch (err) {
      setFormError(err.message || 'Failed to create offer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateOffer = async (formData) => {
    if (!editingOffer) return;
    setSubmitting(true);
    setFormError('');
    try {
      await apiRequest(`/offers/${editingOffer._id}`, {
        method: 'PATCH',
        body: formData,
      });
      setEditingOffer(null);
      fetchMyOffers();
    } catch (err) {
      setFormError(err.message || 'Failed to update offer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOffer = async (offerId) => {
    if (!window.confirm('Are you sure you want to delete this offer?')) return;
    try {
      await apiRequest(`/offers/${offerId}`, {
        method: 'DELETE',
      });
      fetchMyOffers();
    } catch (err) {
      alert(err.message || 'Failed to delete offer');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Skill Offers</h1>
          <p className="page-subtitle">Manage the skills you offer to teach the community</p>
        </div>
        {!showCreateModal && !editingOffer && (
          <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
            + Offer a Skill
          </button>
        )}
      </div>

      {/* Create / Edit Form Drawer/Card */}
      {(showCreateModal || editingOffer) && (
        <div className="card" style={{ marginBottom: '2rem', border: '2px solid var(--primary)' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>
            {editingOffer ? 'Edit Skill Offer' : 'Create New Skill Offer'}
          </h2>
          {formError && <div className="form-error-banner">{formError}</div>}
          <OfferForm
            initialValues={editingOffer || {}}
            onSubmit={editingOffer ? handleUpdateOffer : handleCreateOffer}
            onCancel={() => {
              setShowCreateModal(false);
              setEditingOffer(null);
              setFormError('');
            }}
            submitting={submitting}
          />
        </div>
      )}

      {loading && <Loading message="Loading your offers..." />}

      {error && <ErrorMessage message={error} onRetry={fetchMyOffers} />}

      {!loading && !error && offers.length === 0 && (
        <EmptyState
          message="You haven't offered any skills yet."
          actionText="+ Offer Your First Skill"
          onAction={() => setShowCreateModal(true)}
        />
      )}

      {!loading && !error && offers.length > 0 && (
        <div className="cards-grid">
          {offers.map((offer) => (
            <OfferCard
              key={offer._id}
              offer={offer}
              isOwner={true}
              onEdit={(off) => {
                setEditingOffer(off);
                setShowCreateModal(false);
              }}
              onDelete={handleDeleteOffer}
            />
          ))}
        </div>
      )}
    </div>
  );
}
