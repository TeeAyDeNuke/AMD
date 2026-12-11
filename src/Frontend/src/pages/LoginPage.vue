<!-- TODO (Tường): Đăng nhập / đăng ký (lấy từ auth modal trong app.js; gọi api.login / api.register rồi setAuth) -->
<script setup>
defineProps({ id: { type: String, default: null } });
</script>

<template>
  <section class="todo">
    <h2>Đăng nhập / đăng ký (lấy từ auth modal trong app.js; gọi api.login / api.register rồi setAuth)</h2>
    <p class="muted">Phụ trách: Tường. Xem hướng dẫn trong src/Frontend/README.md.</p>
  </section>
</template>
