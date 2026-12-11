import { api } from "../api.js";

const { ref, computed, onMounted, watch } = Vue;

function toLocalDateTimeInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default {
  props: { id: { type: String, default: null } },
  setup(props) {
    const router = VueRouter.useRouter();
    const isEdit = computed(() => !!props.id);

    const title = ref("");
    const description = ref("");
    const allowMultipleChoice = ref(false);
    const expiresAtLocal = ref("");
    const options = ref([{ text: "" }, { text: "" }]);

    const loading = ref(false);
    const saving = ref(false);
    const error = ref("");

    function resetForm() {
      title.value = "";
      description.value = "";
      allowMultipleChoice.value = false;
      expiresAtLocal.value = "";
      options.value = [{ text: "" }, { text: "" }];
      error.value = "";
    }

    async function loadSurvey() {
      if (!props.id) {
        resetForm();
        return;
      }
      loading.value = true;
      error.value = "";
      try {
        const s = await api.getSurvey(props.id);
        title.value = s.title || "";
        description.value = s.description || "";
        allowMultipleChoice.value = !!s.allowMultipleChoice;
        expiresAtLocal.value = toLocalDateTimeInput(s.expiresAt);
        const opts = (s.options || []).map((o) => ({ text: o.optionText || "" }));
        options.value = opts.length >= 2 ? opts : [{ text: "" }, { text: "" }];
      } catch (err) {
        error.value = err.message || "Không tải được khảo sát cần sửa.";
      } finally {
        loading.value = false;
      }
    }

    function addOption() {
      if (options.value.length >= 20) return;
      options.value.push({ text: "" });
    }

    function removeOption(idx) {
      if (options.value.length <= 2) return;
      options.value.splice(idx, 1);
    }

    async function onSubmit() {
      error.value = "";
      const cleanTitle = title.value.trim();
      if (!cleanTitle) {
        error.value = "Tiêu đề khảo sát không được để trống.";
        return;
      }

      const validOptions = options.value
        .map((o) => o.text.trim())
        .filter((t) => t.length > 0);

      if (validOptions.length < 2) {
        error.value = "Cần nhập ít nhất 2 lựa chọn hợp lệ.";
        return;
      }

      let expiresAt = null;
      if (expiresAtLocal.value) {
        const parsed = new Date(expiresAtLocal.value);
        if (Number.isNaN(parsed.getTime())) {
          error.value = "Thời hạn đóng khảo sát không hợp lệ.";
          return;
        }
        expiresAt = parsed.toISOString();
      }

      const payload = {
        title: cleanTitle,
        description: description.value.trim() || null,
        allowMultipleChoice: allowMultipleChoice.value,
        expiresAt,
        options: validOptions.map((optionText) => ({ optionText }))
      };

      saving.value = true;
      try {
        const saved = isEdit.value
          ? await api.updateSurvey(props.id, payload)
          : await api.createSurvey(payload);
        router.push({ name: "view", params: { id: saved.id } });
      } catch (err) {
        error.value = err.message || "Không thể lưu khảo sát. Vui lòng thử lại.";
      } finally {
        saving.value = false;
      }
    }

    onMounted(loadSurvey);
    watch(() => props.id, loadSurvey);

    return {
      isEdit,
      title,
      description,
      allowMultipleChoice,
      expiresAtLocal,
      options,
      loading,
      saving,
      error,
      addOption,
      removeOption,
      onSubmit
    };
  },
  template: `
    <section class="card" style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:24px;max-width:720px;margin:0 auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
        <h2 style="margin:0;">{{ isEdit ? 'Chỉnh sửa khảo sát #' + id : 'Tạo khảo sát mới' }}</h2>
        <RouterLink to="/dashboard" class="muted">← Về Dashboard</RouterLink>
      </div>

      <p v-if="loading" class="muted">Đang tải dữ liệu khảo sát...</p>

      <div v-if="error" role="alert" style="background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;padding:10px 14px;border-radius:8px;margin-bottom:16px;">
        {{ error }}
      </div>

      <form v-if="!loading" @submit.prevent="onSubmit" style="display:flex;flex-direction:column;gap:14px;">
        <div>
          <label style="display:block;font-weight:600;margin-bottom:4px;">Tiêu đề khảo sát *</label>
          <input
            v-model="title"
            type="text"
            maxlength="200"
            placeholder="Ví dụ: Hôm nay cả nhóm uống gì?"
            style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #d1d5db;border-radius:8px;font-size:14px;"
          />
        </div>

        <div>
          <label style="display:block;font-weight:600;margin-bottom:4px;">Mô tả (tùy chọn)</label>
          <textarea
            v-model="description"
            rows="2"
            placeholder="Thêm ghi chú ngắn cho người bình chọn..."
            style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #d1d5db;border-radius:8px;font-size:14px;resize:vertical;"
          ></textarea>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:18px;align-items:center;">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500;">
            <input v-model="allowMultipleChoice" type="checkbox" />
            Cho phép chọn nhiều đáp án
          </label>

          <div style="display:flex;align-items:center;gap:8px;">
            <label style="font-weight:600;font-size:14px;">Hạn đóng (tùy chọn):</label>
            <input
              v-model="expiresAtLocal"
              type="datetime-local"
              style="padding:6px 10px;border:1px solid #d1d5db;border-radius:8px;font-size:14px;"
            />
          </div>
        </div>

        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <label style="font-weight:600;">Các lựa chọn * (tối thiểu 2)</label>
            <button
              type="button"
              @click="addOption"
              :disabled="options.length >= 20"
              style="padding:5px 10px;border:1px solid #4338ca;background:#eef2ff;color:#4338ca;border-radius:6px;cursor:pointer;font-size:13px;"
            >
              + Thêm lựa chọn
            </button>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            <div v-for="(opt, idx) in options" :key="idx" style="display:flex;gap:8px;align-items:center;">
              <input
                v-model="opt.text"
                type="text"
                :placeholder="'Lựa chọn ' + (idx + 1)"
                style="flex:1;padding:9px 12px;border:1px solid #d1d5db;border-radius:8px;font-size:14px;"
              />
              <button
                type="button"
                @click="removeOption(idx)"
                :disabled="options.length <= 2"
                title="Xóa lựa chọn"
                style="padding:8px 12px;border:1px solid #e5e7eb;background:#f9fafb;color:#6b7280;border-radius:8px;cursor:pointer;"
              >
                ✕
              </button>
            </div>
          </div>
        </div>

        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px;">
          <RouterLink
            to="/dashboard"
            style="padding:10px 16px;border:1px solid #d1d5db;border-radius:8px;color:#374151;background:#fff;"
          >
            Hủy
          </RouterLink>
          <button
            type="submit"
            :disabled="saving"
            style="padding:10px 20px;border:none;border-radius:8px;background:#4338ca;color:#fff;font-weight:600;cursor:pointer;"
          >
            {{ saving ? 'Đang lưu...' : (isEdit ? 'Lưu thay đổi' : 'Tạo khảo sát') }}
          </button>
        </div>
      </form>
    </section>
  `
};
