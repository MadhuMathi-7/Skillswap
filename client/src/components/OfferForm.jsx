import React, { useState } from 'react';
import FormField from './FormField';

export const CATEGORIES = [
  'Music',
  'Languages',
  'Tech',
  'Cooking',
  'Crafts',
  'Fitness',
  'Academic',
  'Other',
];

export default function OfferForm({ initialValues = {}, onSubmit, onCancel, submitting }) {
  const [title, setTitle] = useState(initialValues.title || '');
  const [description, setDescription] = useState(initialValues.description || '');
  const [category, setCategory] = useState(initialValues.category || CATEGORIES[0]);
  const [fieldErrors, setFieldErrors] = useState({});

  const validate = () => {
    const errors = {};
    if (!title.trim()) {
      errors.title = 'Title is required';
    } else if (title.length > 100) {
      errors.title = 'Title cannot exceed 100 characters';
    }

    if (!description.trim()) {
      errors.description = 'Description is required';
    } else if (description.length > 1000) {
      errors.description = 'Description cannot exceed 1000 characters';
    }

    if (!CATEGORIES.includes(category)) {
      errors.category = 'Please select a valid category';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({ title: title.trim(), description: description.trim(), category });
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <FormField label="Offer Title" error={fieldErrors.title} required id="offer-title">
        <input
          id="offer-title"
          type="text"
          className={`form-control ${fieldErrors.title ? 'is-invalid' : ''}`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Conversational Spanish Practice"
          maxLength={100}
        />
      </FormField>

      <FormField label="Category" error={fieldErrors.category} required id="offer-category">
        <select
          id="offer-category"
          className="form-control"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </FormField>

      <FormField label="Description" error={fieldErrors.description} required id="offer-desc">
        <textarea
          id="offer-desc"
          rows={4}
          className={`form-control ${fieldErrors.description ? 'is-invalid' : ''}`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe what you will teach, session expectations, etc."
          maxLength={1000}
        />
      </FormField>

      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving...' : initialValues._id ? 'Update Offer' : 'Create Offer'}
        </button>
      </div>
    </form>
  );
}
