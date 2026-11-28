const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/**
 * Normalised API request wrapper around fetch.
 * Attaches Authorization header if token exists in localStorage.
 * Throws a normalised error: { status, message, details }
 */
export async function apiRequest(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const token = localStorage.getItem('skillswap_token');

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const config = {
    ...options,
    headers,
  };

  if (options.body && typeof options.body === 'object') {
    config.body = JSON.stringify(options.body);
  }

  let response;
  try {
    response = await fetch(url, config);
  } catch (err) {
    // Network or server unreachable error
    throw {
      status: 0,
      message: "Can't reach the server. Please check your connection or server status.",
      details: null,
    };
  }

  let data;
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch (e) {
      data = null;
    }
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    const message = (data && data.error && data.error.message) || response.statusText || 'Request failed';
    const details = (data && data.error && data.error.details) || null;
    throw {
      status: response.status,
      message,
      details,
    };
  }

  return data;
}
