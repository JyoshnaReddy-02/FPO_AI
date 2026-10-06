/**
 * API Client for FPO AI Backend
 */

const API_BASE = 'http://localhost:8000/api/v1';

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

export async function fetchPredictions(userId = null) {
  const url = userId ? `${API_BASE}/predictions?user_id=${userId}` : `${API_BASE}/predictions`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch predictions');
  return res.json();
}

export async function fetchMarketplaceListings(filters = {}) {
  const params = new URLSearchParams();
  if (filters.crop && filters.crop !== 'All') params.append('crop', filters.crop);
  if (filters.state && filters.state !== 'All') params.append('state', filters.state);
  if (filters.district && filters.district !== 'All') params.append('district', filters.district);
  if (filters.organic !== undefined) params.append('organic', filters.organic);

  const qs = params.toString() ? `?${params.toString()}` : '';
  const res = await fetch(`${API_BASE}/marketplace/listings${qs}`);
  if (!res.ok) throw new Error('Failed to fetch marketplace listings');
  return res.json();
}

export async function submitPurchaseRequest(payload) {
  const res = await fetch(`${API_BASE}/marketplace/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Purchase request failed');
  }
  return res.json();
}

export async function createMarketplaceListing(payload) {
  const res = await fetch(`${API_BASE}/marketplace/listings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Create listing failed');
  }
  return res.json();
}

export async function fetchBuyerRequests(buyerId = null) {
  const url = buyerId ? `${API_BASE}/marketplace/requests?buyer_id=${buyerId}` : `${API_BASE}/marketplace/requests`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch buyer requests');
  return res.json();
}

export async function fetchTransactions() {
  const res = await fetch(`${API_BASE}/marketplace/transactions`);
  if (!res.ok) throw new Error('Failed to fetch transactions');
  return res.json();
}
