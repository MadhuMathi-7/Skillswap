import React from 'react';

export default function FormField({ label, error, required, children, id }) {
  return (
    <div className="form-group">
      {label && (
        <label htmlFor={id} className="form-label">
          {label} {required && <span className="text-danger">*</span>}
        </label>
      )}
      {children}
      {error && <span className="form-field-error">{error}</span>}
    </div>
  );
}
