# Bảng công việc chi tiết (rush T3 tối → T4)

Đánh dấu `[x]` khi PR đã merge. Thứ tự merge và cách tạo PR: [`WORKFLOW.md`](WORKFLOW.md).
**Hoàn thành: thứ Sáu 11/12.** Hạn: **T3** = tối thứ Ba 8/12 (22h) · **T4** = tối thứ Tư 9/12 (22h) · **T5** = tối thứ Năm 10/12: test + **freeze code 22h** · **T6** = thứ Sáu 11/12: tích hợp, demo, báo cáo.
Mã việc: `I` = Tường (Identity/UI), `B` = Bách, `D` = Đạt, `L` = Long.

## Tường — IdentityService + UI đăng nhập

| # | Xong | Việc | Chi tiết | Phụ thuộc | Hạn | Nhánh |
|---|---|---|---|---|---|---|
| I1 | [ ] | Bảng Users | `IdentityDbContext` (SQLite `storage/identity.db`): Id, Username (unique), PasswordHash, DisplayName, Role (`Creator`/`Voter`) | — | T3 | `feat/identity-auth` |
| I2 | [ ] | Đăng ký | `POST /api/auth/register` → 201; trùng username → 409; hash bằng `PasswordHasher<User>` | I1 | T3 | `feat/identity-auth` |
| I3 | [ ] | Đăng nhập + JWT | `POST /api/auth/login` → `{ token, displayName, role }`; claim `sub`, `name`, `role`; Issuer/Audience/Secret đọc từ `Jwt` trong appsettings; sai → 401 | I1 | **T3 (merge trước 22h)** | `feat/identity-auth` |
| I4 | [ ] | Thông tin người dùng | `GET /api/auth/me` (đọc `X-User-Id`) → `{ id, displayName, role }` | I3 | T4 | `feat/identity-me` |
| I5 | [ ] | UI đăng nhập/đăng ký | Trang login 2 tab; lưu token vào `localStorage`; mọi `fetch` gắn `Authorization: Bearer` | I3 | T4 | `feat/ui-login` |
| I6 | [ ] | Header + xử lý 401 | Header hiện tên, vai trò, Đăng xuất; gặp 401 → về trang login; Voter thì ẩn menu Dashboard | I5 | T4 | `feat/ui-login` |
| I7 | [ ] | Test | Unit test register (trùng username), login (sai mật khẩu) | I2, I3 | T5 | `test/identity` |

## Bách — PollService

| # | Xong | Việc | Chi tiết | Phụ thuộc | Hạn | Nhánh |
|---|---|---|---|---|---|---|
| B1 | [ ] | Mở rộng model | Survey thêm `CreatedBy` (string), `Status` (Open/Closed), `ExpiresAt` (DateTime?) | — | T3 | `feat/poll-model` |
| B2 | [ ] | Lưu người tạo | `POST /api/surveys` lấy `CreatedBy` từ header `X-User-Id` | B1 | T3 | `feat/poll-model` |
| B3 | [ ] | Chốt response | `GET /api/surveys/{id}` trả thêm `createdBy`, `status`, `expiresAt`; ghi vào `API-CONTRACTS.md` | B1 | **T3** | `feat/poll-model` |
| B4 | [ ] | Đóng / sửa | `POST /api/surveys/{id}/close`, `PUT /api/surveys/{id}`; không phải người tạo → 403 | B2 | T4 | `feat/poll-close-delete` |
| B5 | [ ] | Xóa kéo theo vote | `DELETE` chỉ người tạo; xóa xong gọi `DELETE {Services:VoteService}/api/votes/survey/{id}` | B2 | T4 | `feat/poll-close-delete` |
| B6 | [ ] | Khảo sát của tôi | `GET /api/surveys/mine` → danh sách survey có `CreatedBy` = `X-User-Id` | B2 | T4 | `feat/poll-mine` |
| B7 | [ ] | Test | Tạo có `CreatedBy`, đóng, 403 khi không phải chủ, `mine` | B4–B6 | T5 | `test/poll` |

## Đạt — VoteService

