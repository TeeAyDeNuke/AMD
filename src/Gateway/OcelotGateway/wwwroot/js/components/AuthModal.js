// Popup Đăng nhập / Đăng ký (giao diện gốc của Tường, chuyển sang Vue).
// Mở bằng openAuthModal() trong ui.js: nút Đăng nhập trên header, khi khách bấm bình chọn,
// khi vào trang cần đăng nhập, hoặc khi phiên hết hạn (401).
import { api } from "../api.js";
import { setAuth } from "../auth.js";
import { ui, showToast, closeAuthModal } from "../ui.js";

const { ref, watch, nextTick, onMounted, onBeforeUnmount } = Vue;

export default {
  setup() {
    const router = VueRouter.useRouter();
    const username = ref("");
    const password = ref("");
    const role = ref("Creator");
    const error = ref("");
    const loading = ref(false);
    const usernameInput = ref(null);

    const reset = () => { username.value = ""; password.value = ""; role.value = "Creator"; error.value = ""; };
    const switchMode = (m) => { ui.authModal.mode = m; error.value = ""; };
    const close = () => { closeAuthModal(); reset(); };

    // Mỗi lần mở thì focus ô tên đăng nhập như bản gốc
    watch(() => ui.authModal.open, async (open) => {
      if (open) { error.value = ""; await nextTick(); usernameInput.value?.focus(); }
    });

    const onKey = (e) => { if (e.key === "Escape" && ui.authModal.open) close(); };
    onMounted(() => document.addEventListener("keydown", onKey));
    onBeforeUnmount(() => document.removeEventListener("keydown", onKey));

    const onSubmit = async () => {
      error.value = "";
      const u = username.value.trim();
      const p = password.value;
      if (u.length < 3) { error.value = "Tên đăng nhập cần tối thiểu 3 ký tự."; return; }
      if (p.length < 6) { error.value = "Mật khẩu cần tối thiểu 6 ký tự."; return; }

      const isRegister = ui.authModal.mode === "register";
      loading.value = true;
      try {
        const res = isRegister ? await api.register(u, p, role.value) : await api.login(u, p);
        setAuth(res);
        const next = ui.authModal.next;
        close();
        showToast(isRegister ? `Đã tạo tài khoản, xin chào ${res.username}!` : `Xin chào ${res.username}!`);
        if (next) router.push(next);
      } catch (err) {
        error.value = err.message || (isRegister ? "Đăng ký thất bại." : "Sai tên đăng nhập hoặc mật khẩu.");
      } finally {
        loading.value = false;
      }
    };

    return { ui, username, password, role, error, loading, usernameInput, switchMode, close, onSubmit };
  },
  template: `
    <div v-if="ui.authModal.open" class="modal-backdrop" @click.self="close">
      <div class="card modal-card" role="dialog" aria-modal="true" aria-label="Đăng nhập hoặc đăng ký">
        <div class="card-header">
          <div class="auth-tabs">
            <button type="button" class="btn btn-sm" :class="ui.authModal.mode === 'login' ? 'btn-primary' : 'btn-ghost'" @click="switchMode('login')">Đăng nhập</button>
            <button type="button" class="btn btn-sm" :class="ui.authModal.mode === 'register' ? 'btn-primary' : 'btn-ghost'" @click="switchMode('register')">Đăng ký</button>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" aria-label="Đóng" @click="close">Đóng</button>
        </div>

        <div v-if="error" class="error-banner">{{ error }}</div>

        <form @submit.prevent="onSubmit">
          <div class="field">
            <label for="authUsername">Tên đăng nhập *</label>
            <input id="authUsername" ref="usernameInput" v-model="username" type="text" placeholder="VD: student01" required minlength="3" autocomplete="username" />
          </div>
          <div class="field">
            <label for="authPassword">Mật khẩu *</label>
            <input id="authPassword" v-model="password" type="password" placeholder="Tối thiểu 6 ký tự" required minlength="6"
                   :autocomplete="ui.authModal.mode === 'register' ? 'new-password' : 'current-password'" />
          </div>
          <div v-if="ui.authModal.mode === 'register'" class="field">
            <label for="authRole">Vai trò</label>
            <select id="authRole" v-model="role">
              <option value="Creator">Creator (Tạo &amp; bình chọn)</option>
              <option value="Voter">Voter (Bình chọn)</option>
            </select>
          </div>
          <div class="form-footer">
            <button type="submit" class="btn btn-primary" :disabled="loading" style="width:100%;">
              {{ loading ? 'Đang xử lý...' : (ui.authModal.mode === 'register' ? 'Tạo tài khoản' : 'Đăng nhập') }}
            </button>
          </div>
        </form>
      </div>
    </div>
  `
};
