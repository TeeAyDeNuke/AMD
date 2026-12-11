// Trạng thái giao diện dùng chung: popup Đăng nhập/Đăng ký và thông báo nhỏ (toast) ở góc dưới phải.
// Giống bản HTML gốc: showToast(msg, isError) và openAuthModal(mode).
const { reactive } = Vue;

export const ui = reactive({
  toast: null,                                   // { text, error }
  authModal: { open: false, mode: "login", next: null }
});

let toastTimer;
export function showToast(text, isError = false) {
  ui.toast = { text, error: isError };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { ui.toast = null; }, 3500);
}

/** Mở popup đăng nhập. next: đường dẫn sẽ chuyển tới sau khi đăng nhập xong (bỏ trống = ở lại trang hiện tại). */
export function openAuthModal(mode = "login", next = null) {
  ui.authModal.mode = mode;
  ui.authModal.next = next;
  ui.authModal.open = true;
}

export function closeAuthModal() {
  ui.authModal.open = false;
  ui.authModal.next = null;
}
