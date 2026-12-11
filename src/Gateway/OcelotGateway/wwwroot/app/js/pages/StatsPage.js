// Thống kê /stats/:id cho chủ survey (Bách): số tổng, biểu đồ, phiếu theo thời gian, bảng người vote, xuất CSV.
// Lấy logic từ voters.js cũ. Danh sách người vote do VoteService kiểm tra quyền: không phải chủ => 403.
import { api } from "../api.js";
import ResultsChart, { chartColor, parseDate } from "../components/ResultsChart.js";

const { ref, computed, watch, onMounted } = Vue;

function fmtTime(d) {
    if (!d) return "—";
    const p = (n) => String(n).padStart(2, "0");
    return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default {
    components: { ResultsChart },
    props: { id: { type: String, default: null } },
    setup(props) {
        const survey = ref(null);
        const results = ref(null);
        const voters = ref([]);
        const loading = ref(true);
        const error = ref("");
        const forbidden = ref(false);   // 403 từ /voters: không phải chủ survey
        const range = ref("day");       // "day" | "week"
        const activeBar = ref(null);

        async function load() {
            loading.value = true;
            error.value = "";
            forbidden.value = false;
            activeBar.value = null;
            try {
                // Gọi /voters trước: nếu không phải chủ thì dừng luôn, không cần tải phần còn lại
                voters.value = await api.voters(props.id);
                [survey.value, results.value] = await Promise.all([api.getSurvey(props.id), api.results(props.id)]);
                document.title = "Thống kê: " + survey.value.title;
            } catch (err) {
                if (err.status === 403) forbidden.value = true;
                else if (err.status === 404) error.value = "Không tìm thấy khảo sát này.";
                else error.value = err.message;
            } finally {
                loading.value = false;
            }
        }

        const options = computed(() => survey.value?.options || []);
        const countMap = computed(() => new Map((results.value?.results || []).map((r) => [r.optionId, r.count])));
        const chartItems = computed(() => options.value.map((o) => ({ label: o.optionText, count: countMap.value.get(o.id) || 0 })));

        const expires = computed(() => parseDate(survey.value?.expiresAt));
        const isClosed = computed(() =>
            String(survey.value?.status || "Open").toLowerCase() === "closed" || (!!expires.value && expires.value <= new Date()));

        const kpis = computed(() => {
            const now = new Date();
            const today = voters.value.filter((v) => parseDate(v.submittedAt)?.toDateString() === now.toDateString()).length;
            let statusNote = isClosed.value ? "Không nhận thêm phiếu" : "Không đặt thời hạn";
            if (!isClosed.value && expires.value) {
                const hours = Math.round((expires.value - now) / 3600000);
                statusNote = hours >= 24 ? `Còn ${Math.round(hours / 24)} ngày` : `Còn ${Math.max(1, hours)} giờ`;
            }
            return [
                {
                    label: "Tổng lượt chọn", value: results.value?.totalVotes ?? 0,
                    note: survey.value?.allowMultipleChoice ? "Chọn nhiều: tính mỗi đáp án" : "Mỗi phiếu 1 đáp án"
                },
                { label: "Người tham gia", value: results.value?.totalVoters ?? 0, note: "Mỗi người bình chọn 1 lần" },
                { label: "Phiếu hôm nay", value: today, note: "Từ 00:00" },
                { label: "Trạng thái", value: isClosed.value ? "Đã đóng" : "Đang mở", note: statusNote }
            ];
        });

        // Gom phiếu theo thời gian: hôm nay (mỗi 2 giờ) hoặc 7 ngày gần nhất
        const buckets = computed(() => {
            const now = new Date();
            if (range.value === "day") {
                const values = new Array(12).fill(0);
                voters.value.forEach((v) => {
                    const d = parseDate(v.submittedAt);
                    if (d && d.toDateString() === now.toDateString()) values[Math.floor(d.getHours() / 2)]++;
                });
                return { name: "Hôm nay", labels: values.map((_, i) => `${i * 2}h`), values };
            }
            const days = Array.from({ length: 7 }, (_, i) => {
                const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i)); return d;
            });
            const values = new Array(7).fill(0);
            voters.value.forEach((v) => {
                const d = parseDate(v.submittedAt);
                if (!d) return;
                const day = new Date(d); day.setHours(0, 0, 0, 0);
                const idx = days.findIndex((x) => x.getTime() === day.getTime());
                if (idx >= 0) values[idx]++;
            });
            return { name: "7 ngày qua", labels: days.map((d) => `${d.getDate()}/${d.getMonth() + 1}`), values };
        });
        const bucketSum = computed(() => buckets.value.values.reduce((a, x) => a + x, 0));
        const bucketMax = computed(() => Math.max(1, ...buckets.value.values));
        const timeInfo = computed(() => {
            const b = buckets.value;
            if (activeBar.value === null) return `${b.name}: ${bucketSum.value} phiếu. Bấm vào một cột để xem chi tiết.`;
            const v = b.values[activeBar.value];
            return `${b.labels[activeBar.value]}: ${v} phiếu (${Math.round((v * 100) / Math.max(1, bucketSum.value))}% trong khoảng này).`;
        });

        // Bảng người vote: mới nhất trước, đổi optionIds thành tên đáp án
        const voterRows = computed(() =>
            [...voters.value]
                .sort((a, b) => (parseDate(b.submittedAt) || 0) - (parseDate(a.submittedAt) || 0))
                .map((v) => {
                    const idx = (v.optionIds || []).map((id) => options.value.findIndex((o) => o.id === id)).filter((i) => i >= 0);
                    return {
                        key: v.voterId,
                        name: v.voterName || "Ẩn danh",
                        choice: idx.map((i) => options.value[i].optionText).join(", ") || "—",
                        color: idx.length ? chartColor(idx[0]) : null,
                        time: fmtTime(parseDate(v.submittedAt))
                    };
                }));

        function setRange(r) { range.value = r; activeBar.value = null; }
        function toggleBar(i) { activeBar.value = activeBar.value === i ? null : i; }

        function exportCsv() {
            const rows = [["Người bình chọn", "Lựa chọn", "Thời gian"]]
                .concat(voterRows.value.map((r) => [r.name, r.choice.replaceAll(", ", " | "), r.time]));
            const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(",")).join("\n");
            const a = document.createElement("a");
            a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
            a.download = `nguoi-binh-chon-khao-sat-${props.id}.csv`;
            a.click();
            URL.revokeObjectURL(a.href);
        }

        onMounted(load);
        watch(() => props.id, load);

        return {
            survey, results, voters, loading, error, forbidden, range, activeBar,
            chartItems, kpis, buckets, bucketMax, timeInfo, voterRows,
            load, setRange, toggleBar, exportCsv
        };
    },
    template: `
    <p v-if="loading" class="muted">Đang tải thống kê...</p>

    <div v-else-if="forbidden" class="card" role="alert"
         style="padding:24px;border:1px solid var(--border, #e5e7eb);border-left:3px solid #dc2626;border-radius:12px;background:var(--surface, #fff);">
      <h2 style="margin-top:0;">403 — Không có quyền</h2>
      <p>Chỉ người tạo khảo sát mới xem được thống kê và danh sách người bình chọn.</p>
      <RouterLink :to="'/s/' + id" class="btn btn-primary">Xem kết quả công khai</RouterLink>
    </div>

    <div v-else-if="error" class="card" style="padding:24px;border:1px solid var(--border, #e5e7eb);border-radius:12px;background:var(--surface, #fff);">
      <p>{{ error }}</p>
      <button type="button" class="btn btn-secondary" @click="load">Thử lại</button>
    </div>

    <div v-else-if="survey">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:16px;">
        <div>
          <RouterLink to="/dashboard" class="muted">← Dashboard</RouterLink>
          <h2 style="margin:4px 0 0;">Thống kê: {{ survey.title }}</h2>
        </div>
        <div style="display:flex;gap:8px;">
          <RouterLink :to="'/s/' + survey.id" class="btn btn-secondary btn-sm">Trang bình chọn</RouterLink>
          <button type="button" class="btn btn-secondary btn-sm" @click="load">Làm mới</button>
        </div>
      </div>

      <section class="kpi-grid four" aria-label="Tổng quan"
               style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:16px;">
        <div v-for="k in kpis" :key="k.label" class="card kpi-card"
             style="padding:14px;border:1px solid var(--border, #e5e7eb);border-radius:12px;background:var(--surface, #fff);display:flex;flex-direction:column;gap:2px;">
          <span class="kpi-label muted" style="font-size:0.85rem;">{{ k.label }}</span>
          <strong class="kpi-value" style="font-size:1.6rem;">{{ k.value }}</strong>
          <span class="kpi-note muted" style="font-size:0.8rem;">{{ k.note }}</span>
        </div>
      </section>

      <div class="stats-row" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin-bottom:16px;">
        <section class="card" style="padding:20px;border:1px solid var(--border, #e5e7eb);border-radius:12px;background:var(--surface, #fff);">
          <h3 class="card-title" style="margin-top:0;">Tỷ lệ từng đáp án</h3>
          <ResultsChart :items="chartItems" />
        </section>

        <section class="card time-card" style="padding:20px;border:1px solid var(--border, #e5e7eb);border-radius:12px;background:var(--surface, #fff);">
          <div class="chart-toolbar" style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">
            <h3 class="card-title" style="margin:0;">Phiếu theo thời gian</h3>
            <div class="chart-switch" role="group" aria-label="Khoảng thời gian">
              <button type="button" :aria-pressed="range === 'day'" @click="setRange('day')">Hôm nay</button>
              <button type="button" :aria-pressed="range === 'week'" @click="setRange('week')">7 ngày</button>
            </div>
          </div>
          <p class="chart-hint muted" style="margin:0 0 12px;font-size:0.85rem;">{{ timeInfo }}</p>
          <div class="bars" style="display:flex;align-items:flex-end;gap:6px;height:160px;border-bottom:1px solid var(--border, #e5e7eb);">
            <button v-for="(v, i) in buckets.values" :key="range + i" type="button" class="bar-col" @click="toggleBar(i)"
                    :aria-label="buckets.labels[i] + ': ' + v + ' phiếu'"
                    style="flex:1;height:100%;display:flex;align-items:flex-end;justify-content:center;background:none;border:0;padding:0;cursor:pointer;min-width:0;">
              <span class="bar-fill" :style="{ height: Math.max(2, Math.round((v * 100) / bucketMax)) + '%', width: '100%', maxWidth: '40px',
                    background: 'var(--primary, #4338ca)', borderRadius: '4px 4px 0 0', opacity: activeBar === null || activeBar === i ? 1 : 0.35 }"></span>
            </button>
          </div>
          <div class="bar-labels" style="display:flex;gap:6px;padding-top:6px;">
            <span v-for="(l, i) in buckets.labels" :key="i" style="flex:1;text-align:center;font-size:0.75rem;">{{ l }}</span>
          </div>
        </section>
      </div>

      <section class="card table-card" style="padding:20px;border:1px solid var(--border, #e5e7eb);border-radius:12px;background:var(--surface, #fff);">
        <div class="table-head" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3 class="card-title" style="margin:0;">Người bình chọn ({{ voterRows.length }})</h3>
          <button v-if="voterRows.length" type="button" class="btn btn-secondary btn-sm" @click="exportCsv">Xuất CSV</button>
        </div>
        <p v-if="!voterRows.length" class="muted">Chưa có ai bình chọn.</p>
        <div v-else class="table-wrap" style="overflow-x:auto;">
          <table class="data" style="width:100%;border-collapse:collapse;font-size:0.95rem;">
            <thead>
              <tr style="text-align:left;border-bottom:1px solid var(--border, #e5e7eb);">
                <th style="padding:8px;">Người bình chọn</th><th style="padding:8px;">Lựa chọn</th><th style="padding:8px;" class="time">Thời gian</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in voterRows" :key="r.key" style="border-bottom:1px solid var(--border, #f3f4f6);">
                <td style="padding:8px;"><b>{{ r.name }}</b></td>
                <td style="padding:8px;">
                  <span v-if="r.color" class="swatch" :style="{ background: r.color, display: 'inline-block', width: '10px', height: '10px', borderRadius: '3px', marginRight: '6px' }"></span>{{ r.choice }}
                </td>
                <td style="padding:8px;white-space:nowrap;" class="time">{{ r.time }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `
};
