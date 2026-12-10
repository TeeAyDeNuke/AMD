// Mọi request từ Frontend đều đi qua Ocelot API Gateway (/gateway/...)
const API_BASE = "/gateway";
const AUTH_STORAGE_KEY = "amd201_auth";
const THEME_KEY = "amd201_theme";

const state = {
    surveys: [],
    currentSurvey: null,
    auth: loadAuth(),
    authMode: "login",
    filter: "all",       // "all" | "open" | "closed" | "mine"
    searchQuery: "",
    editingSurveyId: null
};

function loadAuth() {
    try {
        const raw = localStorage.getItem(AUTH_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function saveAuth(auth) {
    state.auth = auth;
    if (auth) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
    } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
    }
    renderAuthUI();
}

// --- Theme (Sáng / Tối) ---
function applyTheme(theme) {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem(THEME_KEY, theme);
    const btn = document.getElementById("themeToggleBtn");
    const label = theme === "dark" ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối";
    if (btn) { btn.setAttribute("aria-label", label); btn.title = label; }
}

function initTheme() {
    applyTheme(localStorage.getItem(THEME_KEY) || "light");
    document.getElementById("themeToggleBtn")?.addEventListener("click", () => {
        const next = document.documentElement.classList.contains("dark") ? "light" : "dark";
        // Bật hiệu ứng đổi màu mượt trong lúc chuyển
        document.documentElement.classList.add("theme-anim");
        applyTheme(next);
        setTimeout(() => document.documentElement.classList.remove("theme-anim"), 400);
    });
}

// --- Tìm kiếm & Bộ lọc ---
function initFilters() {
    const searchInput = document.getElementById("searchInput");
    const filterTabs = document.getElementById("filterTabs");

    searchInput?.addEventListener("input", (e) => {
        state.searchQuery = e.target.value.trim().toLowerCase();
        renderSurveyGrid();
    });

    filterTabs?.addEventListener("click", (e) => {
        const btn = e.target.closest(".tab-btn");
        if (!btn) return;
        state.filter = btn.dataset.filter;
        filterTabs.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b === btn));
        renderSurveyGrid();
    });
}

// --- Live Preview, Hạn đóng & Chỉnh sửa khảo sát ---
function toDatetimeLocal(date) {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return "";
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function updateCreatePreview() {
    const title = els.titleInput.value.trim();
    const desc = els.descInput.value.trim();
    const multi = els.multiInput.checked;
    const expiryToggle = document.getElementById("expiryToggle");
    const expiresAtInput = document.getElementById("expiresAtInput");

    const counter = document.getElementById("titleCounter");
    if (counter) counter.textContent = `${els.titleInput.value.length} / 200`;

    document.getElementById("previewTitle").textContent = title || "Tiêu đề câu hỏi sẽ hiện ở đây";
    document.getElementById("previewDesc").textContent = desc;
    document.getElementById("previewModeBadge").textContent = multi ? "Chọn nhiều đáp án" : "Chọn 1 đáp án";

    const expiryBadge = document.getElementById("previewExpiryBadge");
    if (expiryBadge) {
        if (expiryToggle?.checked && expiresAtInput?.value) {
            expiryBadge.textContent = `Đóng lúc ${formatDate(expiresAtInput.value)}`;
            expiryBadge.classList.remove("hidden");
        } else {
            expiryBadge.classList.add("hidden");
        }
    }

    const previewOptions = document.getElementById("previewOptions");
    if (!previewOptions) return;
    const vals = Array.from(els.optionsContainer.querySelectorAll("input")).map((i, idx) =>
        i.value.trim() || `Lựa chọn ${idx + 1}`
    );
    previewOptions.innerHTML = vals.map(v => `
        <div class="preview-option">
            <span class="preview-dot ${multi ? "checkbox" : ""}"></span>
            <span>${escapeHtml(v)}</span>
        </div>
    `).join("");
}

function openEditSurvey(survey) {
    if (!state.auth) {
        showToast("Vui lòng đăng nhập để sửa khảo sát!", true);
        openAuthModal("login");
        return;
    }
    state.editingSurveyId = survey.id;
    els.createForm.reset();
    document.getElementById("createFormTitle").textContent = `Chỉnh sửa khảo sát #${survey.id}`;
    document.getElementById("createSubmitBtn").textContent = "Lưu thay đổi";

    els.titleInput.value = survey.title || "";
    els.descInput.value = survey.description || "";
    els.multiInput.checked = Boolean(survey.allowMultipleChoice);

    const expiryToggle = document.getElementById("expiryToggle");
    const expiryBox = document.getElementById("expiryBox");
    const expiresAtInput = document.getElementById("expiresAtInput");
    if (survey.expiresAt) {
        expiryToggle.checked = true;
        expiryBox.classList.remove("hidden");
        expiresAtInput.value = toDatetimeLocal(survey.expiresAt);
    } else {
        expiryToggle.checked = false;
        expiryBox.classList.add("hidden");
        expiresAtInput.value = "";
    }

    els.optionsContainer.innerHTML = "";
    (survey.options || []).forEach((o, i) => addOptionInput(`Lựa chọn ${i + 1}`, o.optionText));
    if ((survey.options || []).length < 2) {
        addOptionInput("Lựa chọn 1");
        addOptionInput("Lựa chọn 2");
    }

    updateCreatePreview();
    showView("create");
}

function initCreateEnhancements() {
    const expiryToggle = document.getElementById("expiryToggle");
    const expiryBox = document.getElementById("expiryBox");
    const expiresAtInput = document.getElementById("expiresAtInput");

    [els.titleInput, els.descInput, els.multiInput, expiresAtInput].forEach(el => {
        el?.addEventListener("input", updateCreatePreview);
        el?.addEventListener("change", updateCreatePreview);
    });

    expiryToggle?.addEventListener("change", () => {
        expiryBox?.classList.toggle("hidden", !expiryToggle.checked);
        if (expiryToggle.checked && !expiresAtInput.value) {
            expiresAtInput.value = toDatetimeLocal(Date.now() + 24 * 3600 * 1000);
        }
        updateCreatePreview();
    });

    document.querySelectorAll(".preset-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const hours = Number(btn.dataset.hours || 24);
            expiresAtInput.value = toDatetimeLocal(Date.now() + hours * 3600 * 1000);
            updateCreatePreview();
        });
    });

    document.getElementById("editSurveyBtn")?.addEventListener("click", () => {
        if (state.currentSurvey) openEditSurvey(state.currentSurvey);
    });
}

