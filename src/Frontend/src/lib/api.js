// Client goi API qua Ocelot Gateway. Moi trang Vue dung cac ham nay, khong goi fetch truc tiep.
import { auth, logout } from "./auth";

const BASE = "/gateway";

export class ApiError extends Error {
  constructor(status, message, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function request(path, { method = "GET", body, headers = {} } = {}) {
  const h = { ...headers };
  if (body !== undefined) h["Content-Type"] = "application/json";
  if (auth.user?.token) h["Authorization"] = `Bearer ${auth.user.token}`;

  const res = await fetch(BASE + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (res.status === 401 && auth.user) logout(); // token het han
  if (!res.ok) {
    const msg = (data && data.message) || (res.status === 429 ? "Bạn thao tác quá nhanh, thử lại sau vài giây." : `Lỗi ${res.status}`);
    throw new ApiError(res.status, msg, data);
  }
  return data;
}

// ---- Danh sach endpoint (khop docs/API-CONTRACTS.md) ----
export const api = {
  // Identity
  login: (username, password) => request("/auth/login", { method: "POST", body: { username, password } }),
  register: (username, password, role) => request("/auth/register", { method: "POST", body: { username, password, role } }),

  // PollService
  listSurveys: () => request("/surveys"),
  mySurveys: () => request("/surveys/mine"),           // can JWT; PollService loc theo X-User-Id
  getSurvey: (id) => request(`/surveys/${id}`),
  createSurvey: (payload) => request("/surveys", { method: "POST", body: payload }),
  updateSurvey: (id, payload) => request(`/surveys/${id}`, { method: "PUT", body: payload }),
  closeSurvey: (id) => request(`/surveys/${id}/close`, { method: "POST" }),
  deleteSurvey: (id) => request(`/surveys/${id}`, { method: "DELETE" }),

  // VoteService
  vote: (surveyId, optionIds, voterName) => request("/votes", { method: "POST", body: { surveyId, optionIds, voterName } }),
  results: (surveyId) => request(`/votes/results/${surveyId}`),
  voters: (surveyId) => request(`/votes/survey/${surveyId}/voters`) // chi chu survey
};
