// Layout chung: header (giữ đúng giao diện gốc của nhóm), nội dung trang, footer.
import { auth, isLoggedIn, isCreator, logout } from "./auth.js";
import { ui, openAuthModal, showToast } from "./ui.js";
import AuthModal from "./components/AuthModal.js";

const { ref, computed, onMounted } = Vue;
const THEME_KEY = "amd201_theme";

export default {
  components: { AuthModal },
  setup() {
    const router = VueRouter.useRouter();
    const route = VueRouter.useRoute();
    const theme = ref(document.documentElement.classList.contains("dark") ? "dark" : "light");
    const themeLabel = computed(() => (theme.value === "dark" ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"));

    const applyTheme = (val) => {
      theme.value = val;
      document.documentElement.classList.toggle("dark", val === "dark");
      try { localStorage.setItem(THEME_KEY, val); } catch { /* storage bị chặn */ }
    };

    // Giống bản gốc: bật class theme-anim để đổi màu mượt rồi gỡ ra
    const toggleTheme = () => {
      document.documentElement.classList.add("theme-anim");
      applyTheme(theme.value === "dark" ? "light" : "dark");
      setTimeout(() => document.documentElement.classList.remove("theme-anim"), 400);
    };

    const onLogout = () => { logout(); showToast("Đã đăng xuất."); router.push({ name: "home" }); };
    const pageClass = computed(() => "page-" + String(route.name || "page"));

    onMounted(() => {
      try { applyTheme(localStorage.getItem(THEME_KEY) || theme.value); } catch { /* bỏ qua */ }
    });

    return { ui, auth, isLoggedIn, isCreator, theme, themeLabel, toggleTheme, onLogout, pageClass, openAuthModal };
  },
  template: `
    <header class="topbar">
      <div class="container topbar-inner">
        <RouterLink to="/" class="brand">
          <span class="brand-badge">AMD201</span>
          <span>Poll &amp; Survey Builder</span>
        </RouterLink>
        <div class="topbar-actions">
          <span class="gateway-pill" title="Mọi request đi qua Ocelot API Gateway">Ocelot Gateway</span>
          <div v-if="isLoggedIn" class="auth-status">
            <RouterLink to="/dashboard" class="btn btn-ghost btn-sm">Dashboard</RouterLink>
            <span class="badge badge-accent">{{ auth.user.username }} ({{ auth.user.role }})</span>
            <button type="button" class="btn btn-ghost btn-sm" @click="onLogout">Đăng xuất</button>
          </div>
          <button v-else type="button" class="btn btn-secondary btn-sm" @click="openAuthModal('login')">Đăng nhập</button>
          <!-- Như bản gốc: luôn hiện nút tạo; chưa đăng nhập thì router mở popup đăng nhập, xong chuyển tới /new -->
          <RouterLink v-if="!isLoggedIn || isCreator" to="/new" class="btn btn-primary">+ Tạo khảo sát</RouterLink>
          <button type="button" class="btn btn-ghost btn-sm theme-toggle" @click="toggleTheme" :title="themeLabel" :aria-label="themeLabel">
            <svg class="theme-icon icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
            <svg class="theme-icon icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
          </button>
        </div>
      </div>
    </header>
    <main class="container main-content" :class="pageClass"><RouterView /></main>
    <AuthModal />
    <div v-if="ui.toast" class="toast" :class="{ error: ui.toast.error }" role="status">{{ ui.toast.text }}</div>
    <footer class="footer">
      <div class="container">Poll &amp; Survey Builder · AMD201 Nhóm 1</div>
    </footer>
  `
};