// --- Màn hình Xuất bản thành công + QR ---
let lastCreatedSurvey = null;

function showCreatedView(survey) {
    lastCreatedSurvey = survey;
    const shareUrl = `${window.location.origin}${window.location.pathname}?poll=${survey.id}`;
    document.getElementById("createdTitle").textContent = survey.title;
    document.getElementById("createdShareLink").textContent = shareUrl;

    const canvas = document.getElementById("createdQrCanvas");
    if (canvas && window.QRCode) {
        window.QRCode.toCanvas(canvas, shareUrl, { width: 150, margin: 1 }, () => { });
    }
    showView("created");
}

function initCreatedView() {
    document.getElementById("copyCreatedLinkBtn")?.addEventListener("click", async () => {
        const link = document.getElementById("createdShareLink")?.textContent || "";
        try {
            await navigator.clipboard.writeText(link);
            showToast("Đã sao chép link khảo sát!");
        } catch {
            showToast("Link: " + link);
        }
    });

    document.getElementById("createdOpenPollBtn")?.addEventListener("click", () => {
        if (lastCreatedSurvey) openSurvey(lastCreatedSurvey.id);
    });

    document.getElementById("createdViewResultsBtn")?.addEventListener("click", async () => {
        if (!lastCreatedSurvey) return;
        await openSurvey(lastCreatedSurvey.id);
        await showResults(lastCreatedSurvey.id);
    });

    document.getElementById("createdBackListBtn")?.addEventListener("click", () => {
        showView("list");
        loadSurveys();
    });
}

// --- Bước 5: Đếm ngược, Auto-refresh & Xuất CSV ---
let countdownTimer = null;
let autoRefreshTimer = null;
let lastResultsData = null;

function formatCountdown(iso) {
    if (!iso) return "";
    const diff = new Date(iso).getTime() - Date.now();
    if (Number.isNaN(diff)) return "";
    if (diff <= 0) return "Đã hết hạn";
    const mins = Math.floor(diff / 60000);
    const days = Math.floor(mins / 1440);
    const hrs = Math.floor((mins % 1440) / 60);
    const remMins = mins % 60;
    if (days > 0) return `Còn ${days} ngày ${hrs} giờ`;
    if (hrs > 0) return `Còn ${hrs} giờ ${remMins} phút`;
    return `Còn ${Math.max(1, remMins)} phút`;
}

function stopDetailTimers() {
    clearInterval(countdownTimer);
    countdownTimer = null;
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
    const autoBtn = document.getElementById("autoRefreshBtn");
    if (autoBtn) autoBtn.textContent = "Tự động: Tắt";
}

function startCountdown(survey) {
    clearInterval(countdownTimer);
    const badge = document.getElementById("detailCountdownBadge");
    if (!badge) return;
    if (!survey?.expiresAt || isSurveyClosed(survey)) {
        badge.classList.add("hidden");
        return;
    }
    const update = () => {
        const txt = formatCountdown(survey.expiresAt);
        badge.textContent = `${txt}`;
        badge.classList.remove("hidden");
        if (txt === "Đã hết hạn") {
            clearInterval(countdownTimer);
            openSurvey(survey.id);
        }
    };
    update();
    countdownTimer = setInterval(update, 30000);
}

