// TODO (Đạt): Editor – tạo/sửa khảo sát (lấy từ form tạo khảo sát trong app.js; gọi api.createSurvey / api.updateSurvey)
export default {
  props: { id: { type: String, default: null } },
  setup(props) {
    return { props };
  },
  template: `
    <section class="todo">
      <h2>Editor – tạo/sửa khảo sát (lấy từ form tạo khảo sát trong app.js; gọi api.createSurvey / api.updateSurvey)</h2>
      <p class="muted">Phụ trách: Đạt. Xem docs/FRONTEND.md.</p>
    </section>
  `
};
