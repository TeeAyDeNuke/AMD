// Mọi request từ Frontend đều đi qua Ocelot API Gateway (/gateway/...)
const API_BASE = "/gateway";

const state = {
  surveys: [],
  currentSurvey: null
};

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
  deleteSurveyBtn: document.getElementById("deleteSurveyBtn"),
  detailModeBadge: document.getElementById("detailModeBadge"),
  detailDate: document.getElementById("detailDate"),
  detailTitle: document.getElementById("detailTitle"),
  detailDesc: document.getElementById("detailDesc"),
  voteForm: document.getElementById("voteForm"),
  voteOptions: document.getElementById("voteOptions"),
  voterNameInput: document.getElementById("voterNameInput"),
  showResultsOnlyBtn: document.getElementById("showResultsOnlyBtn"),
  resultsBox: document.getElementById("resultsBox"),
  totalVotesBadge: document.getElementById("totalVotesBadge"),
  resultsList: document.getElementById("resultsList"),
  refreshResultsBtn: document.getElementById("refreshResultsBtn"),
  voteAgainBtn: document.getElementById("voteAgainBtn")
};

let toastTimer;
function showToast(msg, isError = false) {
  els.toast.textContent = msg;
  els.toast.classList.toggle("error", isError);
  els.toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 3000);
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

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  if (!res.ok) {
    let errText = `Lỗi ${res.status}`;
    try {
      const data = await res.json();
      if (data.message) errText = data.message;
    } catch {
      const txt = await res.text();
      if (txt) errText = txt;
    }
    throw new Error(errText);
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
    els.surveyGrid.innerHTML = `<p class="muted">Không tải được dữ liệu: ${err.message}</p>`;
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
    const card = document.createElement("div");
    card.className = "card survey-card";
    card.innerHTML = `
      <div>
        <span class="badge">${s.allowMultipleChoice ? "Chọn nhiều" : "Chọn 1"}</span>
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

// --- Chi tiết khảo sát, bình chọn & kết quả ---
async function openSurvey(id) {
  try {
    const survey = await apiFetch(`/surveys/${id}`);
    state.currentSurvey = survey;
    const url = new URL(window.location.href);
    url.searchParams.set("poll", id);
    window.history.replaceState({}, "", url);

    els.detailTitle.textContent = survey.title;
    els.detailDesc.textContent = survey.description || "";
    els.detailModeBadge.textContent = survey.allowMultipleChoice ? "Chọn nhiều đáp án" : "Chọn 1 đáp án";
    els.detailDate.textContent = formatDate(survey.createdAt);

    renderVoteOptions(survey);
    showView("detail");

    const alreadyVoted = localStorage.getItem(`voted_survey_${id}`) === "1";
    if (alreadyVoted) {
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
        voterName: els.voterNameInput.value.trim() || null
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
    els.resultsList.innerHTML = `<p class="muted">Không tải được kết quả: ${err.message}</p>`;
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

// --- Sự kiện nút bấm ---
els.openCreateBtn.addEventListener("click", () => {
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

els.deleteSurveyBtn.addEventListener("click", async () => {
  if (!state.currentSurvey) return;
  if (!confirm(`Xóa khảo sát "${state.currentSurvey.title}"?`)) return;
  try {
    await apiFetch(`/surveys/${state.currentSurvey.id}`, { method: "DELETE" });
    await apiFetch(`/votes/survey/${state.currentSurvey.id}`, { method: "DELETE" }).catch(() => {});
    showToast("Đã xóa khảo sát!");
    els.backToListBtn.click();
  } catch (err) {
    showToast(err.message, true);
  }
});

// Khởi chạy
(function init() {
  const params = new URLSearchParams(window.location.search);
  const pollId = params.get("poll");
  if (pollId) {
    openSurvey(Number(pollId));
  } else {
    showView("list");
    loadSurveys();
  }
})();