function exportResultsCsv() {
    if (!state.currentSurvey || !lastResultsData) {
        showToast("Chưa có dữ liệu kết quả để xuất.", true);
        return;
    }
    const countMap = new Map((lastResultsData.results || []).map(r => [r.optionId, r]));
    const rows = [["Lựa chọn", "Số phiếu", "Tỷ lệ (%)"]];
    (state.currentSurvey.options || []).forEach(opt => {
        const stat = countMap.get(opt.id) || { count: 0, percent: 0 };
        rows.push([`"${String(opt.optionText).replaceAll('"', '""')}"`, stat.count, stat.percent]);
    });
    const csv = "\uFEFF" + rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ket-qua-khao-sat-${state.currentSurvey.id}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
}

function initDetailEnhancements() {
    document.getElementById("exportCsvBtn")?.addEventListener("click", exportResultsCsv);

    document.getElementById("autoRefreshBtn")?.addEventListener("click", (e) => {
        const btn = e.currentTarget;
        if (autoRefreshTimer) {
            clearInterval(autoRefreshTimer);
            autoRefreshTimer = null;
            btn.textContent = "Tự động: Tắt";
            return;
        }
        if (!state.currentSurvey || isSurveyClosed(state.currentSurvey)) {
            showToast("Khảo sát đã đóng, không cần tự động cập nhật.");
            return;
        }
        btn.textContent = "Tự động: Bật (10s)";
        autoRefreshTimer = setInterval(() => {
            if (state.currentSurvey && !els.resultsBox.classList.contains("hidden")) {
                showResults(state.currentSurvey.id);
            }
        }, 10000);
    });
}

// --- Bước 6: Confirm Modal & Phân quyền UI ---
function showConfirmModal({ title, message, confirmText = "Xác nhận", isDanger = false }) {
    return new Promise(resolve => {
        const modal = document.getElementById("confirmModal");
        const titleEl = document.getElementById("confirmTitle");
        const msgEl = document.getElementById("confirmMessage");
        const okBtn = document.getElementById("confirmOkBtn");
        const cancelBtn = document.getElementById("confirmCancelBtn");

        titleEl.textContent = title;
        msgEl.textContent = message;
        okBtn.textContent = confirmText;
        okBtn.className = `btn ${isDanger ? "btn-danger" : "btn-warning"}`;
        modal.classList.remove("hidden");

        const cleanup = (result) => {
            modal.classList.add("hidden");
            okBtn.removeEventListener("click", onOk);
            cancelBtn.removeEventListener("click", onCancel);
            modal.removeEventListener("click", onBackdrop);
            resolve(result);
        };
        const onOk = () => cleanup(true);
        const onCancel = () => cleanup(false);
        const onBackdrop = (e) => { if (e.target === modal) cleanup(false); };

        okBtn.addEventListener("click", onOk);
        cancelBtn.addEventListener("click", onCancel);
        modal.addEventListener("click", onBackdrop);
    });
}

function canModifySurvey(survey) {
    if (!state.auth || !survey) return false;
    if (String(state.auth.role || "").toLowerCase() === "admin") return true;
    if (!survey.createdBy) return true;
    return survey.createdBy === state.auth.userId;
}

function updateDetailActionPermissions(survey) {
    const canEdit = canModifySurvey(survey);
    const closed = isSurveyClosed(survey);
    document.getElementById("editSurveyBtn")?.classList.toggle("hidden", !canEdit || closed);
    els.closeSurveyBtn.classList.toggle("hidden", !canEdit || closed);
    els.deleteSurveyBtn.classList.toggle("hidden", !canEdit);
}

