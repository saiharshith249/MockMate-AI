import axios from "axios";

// Single source of truth for the backend URL.
// Local dev: http://127.0.0.1:8000 (set VITE_API_URL in frontend/.env
// to point at a deployed backend, e.g. a Render URL).
// Every page must use this client — do not hardcode 127.0.0.1:8000
// or call relative /api/... paths (those only worked via the Vite
// dev proxy and break in a production build).
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000",
});

export default api;
