// TODO (Tường): Đăng nhập / đăng ký (lấy từ auth modal trong app.js; gọi api.login / api.register rồi setAuth)
export default {
  props: { id: { type: String, default: null } },
  setup(props) {
    return { props };
  },
  template: `
    <section class="todo">
      <h2>Đăng nhập / đăng ký (lấy từ auth modal trong app.js; gọi api.login / api.register rồi setAuth)</h2>
      <p class="muted">Phụ trách: Tường. Xem docs/FRONTEND.md.</p>
    </section>
  `
};
