import React from 'react';
import { Link } from 'react-router-dom';

export default function OfferCard({ offer, isOwner, onEdit, onDelete }) {
  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
        <span className="badge badge-category">{offer.category}</span>
        {isOwner && (
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            {onEdit && (
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => onEdit(offer)}
                title="Edit Offer"
              >
                Edit
              </button>
            )}
            {onDelete && (
              <button
                className="btn btn-outline-danger btn-sm"
                onClick={() => onDelete(offer._id)}
                title="Delete Offer"
              >
                Delete
              </button>
            )}
          </div>
        )}
      </div>

      <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem', color: 'var(--text-main)' }}>
        {offer.title}
      </h3>

      <p className="text-muted" style={{ fontSize: '0.9rem', marginBottom: '1rem', flex: 1, whiteSpace: 'pre-line' }}>
        {offer.description.length > 150
          ? `${offer.description.substring(0, 150)}...`
          : offer.description}
      </p>

      <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: '0.85rem' }}>
          <span className="text-muted">By: </span>
          <strong>{isOwner ? 'You' : offer.owner?.name || 'Unknown'}</strong>
        </div>

        {!isOwner && (
          <Link to={`/offers/${offer._id}`} className="btn btn-primary btn-sm">
            View & Request
          </Link>
        )}
      </div>
    </div>
  );
}