const els = {
    toast: document.getElementById("toast"),
    listView: document.getElementById("listView"),
    createView: document.getElementById("createView"),
    detailView: document.getElementById("detailView"),
    surveyGrid: document.getElementById("surveyGrid"),
    openCreateBtn: document.getElementById("openCreateBtn"),
    cancelCreateBtn: document.getElementById("cancelCreateBtn"),
    refreshBtn: document.getElementById("refreshBtn"),
    createForm: document.getElementById("createForm"),
    titleInput: document.getElementById("titleInput"),
    descInput: document.getElementById("descInput"),
    multiInput: document.getElementById("multiInput"),
    optionsContainer: document.getElementById("optionsContainer"),
    addOptionBtn: document.getElementById("addOptionBtn"),
    backToListBtn: document.getElementById("backToListBtn"),
    copyLinkBtn: document.getElementById("copyLinkBtn"),
    closeSurveyBtn: document.getElementById("closeSurveyBtn"),
    deleteSurveyBtn: document.getElementById("deleteSurveyBtn"),
    detailModeBadge: document.getElementById("detailModeBadge"),
    detailStatusBadge: document.getElementById("detailStatusBadge"),
    detailDate: document.getElementById("detailDate"),
    detailTitle: document.getElementById("detailTitle"),
    detailDesc: document.getElementById("detailDesc"),
    closedBanner: document.getElementById("closedBanner"),
    voteForm: document.getElementById("voteForm"),
    voteOptions: document.getElementById("voteOptions"),
    voterNameInput: document.getElementById("voterNameInput"),
    showResultsOnlyBtn: document.getElementById("showResultsOnlyBtn"),
    resultsBox: document.getElementById("resultsBox"),
    totalVotesBadge: document.getElementById("totalVotesBadge"),
    resultsList: document.getElementById("resultsList"),
    refreshResultsBtn: document.getElementById("refreshResultsBtn"),
    voteAgainBtn: document.getElementById("voteAgainBtn"),
    // Auth elements
    authStatus: document.getElementById("authStatus"),
    dashboardLink: document.getElementById("dashboardLink"),
    currentUserBadge: document.getElementById("currentUserBadge"),
    logoutBtn: document.getElementById("logoutBtn"),
    openAuthBtn: document.getElementById("openAuthBtn"),
    authModal: document.getElementById("authModal"),
    closeAuthModalBtn: document.getElementById("closeAuthModalBtn"),
    tabLoginBtn: document.getElementById("tabLoginBtn"),
    tabRegisterBtn: document.getElementById("tabRegisterBtn"),
    authForm: document.getElementById("authForm"),
    authUsername: document.getElementById("authUsername"),
    authPassword: document.getElementById("authPassword"),
    authRoleField: document.getElementById("authRoleField"),
    authRole: document.getElementById("authRole"),
    authSubmitBtn: document.getElementById("authSubmitBtn")
};

let toastTimer;
function showToast(msg, isError = false) {
    els.toast.textContent = msg;
    els.toast.classList.toggle("error", isError);
    els.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 3500);
}

function showView(viewName) {
    if (viewName !== "detail") stopDetailTimers();
    els.listView.classList.toggle("hidden", viewName !== "list");
    els.createView.classList.toggle("hidden", viewName !== "create");
    document.getElementById("createdView")?.classList.toggle("hidden", viewName !== "created");
    els.detailView.classList.toggle("hidden", viewName !== "detail");
}

function formatDate(iso) {
    try {
        return new Date(iso).toLocaleString("vi-VN");
    } catch {
        return "";
    }
}

function isSurveyClosed(survey) {
    if (!survey) return false;
    if (String(survey.status || "Open").toLowerCase() === "closed") return true;
    if (survey.expiresAt && new Date(survey.expiresAt) <= new Date()) return true;
    return false;
}

// --- Auth UI ---
function renderAuthUI() {
    if (state.auth && state.auth.token) {
        els.authStatus.classList.remove("hidden");
        els.openAuthBtn.classList.add("hidden");
        els.currentUserBadge.textContent = `${state.auth.username} (${state.auth.role})`;
        if (els.voterNameInput && !els.voterNameInput.value) {
            els.voterNameInput.value = state.auth.username;
        }
    } else {
        els.authStatus.classList.add("hidden");
        els.openAuthBtn.classList.remove("hidden");
    }
    const isVoterOnly = state.auth && String(state.auth.role || "").toLowerCase() === "voter";
    els.openCreateBtn.classList.toggle("hidden", Boolean(isVoterOnly));
    els.dashboardLink?.classList.toggle("hidden", Boolean(isVoterOnly));
    if (state.currentSurvey) updateDetailActionPermissions(state.currentSurvey);
}

function openAuthModal(mode = "login") {
    state.authMode = mode;
    const isRegister = mode === "register";
    els.tabLoginBtn.className = `btn btn-sm ${isRegister ? "btn-ghost" : "btn-primary"}`;
    els.tabRegisterBtn.className = `btn btn-sm ${isRegister ? "btn-primary" : "btn-ghost"}`;
    els.authRoleField.classList.toggle("hidden", !isRegister);
    els.authSubmitBtn.textContent = isRegister ? "Tạo tài khoản" : "Đăng nhập";
    els.authModal.classList.remove("hidden");
    els.authUsername.focus();
}

function closeAuthModal() {
    els.authModal.classList.add("hidden");
    els.authForm.reset();
}

