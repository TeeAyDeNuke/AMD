import { auth, isLoggedIn, isCreator, logout } from "./auth.js";

const { ref, onMounted } = Vue;
const THEME_KEY = "amd201_theme";

export default {
    setup() {
        const router = VueRouter.useRouter();
        const theme = ref(localStorage.getItem(THEME_KEY) || "light");

        const applyTheme = (val) => {
            theme.value = val;
            document.documentElement.classList.toggle("dark", val === "dark");
            try { localStorage.setItem(THEME_KEY, val); } catch { }
        };

        const toggleTheme = () => applyTheme(theme.value === "dark" ? "light" : "dark");
        const onLogout = () => {
            logout();
            router.push({ name: "home" });
        };

        onMounted(() => applyTheme(theme.value));

        return { auth, isLoggedIn, isCreator, theme, toggleTheme, onLogout };
    },
    template: `
    <header class="topbar">
      <div class="container topbar-inner">
        <RouterLink to="/" class="brand">
          <span class="brand-badge">AMD201</span>
          <span>Poll &amp; Survey Builder</span>
        </RouterLink>
        <nav class="topbar-nav">
          <RouterLink v-if="isLoggedIn" to="/dashboard" class="btn btn-ghost btn-sm">Dashboard</RouterLink>
          <RouterLink v-if="isCreator" to="/new" class="btn btn-primary btn-sm">+ Tạo khảo sát</RouterLink>
          <span v-if="isLoggedIn" class="badge badge-accent">{{ auth.user.username }} ({{ auth.user.role }})</span>
          <button v-if="isLoggedIn" type="button" class="btn btn-ghost btn-sm" @click="onLogout">Đăng xuất</button>
          <RouterLink v-else to="/login" class="btn btn-secondary btn-sm">Đăng nhập</RouterLink>
          <button type="button" class="btn btn-ghost btn-sm" @click="toggleTheme" title="Đổi giao diện Sáng/Tối">
            {{ theme === 'dark' ? '☀️' : '🌙' }}
          </button>
        </nav>
      </div>
    </header>
    <main class="container main-content"><RouterView /></main>
    <footer class="footer">
      <div class="container">AMD201 — Advanced Microservices • Nhóm 1 • Vue 3 + ASP.NET Core 8 + Ocelot Gateway</div>
    </footer>
  `
};