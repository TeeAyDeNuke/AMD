// Layout chung. Tường hoàn thiện header, theme sáng/tối và style.
import { auth, isLoggedIn, logout } from "./auth.js";

export default {
  setup() {
    const router = VueRouter.useRouter();
    const onLogout = () => { logout(); router.push({ name: "home" }); };
    return { auth, isLoggedIn, onLogout };
  },
  template: `
    <header class="topbar">
      <RouterLink to="/" class="brand">Poll &amp; Survey Builder</RouterLink>
      <nav>
        <RouterLink v-if="isLoggedIn" to="/dashboard">Dashboard</RouterLink>
        <RouterLink v-if="isLoggedIn" to="/new">+ Tạo khảo sát</RouterLink>
        <span v-if="isLoggedIn" class="muted">{{ auth.user.username }} ({{ auth.user.role }})</span>
        <button v-if="isLoggedIn" @click="onLogout">Đăng xuất</button>
        <RouterLink v-else to="/login">Đăng nhập</RouterLink>
      </nav>
    </header>
    <main class="container"><RouterView /></main>
    <footer class="footer">Poll &amp; Survey Builder · AMD201 Nhóm 1</footer>
  `
};