| # | Xong | Việc | Chi tiết | Phụ thuộc | Hạn | Nhánh |
|---|---|---|---|---|---|---|
| D1 | [ ] | Lưu người vote | Vote thêm `VoterId` (từ `X-User-Id`), `VoterName` (từ `X-User-Name`) | — | T3 | `feat/vote-model` |
| D2 | [ ] | Chặn vote trùng | Unique index (`SurveyId`, `VoterId`, `OptionId`); đã vote survey này → 409 | D1 | T3 | `feat/vote-model` |
| D3 | [ ] | Client gọi PollService | `AddHttpClient` + `PollServiceClient.GetSurvey(id)`, base URL `Services:PollService`, timeout 5s | B3 (dùng mock trước) | T4 | `feat/vote-validate` |
| D4 | [ ] | Validate vote | Survey tồn tại, `Open`, chưa hết hạn, option đúng, single/multiple; PollService lỗi → 503 | D3 | T4 | `feat/vote-validate` |
| D5 | [ ] | Ai đã vote | `GET /api/votes/survey/{id}/voters` → `[{ voterName, voterId, optionIds, submittedAt }]`; chỉ `createdBy` của survey xem được, khác → 403 | D3 | T4 | `feat/vote-voters` |
| D6 | [ ] | Kết quả đủ số người | `GET /api/votes/results/{id}` đếm `totalVoters` theo `VoterId` | D1 | T4 | `feat/vote-voters` |
| D7 | [ ] | Test | Mock `PollServiceClient`: vote trùng, survey đóng, PollService lỗi, 403 voters | D4, D5 | T5 | `test/vote` |

## Long — Gateway, DevOps, UI Dashboard

| # | Xong | Việc | Chi tiết | Phụ thuộc | Hạn | Nhánh |
|---|---|---|---|---|---|---|
| L1 | [x] | Gateway nền | JWT, QoS, health check, Docker Hub `teeay`, CI | — | Xong | — |
| L2 | [ ] | Route mới | `/gateway/surveys/mine` (Priority cao hơn `{everything}`), `/gateway/surveys/{id}/close`, `/gateway/votes/survey/{id}/voters`, `/gateway/auth/me`; đều cần JWT | — | T3 | `feat/gateway-routes` |
| L3 | [ ] | Header tên | Thêm `X-User-Name` từ `Claims[name]` vào mọi route có JWT | — | T3 | `feat/gateway-routes` |
| L4 | [ ] | UI Dashboard | Bảng "Khảo sát của tôi" (gọi `/gateway/surveys/mine`): tên, trạng thái, hạn, nút *Xem người vote*, *Đóng* | B6, I5 | T4 | `feat/ui-dashboard` |
| L5 | [ ] | UI Ai đã vote | Thanh kết quả (`/results/{id}`) + bảng người vote (`/voters`) | D5, D6 | T4 | `feat/ui-dashboard` |
| L6 | [ ] | Review & merge | Mỗi PR: `gh pr checkout`, build, test, F5 → Squash and merge | — | Liên tục | — |
| L7 | [ ] | Tích hợp | `docker compose up -d --build`, chạy kịch bản demo, sửa lỗi cấu hình | Tất cả | Sáng T6 | `fix/...` |

## Thứ Sáu 11/12

| Giờ | Việc | Ai |
|---|---|---|
| Sáng | `docker compose up -d --build`, chạy kịch bản demo, sửa lỗi (chỉ PR `fix/...`) | Cả 4, Long điều phối |
| 14h | Merge lần cuối, CI push image `teeay/amd201-*` | Long |
| Chiều | Diễn tập demo 2 lần; báo cáo (mỗi người viết phần service của mình); slide | Bách, Đạt: báo cáo · Tường: slide · Long: kiến trúc + DevOps |
| Tối | Nộp bài | Long |

## Cắt nếu không kịp (làm sau cùng)

4 ô số liệu tổng quan · hoạt động gần đây · tìm kiếm / lọc / phân trang người vote · Xuất CSV · nhãn "Bạn đã vote" trên trang chủ.

## Kịch bản demo (kiểm tra cuối)

1. Chưa đăng nhập → tạo survey bị 401, chuyển về login.
2. Long đăng nhập (Creator) → tạo survey.
3. Bách, Đạt đăng nhập (Voter) → vote; vote lần 2 bị chặn.
4. Long mở Dashboard → *Xem người vote* → thấy Bách, Đạt.
5. Đạt mở link `/voters` của survey Long → 403.
6. Long đóng survey → vote mới bị từ chối; xóa survey → vote cũng mất.
