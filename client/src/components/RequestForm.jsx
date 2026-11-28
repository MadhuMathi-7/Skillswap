import React, { useState } from 'react';
import FormField from './FormField';

export default function RequestForm({ offer, userBalance, onSubmit, onCancel, submitting }) {
  const [hours, setHours] = useState(1);
  const [message, setMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const validate = () => {
    const errors = {};
    if (!hours || hours < 1 || hours > 3) {
      errors.hours = 'Hours must be between 1 and 3';
    } else if (hours > userBalance) {
      errors.hours = `Insufficient balance. You have ${userBalance} hr(s) available.`;
    }

    if (!message.trim()) {
      errors.message = 'Message is required';
    } else if (message.length > 500) {
      errors.message = 'Message cannot exceed 500 characters';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({ hours: Number(hours), message: message.trim() });
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <FormField
        label="Session Duration"
        error={fieldErrors.hours}
        required
        id="request-hours"
      >
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.25rem' }}>
          {[1, 2, 3].map((h) => {
            const disabled = h > userBalance;
            return (
              <label
                key={h}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0.5rem',
                  border: `2px solid ${hours === h ? 'var(--primary)' : 'var(--border)'}`,
                  borderRadius: 'var(--radius-sm)',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  opacity: disabled ? 0.4 : 1,
                  backgroundColor: hours === h ? '#eff6ff' : '#fff',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                }}
              >
                <input
                  type="radio"
                  name="hours"
                  value={h}
                  checked={hours === h}
                  disabled={disabled}
                  onChange={() => setHours(h)}
                  style={{ display: 'none' }}
                />
                {h} {h === 1 ? 'Hour' : 'Hours'}
              </label>
            );
          })}
        </div>
        {userBalance < 1 && (
          <span className="text-danger" style={{ fontSize: '0.8rem', display: 'block', marginTop: '0.3rem' }}>
            You need at least 1 hour in your time bank to make a request.
          </span>
        )}
      </FormField>

      <FormField label="Message to Instructor" error={fieldErrors.message} required id="request-message">
        <textarea
          id="request-message"
          rows={3}
          className={`form-control ${fieldErrors.message ? 'is-invalid' : ''}`}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Introduce yourself and specify when you'd like to have the session..."
          maxLength={500}
        />
      </FormField>

      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="btn btn-primary"
          disabled={submitting || userBalance < 1}
        >
          {submitting ? 'Sending Request...' : 'Send Request'}
        </button>
      </div>
    </form>
  );
}