// --- Gọi API qua Gateway + gắn JWT + xử lý 401/403/429/503 ---
async function apiFetch(path, options = {}) {
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    if (state.auth && state.auth.token) {
        headers["Authorization"] = `Bearer ${state.auth.token}`;
    }

    let res;
    try {
        res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    } catch {
        throw new Error("Không thể kết nối tới API Gateway (503). Vui lòng thử lại sau.");
    }

    if (!res.ok) {
        let serverMsg = "";
        try {
            const data = await res.json();
            if (data && data.message) serverMsg = data.message;
        } catch {
            try {
                serverMsg = (await res.text()).trim();
            } catch {
                serverMsg = "";
            }
        }

        if (res.status === 401) {
            if (!path.startsWith("/auth/")) {
                saveAuth(null);
                openAuthModal("login");
                throw new Error(serverMsg || "Phiên đăng nhập hết hạn hoặc bạn chưa đăng nhập (401).");
            }
            throw new Error(serverMsg || "Sai tên đăng nhập hoặc mật khẩu (401).");
        }

        if (res.status === 403) {
            throw new Error(serverMsg || "Bạn không có quyền thực hiện thao tác này (403).");
        }

        if (res.status === 429) {
            throw new Error("Bạn thao tác quá nhanh (429 Rate Limit). Vui lòng chờ vài giây rồi thử lại.");
        }

        if (res.status === 503 || res.status === 502 || res.status === 504) {
            throw new Error(serverMsg || "Dịch vụ tạm thời gián đoạn (503). Vui lòng thử lại sau.");
        }

        throw new Error(serverMsg || `Lỗi ${res.status}`);
    }

    if (res.status === 204) return null;
    return res.json();
}

// --- Danh sách khảo sát ---
async function loadSurveys() {
    els.surveyGrid.innerHTML = `<p class="muted">Đang tải danh sách khảo sát...</p>`;
    try {
        state.surveys = await apiFetch("/surveys");
        renderSurveyGrid();
    } catch (err) {
        els.surveyGrid.innerHTML = `<p class="muted">Không tải được dữ liệu: ${escapeHtml(err.message)}</p>`;
        showToast(err.message, true);
    }
}

function renderSurveyGrid() {
    // Cập nhật KPI
    const total = state.surveys.length;
    const closedCount = state.surveys.filter(s => isSurveyClosed(s)).length;
    const openCount = total - closedCount;
    const kpiTotal = document.getElementById("kpiTotal");
    const kpiOpen = document.getElementById("kpiOpen");
    const kpiClosed = document.getElementById("kpiClosed");
    if (kpiTotal) kpiTotal.textContent = total;
    if (kpiOpen) kpiOpen.textContent = openCount;
    if (kpiClosed) kpiClosed.textContent = closedCount;

    // Lọc theo tab & từ khóa
    const filtered = state.surveys.filter(s => {
        const closed = isSurveyClosed(s);
        if (state.filter === "open" && closed) return false;
        if (state.filter === "closed" && !closed) return false;
        if (state.filter === "mine") {
            if (!state.auth || s.createdBy !== state.auth.userId) return false;
        }
        if (state.searchQuery) {
            const haystack = `${s.title} ${s.description || ""}`.toLowerCase();
            if (!haystack.includes(state.searchQuery)) return false;
        }
        return true;
    });

    if (!filtered.length) {
        const msg = state.filter === "mine" && !state.auth
            ? "Hãy đăng nhập để xem các khảo sát do bạn tạo."
            : total === 0
                ? "Chưa có khảo sát nào. Hãy bấm <b>+ Tạo khảo sát</b> để bắt đầu!"
                : "Không tìm thấy khảo sát nào khớp với bộ lọc hiện tại.";
        els.surveyGrid.innerHTML = `<div class="card"><p class="muted">${msg}</p></div>`;
        return;
    }

    els.surveyGrid.innerHTML = "";
    filtered.forEach(s => {
        const closed = isSurveyClosed(s);
        const statusHtml = closed
            ? `<span class="badge badge-closed">Đã đóng</span>`
            : `<span class="badge badge-open"><span class="live-dot"></span>Đang mở</span>`;
        const expiryHtml = s.expiresAt
            ? `<span class="muted" style="font-size:0.78rem;">Hạn: ${formatDate(s.expiresAt)}</span>`
            : "";

        const card = document.createElement("div");
        card.className = "card survey-card";
        card.innerHTML = `
          <div>
            <div class="badge-group" style="margin-bottom:8px;">
              <span class="badge">${s.allowMultipleChoice ? "Chọn nhiều" : "Chọn 1"}</span>
              ${statusHtml}
            </div>
            <h3>${escapeHtml(s.title)}</h3>
            <p class="muted">${escapeHtml(s.description || "Bấm để tham gia bình chọn")}</p>
            ${expiryHtml}
          </div>
          <div class="survey-card-footer">
            <span>${(s.options || []).length} lựa chọn</span>
            <span>Mở →</span>
          </div>
        `;
        card.addEventListener("click", () => openSurvey(s.id));
        els.surveyGrid.appendChild(card);
    });
}

// --- Tạo khảo sát ---
function resetCreateForm() {
    state.editingSurveyId = null;
    els.createForm.reset();
    document.getElementById("createFormTitle").textContent = "Tạo khảo sát mới";
    document.getElementById("createSubmitBtn").textContent = "Xuất bản khảo sát";
    document.getElementById("expiryBox")?.classList.add("hidden");
    els.optionsContainer.innerHTML = "";
    addOptionInput("Lựa chọn 1");
    addOptionInput("Lựa chọn 2");
    addOptionInput("Lựa chọn 3");
    updateCreatePreview();
}

