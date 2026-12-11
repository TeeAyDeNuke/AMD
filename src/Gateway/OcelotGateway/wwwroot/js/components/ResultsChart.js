// Biểu đồ kết quả tròn / cột – viết lại charts.js cũ thành component Vue (Bách).
// Biểu đồ tròn vẽ bằng CSS conic-gradient, biểu đồ cột bằng thẻ div: không cần thư viện.
// Dùng chung cho ViewPage (/s/:id) và StatsPage (/stats/:id).
const { ref, computed, watch } = Vue;

const COLORS = ["#4338ca", "#0ea5e9", "#f59e0b", "#94a3b8", "#e11d48", "#10b981"];

/** Màu của đáp án thứ i (giống charts.js cũ: màu đầu sáng hơn khi bật dark mode). */
export function chartColor(i) {
    if (i === 0 && document.documentElement.classList.contains("dark")) return "#818cf8";
    return COLORS[i % COLORS.length];
}

/** Server trả giờ UTC có thể thiếu "Z": thêm vào để trình duyệt đổi đúng sang giờ Việt Nam. */
export function parseDate(iso) {
    if (!iso) return null;
    const s = /[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + "Z";
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : d;
}

export default {
    name: "ResultsChart",
    props: {
        // [{ label, count }]
        items: { type: Array, required: true },
        // Số thứ tự các đáp án người dùng đã chọn (để hiện "Bạn chọn ..., giống ...%")
        myIndexes: { type: Array, default: () => [] }
    },
    setup(props) {
        const view = ref("pie");   // "pie" | "bar"
        const focus = ref(null);   // đáp án đang được bấm, null = đáp án dẫn đầu
        const enter = ref(true);   // chạy hiệu ứng khi có dữ liệu mới / đổi kiểu biểu đồ

        const total = computed(() => props.items.reduce((sum, x) => sum + (x.count || 0), 0));
        const pct = (n) => (total.value ? Math.round((n * 100) / total.value) : 0);

        const leader = computed(() =>
            props.items.reduce((best, x, i) => (x.count > props.items[best].count ? i : best), 0));
        const focusIdx = computed(() => (focus.value === null ? leader.value : focus.value));
        const dimOthers = computed(() => focus.value !== null);

        // conic-gradient: mỗi đáp án chiếm một cung theo tỷ lệ phần trăm
        const gradient = computed(() => {
            let acc = 0;
            const stops = props.items.map((x, i) => {
                const p = total.value ? (x.count * 100) / total.value : 0;
                const color = !dimOthers.value || i === focusIdx.value ? chartColor(i) : "var(--chart-muted, #e5e7eb)";
                const stop = `${color} ${acc}% ${acc + p}%`;
                acc += p;
                return stop;
            });
            return `conic-gradient(${stops.join(", ")})`;
        });

        const maxCount = computed(() => Math.max(1, ...props.items.map((x) => x.count)));
        const barHeight = (n) => Math.max(2, Math.round((n * 100) / maxCount.value)) + "%";

        const mine = computed(() => props.myIndexes.filter((i) => props.items[i]));

        function setView(v) {
            view.value = v;
            enter.value = true;
        }
        function toggleFocus(i) {
            focus.value = focus.value === i ? null : i;
            enter.value = false;
        }

        // Dữ liệu mới (bấm "Cập nhật") => chạy lại hiệu ứng
        watch(() => props.items, () => { enter.value = true; });

        return { view, focus, enter, total, pct, focusIdx, dimOthers, gradient, barHeight, mine, chartColor, setView, toggleFocus };
    },
    template: `
    <div :class="{ 'chart-enter': enter }">
      <div class="chart-toolbar" style="display:flex;justify-content:flex-end;margin-bottom:12px;">
        <div class="chart-switch" role="group" aria-label="Kiểu biểu đồ">
          <button type="button" :aria-pressed="view === 'pie'" @click="setView('pie')">Tròn</button>
          <button type="button" :aria-pressed="view === 'bar'" @click="setView('bar')">Cột</button>
        </div>
      </div>

      <p v-if="!items.length || total === 0" class="muted">Chưa có phiếu bầu nào. Hãy là người đầu tiên!</p>

      <div v-else-if="view === 'pie'">
        <div class="pie-wrap" style="display:flex;align-items:center;gap:28px;flex-wrap:wrap;">
          <div class="pie" role="img"
               :aria-label="'Biểu đồ tròn: ' + items[focusIdx].label + ' chiếm ' + pct(items[focusIdx].count) + '%'"
               :style="{ background: gradient, width: '168px', height: '168px', borderRadius: '50%', flex: 'none',
                         display: 'flex', alignItems: 'center', justifyContent: 'center' }">
            <div class="pie-hole" style="width:104px;height:104px;border-radius:50%;background:var(--surface, #fff);
                 display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:1.2;">
              <b style="font-size:1.6rem;">{{ pct(items[focusIdx].count) }}%</b>
              <span style="font-size:0.8rem;max-width:92px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">{{ items[focusIdx].label }}</span>
            </div>
          </div>
          <ul class="chart-legend" style="list-style:none;margin:0;padding:0;flex:1 1 200px;display:flex;flex-direction:column;gap:4px;">
            <li v-for="(x, i) in items" :key="i">
              <button type="button" class="legend-btn" :aria-pressed="i === focusIdx" @click="toggleFocus(i)"
                      style="width:100%;display:flex;align-items:center;gap:10px;min-height:36px;padding:0 10px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;">
                <span class="legend-swatch" :style="{ background: chartColor(i), width: '12px', height: '12px', borderRadius: '3px', flex: 'none' }"></span>
                <span style="flex:1;">{{ x.label }}</span>
                <span class="legend-count muted">{{ x.count }} · {{ pct(x.count) }}%</span>
              </button>
            </li>
          </ul>
        </div>
        <p class="chart-hint muted" style="font-size:0.85rem;">Bấm vào một đáp án để xem tỷ lệ.</p>
      </div>

      <div v-else>
        <div class="bars" style="display:flex;align-items:flex-end;gap:12px;height:190px;padding:0 6px;border-bottom:1px solid var(--border, #e5e7eb);">
          <button v-for="(x, i) in items" :key="i" type="button" class="bar-col" @click="toggleFocus(i)"
                  :aria-label="x.label + ': ' + x.count + ' phiếu (' + pct(x.count) + '%)'"
                  style="flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;background:none;border:0;padding:0;cursor:pointer;color:inherit;font:inherit;min-width:0;">
            <small>{{ pct(x.count) }}%</small>
            <span class="bar-fill"
                  :style="{ height: barHeight(x.count), background: chartColor(i), opacity: !dimOthers || i === focusIdx ? 1 : 0.35,
                            width: '100%', maxWidth: '64px', borderRadius: '6px 6px 0 0' }"></span>
          </button>
        </div>
        <div class="bar-labels" style="display:flex;gap:12px;padding:6px 6px 0;">
          <span v-for="(x, i) in items" :key="i" :title="x.label"
                style="flex:1;text-align:center;font-size:0.85rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">{{ x.label }}</span>
        </div>
      </div>

      <div v-if="mine.length && total > 0" class="same-choice" style="margin-top:12px;">
        Bạn chọn <b>{{ items[mine[0]].label }}</b>, giống <b>{{ pct(items[mine[0]].count) }}%</b> lượt chọn của mọi người.
      </div>
    </div>
  `
};