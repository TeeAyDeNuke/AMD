// View page /s/:id – xem khảo sát, bình chọn, kết quả + biểu đồ (Bách). Lấy logic từ app.js + charts.js cũ.
import { api } from "../api.js";
import { auth, isLoggedIn, canModify } from "../auth.js";
import { showToast, openAuthModal } from "../ui.js";
import ResultsChart, { parseDate, chartColor } from "../components/ResultsChart.js";

const { ref, computed, watch, onMounted, onUnmounted, nextTick } = Vue;

// Cùng key localStorage với giao diện cũ, để người đã vote ở bản cũ vẫn được nhận ra
const votedKey = (surveyId) => `voted_survey_${auth.user?.userId || "anon"}_${surveyId}`;
const choiceKey = (surveyId) => `voted_choice_${auth.user?.userId || "anon"}_${surveyId}`;

function readStore(key) {
    try { return localStorage.getItem(key); } catch { return null; }
}
function writeStore(key, value) {
    try { localStorage.setItem(key, value); } catch { /* storage bị chặn */ }
}

// Thư viện QR (cùng bản giao diện cũ dùng), chỉ tải khi người dùng bấm "Mã QR"
let qrLibPromise = null;
function loadQrLib() {
    if (window.QRCode) return Promise.resolve(window.QRCode);
    if (!qrLibPromise) {
        qrLibPromise = new Promise((resolve, reject) => {
            const s = document.createElement("script");
            s.src = "https://cdn.jsdelivr.net/npm/qrcode@1.5.4/build/qrcode.min.js";
            s.onload = () => (window.QRCode ? resolve(window.QRCode) : reject(new Error("no QRCode")));
            s.onerror = () => { qrLibPromise = null; reject(new Error("load failed")); };
            document.head.appendChild(s);
        });
    }
    return qrLibPromise;
}

function formatCountdown(expires, now) {
    const diff = expires.getTime() - now;
    if (diff <= 0) return "Đã hết hạn";
    const mins = Math.floor(diff / 60000);
    const days = Math.floor(mins / 1440);
    const hrs = Math.floor((mins % 1440) / 60);
    if (days > 0) return `Còn ${days} ngày ${hrs} giờ`;
    if (hrs > 0) return `Còn ${hrs} giờ ${mins % 60} phút`;
    return `Còn ${Math.max(1, mins)} phút`;
}