function addOptionInput(placeholder = "Nhập đáp án...", initialValue = "") {
    const row = document.createElement("div");
    row.className = "option-input-row";
    row.innerHTML = `
      <input type="text" placeholder="${placeholder}" />
      <button type="button" class="btn btn-ghost btn-sm" title="Xóa đáp án">✕</button>
    `;
    const input = row.querySelector("input");
    input.value = initialValue;
    input.addEventListener("input", updateCreatePreview);
    row.querySelector("button").addEventListener("click", () => {
        if (els.optionsContainer.children.length > 2) {
            row.remove();
            updateCreatePreview();
        } else {
            showToast("Cần tối thiểu 2 lựa chọn!", true);
        }
    });
    els.optionsContainer.appendChild(row);
    updateCreatePreview();
}

els.createForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.auth) {
        showToast("Vui lòng đăng nhập để tiếp tục!", true);
        openAuthModal("login");
        return;
    }

    const title = els.titleInput.value.trim();
    const description = els.descInput.value.trim();
    const allowMultipleChoice = els.multiInput.checked;
    const options = Array.from(els.optionsContainer.querySelectorAll("input"))
        .map(i => ({ optionText: i.value.trim() }))
        .filter(o => o.optionText.length > 0);

    if (!title || options.length < 2) {
        showToast("Vui lòng nhập tiêu đề và ít nhất 2 đáp án.", true);
        return;
    }

    const lowerSet = new Set(options.map(o => o.optionText.toLowerCase()));
    if (lowerSet.size !== options.length) {
        showToast("Các đáp án không được trùng nội dung!", true);
        return;
    }

    const expiryToggle = document.getElementById("expiryToggle");
    const expiresAtInput = document.getElementById("expiresAtInput");
    const expiresAt = expiryToggle?.checked && expiresAtInput?.value
        ? new Date(expiresAtInput.value).toISOString()
        : null;

    const isEdit = Boolean(state.editingSurveyId);
    const path = isEdit ? `/surveys/${state.editingSurveyId}` : "/surveys";
    const method = isEdit ? "PUT" : "POST";

    const submitBtn = document.getElementById("createSubmitBtn");
    if (submitBtn) submitBtn.disabled = true;
    try {
        const saved = await apiFetch(path, {
            method,
            body: JSON.stringify({ title, description, allowMultipleChoice, expiresAt, options })
        });
        state.editingSurveyId = null;
        showToast(isEdit ? "Đã cập nhật khảo sát!" : "Tạo khảo sát thành công!");
        if (isEdit) {
            await openSurvey(saved.id);
        } else {
            showCreatedView(saved);
        }
    } catch (err) {
        showToast(err.message, true);
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
});

// --- Chi tiết khảo sát, bình chọn, đóng khảo sát & kết quả ---
async function openSurvey(id) {
    try {
        const survey = await apiFetch(`/surveys/${id}`);
        state.currentSurvey = survey;
        const url = new URL(window.location.href);
        url.searchParams.set("poll", id);
        window.history.replaceState({}, "", url);

        const closed = isSurveyClosed(survey);
        els.detailTitle.textContent = survey.title;
        els.detailDesc.textContent = survey.description || "";
        els.detailModeBadge.textContent = survey.allowMultipleChoice ? "Chọn nhiều đáp án" : "Chọn 1 đáp án";
        els.detailStatusBadge.textContent = closed ? "Đã đóng" : "Đang mở";
        els.detailStatusBadge.className = `badge ${closed ? "badge-closed" : "badge-open"}`;
        els.detailDate.textContent = formatDate(survey.createdAt);

        els.closedBanner.classList.toggle("hidden", !closed);
        updateDetailActionPermissions(survey);
        els.voteAgainBtn.classList.toggle("hidden", closed);
        document.getElementById("finalWinnerBanner")?.classList.add("hidden");
        startCountdown(survey);

        renderVoteOptions(survey);
        showView("detail");

        const alreadyVoted = localStorage.getItem(`voted_survey_${state.auth?.userId || "anon"}_${id}`) === "1";
        if (closed || alreadyVoted) {
            await showResults(id);
        } else {
            els.voteForm.classList.remove("hidden");
            els.resultsBox.classList.add("hidden");
        }
    } catch (err) {
        showToast(err.message, true);
        showView("list");
        loadSurveys();
    }
}

function renderVoteOptions(survey) {
    const inputType = survey.allowMultipleChoice ? "checkbox" : "radio";
    els.voteOptions.innerHTML = "";
    (survey.options || []).forEach(opt => {
        const label = document.createElement("label");
        label.className = "vote-option";
        label.innerHTML = `
      <input type="${inputType}" name="voteOption" value="${opt.id}" />
      <span>${escapeHtml(opt.optionText)}</span>
    `;
        els.voteOptions.appendChild(label);
    });
}

