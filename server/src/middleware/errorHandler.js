export const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let details = err.details;

  // Handle Mongoose CastError (e.g. invalid ObjectId)
  if (err.name === 'CastError') {
    statusCode = 404;
    message = `Resource not found with id: ${err.value}`;
  }

  // Handle Mongo duplicate key error (code 11000)
  if (err.code === 11000) {
    statusCode = 409;
    const key = Object.keys(err.keyValue || {})[0];
    if (key === 'email') {
      message = 'An account with this email already exists';
    } else if (key === 'request') {
      message = 'Session already completed';
    } else {
      message = `Duplicate field value entered: ${key}`;
    }
  }

  // Server-side logging
  if (statusCode >= 500) {
    console.error('SERVER ERROR [500]:', err);
    // Generic message for 500 in production/client response
    message = 'Internal server error';
  } else {
    // Operational error log
    console.warn(`[${statusCode}] ${message}`, details || '');
  }

  const responseBody = {
    error: {
      message,
      ...(details ? { details } : {}),
    },
  };

  res.status(statusCode).json(responseBody);
};
