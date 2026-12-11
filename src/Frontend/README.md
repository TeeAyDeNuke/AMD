# Frontend Vue 3 (Vite) — Poll & Survey Builder

Đề yêu cầu frontend bằng **Vue/React** gồm: **editor**, **view page** và **dashboard danh sách của chính người dùng**.
Khung đã dựng sẵn: router, client API có JWT (`src/lib/api.js`), trạng thái đăng nhập (`src/lib/auth.js`).

## Chạy thử

```bash
cd src/Frontend
npm install
npm run dev        # http://localhost:5173/app/  (proxy /gateway -> localhost:9999, nhớ chạy Gateway + 3 service)
npm run build      # kiểm tra trước khi tạo Pull Request
```

Bản build được Dockerfile của Gateway copy vào `wwwroot/app`, nên trên server mở tại `/app/`.
Giao diện cũ vẫn ở `/` cho tới khi các trang Vue hoàn thành; khi đó Long chuyển hẳn Vue ra `/`.

## Chia việc — mỗi người chỉ sửa file của mình

| Người | File | Việc | Lấy logic từ |
|---|---|---|---|
| **Tường** | `App.vue`, `style.css`, `pages/HomePage.vue`, `pages/LoginPage.vue` | Header, theme sáng/tối, danh sách khảo sát + lọc/tìm, đăng nhập/đăng ký (`api.login`, `api.register`, `setAuth`) | `app.js`, `style.css`, `index.html` |
| **Đạt** | `pages/EditorPage.vue`, `pages/DashboardPage.vue` + `PollService` `GET /api/surveys/mine` | **Editor** tạo/sửa (`api.createSurvey`, `api.updateSurvey`), **Dashboard** của tôi (`api.mySurveys`, đóng/xóa) | `app.js` (form tạo), `dashboard.js` |
| **Bách** | `pages/ViewPage.vue`, `pages/StatsPage.vue`, `components/` biểu đồ | **View page**: xem, bình chọn, kết quả + biểu đồ (`api.getSurvey`, `api.vote`, `api.results`); thống kê + người vote (`api.voters`) | `app.js`, `charts.js`, `voters.js` |
| **Long** | `lib/`, `router/`, `vite.config.js`, Dockerfile, CI | Khung, review, merge, chuyển Vue ra `/` khi xong | — |

Cần sửa file dùng chung (`lib/api.js`, `router/index.js`)? Nhắn Long để tránh conflict.
Branch: `feat/fe-<tên-trang>` → Pull Request vào `main` → CI phải xanh (có bước `npm run build`).
