// Trang "Ai đã vote" — thanh kết quả + bảng người vote. Dùng chung token do app.js (Tường) lưu.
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
  if (!res.ok) {
    const err = new Error("Lỗi " + res.status);
    err.status = res.status;
    try { const d = await res.json(); if (d.message) err.message = d.message; } catch {}
    throw err;
  }
  return res.status === 204 ? null : res.json();
}
function escapeHtml(str) {
  return String(str).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
function formatDate(iso) {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleString("vi-VN"); } catch { return "—"; }
}

const surveyId = Number(new URLSearchParams(location.search).get("id"));
const elHead = document.getElementById("head");
const elContent = document.getElementById("content");

async function load() {
  if (!surveyId) {
    elContent.innerHTML = `<div class="card"><p class="muted">Thiếu id khảo sát. Quay lại <a href="dashboard.html">Dashboard</a>.</p></div>`;
    return;
  }

  let survey;
  try {
    survey = await api(`/surveys/${surveyId}`);
  } catch (err) {
    elContent.innerHTML = `<div class="card"><p class="muted">Không tải được khảo sát: ${escapeHtml(err.message)}</p></div>`;
    return;
  }

  const open = (survey.status || "Open") === "Open";
  elHead.innerHTML = `
    <div class="section-header">
      <div>
        <div style="margin-bottom:6px">
          <span class="badge">${survey.allowMultipleChoice ? "Chọn nhiều" : "Chọn 1"}</span>
          <span class="badge ${open ? "" : "status-closed"}">${open ? "Đang mở" : "Đã đóng"}</span>
        </div>
        <h1>${escapeHtml(survey.title)}</h1>
        <p class="muted">${escapeHtml(survey.description || "")}</p>
      </div>
    </div>`;

  // Bản đồ optionId -> text
  const optText = new Map((survey.options || []).map(o => [o.id, o.optionText]));

  // 1) Thanh kết quả (endpoint công khai, luôn có)
  let resultsHtml = `<p class="muted">Đang tải kết quả...</p>`;
  try {
    const r = await api(`/votes/results/${surveyId}`);
    const map = new Map((r.results || []).map(x => [x.optionId, x]));
    const bars = (survey.options || []).map(o => {
      const st = map.get(o.id) || { count: 0, percent: 0 };
      return `
        <div style="margin-bottom:12px">
          <div style="display:flex;justify-content:space-between;font-size:.9rem">
            <span><b>${escapeHtml(o.optionText)}</b></span>
            <span class="muted">${st.count} · ${st.percent}%</span>
          </div>
          <div class="progress-track"><div class="progress-bar" style="width:${st.percent}%"></div></div>
        </div>`;
    }).join("");
    resultsHtml = `<div style="margin-bottom:8px" class="muted">${r.totalVotes} lượt vote · ${r.totalVoters} người</div>${bars}`;
  } catch (err) {
    resultsHtml = `<p class="muted">Không tải được kết quả: ${escapeHtml(err.message)}</p>`;
  }

  // 2) Bảng người đã vote (endpoint do VoteService cung cấp; nếu chưa có thì báo rõ)
  let votersHtml;
  try {
    const voters = await api(`/votes/survey/${surveyId}/voters`);
    if (!Array.isArray(voters) || voters.length === 0) {
      votersHtml = `<p class="muted">Chưa có ai bình chọn.</p>`;
    } else {
      const rows = voters.map(v => {
        const choice = v.optionText
          || (Array.isArray(v.optionIds) ? v.optionIds.map(id => optText.get(id) || ("#" + id)).join(", ") : (optText.get(v.optionId) || "—"));
        return `<tr>
          <td><b>${escapeHtml(v.voterName || "Ẩn danh")}</b></td>
          <td>${escapeHtml(choice)}</td>
          <td class="muted">${formatDate(v.submittedAt)}</td>
        </tr>`;
      }).join("");
      votersHtml = `<div class="table-wrap"><table class="data">
        <thead><tr><th>Người vote</th><th>Đã chọn</th><th>Thời gian</th></tr></thead>
        <tbody>${rows}</tbody></table></div>`;
    }
  } catch (err) {
    if (err.status === 403) {
      votersHtml = `<div class="note">Chỉ người tạo khảo sát mới xem được danh sách người vote (lỗi 403).</div>`;
    } else if (err.status === 404 || err.status === 405 || err.status === 501) {
      votersHtml = `<div class="note">Endpoint danh sách người vote <code>GET /votes/survey/${surveyId}/voters</code> chưa sẵn sàng. Chờ VoteService (Đạt) bổ sung, phần này sẽ tự hiển thị.</div>`;
    } else {
      votersHtml = `<p class="muted">Không tải được danh sách: ${escapeHtml(err.message)}</p>`;
    }
  }

  elContent.innerHTML = `
    <div class="two-col">
      <div class="card col-results"><h3 style="margin-top:0">Kết quả</h3>${resultsHtml}</div>
      <div class="card col-voters"><h3 style="margin-top:0">Người đã vote</h3>${votersHtml}</div>
    </div>`;
}

load();
