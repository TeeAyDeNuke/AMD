# AMD201 — Nhóm 1: Poll & Survey Builder (Microservices)

> **Live demo:** https://amd201.henrymdb.qzz.io/  ·  Health check: https://amd201.henrymdb.qzz.io/health
> Frontend Vue 3 (đang chuyển đổi): https://amd201.henrymdb.qzz.io/app/
>
> **CI/CD:** push/merge vào `main` → GitHub Actions build + unit test → push 4 image lên Docker Hub (`teeay/amd201-*`) → **Watchtower** trên server tự kéo image mới và khởi động lại → job `verify-deploy` kiểm tra `/health` trả đúng commit SHA vừa push.

Hệ thống tạo bình chọn nhanh (Poll) & khảo sát (Survey) theo kiến trúc **Microservices** sử dụng **ASP.NET Core 8 Web API**, **Ocelot API Gateway** (kèm Rate Limiting & Caching), và **SQLite** (Database-per-Service).

## 1. Kiến trúc hệ thống

```text
Client (Web UI / Postman)
        │  HTTP/HTTPS (chỉ gọi duy nhất qua cổng 9999)
        ▼
┌───────────────────────────┐
│      OcelotGateway        │  Port 9999 (RateLimit + FileCache + Web UI)
└─────────────┬─────────────┘
              │
     ┌────────┼─────────────────┐
     ▼        ▼                 ▼
┌──────────────┐ ┌──────────────┐ ┌─────────────────┐
│ PollService  │ │ VoteService  │ │ IdentityService │
│  Port 1234   │ │  Port 5678   │ │   Port 4321     │
│  (poll.db)   │ │  (vote.db)   │ │  (identity.db)  │
└──────────────┘ └──────────────┘ └─────────────────┘
```

### Thành viên nhóm

| Thành viên | Phụ trách |
|---|---|
| **Long** (Lead) | OcelotGateway, DevOps (Docker, CI/CD), review & merge |
| **Bách** | PollService |
| **Đạt** | VoteService |
| **Tường** | IdentityService + Frontend (UI) |

### Cấu trúc thư mục

```text
amd201-nhom1-poll-survey/
├── src/
│   ├── Gateway/
│   │   └── OcelotGateway/          # Long — Ocelot, rate limit, cache, JWT, QoS (port 9999)
│   │       └── wwwroot/            # Tường — Frontend (HTML/JS/CSS)
│   └── Services/
│       ├── PollService/            # Bách — khảo sát (port 1234, poll.db)
│       ├── VoteService/            # Đạt — bình chọn & kết quả (port 5678, vote.db)
│       └── IdentityService/        # Tường — đăng ký/đăng nhập, JWT (port 4321, identity.db)
├── tests/
│   ├── PollService.Tests/          # Bách
│   └── VoteService.Tests/          # Đạt
├── docs/
│   ├── TEAM.md                     # Phân công, quy tắc Git, lịch
│   └── API-CONTRACTS.md            # Hợp đồng API giữa các service
├── .github/                        # Long — CI/CD, CODEOWNERS, mẫu Pull Request
├── docker-compose.yml              # Long — build từ mã nguồn
├── docker-compose.hub.yml          # Long — chạy image từ Docker Hub
└── PollSurvey.sln
```

Phân công: [`docs/TEAM.md`](docs/TEAM.md). Thứ tự push/merge khi làm song song: [`docs/WORKFLOW.md`](docs/WORKFLOW.md). Việc chi tiết từng người: [`docs/TASKS.md`](docs/TASKS.md). Hợp đồng API: [`docs/API-CONTRACTS.md`](docs/API-CONTRACTS.md).

### Danh sách API qua Ocelot Gateway (`http://localhost:9999`)
- **PollService**
  - `GET /gateway/surveys` — Lấy danh sách khảo sát (có RateLimit & Cache)
  - `GET /gateway/surveys/{id}` — Xem chi tiết 1 khảo sát
  - `POST /gateway/surveys` — Tạo khảo sát mới
  - `DELETE /gateway/surveys/{id}` — Xóa khảo sát
