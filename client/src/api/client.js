/**
 * Axios API Client
 * ProcureGuard AI — Centralized HTTP client with JWT interceptor
 */

import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000, // 2 min for long agent pipeline calls
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('procureguard_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle auth errors globally
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('procureguard_token');
      localStorage.removeItem('procureguard_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ── Auth API ──────────────────────────────────
export const authAPI = {
  register: (data) => apiClient.post('/api/auth/register', data),
  login: (data) => apiClient.post('/api/auth/login', data),
  me: () => apiClient.get('/api/auth/me'),
};

// ── Procurement API ───────────────────────────
export const procurementAPI = {
  parse: (data) => apiClient.post('/api/procurement/parse', data),
  getRequests: (params) => apiClient.get('/api/procurement/requests', { params }),
  getPipelineRun: (id) => apiClient.get(`/api/procurement/pipeline/${id}`),
  approve: (data) => apiClient.post('/api/procurement/approve', data),
};

// ── Audit API ─────────────────────────────────
export const auditAPI = {
  getDossiers: (params) => apiClient.get('/api/audit/dossiers', { params }),
  getDossier: (id) => apiClient.get(`/api/audit/dossiers/${id}`),
  downloadDossier: (id, format = 'json') =>
    apiClient.get(`/api/audit/dossiers/${id}/download`, {
      params: { format },
      responseType: format === 'pdf' ? 'blob' : 'json',
    }),
};

// ── Dashboard API ─────────────────────────────
export const dashboardAPI = {
  getMetrics: () => apiClient.get('/api/dashboard/metrics'),
};

// ── SSE Pipeline Stream ───────────────────────
export function createPipelineStream(requestId, onMessage, onError, onComplete) {
  const token = localStorage.getItem('procureguard_token');
  const url = `${API_BASE_URL}/api/procurement/pipeline`;

  // SSE requires POST — use fetch with ReadableStream
  const controller = new AbortController();

  fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ request_id: requestId }),
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: 'Pipeline request failed' }));
        onError(err.error || 'Pipeline request failed');
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('event: ')) {
            // event type handled below
          } else if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              onMessage(data);
            } catch {
              // skip malformed events
            }
          } else if (line === '' || line.startsWith(': ')) {
            // ping or empty line — ignore
          }
        }
      }

      onComplete();
    })
    .catch((err) => {
      if (err.name !== 'AbortError') onError(err.message);
    });

  return controller;
}

export default apiClient;
