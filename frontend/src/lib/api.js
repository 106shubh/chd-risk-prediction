const API_BASE = "/api";
const getCache = new Map();

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") {
        detail = body.detail;
      } else if (Array.isArray(body.detail)) {
        detail = body.detail.map((e) => `${e.loc?.slice(-1)[0] || "field"}: ${e.msg}`).join("; ");
      }
    } catch {
      // keep status text
    }
    throw new Error(detail);
  }
  return res.json();
}

export function fetchCached(path) {
  if (!getCache.has(path)) {
    getCache.set(
      path,
      request(path).catch((err) => {
        getCache.delete(path);
        throw err;
      })
    );
  }
  return getCache.get(path);
}

export const api = {
  health: () => request("/health"),
  datasetSummary: () => fetchCached("/dataset/summary"),
  datasetFeatures: () => fetchCached("/dataset/features"),
  datasetPreview: (params) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/dataset/preview?${qs}`);
  },
  preprocessing: () => fetchCached("/research/preprocessing"),
  featureSelection: () => fetchCached("/research/feature-selection"),
  statistics: () => fetchCached("/research/statistics"),
  modelsComparison: () => fetchCached("/models/comparison"),
  modelsEvaluation: () => fetchCached("/models/evaluation"),
  explainabilityGlobal: () => fetchCached("/explainability/global"),
  researchSummary: () => fetchCached("/research/summary"),
  downloadsList: () => fetchCached("/downloads/list"),
  predict: (payload) => request("/predict", { method: "POST", body: JSON.stringify(payload) }),
  explainLocal: (payload) => request("/explainability/local", { method: "POST", body: JSON.stringify(payload) }),
  simulate: (original, modified) =>
    request("/simulate", { method: "POST", body: JSON.stringify({ original, modified }) }),
  downloadUrl: (key) => `${API_BASE}/downloads/${encodeURIComponent(key)}`,
};
