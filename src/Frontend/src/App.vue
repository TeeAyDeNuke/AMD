<!-- Layout chung. Tuong hoan thien header, theme sang/toi va style. -->
<script setup>
import { auth, isLoggedIn, logout } from "./lib/auth";
import { useRouter } from "vue-router";
const router = useRouter();
function onLogout() { logout(); router.push({ name: "home" }); }
</script>

<template>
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
</template>
