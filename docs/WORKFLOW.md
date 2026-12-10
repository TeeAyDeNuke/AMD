# Làm việc song song — hướng dẫn ngắn

Việc chi tiết của từng người: [`TASKS.md`](TASKS.md).

Mỗi người 1 nhánh, 1 PR nhỏ cho mỗi việc. Long review và merge. Không ai push thẳng `main`.

## 1. Thứ tự merge (ai push trước)

Làm cùng lúc, nhưng **merge theo thứ tự này** vì phần sau dùng phần trước:

| Đợt | Hạn merge | Ai | PR | Vì sao trước |
|---|---|---|---|---|
| 1 | **Tối T3 8/12** | Tường | `feat/identity-auth`: register + login, trả JWT | Mọi POST/PUT/DELETE cần token |
| 1 | Tối T3 8/12 | Bách | `feat/poll-model`: `CreatedBy`, `Status`, `ExpiresAt`, trả đủ ở `GET /api/surveys/{id}` | Đạt cần response này để validate |
| 1 | Tối T3 8/12 | Đạt | `feat/vote-model`: `VoterId` + unique index | Không phụ thuộc ai |
| 2 | **Tối T4 9/12** | Bách | `feat/poll-close-delete`: `PUT`, `POST /{id}/close`, xóa survey → gọi xóa vote | |
| 2 | Tối T4 9/12 | Đạt | `feat/vote-validate`: gọi PollService để validate, 503 khi lỗi | Cần đợt 1 của Bách |
| 2 | Tối T4 9/12 | Tường | `feat/ui-login`: trang đăng nhập, gắn token | Cần đợt 1 của Tường |
| 2 | Tối T4 9/12 | Long | `feat/gateway-routes`: route cho endpoint mới | Sau khi biết đường dẫn mới |
| 3 | **Tối T5 10/12** | Cả 4 | Unit test, UI Dashboard, sửa lỗi | |
| — | **22h T5 10/12** | | **Freeze**: sau giờ này chỉ PR sửa bug | |
| — | **T6 11/12** | Cả 4 | Tích hợp Docker, diễn tập demo, báo cáo, slide → **nộp** | |

Chưa xong phần mình cần? Code trước bằng dữ liệu giả (mock), đổi sang thật sau khi phần kia merge.

## 2. Mỗi PR (người làm)

```powershell
git checkout main
git pull
git checkout -b feat/<ten-viec>
# ... code ...
git add -A
git commit -m "feat(vote): chặn vote trùng"
git pull origin main        # lấy code mới nhất, tự sửa xung đột nếu có
git push -u origin feat/<ten-viec>
```

Lên GitHub → **Compare & pull request** → tick checklist → **Create pull request** → nhắn nhóm "PR #x cần review".

- PR nhỏ: 1 việc, dưới ~300 dòng.
- Chỉ sửa thư mục của mình (xem `TEAM.md`). Cần sửa `ocelot*.json`, `docker-compose*.yml`, `.sln` → nhắn Long.
- Đổi API → cập nhật `docs/API-CONTRACTS.md` trong cùng PR.
- Xung đột (conflict) → **người tạo PR** tự sửa.

## 3. Long review

```powershell
gh pr list                      # PR đang chờ
gh pr checkout <số>             # lấy code PR về máy
dotnet build PollSurvey.sln
dotnet test PollSurvey.sln
```

Chạy thử trong Visual Studio (F5). Ổn và CI xanh → **Merge** (chọn *Squash and merge*). Chưa ổn → comment trong PR, người làm sửa và push tiếp vào cùng nhánh.

Merge xong nhắn nhóm: "đã merge #x, mọi người `git pull`".

## 4. Hằng ngày

- Sáng: `git checkout main && git pull`, rồi `git checkout <nhanh-cua-minh> && git merge main`.
- 21h: họp 10 phút — đã merge gì, đang làm PR nào, kẹt ở đâu.
