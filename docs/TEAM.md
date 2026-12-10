# Phân công nhóm 1 — Poll & Survey Builder

Hạn hoàn thành: **Thứ 6, 11/12/2026**. Freeze code: **22h Thứ 5, 10/12**.

Cách làm song song, thứ tự push và merge: xem [`WORKFLOW.md`](WORKFLOW.md).

## 1. Ai sở hữu thư mục nào

| Vai trò | Thư mục sở hữu | Nhánh mẫu |
|---|---|---|
| **Long (Lead) — Gateway / DevOps** | `src/Gateway/OcelotGateway/` (trừ `wwwroot/`), `docker-compose*.yml`, `.github/`, `PollSurvey.sln`, `docs/` | `feat/gateway-...`, `chore/devops-...` |
| **Bách — PollService** | `src/Services/PollService/`, `tests/PollService.Tests/` | `feat/poll-...` |
| **Đạt — VoteService** | `src/Services/VoteService/`, `tests/VoteService.Tests/` | `feat/vote-...` |
| **Tường — Identity + Frontend** | `src/Services/IdentityService/`, `src/Gateway/OcelotGateway/wwwroot/` | `feat/identity-...`, `feat/ui-...` |

Quy tắc: chỉ sửa trong thư mục của mình. Cần sửa thư mục người khác → nhắn người đó hoặc mở PR và nhờ họ review.
File dùng chung (`ocelot*.json`, `docker-compose*.yml`, `PollSurvey.sln`, `docs/API-CONTRACTS.md`) **chỉ Long merge**.

## 2. Cấu trúc thư mục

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

## 3. Cổng (port)

| Service | Chạy Visual Studio | Trong Docker (`pollnet`) |
|---|---|---|
| OcelotGateway | `http://localhost:9999` | `ocelot-gateway:8080` (mở ra ngoài 9999) |
| PollService | `http://localhost:1234` | `poll-service:8080` |
| VoteService | `http://localhost:5678` | `vote-service:8080` |
| IdentityService | `http://localhost:4321` | `identity-service:8080` |

Service gọi service: **gọi thẳng**, không đi qua Gateway. Địa chỉ đặt trong `appsettings*.json` (Long bổ sung biến môi trường trong compose).

## 4. Quy trình Git

1. `git checkout main && git pull`
2. `git checkout -b feat/<phan-cua-ban>-<ten-ngan>`
3. Commit nhỏ, message rõ: `feat(vote): chặn vote trùng`
4. Trước khi push: `dotnet build PollSurvey.sln` và `dotnet test PollSurvey.sln` phải xanh.
5. Push → mở Pull Request vào `main` → CI chạy → ít nhất 1 người review → Long merge.
6. Mỗi ngày ít nhất một lần `git pull origin main` vào nhánh của mình để tránh xung đột dồn.

## 5. Lịch

Lịch và việc chi tiết từng ngày: xem [`TASKS.md`](TASKS.md). Thứ tự merge: [`WORKFLOW.md`](WORKFLOW.md).

| Ngày | Mốc |
|---|---|
| T3 8/12 | Đợt 1: login + JWT, model Poll/Vote |
| T4 9/12 | Đợt 2: close/xóa, validate vote, `/voters`, UI login, route Gateway |
| T5 10/12 | Test, UI Dashboard — **freeze 22h** |
| T6 11/12 | Tích hợp Docker, demo, báo cáo, slide — **nộp** |

## 6. Họp nhanh

Mỗi tối 21h, 10 phút: hôm nay merge gì, mai làm gì, đang kẹt ở đâu.
