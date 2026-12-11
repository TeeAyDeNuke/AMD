# Frontend Vue 3 — Poll & Survey Builder

Frontend duy nhất của hệ thống nằm trong `src/Gateway/OcelotGateway/wwwroot/` và được Ocelot Gateway phục vụ ở `/`.
Nhóm dùng **Vue 3 + Vue Router không qua Vite**: hai file trong `vendor/` được nạp trực tiếp, mỗi trang là một
ES module có `template`. Không cần npm, Node hay bước build.

## Chạy thử

1. Chạy Gateway + 3 service (Visual Studio "Multiple startup projects" hoặc `docker compose up --build`).
2. Mở `http://localhost:9999/`.
3. Sửa file trong `wwwroot/js/...` rồi **Ctrl+F5**.

## Cấu trúc

```
wwwroot/
├── index.html              nạp Vue, Vue Router và js/main.js
├── css/style.css           style chung + dark mode
├── vendor/                 vue.global.prod.js, vue-router.global.prod.js (không sửa)
└── js/
    ├── main.js             tạo app Vue
    ├── App.js              layout: header, theme sáng/tối, footer
    ├── router.js           danh sách route + chặn trang cần đăng nhập
    ├── api.js              mọi lời gọi /gateway/... (tự gắn JWT)
    ├── auth.js             trạng thái đăng nhập (localStorage "amd201_auth")
    ├── components/
    │   └── ResultsChart.js biểu đồ tròn/cột dùng chung
    └── pages/
        ├── HomePage.js       /                danh sách khảo sát            (Tường)
        ├── LoginPage.js      /login           đăng nhập / đăng ký           (Tường)
        ├── EditorPage.js     /new, /edit/:id  editor tạo / sửa              (Đạt)
        ├── DashboardPage.js  /dashboard       khảo sát của tôi              (Đạt)
        ├── ViewPage.js       /s/:id           xem, bình chọn, kết quả       (Bách)
        ├── StatsPage.js      /stats/:id       thống kê, người bình chọn     (Bách)
        └── NotFoundPage.js   còn lại          404
```

Link cũ dạng `/?poll=12` hoặc `/index.html?poll=12` (đã in trong QR) tự chuyển sang `/s/12`.
Gateway trả `index.html` cho mọi đường dẫn không phải file tĩnh, `/gateway/...` hay `/health`, nên tải lại trang nào cũng được.

## Quy tắc

- Gọi API chỉ qua `api.js`; cần endpoint mới thì thêm hàm vào `api.js` (báo Long).
- Mỗi người sửa file trang của mình; file dùng chung (`api.js`, `router.js`, `App.js`) sửa qua Pull Request riêng.
- Branch `feat/fe-...` → Pull Request vào `main` → CI phải xanh.
