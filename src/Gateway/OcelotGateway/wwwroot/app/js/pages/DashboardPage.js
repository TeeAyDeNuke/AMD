// TODO (Đạt): Dashboard – khảo sát của tôi (lấy từ dashboard.js; gọi api.mySurveys)
export default {
  props: { id: { type: String, default: null } },
  setup(props) {
    return { props };
  },
  template: `
    <section class="todo">
      <h2>Dashboard – khảo sát của tôi (lấy từ dashboard.js; gọi api.mySurveys)</h2>
      <p class="muted">Phụ trách: Đạt. Xem docs/FRONTEND.md.</p>
    </section>
  `
};
