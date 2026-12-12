import { api } from "../api.js";
import { auth, isCreator, isAdmin } from "../auth.js";

const { ref, computed, onMounted } = Vue;

function isExpired(survey) {
  return !!survey.expiresAt && new Date(survey.expiresAt) <= new Date();
}

function statusInfo(survey) {
  if ((survey.status || "").toLowerCase() === "closed") {
    return { label: "Đã đóng", bg: "#f3f4f6", color: "#4b5563" };
  }
  if (isExpired(survey)) {
    return { label: "Hết hạn", bg: "#fef3c7", color: "#92400e" };
  }
  return { label: "Đang mở", bg: "#dcfce7", color: "#166534" };
}

function formatDate(iso) {
  if (!iso) return "Không giới hạn";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });
}

export default {
  setup() {
    const surveys = ref([]);
    const statsMap = ref({});
    const loading = ref(true);
    const busyId = ref(null);
    const error = ref("");
    const notice = ref("");

    const summary = computed(() => {
      const total = surveys.value.length;
      const open = surveys.value.filter(
        (s) => (s.status || "").toLowerCase() !== "closed" && !isExpired(s)
      ).length;
      const totalVotes = Object.values(statsMap.value).reduce((sum, r) => sum + (r.totalVotes || 0), 0);
      return { total, open, closed: total - open, totalVotes };
    });

    async function loadMine() {
      loading.value = true;
      error.value = "";
      try {
        // Admin quản lý mọi khảo sát (PollService cho Admin sửa/đóng/xóa tất cả); người khác chỉ thấy của mình
        const list = isAdmin.value ? await api.listSurveys() : await api.mySurveys();
        surveys.value = Array.isArray(list) ? list : [];

        const pairs = await Promise.all(
          surveys.value.map(async (s) => {
            try {
              const r = await api.results(s.id);
              return [s.id, { totalVotes: r.totalVotes ?? 0, totalVoters: r.totalVoters ?? 0 }];
            } catch {
              return [s.id, { totalVotes: 0, totalVoters: 0 }];
            }
          })
        );
        statsMap.value = Object.fromEntries(pairs);
      } catch (err) {
        error.value = err.message || "Không tải được danh sách khảo sát của bạn.";
      } finally {
        loading.value = false;
      }
    }

    async function onClose(survey) {
      if (!confirm(`Đóng khảo sát "${survey.title}"? Sau khi đóng sẽ không nhận thêm phiếu bầu.`)) return;
      busyId.value = survey.id;
      error.value = "";
      notice.value = "";
      try {
        const updated = await api.closeSurvey(survey.id);
        survey.status = updated?.status || "Closed";
        notice.value = `Đã đóng khảo sát "${survey.title}".`;
      } catch (err) {
        error.value = err.message || "Không thể đóng khảo sát.";
      } finally {
        busyId.value = null;
      }
    }

    async function onDelete(survey) {
      if (!confirm(`Xóa vĩnh viễn khảo sát "${survey.title}" cùng toàn bộ phiếu bầu?`)) return;
      busyId.value = survey.id;
      error.value = "";
      notice.value = "";
      try {
        await api.deleteSurvey(survey.id);
        surveys.value = surveys.value.filter((s) => s.id !== survey.id);
        delete statsMap.value[survey.id];
        notice.value = `Đã xóa khảo sát "${survey.title}".`;
      } catch (err) {
        error.value = err.message || "Không thể xóa khảo sát.";
      } finally {
        busyId.value = null;
      }
    }

    onMounted(loadMine);

    const isMine = (s) => !!auth.user && String(s.createdBy) === String(auth.user.userId);

    return {
      isCreator,
      isAdmin,
      isMine,
      surveys,
      statsMap,
      summary,
      loading,
      busyId,
      error,
      notice,
      statusInfo,
      formatDate,
      loadMine,
      onClose,
      onDelete
    };
  },
  template: `
    <section>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
        <div>
          <h2 style="margin:0;">{{ isAdmin ? 'Dashboard — Tất cả khảo sát (Admin)' : 'Dashboard — Khảo sát của ban va toi' }}</h2>
          <p class="muted" style="margin:4px 0 0;font-size:14px;">{{ isAdmin ? 'Admin xem, đóng và xóa được mọi khảo sát trong hệ thống.' : 'Quản lý các khảo sát bạn đã tạo, theo dõi lượt bình chọn và đóng/xóa.' }}</p>
        </div>
        <div style="display:flex;gap:8px;">
          <button
            type="button"
            @click="loadMine"
            :disabled="loading"
            style="padding:8px 14px;border:1px solid #d1d5db;border-radius:8px;background:#fff;cursor:pointer;"
          >
            Làm mới
          </button>
          <RouterLink
            v-if="isCreator"
            to="/new"
            style="padding:8px 16px;border-radius:8px;background:#4338ca;color:#fff;font-weight:600;"
          >
            + Tạo khảo sát
          </RouterLink>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:18px;">
        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:14px;">
          <div class="muted" style="font-size:13px;">Tổng khảo sát</div>
          <div style="font-size:22px;font-weight:700;">{{ summary.total }}</div>
        </div>
        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:14px;">
          <div class="muted" style="font-size:13px;">Đang mở</div>
          <div style="font-size:22px;font-weight:700;color:#166534;">{{ summary.open }}</div>
        </div>
        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:14px;">
          <div class="muted" style="font-size:13px;">Đã đóng / Hết hạn</div>
          <div style="font-size:22px;font-weight:700;color:#6b7280;">{{ summary.closed }}</div>
        </div>
        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:14px;">
          <div class="muted" style="font-size:13px;">Tổng lượt chọn</div>
          <div style="font-size:22px;font-weight:700;color:#4338ca;">{{ summary.totalVotes }}</div>
        </div>
      </div>

      <div v-if="error" role="alert" style="background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;padding:10px 14px;border-radius:8px;margin-bottom:14px;">
        {{ error }}
      </div>
      <div v-if="notice" style="background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;padding:10px 14px;border-radius:8px;margin-bottom:14px;">
        {{ notice }}
      </div>

      <div v-if="loading" class="muted" style="padding:24px;text-align:center;">Đang tải danh sách khảo sát...</div>

      <div v-else-if="surveys.length === 0" style="background:#fff;border:1px dashed #d1d5db;border-radius:10px;padding:32px;text-align:center;">
        <p class="muted" style="margin:0 0 12px;">{{ isAdmin ? 'Hệ thống chưa có khảo sát nào.' : 'Bạn chưa tạo khảo sát nào.' }}</p>
        <RouterLink v-if="isCreator" to="/new" style="padding:8px 16px;border-radius:8px;background:#4338ca;color:#fff;font-weight:600;">
          + Tạo khảo sát đầu tiên
        </RouterLink>
      </div>

      <div v-else style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <thead>
            <tr style="background:#f9fafb;border-bottom:1px solid #e5e7eb;text-align:left;">
              <th style="padding:12px;">Khảo sát</th>
              <th style="padding:12px;">Trạng thái</th>
              <th style="padding:12px;">Số phiếu</th>
              <th style="padding:12px;">Hạn đóng</th>
              <th style="padding:12px;text-align:right;">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in surveys" :key="s.id" style="border-bottom:1px solid #f3f4f6;">
              <td style="padding:12px;">
                <div style="font-weight:600;">{{ s.title }}</div>
                <div v-if="s.description" class="muted" style="font-size:12px;margin-top:2px;">{{ s.description }}</div>
              </td>
              <td style="padding:12px;white-space:nowrap;">
                <span
                  :style="{
                    background: statusInfo(s).bg,
                    color: statusInfo(s).color,
                    padding: '3px 9px',
                    borderRadius: '999px',
                    fontSize: '12px',
                    fontWeight: 600
                  }"
                >
                  {{ statusInfo(s).label }}
                </span>
              </td>
              <td style="padding:12px;white-space:nowrap;">
                <strong>{{ (statsMap[s.id]?.totalVotes) ?? 0 }}</strong> phiếu
                <span class="muted" style="font-size:12px;">({{ (statsMap[s.id]?.totalVoters) ?? 0 }} người)</span>
              </td>
              <td style="padding:12px;white-space:nowrap;" class="muted">
                {{ formatDate(s.expiresAt) }}
              </td>
              <td style="padding:12px;text-align:right;white-space:nowrap;">
                <div style="display:inline-flex;gap:6px;align-items:center;">
                  <RouterLink :to="'/s/' + s.id" style="padding:5px 9px;border:1px solid #d1d5db;border-radius:6px;color:#374151;font-size:13px;">Xem</RouterLink>
                  <RouterLink :to="'/edit/' + s.id" style="padding:5px 9px;border:1px solid #d1d5db;border-radius:6px;color:#374151;font-size:13px;">Sửa</RouterLink>
                  <RouterLink v-if="isMine(s)" :to="'/stats/' + s.id" style="padding:5px 9px;border:1px solid #4338ca;border-radius:6px;color:#4338ca;font-size:13px;">Thống kê</RouterLink>
                  <button
                    type="button"
                    @click="onClose(s)"
                    :disabled="busyId === s.id || (s.status || '').toLowerCase() === 'closed'"
                    style="padding:5px 9px;border:1px solid #f59e0b;border-radius:6px;background:#fffbeb;color:#b45309;font-size:13px;cursor:pointer;"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    @click="onDelete(s)"
                    :disabled="busyId === s.id"
                    style="padding:5px 9px;border:1px solid #ef4444;border-radius:6px;background:#fef2f2;color:#b91c1c;font-size:13px;cursor:pointer;"
                  >
                    Xóa
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  `
};
