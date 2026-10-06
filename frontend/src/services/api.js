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

export async function fetchPredictionDetail(predictionId) {
  const res = await fetch(`${API_BASE}/predictions/${predictionId}`);
  if (!res.ok) throw new Error('Failed to fetch prediction detail');
  return res.json();
}
