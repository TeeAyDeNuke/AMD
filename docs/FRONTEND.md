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
├── css/
│   ├── base.css            giao diện gốc của nhóm (Phương án 3, dark mode, hiệu ứng) – dùng chung mọi trang
│   ├── pages.css           style riêng Dashboard (.page-dashboard) và Thống kê (.page-stats)
│   └── app.css             phần bổ sung cho bản Vue
├── vendor/                 vue.global.prod.js, vue-router.global.prod.js (không sửa)
└── js/
    ├── main.js             tạo app Vue
    ├── App.js              layout: header, theme sáng/tối, footer
    ├── router.js           danh sách route + chặn trang cần đăng nhập
    ├── api.js              mọi lời gọi /gateway/... (tự gắn JWT)
    ├── auth.js             trạng thái đăng nhập (localStorage "amd201_auth")
    ├── ui.js               showToast() và openAuthModal() dùng chung
    ├── components/
    │   ├── AuthModal.js    popup Đăng nhập / Đăng ký                     (Tường)
    │   └── ResultsChart.js biểu đồ tròn/cột dùng chung
    └── pages/
        ├── HomePage.js       /                danh sách khảo sát            (Tường)
        ├── EditorPage.js     /new, /edit/:id  editor tạo / sửa              (Đạt)
        ├── DashboardPage.js  /dashboard       khảo sát của tôi              (Đạt)
        ├── ViewPage.js       /s/:id           xem, bình chọn, kết quả       (Bách)
        ├── StatsPage.js      /stats/:id       thống kê, người bình chọn     (Bách)
        └── NotFoundPage.js   còn lại          404
```

Đăng nhập là **popup** như bản gốc, không phải trang riêng: nút Đăng nhập trên header, khách bấm "Gửi bình chọn",
vào trang cần đăng nhập (`/new`, `/dashboard`, `/stats/:id`) hay token hết hạn đều gọi `openAuthModal()` và hiện
thông báo đỏ ở góc (`showToast(msg, true)`). Link cũ `/login?next=...` mở popup ở trang chủ.

Link cũ dạng `/?poll=12` hoặc `/index.html?poll=12` (đã in trong QR) tự chuyển sang `/s/12`.
Gateway trả `index.html` cho mọi đường dẫn không phải file tĩnh, `/gateway/...` hay `/health`, nên tải lại trang nào cũng được.

## Giao diện

Bản Vue giữ nguyên giao diện gốc của nhóm: các trang dùng lại đúng class của giao diện HTML cũ (`card`, `kpi-card`,
`survey-card`, `btn-primary`, `pie`, `bars`…) nên `base.css` áp dụng trực tiếp. `App.js` gắn class `page-<tên route>`
lên `<main>` (vd. `page-dashboard`, `page-stats`) để style riêng của từng trang không ảnh hưởng trang khác.
Thêm style mới: class dùng chung → `app.css`; chỉ cho một trang → `pages.css` với tiền tố `.page-<tên route>`.

## Quy tắc

- Gọi API chỉ qua `api.js`; cần endpoint mới thì thêm hàm vào `api.js` (báo Long).
- Mỗi người sửa file trang của mình; file dùng chung (`api.js`, `router.js`, `App.js`) sửa qua Pull Request riêng.
- Branch `feat/fe-...` → Pull Request vào `main` → CI phải xanh.