els.voteForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.currentSurvey) return;

    if (!state.auth) {
        showToast("Vui lòng đăng nhập để bình chọn!", true);
        openAuthModal("login");
        return;
    }

    const selected = Array.from(els.voteOptions.querySelectorAll("input:checked"))
        .map(i => Number(i.value));

    if (!selected.length) {
        showToast("Bạn chưa chọn đáp án nào!", true);
        return;
    }

    const submitBtn = els.voteForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
        await apiFetch("/votes", {
            method: "POST",
            body: JSON.stringify({
                surveyId: state.currentSurvey.id,
                optionIds: selected,
                voterName: els.voterNameInput.value.trim() || state.auth.username || null
            })
        });
        localStorage.setItem(`voted_survey_${state.auth?.userId || "anon"}_${state.currentSurvey.id}`, "1");
        // Nhớ đáp án đã chọn để biểu đồ hiện "Bạn chọn ..., giống ...%"
        localStorage.setItem(`voted_choice_${state.auth?.userId || "anon"}_${state.currentSurvey.id}`, JSON.stringify(selected));
        showToast("Đã ghi nhận bình chọn!");
        await showResults(state.currentSurvey.id);
    } catch (err) {
        showToast(err.message, true);
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
});

async function showResults(surveyId) {
    els.voteForm.classList.add("hidden");
    els.resultsBox.classList.remove("hidden");
    els.resultsList.innerHTML = `<p class="muted">Đang tải thống kê...</p>`;
    document.getElementById("resultsChart")?.replaceChildren();

    try {
        const data = await apiFetch(`/votes/results/${surveyId}`);
        lastResultsData = data;
        const countMap = new Map((data.results || []).map(r => [r.optionId, r]));
        const votersText = typeof data.totalVoters === "number" ? ` · ${data.totalVoters} người tham gia` : "";
        els.totalVotesBadge.textContent = `${data.totalVotes} lượt chọn${votersText}`;

        const options = state.currentSurvey.options || [];
        const maxCount = Math.max(0, ...options.map(o => (countMap.get(o.id)?.count || 0)));

        els.resultsList.innerHTML = "";
        options.forEach((opt, idx) => {
            const stat = countMap.get(opt.id) || { count: 0, percent: 0 };
            const isLeader = maxCount > 0 && stat.count === maxCount;
            const item = document.createElement("div");
            item.innerHTML = `
              <div class="result-item-head">
                <span>${escapeHtml(opt.optionText)}${isLeader ? '<span class="leader-tag">Dẫn đầu</span>' : ""}</span>
                <span class="tabular-nums">${stat.count} phiếu (${stat.percent}%)</span>
              </div>
              <div class="progress-track">
                <div class="progress-bar bar-${idx % 5}" style="width: ${stat.percent}%"></div>
              </div>
            `;
            els.resultsList.appendChild(item);
        });

        // Biểu đồ tròn / cột (charts.js). Nếu không nạp được charts.js thì vẫn còn danh sách thanh ở trên.
        if (window.renderResultsChart) {
            let myChoice = [];
            try {
                myChoice = JSON.parse(localStorage.getItem(`voted_choice_${state.auth?.userId || "anon"}_${surveyId}`) || "[]");
            } catch { myChoice = []; }
            window.renderResultsChart(
                document.getElementById("resultsChart"),
                options.map(o => ({ label: o.optionText, count: countMap.get(o.id)?.count || 0 })),
                { myIndexes: myChoice.map(id => options.findIndex(o => o.id === id)).filter(i => i >= 0) }
            );
        }

        // Banner kết quả chung cuộc khi khảo sát đã đóng
        const finalBanner = document.getElementById("finalWinnerBanner");
        if (finalBanner) {
            const closed = isSurveyClosed(state.currentSurvey);
            if (closed && maxCount > 0) {
                const winner = options.find(o => (countMap.get(o.id)?.count || 0) === maxCount);
                const winStat = countMap.get(winner.id);
                document.getElementById("finalBannerSub").textContent =
                    `Dẫn đầu: "${winner.optionText}" (${winStat.percent}% · ${winStat.count} phiếu / ${data.totalVotes} tổng lượt chọn)`;
                finalBanner.classList.remove("hidden");
            } else {
                finalBanner.classList.add("hidden");
            }
        }
    } catch (err) {
        els.resultsList.innerHTML = `<p class="muted">Không tải được kết quả: ${escapeHtml(err.message)}</p>`;
        showToast(err.message, true);
    }
}

