# Hợp đồng API

Mọi thay đổi file này phải qua Long, vì nó ảnh hưởng nhiều service.

## Qua Gateway (client gọi) — `http://localhost:9999`

| Method | Gateway | Service | Cần JWT | Trạng thái |
|---|---|---|---|---|
| GET | `/gateway/surveys` | PollService `/api/surveys` | Không | Có sẵn |
| GET | `/gateway/surveys/{id}` | PollService `/api/surveys/{id}` | Không | Có sẵn |
| GET | `/gateway/surveys/mine` | PollService `/api/surveys/mine` (lọc theo `X-User-Id`) | Có | Gateway xong (Long) · endpoint TODO (Đạt) |
| POST | `/gateway/surveys` | PollService `/api/surveys` | Có | Có sẵn (chưa bắt JWT) |
| PUT | `/gateway/surveys/{id}` | PollService `/api/surveys/{id}` | Có | TODO (Bách) |
| POST | `/gateway/surveys/{id}/close` | PollService `/api/surveys/{id}/close` | Có | TODO (Bách) |
| DELETE | `/gateway/surveys/{id}` | PollService `/api/surveys/{id}` | Có | Có sẵn |
| POST | `/gateway/votes` | VoteService `/api/votes` | Có | Có sẵn |
| GET | `/gateway/votes/results/{surveyId}` | VoteService `/api/votes/results/{surveyId}` | Không | Có sẵn |
| GET | `/gateway/votes/survey/{id}/voters` | VoteService `/api/votes/survey/{id}/voters` | Có (chỉ chủ survey, khác → 403) | Gateway xong · chờ Đạt (D5) |
| POST | `/gateway/auth/register` | IdentityService `/api/auth/register` | Không | Tường |
| POST | `/gateway/auth/login` | IdentityService `/api/auth/login` | Không | Tường |

## Header Gateway gửi xuống service

Với route cần JWT, Gateway đã kiểm tra token rồi mới chuyển tiếp, kèm 3 header:

| Header | Lấy từ claim | Dùng để |
|---|---|---|
| `X-User-Id` | `sub` | Biết ai tạo survey, ai vote (Bách, Đạt dùng; **không cần tự đọc JWT**) |
| `X-User-Role` | `role` | Phân quyền `Creator` / `Voter` / `Admin` |
| `X-User-Name` | `name` | Tên hiển thị người vote (Đạt lưu vào `VoterName`) |

Ví dụ trong controller: `var userId = Request.Headers["X-User-Id"].ToString();`

## Cấu hình địa chỉ service

| Service | Key trong appsettings | Chạy Visual Studio | Trong Docker |
|---|---|---|---|
| PollService gọi VoteService | `Services:VoteService` | `http://localhost:5678` | `http://vote-service:8080` |
| VoteService gọi PollService | `Services:PollService` | `http://localhost:1234` | `http://poll-service:8080` |

> **Bảo mật:** Gateway không mở `DELETE /gateway/votes/...`. Phiếu của một survey chỉ bị xóa khi PollService xóa survey đó (gọi nội bộ thẳng sang VoteService, chỉ chủ survey làm được).

## Service gọi service (nội bộ, không qua Gateway)

| Bên gọi | Lời gọi | Mục đích |
|---|---|---|
| VoteService | `GET {PollService}/api/surveys/{id}` | Kiểm tra survey tồn tại, `Status`, `ExpiresAt`, `AllowMultipleChoice`, danh sách `Options` |
| PollService | `DELETE {VoteService}/api/votes/survey/{surveyId}` | Xóa vote khi xóa survey |

Response `GET /api/surveys/{id}` (Bách chốt trước tối T3 8/12):

```json
{
  "id": 1,
  "title": "...",
  "description": "...",
  "allowMultipleChoice": false,
  "status": "Open",
  "expiresAt": "2026-12-31T00:00:00Z",
  "createdBy": "user-id",
  "createdAt": "...",
  "options": [ { "id": 1, "surveyId": 1, "optionText": "..." } ]
}
```

## JWT (Tường chốt trước tối T3 8/12)

| Mục | Giá trị |
|---|---|
| Thuật toán | HS256 |
| Issuer | `amd201-identity` |
| Audience | `amd201-pollsurvey` |
| Claim | `sub` (user id), `name`, `role` (`Creator` / `Voter` / `Admin`) |
| Hạn | 60 phút |
| Secret | Đặt trong `appsettings` (dev) và biến môi trường `Jwt__Secret` (Docker); không commit secret thật |
