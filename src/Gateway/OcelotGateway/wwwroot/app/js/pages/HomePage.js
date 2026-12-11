import { api } from "../api.js";
import { auth, isLoggedIn } from "../auth.js";

const { ref, computed, onMounted } = Vue;

function isSurveyClosed(s) {
    if (!s) return false;
    if (String(s.status || "Open").toLowerCase() === "closed") return true;
    if (s.expiresAt && new Date(s.expiresAt) <= new Date()) return true;
    return false;
}

function formatDate(iso) {
    try { return new Date(iso).toLocaleString("vi-VN"); } catch { return ""; }
}

export default {
    setup() {
        const surveys = ref([]);
        const loading = ref(false);
        const error = ref("");
        const search = ref("");
        const filter = ref("all"); // "all" | "open" | "closed" | "mine"

        const loadSurveys = async () => {
            loading.value = true;
            error.value = "";
            try {
                surveys.value = (await api.listSurveys()) || [];
            } catch (err) {
                error.value = err.message || "Không tải được danh sách khảo sát.";
            } finally {
                loading.value = false;
            }
        };

        const stats = computed(() => {
            const total = surveys.value.length;
            const closed = surveys.value.filter(isSurveyClosed).length;
            return { total, open: total - closed, closed };
        });

        const filteredSurveys = computed(() => {
            const q = search.value.trim().toLowerCase();
            return surveys.value.filter((s) => {
                const closed = isSurveyClosed(s);
                if (filter.value === "open" && closed) return false;
                if (filter.value === "closed" && !closed) return false;
                if (filter.value === "mine") {
                    if (!auth.user || String(s.createdBy) !== String(auth.user.userId)) return false;
                }
                if (q) {
                    const text = `${s.title || ""} ${s.description || ""}`.toLowerCase();
                    if (!text.includes(q)) return false;
                }
                return true;
            });
        });

        onMounted(loadSurveys);

        return {
            surveys, loading, error, search, filter, stats, filteredSurveys,
            isLoggedIn, isSurveyClosed, formatDate, loadSurveys
        };
    },
    template: `
    <section>
      <div class="section-header">
        <div>
          <h1>Khảo sát &amp; Bình chọn</h1>
          <p class="muted">Tạo nhanh cuộc bình chọn, chia sẻ link và xem kết quả trực tiếp.</p>
        </div>
        <button type="button" class="btn btn-secondary" :disabled="loading" @click="loadSurveys">
          {{ loading ? 'Đang tải...' : 'Làm mới' }}
        </button>
      </div>

      <div class="kpi-grid">
        <div class="card kpi-card">
          <span class="kpi-label">Tổng khảo sát</span>
          <strong class="kpi-value tabular-nums">{{ stats.total }}</strong>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Đang mở</span>
          <strong class="kpi-value kpi-open tabular-nums">{{ stats.open }}</strong>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Đã đóng</span>
          <strong class="kpi-value kpi-closed tabular-nums">{{ stats.closed }}</strong>
        </div>
      </div>

      <div class="toolbar">
        <input v-model="search" type="text" class="search-input" placeholder="Tìm theo tiêu đề hoặc mô tả..." />
        <div class="filter-tabs">
          <button type="button" class="tab-btn" :class="{ active: filter === 'all' }" @click="filter = 'all'">Tất cả</button>
          <button type="button" class="tab-btn" :class="{ active: filter === 'open' }" @click="filter = 'open'">Đang mở</button>
          <button type="button" class="tab-btn" :class="{ active: filter === 'closed' }" @click="filter = 'closed'">Đã đóng</button>
          <button type="button" class="tab-btn" :class="{ active: filter === 'mine' }" @click="filter = 'mine'">Của tôi</button>
        </div>
      </div>

      <div v-if="error" class="error-banner">{{ error }}</div>
      <p v-else-if="loading && !surveys.length" class="muted">Đang tải danh sách khảo sát...</p>
      <div v-else-if="!filteredSurveys.length" class="card">
        <p class="muted" v-if="filter === 'mine' && !isLoggedIn">Hãy đăng nhập để xem các khảo sát do bạn tạo.</p>
        <p class="muted" v-else-if="stats.total === 0">Chưa có khảo sát nào.</p>
        <p class="muted" v-else>Không tìm thấy khảo sát nào khớp với bộ lọc hiện tại.</p>
      </div>

      <div v-else class="survey-grid">
        <RouterLink v-for="s in filteredSurveys" :key="s.id" :to="'/s/' + s.id" class="card survey-card">
          <div>
            <div class="badge-group" style="margin-bottom:8px;">
              <span class="badge">{{ s.allowMultipleChoice ? 'Chọn nhiều' : 'Chọn 1' }}</span>
              <span v-if="isSurveyClosed(s)" class="badge badge-closed">Đã đóng</span>
              <span v-else class="badge badge-open"><span class="live-dot"></span>Đang mở</span>
            </div>
            <h3>{{ s.title }}</h3>
            <p class="muted">{{ s.description || 'Bấm để tham gia bình chọn' }}</p>
            <span v-if="s.expiresAt" class="muted" style="font-size:0.78rem;">Hạn: {{ formatDate(s.expiresAt) }}</span>
          </div>
          <div class="survey-card-footer">
            <span>{{ (s.options || []).length }} lựa chọn</span>
            <span>Mở →</span>
          </div>
        </RouterLink>
      </div>
    </section>
  `
};