function escapeHtml(str) {
    return String(str)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

// --- Sự kiện Auth ---
els.openAuthBtn.addEventListener("click", () => openAuthModal("login"));
els.closeAuthModalBtn.addEventListener("click", closeAuthModal);
els.authModal.addEventListener("click", (e) => {
    if (e.target === els.authModal) closeAuthModal();
});
els.tabLoginBtn.addEventListener("click", () => openAuthModal("login"));
els.tabRegisterBtn.addEventListener("click", () => openAuthModal("register"));

els.logoutBtn.addEventListener("click", () => {
    saveAuth(null);
    showToast("Đã đăng xuất!");
});

els.authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = els.authUsername.value.trim();
    const password = els.authPassword.value;
    const isRegister = state.authMode === "register";

    try {
        const payload = isRegister
            ? { username, password, role: els.authRole.value }
            : { username, password };

        const data = await apiFetch(isRegister ? "/auth/register" : "/auth/login", {
            method: "POST",
            body: JSON.stringify(payload)
        });

        saveAuth({
            token: data.token,
            expiresAt: data.expiresAt,
            userId: data.userId,
            username: data.username,
            role: data.role
        });
        closeAuthModal();
        showToast(isRegister ? `Đăng ký thành công! Xin chào ${data.username}` : `Xin chào ${data.username}!`);
    } catch (err) {
        showToast(err.message, true);
    }
});

// --- Sự kiện nút bấm ---
els.openCreateBtn.addEventListener("click", () => {
    if (!state.auth) {
        showToast("Vui lòng đăng nhập để tạo khảo sát!", true);
        openAuthModal("login");
        return;
    }
    resetCreateForm();
    showView("create");
});

els.cancelCreateBtn.addEventListener("click", () => {
    showView("list");
    loadSurveys();
});

els.addOptionBtn.addEventListener("click", () => addOptionInput());
els.refreshBtn.addEventListener("click", () => loadSurveys());

els.backToListBtn.addEventListener("click", () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("poll");
    window.history.replaceState({}, "", url);
    showView("list");
    loadSurveys();
});

els.showResultsOnlyBtn.addEventListener("click", () => {
    if (state.currentSurvey) showResults(state.currentSurvey.id);
});

els.refreshResultsBtn.addEventListener("click", () => {
    if (state.currentSurvey) showResults(state.currentSurvey.id);
});

els.voteAgainBtn.addEventListener("click", () => {
    if (isSurveyClosed(state.currentSurvey)) return;
    els.resultsBox.classList.add("hidden");
    els.voteForm.classList.remove("hidden");
});

els.copyLinkBtn.addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(window.location.href);
        showToast("Đã sao chép link khảo sát!");
    } catch {
        showToast("Link: " + window.location.href);
    }
});

els.closeSurveyBtn.addEventListener("click", async () => {
    if (!state.currentSurvey) return;
    if (!state.auth) {
        showToast("Vui lòng đăng nhập để đóng khảo sát!", true);
        openAuthModal("login");
        return;
    }
    const ok = await showConfirmModal({
        title: "Đóng khảo sát?",
        message: `Đóng khảo sát "${state.currentSurvey.title}"? Sau khi đóng sẽ không nhận thêm bình chọn.`,
        confirmText: "Đóng khảo sát",
        isDanger: false
    });
    if (!ok) return;

    els.closeSurveyBtn.disabled = true;
    try {
        await apiFetch(`/surveys/${state.currentSurvey.id}/close`, { method: "POST" });
        showToast("Đã đóng khảo sát!");
        await openSurvey(state.currentSurvey.id);
    } catch (err) {
        showToast(err.message, true);
    } finally {
        els.closeSurveyBtn.disabled = false;
    }
});

els.deleteSurveyBtn.addEventListener("click", async () => {
    if (!state.currentSurvey) return;
    if (!state.auth) {
        showToast("Vui lòng đăng nhập để xóa khảo sát!", true);
        openAuthModal("login");
        return;
    }
    const ok = await showConfirmModal({
        title: "Xóa khảo sát?",
        message: `Bạn chắc chắn muốn xóa vĩnh viễn "${state.currentSurvey.title}" và toàn bộ phiếu bầu?`,
        confirmText: "Xóa vĩnh viễn",
        isDanger: true
    });
    if (!ok) return;

    els.deleteSurveyBtn.disabled = true;
    try {
        await apiFetch(`/surveys/${state.currentSurvey.id}`, { method: "DELETE" });
        showToast("Đã xóa khảo sát!");
        els.backToListBtn.click();
    } catch (err) {
        showToast(err.message, true);
    } finally {
        els.deleteSurveyBtn.disabled = false;
    }
});

// Khởi chạy
(function init() {
    renderAuthUI();
    initTheme();
    initFilters();
    initCreateEnhancements();
    initCreatedView();
    initDetailEnhancements();
    const params = new URLSearchParams(window.location.search);
    const pollId = params.get("poll");
    if (pollId) {
        openSurvey(Number(pollId));
    } else {
        showView("list");
        loadSurveys();
    }
})();