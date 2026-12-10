// Biểu đồ kết quả (tròn / cột) — dùng chung cho trang bình chọn (index.html) và trang thống kê (voters.html).
// Không cần thư viện: biểu đồ tròn vẽ bằng CSS conic-gradient, biểu đồ cột bằng thẻ div.
(function () {
    const COLORS = ["#4338ca", "#0ea5e9", "#f59e0b", "#94a3b8", "#e11d48", "#10b981"];

    function esc(str) {
        return String(str ?? "")
            .replaceAll("&", "&amp;").replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
    }

    function chartColor(i) {
        if (i === 0 && document.documentElement.classList.contains("dark")) return "#818cf8";
        return COLORS[i % COLORS.length];
    }

    // items: [{ label, count }], options: { view: "pie" | "bar", myIndexes: [số thứ tự đáp án bạn đã chọn] }
    function renderResultsChart(container, items, options = {}) {
        if (!container) return;
        const ui = { view: options.view || "pie", focus: null };
        let enter = true; // hiệu ứng chỉ chạy khi vừa có dữ liệu mới hoặc đổi kiểu biểu đồ
        const total = items.reduce((sum, x) => sum + (x.count || 0), 0);
        const pct = n => (total ? Math.round((n * 100) / total) : 0);
        const leader = items.reduce((best, x, i) => (x.count > items[best].count ? i : best), 0);

        function draw() {
            if (!items.length) { container.innerHTML = ""; return; }
            const focus = ui.focus === null ? leader : ui.focus;
            const dimOthers = ui.focus !== null;
            let html = `
              <div class="chart-toolbar">
                <div class="chart-switch" role="group" aria-label="Kiểu biểu đồ">
                  <button type="button" data-view="pie" aria-pressed="${ui.view === "pie"}">Tròn</button>
                  <button type="button" data-view="bar" aria-pressed="${ui.view === "bar"}">Cột</button>
                </div>
              </div>`;

            if (total === 0) {
                html += `<p class="muted">Chưa có phiếu bầu nào. Hãy là người đầu tiên!</p>`;
            } else if (ui.view === "pie") {
                let acc = 0;
                const stops = items.map((x, i) => {
                    const p = (x.count * 100) / total;
                    const color = !dimOthers || i === focus ? chartColor(i) : "var(--chart-muted)";
                    const stop = `${color} ${acc}% ${acc + p}%`;
                    acc += p;
                    return stop;
                });
                html += `
                  <div class="pie-wrap">
                    <div class="pie" role="img" aria-label="Biểu đồ tròn: ${esc(items[focus].label)} chiếm ${pct(items[focus].count)}%"
                         style="background: conic-gradient(${stops.join(", ")})">
                      <div class="pie-hole"><b>${pct(items[focus].count)}%</b><span>${esc(items[focus].label)}</span></div>
                    </div>
                    <ul class="chart-legend">
                      ${items.map((x, i) => `
                        <li><button type="button" class="legend-btn" data-focus="${i}" aria-pressed="${i === focus}">
                          <span class="legend-swatch" style="background:${chartColor(i)}"></span>
                          <span>${esc(x.label)}</span>
                          <span class="legend-count">${x.count} · ${pct(x.count)}%</span>
                        </button></li>`).join("")}
                    </ul>
                  </div>
                  <p class="chart-hint">Bấm vào một đáp án để xem tỷ lệ.</p>`;
            } else {
                const max = Math.max(1, ...items.map(x => x.count));
                html += `
                  <div class="bars">
                    ${items.map((x, i) => `
                      <button type="button" class="bar-col" data-focus="${i}" aria-label="${esc(x.label)}: ${x.count} phiếu (${pct(x.count)}%)">
                        <small>${pct(x.count)}%</small>
                        <span class="bar-fill" style="height:${Math.max(2, Math.round((x.count * 100) / max))}%; background:${chartColor(i)}; opacity:${!dimOthers || i === focus ? 1 : 0.35}"></span>
                      </button>`).join("")}
                  </div>
                  <div class="bar-labels">${items.map(x => `<span title="${esc(x.label)}">${esc(x.label)}</span>`).join("")}</div>`;
            }

            const mine = (options.myIndexes || []).filter(i => items[i]);
            if (mine.length && total > 0) {
                const first = items[mine[0]];
                html += `<div class="same-choice">Bạn chọn <b>${esc(first.label)}</b>, giống <b>${pct(first.count)}%</b> lượt chọn của mọi người.</div>`;
            }

            container.innerHTML = html;
            container.classList.toggle("chart-enter", enter);
            enter = false;
            container.querySelectorAll("[data-view]").forEach(btn =>
                btn.addEventListener("click", () => { ui.view = btn.dataset.view; enter = true; draw(); }));
            container.querySelectorAll("[data-focus]").forEach(btn =>
                btn.addEventListener("click", () => {
                    const i = Number(btn.dataset.focus);
                    ui.focus = ui.focus === i ? null : i;
                    draw();
                }));
        }

        draw();
    }

    window.chartColor = chartColor;
    window.renderResultsChart = renderResultsChart;
})();
