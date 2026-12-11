// TODO (Tường): Trang chủ – danh sách khảo sát (lấy từ app.js: danh sách, bộ lọc, ô tìm kiếm)
export default {
  props: { id: { type: String, default: null } },
  setup(props) {
    return { props };
  },
  template: `
    <section class="todo">
      <h2>Trang chủ – danh sách khảo sát (lấy từ app.js: danh sách, bộ lọc, ô tìm kiếm)</h2>
      <p class="muted">Phụ trách: Tường. Xem docs/FRONTEND.md.</p>
    </section>
  `
};
