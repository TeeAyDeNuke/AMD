// Trang "Thống kê" cho người tạo khảo sát và Admin: số liệu, biểu đồ tròn, biểu đồ theo thời gian, danh sách người bình chọn.
// Dùng chung token amd201_auth (app.js lưu) và biểu đồ trong charts.js. Không cần API mới.
const API_BASE = "/gateway";
const AUTH_KEY = "amd201_auth";
const THEME_KEY = "amd201_theme";

function getAuth() {
  try { return JSON.parse(localStorage.getItem(AUTH_KEY)); } catch { return null; }
}

async function api(path) {
  const auth = getAuth();
  const res = await fetch(API_BASE + path, {
    headers: { "Content-Type": "application/json", ...(auth && auth.token ? { Authorization: "Bearer " + auth.token } : {}) }
  });
  if (!res.ok) {
    const err = new Error("Lỗi " + res.status);
    err.status = res.status;
    try { const d = await res.json(); if (d.message) err.message = d.message; } catch {}
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

function esc(str) {
  return String(str ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

// Server trả giờ UTC có thể thiếu "Z": thêm vào để trình duyệt đổi đúng sang giờ Việt Nam
function parseDate(iso) {
  if (!iso) return null;
  const s = /[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + "Z";
  const d = new Date(s);
  return isNaN(d) ? null : d;
}

function fmtTime(d) {
  if (!d) return "—";
  const p = n => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

const els = {
  content: document.getElementById("content"),
  title: document.getElementById("surveyTitle"),
  select: document.getElementById("surveySelect"),
  userName: document.getElementById("userName"),
  themeBtn: document.getElementById("themeToggleBtn")
};

// --- Sáng / tối (giống trang chủ) ---
function applyTheme(theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  localStorage.setItem(THEME_KEY, theme);
  const label = theme === "dark" ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối";
  els.themeBtn.setAttribute("aria-label", label);
  els.themeBtn.title = label;
}
els.themeBtn.addEventListener("click", () => {
  document.documentElement.classList.add("theme-anim");
  applyTheme(document.documentElement.classList.contains("dark") ? "light" : "dark");
  setTimeout(() => document.documentElement.classList.remove("theme-anim"), 400);
  if (current) render();
});
applyTheme(localStorage.getItem(THEME_KEY) || "light");

function showGate(message) {
  els.title.textContent = "";
  els.content.innerHTML = `<div class="card"><p>${message}</p><a class="btn btn-primary" href="./" style="margin-top:12px">Về trang chủ</a></div>`;
}

let current = null; // { survey, results, voters, votersError }
const ui = { range: "day", bar: null, enter: true };

// --- Gom phiếu theo thời gian: hôm nay (mỗi 2 giờ) hoặc 7 ngày gần nhất ---
function timeBuckets(voters) {
  const now = new Date();
  if (ui.range === "day") {
    const labels = Array.from({ length: 12 }, (_, i) => `${i * 2}h`);
    const values = new Array(12).fill(0);
    voters.forEach(v => {
      const d = parseDate(v.submittedAt);
      if (d && d.toDateString() === now.toDateString()) values[Math.floor(d.getHours() / 2)]++;
    });
    return { labels, values, name: "Hôm nay" };
  }
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i)); return d;
  });
  const values = new Array(7).fill(0);
  voters.forEach(v => {
    const d = parseDate(v.submittedAt); if (!d) return;
    const day = new Date(d); day.setHours(0, 0, 0, 0);
    const idx = days.findIndex(x => x.getTime() === day.getTime());
    if (idx >= 0) values[idx]++;
  });
  return { labels: days.map(d => `${d.getDate()}/${d.getMonth() + 1}`), values, name: "7 ngày qua" };
}

function render() {
  const { survey, results, voters, votersError } = current;
  const options = survey.options || [];
  const countMap = new Map((results.results || []).map(r => [r.optionId, r.count]));
  const now = new Date();
  const expires = parseDate(survey.expiresAt);
  const closed = String(survey.status || "Open").toLowerCase() === "closed" || (expires && expires <= now);
  const todayCount = (voters || []).filter(v => { const d = parseDate(v.submittedAt); return d && d.toDateString() === now.toDateString(); }).length;
  let statusNote = closed ? "Không nhận thêm phiếu" : "Không đặt thời hạn";
  if (!closed && expires) {
    const hours = Math.round((expires - now) / 3600000);
    statusNote = hours >= 24 ? `Còn ${Math.round(hours / 24)} ngày` : `Còn ${Math.max(1, hours)} giờ`;
  }

  els.title.textContent = survey.title;
  document.title = `Thống kê: ${survey.title}`;

  const kpis = [
    ["Tổng lượt chọn", results.totalVotes ?? 0, survey.allowMultipleChoice ? "Chọn nhiều: tính mỗi đáp án" : "Mỗi phiếu 1 đáp án"],
    ["Người tham gia", results.totalVoters ?? 0, "Mỗi người bình chọn 1 lần"],
    ["Phiếu hôm nay", voters ? todayCount : "—", "Từ 00:00"],
    ["Trạng thái", closed ? "Đã đóng" : "Đang mở", statusNote]
  ];

  let votersHtml;
  if (votersError === 403) {
    votersHtml = `<div class="note" style="margin:0 20px 20px">Chỉ người tạo khảo sát mới xem được danh sách người bình chọn.</div>`;
  } else if (votersError) {
    votersHtml = `<div class="note" style="margin:0 20px 20px">Chưa tải được danh sách người bình chọn (lỗi ${votersError}).</div>`;
  } else if (!voters.length) {
    votersHtml = `<p class="muted" style="padding:0 20px 20px">Chưa có ai bình chọn.</p>`;
  } else {
    const rows = [...voters].sort((a, b) => (parseDate(b.submittedAt) || 0) - (parseDate(a.submittedAt) || 0)).map(v => {
      const idx = (v.optionIds || []).map(id => options.findIndex(o => o.id === id)).filter(i => i >= 0);
      const choice = idx.map(i => esc(options[i].optionText)).join(", ") || "—";
      const sw = idx.length ? `<span class="swatch" style="background:${window.chartColor ? window.chartColor(idx[0]) : "var(--primary)"}"></span>` : "";
      return `<tr><td><b>${esc(v.voterName || "Ẩn danh")}</b></td><td>${sw}${choice}</td><td class="time">${fmtTime(parseDate(v.submittedAt))}</td></tr>`;
    }).join("");
    votersHtml = `<div class="table-wrap"><table class="data">
      <thead><tr><th>Người bình chọn</th><th>Lựa chọn</th><th class="time">Thời gian</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
  }

  let timeHtml = `<p class="muted">Cần quyền chủ khảo sát để xem phiếu theo thời gian.</p>`;
  if (voters) {
    const b = timeBuckets(voters);
    const sum = b.values.reduce((a, x) => a + x, 0);
    const max = Math.max(1, ...b.values);
    const info = ui.bar === null
      ? `${b.name}: ${sum} phiếu. Bấm vào một cột để xem chi tiết.`
      : `${b.labels[ui.bar]}: ${b.values[ui.bar]} phiếu (${Math.round((b.values[ui.bar] * 100) / Math.max(1, sum))}% trong khoảng này).`;
    timeHtml = `
      <p class="chart-hint" style="margin:0 0 12px">${info}</p>
      <div class="bars${ui.enter ? " bars-enter" : ""}">${b.values.map((v, i) => `
        <button type="button" class="bar-col" data-bar="${i}" aria-label="${b.labels[i]}: ${v} phiếu">
          <span class="bar-fill" style="height:${Math.max(2, Math.round((v * 100) / max))}%; background:var(--primary); opacity:${ui.bar === null || ui.bar === i ? 1 : 0.35}"></span>
        </button>`).join("")}</div>
      <div class="bar-labels">${b.labels.map(l => `<span>${l}</span>`).join("")}</div>`;
  }

  els.content.innerHTML = `
    <section class="kpi-grid four" aria-label="Tổng quan">
      ${kpis.map(([label, value, note]) => `
        <div class="card kpi-card">
          <span class="kpi-label">${label}</span>
          <strong class="kpi-value tabular-nums">${esc(value)}</strong>
          <span class="kpi-note">${esc(note)}</span>
        </div>`).join("")}
    </section>
    <div class="stats-row">
      <section class="card"><h2 class="card-title">Tỷ lệ từng đáp án</h2><div id="pieChart"></div></section>
      <section class="card time-card">
        <div class="chart-toolbar">
          <h2 class="card-title" style="margin:0">Phiếu theo thời gian</h2>
          <div class="chart-switch" role="group" aria-label="Khoảng thời gian">
            <button type="button" data-range="day" aria-pressed="${ui.range === "day"}">Hôm nay</button>
            <button type="button" data-range="week" aria-pressed="${ui.range === "week"}">7 ngày</button>
          </div>
        </div>
        ${timeHtml}
      </section>
    </div>
    <section class="card table-card">
      <div class="table-head">
        <h2 class="card-title" style="margin:0">Người bình chọn</h2>
        ${voters && voters.length ? `<button type="button" class="btn btn-secondary btn-sm" id="exportVotersBtn">Xuất CSV</button>` : ""}
      </div>
      ${votersHtml}
    </section>`;

  window.renderResultsChart?.(
    document.getElementById("pieChart"),
    options.map(o => ({ label: o.optionText, count: countMap.get(o.id) || 0 }))
  );
  els.content.querySelectorAll("[data-range]").forEach(btn =>
    btn.addEventListener("click", () => { ui.range = btn.dataset.range; ui.bar = null; ui.enter = true; render(); }));
  els.content.querySelectorAll("[data-bar]").forEach(btn =>
    btn.addEventListener("click", () => { const i = Number(btn.dataset.bar); ui.bar = ui.bar === i ? null : i; render(); }));
  document.getElementById("exportVotersBtn")?.addEventListener("click", exportVotersCsv);
  ui.enter = false; // chỉ chạy hiệu ứng biểu đồ lần đầu tải
}

function exportVotersCsv() {
  const { survey, voters } = current;
  const options = survey.options || [];
  const rows = [["Người bình chọn", "Lựa chọn", "Thời gian"]].concat(voters.map(v => [
    v.voterName || "Ẩn danh",
    (v.optionIds || []).map(id => (options.find(o => o.id === id) || {}).optionText || id).join(" | "),
    fmtTime(parseDate(v.submittedAt))
  ]));
  const csv = "﻿" + rows.map(r => r.map(c => `"${String(c).replaceAll('"', '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  a.download = `nguoi-binh-chon-khao-sat-${survey.id}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function loadSurvey(id) {
  els.content.innerHTML = `<p class="muted">Đang tải thống kê...</p>`;
  try {
    const [survey, results] = await Promise.all([api(`/surveys/${id}`), api(`/votes/results/${id}`)]);
    let voters = null, votersError = null;
    try { voters = await api(`/votes/survey/${id}/voters`); } catch (err) { votersError = err.status || "mạng"; }
    current = { survey, results, voters, votersError };
    ui.bar = null;
    ui.enter = true;
    render();
  } catch (err) {
    if (err.status === 401) { showGate("Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại ở trang chủ."); return; }
    els.content.innerHTML = `<div class="note">Không tải được khảo sát: ${esc(err.message)}</div>`;
  }
}

(async function init() {
  const auth = getAuth();
  if (!auth || !auth.token) { showGate("Bạn cần đăng nhập để xem thống kê. Hãy về trang chủ để đăng nhập."); return; }
  els.userName.textContent = `${auth.username}${auth.role ? " · " + auth.role : ""}`;

  let id = Number(new URLSearchParams(location.search).get("id")) || null;
  let surveys = [];
  try { surveys = await api("/surveys"); } catch { surveys = []; }
  const isAdmin = String(auth.role || "").toLowerCase() === "admin";
  const mine = surveys.filter(s => isAdmin || s.createdBy === auth.userId);
  if (id && !mine.some(s => s.id === id)) {
    const extra = surveys.find(s => s.id === id);
    if (extra) mine.unshift(extra);
  }
  if (!mine.length) { showGate("Bạn chưa tạo khảo sát nào. Hãy tạo khảo sát ở trang chủ."); return; }
  if (!id) id = mine[0].id;

  els.select.innerHTML = mine.map(s => `<option value="${s.id}"${s.id === id ? " selected" : ""}>${esc(s.title)}</option>`).join("");
  els.select.addEventListener("change", () => {
    const next = Number(els.select.value);
    history.replaceState(null, "", `?id=${next}`);
    loadSurvey(next);
  });
  loadSurvey(id);
})();