export default {
    components: { ResultsChart },
    props: { id: { type: String, default: null } },
    setup(props) {
        const router = VueRouter.useRouter();

        const survey = ref(null);
        const results = ref(null);
        const loading = ref(true);
        const loadError = ref("");

        const mode = ref("vote");          // "vote" | "results"
        const selectedOne = ref(null);     // radio
        const selectedMany = ref([]);      // checkbox
        const voterName = ref(auth.user?.username || "");
        const submitting = ref(false);
        const message = ref(null);         // { type: "error" | "success" | "info", text }

        const now = ref(Date.now());
        const autoRefresh = ref(false);
        const showQr = ref(false);
        const qrCanvas = ref(null);
        const qrError = ref("");
        let clockTimer = null;
        let refreshTimer = null;

        const shareUrl = computed(() => `${window.location.origin}/s/${props.id}`);
        const expires = computed(() => parseDate(survey.value?.expiresAt));
        const isClosed = computed(() => {
            if (!survey.value) return false;
            if (String(survey.value.status || "Open").toLowerCase() === "closed") return true;
            return !!expires.value && expires.value.getTime() <= now.value;
        });
        const countdown = computed(() =>
            expires.value && !isClosed.value ? formatCountdown(expires.value, now.value) : "");
        const isOwner = computed(() => !!auth.user && !!survey.value && survey.value.createdBy === auth.user.userId);
        const options = computed(() => survey.value?.options || []);
        const hasVoted = ref(false);

        // Kết quả theo thứ tự đáp án của survey (kể cả đáp án 0 phiếu)
        const rows = computed(() => {
            const map = new Map((results.value?.results || []).map((r) => [r.optionId, r]));
            const max = Math.max(0, ...options.value.map((o) => map.get(o.id)?.count || 0));
            return options.value.map((o, idx) => {
                const r = map.get(o.id) || { count: 0, percent: 0 };
                return { id: o.id, idx, label: o.optionText, count: r.count, percent: r.percent, leader: max > 0 && r.count === max };
            });
        });
        const chartItems = computed(() => rows.value.map((r) => ({ label: r.label, count: r.count })));
        const myIndexes = computed(() => {
            let ids = [];
            try { ids = JSON.parse(readStore(choiceKey(props.id)) || "[]"); } catch { ids = []; }
            return ids.map((id) => options.value.findIndex((o) => o.id === id)).filter((i) => i >= 0);
        });
        const winner = computed(() => (isClosed.value ? rows.value.find((r) => r.leader) : null));

        async function loadResults() {
            try {
                results.value = await api.results(props.id);
            } catch (err) {
                message.value = { type: "error", text: "Không tải được kết quả: " + err.message };
            }
        }

        async function load() {
            loading.value = true;
            loadError.value = "";
            message.value = null;
            survey.value = null;
            results.value = null;
            selectedOne.value = null;
            selectedMany.value = [];
            showQr.value = false;
            try {
                survey.value = await api.getSurvey(props.id);
                document.title = survey.value.title;
                hasVoted.value = readStore(votedKey(props.id)) === "1";
                mode.value = isClosed.value || hasVoted.value ? "results" : "vote";
                if (mode.value === "results") await loadResults();
            } catch (err) {
                loadError.value = err.status === 404 ? "Không tìm thấy khảo sát này." : err.message;
            } finally {
                loading.value = false;
            }
        }

        async function showResults() {
            mode.value = "results";
            await loadResults();
        }

        async function submitVote() {
            message.value = null;
            if (!isLoggedIn.value) {
                // Như bản gốc: báo đỏ ở góc + mở popup, vẫn giữ nguyên các đáp án đã tick
                showToast("Vui lòng đăng nhập để bình chọn!", true);
                openAuthModal("login");
                return;
            }
            const optionIds = survey.value.allowMultipleChoice
                ? [...selectedMany.value]
                : (selectedOne.value !== null ? [selectedOne.value] : []);
            if (!optionIds.length) {
                message.value = { type: "error", text: "Bạn chưa chọn đáp án nào." };
                return;
            }

            submitting.value = true;
            try {
                await api.vote(survey.value.id, optionIds, voterName.value.trim() || auth.user?.username || null);
                writeStore(votedKey(props.id), "1");
                writeStore(choiceKey(props.id), JSON.stringify(optionIds));
                hasVoted.value = true;
                message.value = { type: "success", text: "Đã ghi nhận bình chọn của bạn!" };
                await showResults();
            } catch (err) {
                if (err.status === 409) {
                    // VoteService: người này đã vote survey này rồi
                    writeStore(votedKey(props.id), "1");
                    hasVoted.value = true;
                    message.value = { type: "info", text: "Bạn đã bình chọn khảo sát này rồi. Đây là kết quả hiện tại." };
                    await showResults();
                } else if (err.status === 401) {
                    showToast("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!", true);
                    openAuthModal("login");
                } else {
                    // 400 (đã đóng / hết hạn / sai đáp án), 503 (PollService lỗi), 429 (thao tác quá nhanh)...
                    message.value = { type: "error", text: err.message };
                    if (err.status === 400) survey.value = await api.getSurvey(props.id).catch(() => survey.value);
                }
            } finally {
                submitting.value = false;
            }
        }

        // Sửa / Đóng / Xóa: Admin, chủ survey (như canModifySurvey() bản gốc)
        const canEdit = computed(() => canModify(survey.value));
        const busy = ref(false);

        async function closeSurvey() {
            if (!confirm(`Đóng khảo sát "${survey.value.title}"? Sau khi đóng sẽ không nhận thêm phiếu bầu.`)) return;
            busy.value = true;
            try {
                survey.value = await api.closeSurvey(survey.value.id) || { ...survey.value, status: "Closed" };
                showToast("Đã đóng khảo sát.");
            } catch (err) {
                showToast(err.message, true);
            } finally {
                busy.value = false;
            }
        }

        async function deleteSurvey() {
            if (!confirm(`Xóa vĩnh viễn khảo sát "${survey.value.title}" cùng toàn bộ phiếu bầu?`)) return;
            busy.value = true;
            try {
                await api.deleteSurvey(survey.value.id);
                showToast("Đã xóa khảo sát.");
                router.push({ name: "home" });
            } catch (err) {
                showToast(err.message, true);
                busy.value = false;
            }
        }

        function toggleAutoRefresh() {
            autoRefresh.value = !autoRefresh.value;
            clearInterval(refreshTimer);
            refreshTimer = autoRefresh.value ? setInterval(loadResults, 10000) : null;
        }

        async function copyLink() {
            try {
                await navigator.clipboard.writeText(shareUrl.value);
                message.value = { type: "success", text: "Đã sao chép link khảo sát!" };
            } catch {
                message.value = { type: "info", text: "Link: " + shareUrl.value };
            }
        }

        async function toggleQr() {
            showQr.value = !showQr.value;
            qrError.value = "";
            if (!showQr.value) return;
            try {
                const QRCode = await loadQrLib();
                await nextTick();
                QRCode.toCanvas(qrCanvas.value, shareUrl.value, { width: 160, margin: 1 }, () => { });
            } catch {
                qrError.value = "Không tải được thư viện QR (cần Internet). Hãy dùng nút Sao chép link.";
            }
        }

        onMounted(() => {
            load();
            clockTimer = setInterval(() => { now.value = Date.now(); }, 30000);
        });
        onUnmounted(() => {
            clearInterval(clockTimer);
            clearInterval(refreshTimer);
        });
        watch(() => props.id, () => {
            clearInterval(refreshTimer);
            autoRefresh.value = false;
            load();
        });
        // Hết hạn trong lúc đang mở trang => chuyển sang xem kết quả
        watch(isClosed, (closed) => { if (closed && mode.value === "vote") showResults(); });
        // Đổi tài khoản ngay trên trang (đăng xuất / đăng nhập bằng popup): đọc lại trạng thái "đã vote" của
        // đúng người đang đăng nhập, để người khác vẫn bình chọn được. Server vẫn chặn 1 tài khoản vote 2 lần (409).
        watch(() => auth.user?.userId, () => {
            if (!survey.value) return;
            hasVoted.value = readStore(votedKey(props.id)) === "1";
            if (!hasVoted.value && !isClosed.value) { mode.value = "vote"; message.value = null; }
            else if (hasVoted.value) showResults();
        });

        return {
            survey, results, loading, loadError, mode, selectedOne, selectedMany, voterName, submitting, message,
            autoRefresh, showQr, qrCanvas, qrError, shareUrl, isClosed, countdown, isOwner, options, hasVoted,
            rows, chartItems, myIndexes, winner, isLoggedIn, chartColor, openAuthModal, canEdit, busy, closeSurvey, deleteSurvey,
            submitVote, showResults, loadResults, toggleAutoRefresh, copyLink, toggleQr
        };
    },
    template: `
    <p v-if="loading" class="muted">Đang tải khảo sát...</p>

    <div v-else-if="loadError" class="card" style="padding:24px;border:1px solid var(--border, #e5e7eb);border-radius:12px;background:var(--surface, #fff);">
      <p>{{ loadError }}</p>
      <RouterLink to="/" class="btn btn-primary">← Về trang chủ</RouterLink>
    </div>

    <section v-else-if="survey" class="card detail-card"
             style="padding:24px;border:1px solid var(--border, #e5e7eb);border-radius:12px;background:var(--surface, #fff);">
      <div class="detail-nav" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:16px;">
        <RouterLink to="/" class="btn btn-ghost">← Tất cả khảo sát</RouterLink>
        <div class="detail-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary btn-sm" @click="copyLink">Sao chép link</button>
          <button type="button" class="btn btn-secondary btn-sm" @click="toggleQr" :aria-pressed="showQr">Mã QR</button>
          <RouterLink v-if="isOwner" :to="'/stats/' + survey.id" class="btn btn-secondary btn-sm">Thống kê</RouterLink>
          <RouterLink v-if="canEdit && !isClosed" :to="'/edit/' + survey.id" class="btn btn-secondary btn-sm">Sửa</RouterLink>
          <button v-if="canEdit && !isClosed" type="button" class="btn btn-secondary btn-sm" :disabled="busy" @click="closeSurvey">Đóng khảo sát</button>
          <button v-if="canEdit" type="button" class="btn btn-danger btn-sm" :disabled="busy" @click="deleteSurvey">Xóa</button>
        </div>
      </div>

      <div v-if="showQr" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-bottom:16px;">
        <canvas ref="qrCanvas" aria-label="Mã QR mở khảo sát"></canvas>
        <div>
          <p style="margin:0 0 6px;">Quét mã để mở khảo sát trên điện thoại:</p>
          <code style="word-break:break-all;">{{ shareUrl }}</code>
          <p v-if="qrError" class="muted">{{ qrError }}</p>
        </div>
      </div>

      <div class="badge-group" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
        <span class="badge">{{ survey.allowMultipleChoice ? 'Chọn nhiều đáp án' : 'Chọn 1 đáp án' }}</span>
        <span :class="['badge', isClosed ? 'badge-closed' : 'badge-open']">{{ isClosed ? 'Đã đóng' : 'Đang mở' }}</span>
        <span v-if="countdown" class="badge badge-accent">{{ countdown }}</span>
      </div>
      <h2 style="margin:12px 0 4px;">{{ survey.title }}</h2>
      <p v-if="survey.description" class="muted" style="margin-top:0;">{{ survey.description }}</p>

      <div v-if="isClosed" class="closed-banner" style="padding:10px 14px;border-radius:8px;margin:12px 0;border-left:3px solid var(--muted, #6b7280);background:var(--surface-low, #f3f4f6);">
        Khảo sát này đã đóng, không nhận thêm bình chọn.
      </div>
      <div v-if="winner" class="final-banner" style="padding:10px 14px;border-radius:8px;margin:12px 0;border-left:3px solid var(--primary, #4338ca);">
        🏆 <strong>Kết quả chung cuộc:</strong> "{{ winner.label }}" dẫn đầu với {{ winner.percent }}% ({{ winner.count }} phiếu)
      </div>

      <div v-if="message" role="status"
           :style="{ padding: '10px 14px', borderRadius: '8px', margin: '12px 0',
                     background: message.type === 'error' ? '#fef2f2' : (message.type === 'success' ? '#ecfdf5' : '#eff6ff'),
                     color: message.type === 'error' ? '#b91c1c' : (message.type === 'success' ? '#065f46' : '#1e40af') }">
        {{ message.text }}
      </div>

      <!-- Form bình chọn -->
      <form v-if="mode === 'vote' && !isClosed" class="vote-box" @submit.prevent="submitVote">
        <div class="vote-options" style="display:flex;flex-direction:column;gap:8px;margin:16px 0;">
          <label v-for="opt in options" :key="opt.id" class="vote-option"
                 style="display:flex;align-items:center;gap:10px;padding:12px 14px;border:1px solid var(--border, #e5e7eb);border-radius:8px;cursor:pointer;">
            <input v-if="survey.allowMultipleChoice" type="checkbox" :value="opt.id" v-model="selectedMany" />
            <input v-else type="radio" name="voteOption" :value="opt.id" v-model="selectedOne" />
            <span>{{ opt.optionText }}</span>
          </label>
        </div>

        <p v-if="!isLoggedIn" class="muted">Bạn cần <a href="#" @click.prevent="openAuthModal('login')" style="text-decoration:underline;">đăng nhập</a> để bình chọn.</p>
        <div class="field voter-row" style="display:flex;gap:8px;flex-wrap:wrap;">
          <input v-model="voterName" type="text" maxlength="100" placeholder="Tên hiển thị (tùy chọn)"
                 style="flex:1;min-width:180px;padding:10px 12px;border:1px solid var(--border, #d1d5db);border-radius:8px;" />
          <button type="submit" class="btn btn-primary" :disabled="submitting">{{ submitting ? 'Đang gửi...' : 'Bình chọn' }}</button>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" style="margin-top:8px;" @click="showResults">Xem kết quả hiện tại →</button>
      </form>

      <!-- Kết quả -->
      <div v-else class="results-box" style="margin-top:16px;">
        <div class="results-header" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h3 style="margin:0;">Kết quả</h3>
          <span v-if="results" class="badge badge-accent">{{ results.totalVotes }} lượt chọn · {{ results.totalVoters }} người tham gia</span>
        </div>

        <p v-if="!results" class="muted">Đang tải kết quả...</p>
        <template v-else>
          <div class="results-chart" style="margin:16px 0;">
            <ResultsChart :items="chartItems" :my-indexes="myIndexes" />
          </div>
          <div class="results-list" style="display:flex;flex-direction:column;gap:12px;">
            <div v-for="r in rows" :key="r.id">
              <div class="result-item-head" style="display:flex;justify-content:space-between;gap:8px;">
                <span>{{ r.label }} <span v-if="r.leader" class="leader-tag badge badge-accent">Dẫn đầu</span></span>
                <span>{{ r.count }} phiếu ({{ r.percent }}%)</span>
              </div>
              <div class="progress-track" style="height:8px;border-radius:4px;background:var(--surface-low, #f3f4f6);overflow:hidden;margin-top:4px;">
                <div :class="['progress-bar', 'bar-' + (r.idx % 5)]" :style="{ width: r.percent + '%', height: '100%', background: chartColor(r.idx) }"></div>
              </div>
            </div>
          </div>
        </template>

        <div class="results-footer" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:16px;">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" @click="loadResults">Làm mới</button>
            <button type="button" class="btn btn-secondary btn-sm" :aria-pressed="autoRefresh" @click="toggleAutoRefresh">
              Tự động: {{ autoRefresh ? 'Bật (10s)' : 'Tắt' }}
            </button>
          </div>
          <button v-if="!isClosed && !hasVoted" type="button" class="btn btn-ghost btn-sm" @click="mode = 'vote'">← Quay lại bình chọn</button>
        </div>
      </div>
    </section>
  `
};
