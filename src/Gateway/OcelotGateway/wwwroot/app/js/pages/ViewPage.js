// TODO (Bách): View page – xem khảo sát, bình chọn, kết quả + biểu đồ (lấy từ app.js + charts.js; gọi api.getSurvey, api.vote, api.results)
export default {
  props: { id: { type: String, default: null } },
  setup(props) {
    return { props };
  },
  template: `
    <section class="todo">
      <h2>View page – xem khảo sát, bình chọn, kết quả + biểu đồ (lấy từ app.js + charts.js; gọi api.getSurvey, api.vote, api.results)</h2>
      <p class="muted">Phụ trách: Bách. Xem docs/FRONTEND.md.</p>
    </section>
  `
};