- **VoteService**
  - `POST /gateway/votes` — Gửi lượt bình chọn
  - `GET /gateway/votes/results/{surveyId}` — Xem thống kê số phiếu & phần trăm
  - `DELETE /gateway/votes/survey/{surveyId}` — Xóa lượt bình chọn của khảo sát

---

## 2. Hướng dẫn cho thành viên code trên Windows (Visual Studio)

Không cần cài SQL Server hay Docker — project dùng **SQLite** tự khởi tạo DB và dữ liệu mẫu ngay khi chạy.

1. Clone repo về máy:
   ```bash
   git clone https://github.com/TeeAyDeNuke/AMD.git
   cd AMD
   ```
2. Mở file **`PollSurvey.sln`** bằng Visual Studio 2022+.
3. Chuột phải vào **`Solution 'PollSurvey'`** → **`Configure Startup Projects...`** → chọn **`Multiple startup projects`** → đặt cả 4 project (`OcelotGateway`, `PollService`, `VoteService`, `IdentityService`) thành **`Start`** → bấm **OK**.
4. Bấm **F5 (Start)**:
   - Giao diện Web mở tại: `http://localhost:9999`
   - Swagger `PollService`: `http://localhost:1234/swagger`
   - Swagger `VoteService`: `http://localhost:5678/swagger`
   - Swagger `IdentityService`: `http://localhost:4321/swagger`

### Quy tắc làm việc nhóm trên Git
- Mỗi thành viên tạo nhánh riêng cho tính năng của mình:
  ```bash
  git checkout -b feat/ten-tinh-nang
  ```
- Code xong commit & push nhánh lên GitHub, sau đó tạo **Pull Request** để merge vào `main`.

---

## 3. Quy trình CI/CD & Chạy bằng Docker

```text
Git Push / Pull Request ──► GitHub Actions (dotnet build + dotnet test)
                                    │ (khi Merge vào main & Test PASS)
                                    ▼
                        GitHub Actions (Build & Push 4 Docker Images)
                                    │
                                    ▼
                               Docker Hub (teeay/amd201-*)
```

### Chạy nhanh từ Docker Hub (không cần build lại)
```bash
docker compose -f docker-compose.hub.yml pull
docker compose -f docker-compose.hub.yml up -d
```

### Hoặc build trực tiếp từ mã nguồn
```bash
docker compose up -d --build
```

Sau khi chạy, truy cập hệ thống tại `http://localhost:9999` (chỉ duy nhất `OcelotGateway` mở cổng `9999`; `PollService`, `VoteService` và `IdentityService` chạy kín trong mạng nội bộ Docker `pollnet`).

## 4. Deploy public (server chạy bản Docker Hub)

```bash
cp .env.example .env          # đặt JWT_SECRET (>= 32 ký tự) – bắt buộc, compose sẽ dừng nếu thiếu
docker compose -f docker-compose.hub.yml pull
docker compose -f docker-compose.hub.yml up -d   # gồm cả watchtower: tự cập nhật mỗi 60 giây
```

Bật kiểm tra deploy trong CI: GitHub → Settings → Secrets and variables → Actions → tab **Variables** → thêm `LIVE_URL` = `https://amd201.henrymdb.qzz.io`.

## 5. Frontend Vue 3 (`src/Gateway/OcelotGateway/wwwroot/app`)

Vue 3 + Vue Router nạp trực tiếp trong trình duyệt (thư mục `vendor/`), **không dùng Vite, không cần npm/Node, không có bước build**: sửa file `.js` rồi tải lại trang. Chạy Gateway (Visual Studio hoặc `docker compose up`) rồi mở `http://localhost:9999/app/`. Chia việc: xem `docs/FRONTEND.md`.
