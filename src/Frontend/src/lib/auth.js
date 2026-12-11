// Trang thai dang nhap dung chung. Dung cung key localStorage voi giao dien cu ("amd201_auth")
// nen nguoi dung da dang nhap o giao dien cu van giu phien khi sang ban Vue.
import { reactive, computed } from "vue";

const KEY = "amd201_auth";

function load() {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || "null");
    if (a && a.token && (!a.expiresAt || new Date(a.expiresAt) > new Date())) return a;
  } catch { /* bo qua du lieu hong */ }
  return null;
}

export const auth = reactive({ user: load() });

export const isLoggedIn = computed(() => !!auth.user);
export const isCreator = computed(() => ["Creator", "Admin"].includes(auth.user?.role));

/** Luu ket qua tu /gateway/auth/login hoac /register: { token, expiresAt, userId, username, role } */
export function setAuth(res) {
  auth.user = res ? { token: res.token, expiresAt: res.expiresAt, userId: res.userId, username: res.username, role: res.role } : null;
  try {
    res ? localStorage.setItem(KEY, JSON.stringify(auth.user)) : localStorage.removeItem(KEY);
  } catch { /* trinh duyet chan storage */ }
}

export function logout() {
  setAuth(null);
}
