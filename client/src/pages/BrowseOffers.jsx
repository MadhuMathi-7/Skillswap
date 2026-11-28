import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import OfferCard from '../components/OfferCard';
import Loading from '../components/Loading';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';
import { CATEGORIES } from '../components/OfferForm';

export default function BrowseOffers() {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchOffers = async (cat = selectedCategory, q = searchQuery) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (cat) params.append('category', cat);
      if (q) params.append('q', q);

      const queryString = params.toString() ? `?${params.toString()}` : '';
      const data = await apiRequest(`/offers${queryString}`);
      setOffers(data);
    } catch (err) {
      setError(err.message || 'Failed to load offers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOffers();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchOffers(selectedCategory, searchQuery);
  };

  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat);
    fetchOffers(cat, searchQuery);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Browse Skill Offers</h1>
          <p className="page-subtitle">Learn something new from community members</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div style={{ flex: '1', minWidth: '220px' }}>
            <input
              type="text"
              className="form-control"
              placeholder="Search skills by title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ minWidth: '160px' }}>
            <select
              className="form-control"
              value={selectedCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <button type="submit" className="btn btn-primary">
            Search
          </button>
          {(searchQuery || selectedCategory) && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('');
                fetchOffers('', '');
              }}
            >
              Clear
            </button>
          )}
        </form>
      </div>

      {loading && <Loading message="Loading skill offers..." />}

      {error && <ErrorMessage message={error} onRetry={() => fetchOffers()} />}

      {!loading && !error && offers.length === 0 && (
        <EmptyState message="No offers match your search criteria." />
      )}

      {!loading && !error && offers.length > 0 && (
        <div className="cards-grid">
          {offers.map((offer) => (
            <OfferCard key={offer._id} offer={offer} isOwner={false} />
          ))}
        </div>
      )}
    </div>
  );
}
