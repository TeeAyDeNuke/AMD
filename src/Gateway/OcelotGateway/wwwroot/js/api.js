// Client gọi API qua Ocelot Gateway. Các trang dùng các hàm này, không gọi fetch trực tiếp.
import { auth, logout } from "./auth.js";
import { openAuthModal } from "./ui.js";

const BASE = "/gateway";

export class ApiError extends Error {
  constructor(status, message, data) { super(message); this.status = status; this.data = data; }
}

export async function request(path, { method = "GET", body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth.user?.token) headers["Authorization"] = `Bearer ${auth.user.token}`;

  const res = await fetch(BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  // Token hết hạn: đăng xuất và mở lại popup đăng nhập như bản gốc
  if (res.status === 401 && auth.user && !path.startsWith("/auth/")) { logout(); openAuthModal("login"); }
  if (!res.ok) {
    const fallback =
      res.status === 429 ? "Bạn thao tác quá nhanh, thử lại sau vài giây." :
      res.status >= 500 ? "Máy chủ đang gặp sự cố hoặc dịch vụ chưa chạy. Vui lòng thử lại sau." :
      `Lỗi ${res.status}`;
    const msg = (data && data.message) || fallback;
    throw new ApiError(res.status, msg, data);
  }
  return data;
}

// Khớp docs/API-CONTRACTS.md
export const api = {
  login: (username, password) => request("/auth/login", { method: "POST", body: { username, password } }),
  register: (username, password, role) => request("/auth/register", { method: "POST", body: { username, password, role } }),

  listSurveys: () => request("/surveys"),
  mySurveys: () => request("/surveys/mine"), // cần JWT; PollService lọc theo X-User-Id
  getSurvey: (id) => request(`/surveys/${id}`),
  createSurvey: (payload) => request("/surveys", { method: "POST", body: payload }),
  updateSurvey: (id, payload) => request(`/surveys/${id}`, { method: "PUT", body: payload }),
  closeSurvey: (id) => request(`/surveys/${id}/close`, { method: "POST" }),
  deleteSurvey: (id) => request(`/surveys/${id}`, { method: "DELETE" }),

  vote: (surveyId, optionIds, voterName) => request("/votes", { method: "POST", body: { surveyId, optionIds, voterName } }),
  results: (surveyId) => request(`/votes/results/${surveyId}`),
  voters: (surveyId) => request(`/votes/survey/${surveyId}/voters`) // chỉ chủ survey
};
