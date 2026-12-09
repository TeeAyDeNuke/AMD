// Mọi request từ Frontend đều đi qua Ocelot API Gateway (/gateway/...)
const API_BASE = "/gateway";
const AUTH_STORAGE_KEY = "amd201_auth";

const state = {
    surveys: [],
    currentSurvey: null,
    auth: loadAuth(),
    authMode: "login" // "login" | "register"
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
    els.listView.classList.toggle("hidden", viewName !== "list");
    els.createView.classList.toggle("hidden", viewName !== "create");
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
    if (!state.surveys.length) {
        els.surveyGrid.innerHTML = `<div class="card"><p class="muted">Chưa có khảo sát nào. Hãy bấm <b>+ Tạo khảo sát</b> để bắt đầu!</p></div>`;
        return;
    }

    els.surveyGrid.innerHTML = "";
    state.surveys.forEach(s => {
        const closed = isSurveyClosed(s);
        const card = document.createElement("div");
        card.className = "card survey-card";
        card.innerHTML = `
      <div>
        <div class="badge-group">
          <span class="badge">${s.allowMultipleChoice ? "Chọn nhiều" : "Chọn 1"}</span>
          <span class="badge ${closed ? "badge-closed" : "badge-open"}">${closed ? "Đã đóng" : "Đang mở"}</span>
        </div>
        <h3>${escapeHtml(s.title)}</h3>
        <p class="muted">${escapeHtml(s.description || "Bấm để tham gia bình chọn")}</p>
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
    els.createForm.reset();
    els.optionsContainer.innerHTML = "";
    addOptionInput("Lựa chọn 1");
    addOptionInput("Lựa chọn 2");
    addOptionInput("Lựa chọn 3");
}

function addOptionInput(placeholder = "Nhập đáp án...") {
    const row = document.createElement("div");
    row.className = "option-input-row";
    row.innerHTML = `
    <input type="text" placeholder="${placeholder}" />
    <button type="button" class="btn btn-ghost btn-sm" title="Xóa đáp án">✕</button>
  `;
    row.querySelector("button").addEventListener("click", () => {
        if (els.optionsContainer.children.length > 2) {
            row.remove();
        } else {
            showToast("Cần tối thiểu 2 lựa chọn!", true);
        }
    });
    els.optionsContainer.appendChild(row);
}

els.createForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.auth) {
        showToast("Vui lòng đăng nhập để tạo khảo sát!", true);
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

    try {
        const created = await apiFetch("/surveys", {
            method: "POST",
            body: JSON.stringify({ title, description, allowMultipleChoice, options })
        });
        showToast("Tạo khảo sát thành công!");
        await openSurvey(created.id);
    } catch (err) {
        showToast(err.message, true);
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
        els.closeSurveyBtn.classList.toggle("hidden", closed);
        els.voteAgainBtn.classList.toggle("hidden", closed);

        renderVoteOptions(survey);
        showView("detail");

        const alreadyVoted = localStorage.getItem(`voted_survey_${id}`) === "1";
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

    try {
        await apiFetch("/votes", {
            method: "POST",
            body: JSON.stringify({
                surveyId: state.currentSurvey.id,
                optionIds: selected,
                voterName: els.voterNameInput.value.trim() || state.auth.username || null
            })
        });
        localStorage.setItem(`voted_survey_${state.currentSurvey.id}`, "1");
        showToast("Đã ghi nhận bình chọn!");
        await showResults(state.currentSurvey.id);
    } catch (err) {
        showToast(err.message, true);
    }
});

async function showResults(surveyId) {
    els.voteForm.classList.add("hidden");
    els.resultsBox.classList.remove("hidden");
    els.resultsList.innerHTML = `<p class="muted">Đang tải thống kê...</p>`;

    try {
        const data = await apiFetch(`/votes/results/${surveyId}`);
        const countMap = new Map((data.results || []).map(r => [r.optionId, r]));
        els.totalVotesBadge.textContent = `${data.totalVotes} lượt chọn`;

        els.resultsList.innerHTML = "";
        (state.currentSurvey.options || []).forEach(opt => {
            const stat = countMap.get(opt.id) || { count: 0, percent: 0 };
            const item = document.createElement("div");
            item.innerHTML = `
        <div class="result-item-head">
          <span>${escapeHtml(opt.optionText)}</span>
          <span>${stat.count} phiếu (${stat.percent}%)</span>
        </div>
        <div class="progress-track">
          <div class="progress-bar" style="width: ${stat.percent}%"></div>
        </div>
      `;
            els.resultsList.appendChild(item);
        });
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
    if (!confirm(`Đóng khảo sát "${state.currentSurvey.title}"? Sau khi đóng sẽ không nhận thêm bình chọn.`)) return;
    try {
        await apiFetch(`/surveys/${state.currentSurvey.id}/close`, { method: "POST" });
        showToast("Đã đóng khảo sát!");
        await openSurvey(state.currentSurvey.id);
    } catch (err) {
        showToast(err.message, true);
    }
});

els.deleteSurveyBtn.addEventListener("click", async () => {
    if (!state.currentSurvey) return;
    if (!state.auth) {
        showToast("Vui lòng đăng nhập để xóa khảo sát!", true);
        openAuthModal("login");
        return;
    }
    if (!confirm(`Xóa khảo sát "${state.currentSurvey.title}"?`)) return;
    try {
        await apiFetch(`/surveys/${state.currentSurvey.id}`, { method: "DELETE" });
        await apiFetch(`/votes/survey/${state.currentSurvey.id}`, { method: "DELETE" }).catch(() => { });
        showToast("Đã xóa khảo sát!");
        els.backToListBtn.click();
    } catch (err) {
        showToast(err.message, true);
    }
});

// Khởi chạy
(function init() {
    renderAuthUI();
    const params = new URLSearchParams(window.location.search);
    const pollId = params.get("poll");
    if (pollId) {
        openSurvey(Number(pollId));
    } else {
        showView("list");
        loadSurveys();
    }
})();