// Trạng thái đăng nhập dùng chung. Cùng key localStorage với giao diện cũ ("amd201_auth")
// nên người dùng đã đăng nhập ở giao diện cũ vẫn giữ phiên khi sang bản Vue.
const { reactive, computed } = Vue;
const KEY = "amd201_auth";

function load() {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || "null");
    if (a && a.token && (!a.expiresAt || new Date(a.expiresAt) > new Date())) return a;
  } catch { /* bỏ qua dữ liệu hỏng */ }
  return null;
}

export const auth = reactive({ user: load() });
export const isLoggedIn = computed(() => !!auth.user);
export const isCreator = computed(() => ["Creator", "Admin"].includes(auth.user?.role));
export const isAdmin = computed(() => auth.user?.role === "Admin");

/** Giống canModifySurvey() bản gốc và CanModify() của PollService: Admin, chủ survey, hoặc survey không có chủ. */
export function canModify(survey) {
  if (!auth.user || !survey) return false;
  if (isAdmin.value) return true;
  if (!survey.createdBy) return true;
  return String(survey.createdBy) === String(auth.user.userId);
}

/** Lưu kết quả từ /gateway/auth/login hoặc /register: { token, expiresAt, userId, username, role } */
export function setAuth(res) {
  auth.user = res ? { token: res.token, expiresAt: res.expiresAt, userId: res.userId, username: res.username, role: res.role } : null;
  try { res ? localStorage.setItem(KEY, JSON.stringify(auth.user)) : localStorage.removeItem(KEY); } catch { /* storage bị chặn */ }
}

export function logout() { setAuth(null); }
