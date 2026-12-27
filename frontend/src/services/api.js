/**
 * API Client for FPO AI Backend
 */

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error('Health check failed');
  return res.json();
}

export async function submitPrediction(payload) {
  const res = await fetch(`${API_BASE}/predictions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Prediction failed');
  }
  return res.json();
}

export async function simulatePrediction(payload) {
  const res = await fetch(`${API_BASE}/predictions/simulate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Simulation failed');
  }
  return res.json();
}

export async function fetchPredictions(userId = null) {
  const url = userId ? `${API_BASE}/predictions?user_id=${userId}` : `${API_BASE}/predictions`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch predictions');
  return res.json();
}

export async function fetchPredictionDetail(predictionId) {
  const res = await fetch(`${API_BASE}/predictions/${predictionId}`);
  if (!res.ok) throw new Error('Failed to fetch prediction detail');
  return res.json();
}

// Marketplace API
export async function fetchListings(filters = {}) {
  const params = new URLSearchParams();
  if (filters.crop && filters.crop !== 'All') params.append('crop', filters.crop);
  if (filters.state && filters.state !== 'All') params.append('state', filters.state);
  if (filters.district && filters.district !== 'All') params.append('district', filters.district);
  if (filters.organicOnly) params.append('organic_only', 'true');
  if (filters.query) params.append('q', filters.query);

  const res = await fetch(`${API_BASE}/marketplace/listings?${params.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch listings');
  return res.json();
}

export async function createListing(payload) {
  const res = await fetch(`${API_BASE}/marketplace/listings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Failed to create listing');
  }
  return res.json();
}

export async function submitBuyerRequest(payload) {
  const res = await fetch(`${API_BASE}/marketplace/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Failed to submit buyer request');
  }
  return res.json();
}

export async function fetchBuyerRequests(buyerId = null) {
  const url = buyerId
    ? `${API_BASE}/marketplace/requests?buyer_id=${buyerId}`
    : `${API_BASE}/marketplace/requests`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch buyer requests');
  return res.json();
}

export async function fetchTransactions(userId = null) {
  const url = userId
    ? `${API_BASE}/marketplace/transactions?user_id=${userId}`
    : `${API_BASE}/marketplace/transactions`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch transactions');
  return res.json();
}

export async function updateRequestStatus(requestId, status) {
  const res = await fetch(`${API_BASE}/marketplace/requests/${requestId}/status?new_status=${status}`, {
    method: 'PATCH',
  });
  if (!res.ok) throw new Error('Failed to update request status');
  return res.json();
}

// Admin & Telemetry API
export async function fetchAdminTelemetry() {
  const res = await fetch(`${API_BASE}/admin/telemetry`);
  if (!res.ok) throw new Error('Failed to fetch ML telemetry');
  return res.json();
}

export async function fetchAdminPipelineHealth() {
  const res = await fetch(`${API_BASE}/admin/pipeline-health`);
  if (!res.ok) throw new Error('Failed to fetch pipeline health');
  return res.json();
}

export async function fetchAdminActivityLogs(limit = 50) {
  const res = await fetch(`${API_BASE}/admin/activity-logs?limit=${limit}`);
  if (!res.ok) throw new Error('Failed to fetch activity logs');
  return res.json();
}

export async function fetchAdminOverview() {
  const res = await fetch(`${API_BASE}/admin/overview`);
  if (!res.ok) throw new Error('Failed to fetch admin overview');
  return res.json();
}

export async function fetchAdminUsers() {
  const res = await fetch(`${API_BASE}/admin/users`);
  if (!res.ok) throw new Error('Failed to fetch admin user directory');
  return res.json();
}

export async function exportAdminUsersCsv() {
  const res = await fetch(`${API_BASE}/admin/users/export`);
  if (!res.ok) throw new Error('Failed to export user CSV');
  return res.blob();
}

export async function syncAdminUsers(users) {
  const res = await fetch(`${API_BASE}/admin/users/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(users),
  });
  if (!res.ok) throw new Error('Failed to sync users');
  return res.json();
}
