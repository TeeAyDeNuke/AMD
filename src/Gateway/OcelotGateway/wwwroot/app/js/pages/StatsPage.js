// TODO (Bách): Thống kê + danh sách người bình chọn (lấy từ voters.js; gọi api.results, api.voters)
export default {
  props: { id: { type: String, default: null } },
  setup(props) {
    return { props };
  },
  template: `
    <section class="todo">
      <h2>Thống kê + danh sách người bình chọn (lấy từ voters.js; gọi api.results, api.voters)</h2>
      <p class="muted">Phụ trách: Bách. Xem docs/FRONTEND.md.</p>
    </section>
  `
};
