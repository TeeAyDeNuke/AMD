# Frontend Vue 3 — Poll & Survey Builder

Đề yêu cầu frontend bằng **Vue hoặc React** gồm **editor**, **view page** và **dashboard danh sách của chính người dùng**.
Nhóm dùng **Vue 3 không qua Vite**: `vue.global.prod.js` và `vue-router.global.prod.js` nằm trong `wwwroot/app/vendor/`,
mỗi trang là một file JavaScript (ES module) có `template`. Không cần npm, Node hay bước build.

## Chạy thử

1. Chạy Gateway + 3 service (Visual Studio "Multiple startup projects" hoặc `docker compose up --build`).
2. Mở `http://localhost:9999/app/` — giao diện cũ vẫn ở `http://localhost:9999/`.
3. Sửa file trong `src/Gateway/OcelotGateway/wwwroot/app/js/...` rồi **Ctrl+F5** để thấy thay đổi.

## Cấu trúc

```
wwwroot/app/
├── index.html          nạp Vue, Vue Router và js/main.js
├── css/style.css
├── vendor/             vue.global.prod.js, vue-router.global.prod.js (không sửa)
└── js/
    ├── main.js, App.js, router.js
    ├── api.js          mọi lời gọi /gateway/... (tự gắn JWT)
    ├── auth.js         trạng thái đăng nhập (key localStorage "amd201_auth")
    └── pages/          mỗi trang một file
```

Mẫu một trang:

```js
import { api } from "../api.js";
const { ref, onMounted } = Vue;

export default {
  props: { id: String },
  setup(props) {
    const survey = ref(null);
    onMounted(async () => { survey.value = await api.getSurvey(props.id); });
    return { survey };
  },
  template: `<h2 v-if="survey">{{ survey.title }}</h2>`
};
```

## Chia việc — mỗi người chỉ sửa file của mình

| Người | File | Việc | Lấy logic từ |
|---|---|---|---|
| **Tường** | `js/App.js`, `css/style.css`, `pages/HomePage.js`, `pages/LoginPage.js` | Header, theme sáng/tối, danh sách + lọc/tìm, đăng nhập/đăng ký (`api.login`, `api.register`, `setAuth`) | `app.js`, `style.css` |
| **Đạt** | `pages/EditorPage.js`, `pages/DashboardPage.js` + PollService `GET /api/surveys/mine` | **Editor** tạo/sửa, **Dashboard** của tôi (`api.mySurveys`, đóng/xóa) | `app.js` (form tạo), `dashboard.js` |
| **Bách** | `pages/ViewPage.js`, `pages/StatsPage.js` | **View page**: xem, bình chọn, kết quả + biểu đồ; thống kê + người vote | `app.js`, `charts.js`, `voters.js` |
| **Long** | `js/api.js`, `js/auth.js`, `js/router.js`, `index.html` | Khung, review, merge, chuyển Vue ra `/` khi xong | — |

Cần sửa file dùng chung (`api.js`, `router.js`)? Nhắn Long để tránh conflict.
Branch: `feat/fe-<tên-trang>` → Pull Request vào `main` → CI phải xanh.
