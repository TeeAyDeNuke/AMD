# Phân công nhóm 1 — Poll & Survey Builder

Hạn hoàn thành: **Thứ 7, 12/12/2026**. Freeze code: **12h Thứ 6, 11/12**.

## 1. Ai sở hữu thư mục nào

| Vai trò | Thư mục sở hữu | Nhánh mẫu |
|---|---|---|
| **Lead — Gateway / DevOps** | `src/Gateway/OcelotGateway/` (trừ `wwwroot/`), `docker-compose*.yml`, `.github/`, `PollSurvey.sln`, `docs/` | `feat/gateway-...`, `chore/devops-...` |
| **A — PollService** | `src/Services/PollService/`, `tests/PollService.Tests/` | `feat/poll-...` |
| **B — VoteService** | `src/Services/VoteService/`, `tests/VoteService.Tests/` | `feat/vote-...` |
| **C — Identity + Frontend** | `src/Services/IdentityService/`, `src/Gateway/OcelotGateway/wwwroot/` | `feat/identity-...`, `feat/ui-...` |

Quy tắc: chỉ sửa trong thư mục của mình. Cần sửa thư mục người khác → nhắn người đó hoặc mở PR và nhờ họ review.
File dùng chung (`ocelot*.json`, `docker-compose*.yml`, `PollSurvey.sln`, `docs/API-CONTRACTS.md`) **chỉ Lead merge**.

## 2. Cấu trúc thư mục

```text
amd201-nhom1-poll-survey/
├── src/
│   ├── Gateway/
│   │   └── OcelotGateway/          # Lead — Ocelot, rate limit, cache, JWT, QoS (port 9999)
│   │       └── wwwroot/            # Thành viên C — Frontend (HTML/JS/CSS)
│   └── Services/
│       ├── PollService/            # Thành viên A — khảo sát (port 1234, poll.db)
│       ├── VoteService/            # Thành viên B — bình chọn & kết quả (port 5678, vote.db)
│       └── IdentityService/        # Thành viên C — đăng ký/đăng nhập, JWT (port 4321, identity.db)
├── tests/
│   ├── PollService.Tests/          # Thành viên A
│   └── VoteService.Tests/          # Thành viên B
├── docs/
│   ├── TEAM.md                     # Phân công, quy tắc Git, lịch
│   └── API-CONTRACTS.md            # Hợp đồng API giữa các service
├── .github/                        # Lead — CI/CD, CODEOWNERS, mẫu Pull Request
├── docker-compose.yml              # Lead — build từ mã nguồn
├── docker-compose.hub.yml          # Lead — chạy image từ Docker Hub
└── PollSurvey.sln
```

## 3. Cổng (port)

| Service | Chạy Visual Studio | Trong Docker (`pollnet`) |
|---|---|---|
| OcelotGateway | `http://localhost:9999` | `ocelot-gateway:8080` (mở ra ngoài 9999) |
| PollService | `http://localhost:1234` | `poll-service:8080` |
| VoteService | `http://localhost:5678` | `vote-service:8080` |
| IdentityService | `http://localhost:4321` | `identity-service:8080` |

Service gọi service: **gọi thẳng**, không đi qua Gateway. Địa chỉ đặt trong `appsettings*.json` (Lead bổ sung biến môi trường trong compose).

## 4. Quy trình Git

1. `git checkout main && git pull`
2. `git checkout -b feat/<phan-cua-ban>-<ten-ngan>`
3. Commit nhỏ, message rõ: `feat(vote): chặn vote trùng`
4. Trước khi push: `dotnet build PollSurvey.sln` và `dotnet test PollSurvey.sln` phải xanh.
5. Push → mở Pull Request vào `main` → CI chạy → ít nhất 1 người review → Lead merge.
6. Mỗi ngày ít nhất một lần `git pull origin main` vào nhánh của mình để tránh xung đột dồn.

## 5. Lịch

| Ngày | Lead | A (Poll) | B (Vote) | C (Identity + UI) |
|---|---|---|---|---|
| T3 8/12 | Cấu hình URL giữa service, chốt API-CONTRACTS | `ExpiresAt`, `Status`, `POST /close`, `PUT` | `VoterId` + unique index, `PollServiceClient` | Register/login, JWT — **chốt format JWT tối nay** |
| T4 9/12 | JWT + QoS ở Ocelot | Xóa survey → gọi xóa vote; phân quyền người tạo | Validate vote qua PollService, trả 503 khi lỗi | UI đăng nhập, gắn header `Authorization` |
| T5 10/12 | Health check, `depends_on` healthy | Unit test | Unit test (mock client) | UI đóng survey, xử lý 401/403/429/503 |
| T6 11/12 | **Freeze 12h**, chạy tích hợp Docker | Fix bug, README | Fix bug, README | Postman collection demo |
| T7 12/12 | Diễn tập demo, push image | Báo cáo | Báo cáo | Slide |

## 6. Họp nhanh

Mỗi tối 21h, 10 phút: hôm nay merge gì, mai làm gì, đang kẹt ở đâu.
