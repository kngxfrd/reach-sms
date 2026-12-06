let pendingRequests = 0;

const notifyLoading = (delta) => {
  pendingRequests = Math.max(0, pendingRequests + delta);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('reach:loading', { detail: pendingRequests > 0 }));
};

export const api = (path, options = {}) => {
  const { silent, ...fetchOptions } = options;
  if (!silent) notifyLoading(1);
  return fetch(path, { ...fetchOptions, headers: { 'Content-Type': 'application/json', ...(fetchOptions.headers || {}) } })
    .then(async (response) => {
      const contentType = response.headers.get('content-type') || '';
      const raw = await response.text();
      let data = {};
      if (raw && contentType.includes('application/json')) {
        try { data = JSON.parse(raw); } catch { data = {}; }
      }
      if (!response.ok) {
        const detail = data.error || (contentType.includes('text/html')
          ? `The API tunnel returned a web page (HTTP ${response.status}). Keep the frontend tunnel on port 5173 and the Reach backend running on port 3000.`
          : `Request failed (HTTP ${response.status}).`);
        throw new Error(detail);
      }
      if (!contentType.includes('application/json')) throw new Error('The API returned an unexpected response. Make sure the backend is running on port 3000.');
      return data;
    })
    .finally(() => { if (!silent) notifyLoading(-1); });
};

/** Credits are charged per 120-character segment, matching the server. */
export const SEGMENT_LENGTH = 120;
export const PRICE_PER_CREDIT = 0.04;
export const SUPPORT_EMAIL = 'support.togethere@gmail.com';
export const SUPPORT_PHONES = [{ label: '054 711 7711', tel: '+233547117711' }, { label: '050 964 6718', tel: '+233509646718' }];
export const segmentsFor = (message) => Math.max(1, Math.ceil(String(message || '').length / SEGMENT_LENGTH));
export const formatGhs = (value) => `GHS ${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const formatNumber = (value) => Number(value || 0).toLocaleString();
export const isApprovedSender = (sender) => sender.status === 'active' || sender.status === 'approved';
export const FAILED_STATUSES = ['Failed', 'Rejected', 'Expired'];
