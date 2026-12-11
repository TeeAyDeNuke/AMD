import { api } from "../api.js";
import { setAuth } from "../auth.js";

const { ref } = Vue;

export default {
    setup() {
        const router = VueRouter.useRouter();
        const route = VueRouter.useRoute();

        const mode = ref("login"); // "login" | "register"
        const username = ref("");
        const password = ref("");
        const role = ref("Creator");
        const error = ref("");
        const loading = ref(false);

        const switchMode = (nextMode) => {
            mode.value = nextMode;
            error.value = "";
        };

        const onSubmit = async () => {
            error.value = "";
            const u = username.value.trim();
            const p = password.value;
            if (u.length < 3) { error.value = "Tên đăng nhập cần tối thiểu 3 ký tự."; return; }
            if (p.length < 6) { error.value = "Mật khẩu cần tối thiểu 6 ký tự."; return; }

            loading.value = true;
            try {
                const res = mode.value === "register"
                    ? await api.register(u, p, role.value)
                    : await api.login(u, p);
                setAuth(res);
                const next = typeof route.query.next === "string" && route.query.next.startsWith("/")
                    ? route.query.next
                    : "/";
                router.replace(next);
            } catch (err) {
                error.value = err.message || "Đăng nhập thất bại.";
            } finally {
                loading.value = false;
            }
        };

        return { mode, username, password, role, error, loading, switchMode, onSubmit };
    },
    template: `
    <section class="auth-page">
      <div class="card">
        <div class="card-header">
          <div class="auth-tabs">
            <button type="button" class="btn btn-sm" :class="mode === 'login' ? 'btn-primary' : 'btn-ghost'" @click="switchMode('login')">
              Đăng nhập
            </button>
            <button type="button" class="btn btn-sm" :class="mode === 'register' ? 'btn-primary' : 'btn-ghost'" @click="switchMode('register')">
              Đăng ký
            </button>
          </div>
        </div>

        <div v-if="error" class="error-banner">{{ error }}</div>

        <form @submit.prevent="onSubmit">
          <div class="field">
            <label for="authUsername">Tên đăng nhập *</label>
            <input id="authUsername" v-model="username" type="text" placeholder="VD: student01" required minlength="3" />
          </div>
          <div class="field">
            <label for="authPassword">Mật khẩu *</label>
            <input id="authPassword" v-model="password" type="password" placeholder="Tối thiểu 6 ký tự" required minlength="6" />
          </div>
          <div v-if="mode === 'register'" class="field">
            <label for="authRole">Vai trò</label>
            <select id="authRole" v-model="role">
              <option value="Creator">Creator (Tạo &amp; bình chọn)</option>
              <option value="Voter">Voter (Bình chọn)</option>
            </select>
          </div>
          <button type="submit" class="btn btn-primary" :disabled="loading" style="width:100%;">
            {{ loading ? 'Đang xử lý...' : (mode === 'register' ? 'Tạo tài khoản' : 'Đăng nhập') }}
          </button>
        </form>
      </div>
    </section>
  `
};