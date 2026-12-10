// Dashboard "Khảo sát của tôi" — trang độc lập, dùng chung token do app.js (Tường) lưu.
const API_BASE = "/gateway";
const AUTH_KEY = "amd201_auth";

function getAuth() {
  try { return JSON.parse(localStorage.getItem(AUTH_KEY)); } catch { return null; }
}

function authHeaders() {
  const a = getAuth();
  return a && a.token ? { Authorization: "Bearer " + a.token } : {};
}

async function api(path, opts = {}) {
  const res = await fetch(API_BASE + path, {
    headers: { "Content-Type": "application/json", ...authHeaders(), ...(opts.headers || {}) },
    ...opts
  });
  if (res.status === 401) throw new Error("UNAUTH");
  if (!res.ok) {
    let msg = "Lỗi " + res.status;
    try { const d = await res.json(); if (d.message) msg = d.message; } catch {}
    throw new Error(msg);
  }
  return res.status === 204 ? null : res.json();
}

const els = {
  content: document.getElementById("content"),
  userBadge: document.getElementById("userBadge"),
  logoutBtn: document.getElementById("logoutBtn"),
  refreshBtn: document.getElementById("refreshBtn"),
  toast: document.getElementById("toast")
};

let toastTimer;
function showToast(msg, isError = false) {
  els.toast.textContent = msg;
  els.toast.classList.toggle("error", isError);
  els.toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 3000);
}

function escapeHtml(str) {
  return String(str).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function formatDate(iso) {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleString("vi-VN"); } catch { return "—"; }
}

function renderGate() {
  els.content.innerHTML = `
    <div class="card auth-gate">
      <h2>Bạn chưa đăng nhập</h2>
      <p class="muted">Hãy về trang chủ, đăng nhập rồi quay lại đây để xem khảo sát của mình.</p>
      <a class="btn btn-primary" href="./">Về trang chủ để đăng nhập</a>
    </div>`;
}

async function loadMine() {
  const auth = getAuth();
  els.content.innerHTML = `<p class="muted">Đang tải khảo sát của bạn...</p>`;

  let all;
  try {
    all = await api("/surveys");
  } catch (err) {
    if (err.message === "UNAUTH") { renderGate(); return; }
    els.content.innerHTML = `<div class="card"><p class="muted">Không tải được dữ liệu: ${escapeHtml(err.message)}</p></div>`;
    return;
  }

  const mine = all.filter(s => s.createdBy && s.createdBy === auth.userId);

  if (!mine.length) {
    els.content.innerHTML = `<div class="card"><p class="muted">Bạn chưa tạo khảo sát nào. Về <a href="./">trang chủ</a> để tạo nhé!</p></div>`;
    return;
  }

  // Lấy số phiếu / số người vote cho từng khảo sát (gọi song song)
  const rows = await Promise.all(mine.map(async s => {
    let totalVotes = 0, totalVoters = 0;
    try {
      const r = await api(`/votes/results/${s.id}`);
      totalVotes = r.totalVotes; totalVoters = r.totalVoters;
    } catch {}
    return { ...s, totalVotes, totalVoters };
  }));

  const body = rows.map(s => {
    const open = (s.status || "Open") === "Open";
    const badge = open
      ? `<span class="badge status-open">Đang mở</span>`
      : `<span class="badge status-closed">Đã đóng</span>`;
    const closeBtn = open
      ? `<button class="btn btn-secondary btn-sm" data-act="close" data-id="${s.id}">Đóng</button>`
      : "";
    return `
      <tr>
        <td>
          <div><b>${escapeHtml(s.title)}</b></div>
          <div class="muted" style="font-size:.8rem">${s.allowMultipleChoice ? "Chọn nhiều" : "Chọn 1"} · ${(s.options || []).length} lựa chọn</div>
        </td>
        <td>${badge}</td>
        <td class="num">${s.totalVotes}</td>
        <td class="num">${s.totalVoters}</td>
        <td>${formatDate(s.expiresAt)}</td>
        <td class="row-actions">
          <a class="btn btn-primary btn-sm" href="voters.html?id=${s.id}">Xem người vote</a>
          ${closeBtn}
          <button class="btn btn-danger btn-sm" data-act="delete" data-id="${s.id}">Xóa</button>
        </td>
      </tr>`;
  }).join("");

  els.content.innerHTML = `
    <div class="card">
      <div class="table-wrap">
        <table class="data">
          <thead>
            <tr>
              <th>Khảo sát</th><th>Trạng thái</th>
              <th style="text-align:right">Lượt vote</th><th style="text-align:right">Người vote</th>
              <th>Hết hạn</th><th style="text-align:right">Thao tác</th>
            </tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
      </div>
    </div>`;

  els.content.querySelectorAll("button[data-act]").forEach(btn => {
    btn.addEventListener("click", () => handleAction(btn.dataset.act, Number(btn.dataset.id)));
  });
}

async function handleAction(act, id) {
  const survey = (await api("/surveys").catch(() => [])).find?.(s => s.id === id);
  const title = survey ? survey.title : `#${id}`;

  try {
    if (act === "close") {
      if (!confirm(`Đóng khảo sát "${title}"? Sau khi đóng sẽ không nhận thêm phiếu.`)) return;
      await api(`/surveys/${id}/close`, { method: "POST" });
      showToast("Đã đóng khảo sát.");
    } else if (act === "delete") {
      if (!confirm(`Xóa khảo sát "${title}"? Toàn bộ phiếu bầu cũng sẽ bị xóa.`)) return;
      await api(`/surveys/${id}`, { method: "DELETE" });
      showToast("Đã xóa khảo sát.");
    }
    await loadMine();
  } catch (err) {
    if (err.message === "UNAUTH") { showToast("Phiên đăng nhập hết hạn, hãy đăng nhập lại.", true); renderGate(); return; }
    if (err.message.includes("403") || /Forbid/i.test(err.message)) showToast("Chỉ người tạo khảo sát mới thao tác được.", true);
    else showToast(err.message, true);
  }
}

function renderUser() {
  const auth = getAuth();
  if (auth && auth.username) {
    els.userBadge.textContent = `${auth.username}${auth.role ? " (" + auth.role + ")" : ""}`;
    els.logoutBtn.classList.remove("hidden");
  } else {
    els.userBadge.textContent = "Chưa đăng nhập";
  }
}

els.logoutBtn.addEventListener("click", () => {
  localStorage.removeItem(AUTH_KEY);
  window.location.href = "./";
});
els.refreshBtn.addEventListener("click", () => loadMine());

(function init() {
  renderUser();
  const auth = getAuth();
  if (!auth || !auth.userId) { renderGate(); return; }
  loadMine();
})();
