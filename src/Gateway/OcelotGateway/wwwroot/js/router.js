import { isLoggedIn, isCreator } from "./auth.js";
import { openAuthModal, showToast } from "./ui.js";
import HomePage from "./pages/HomePage.js";           // Tường
import EditorPage from "./pages/EditorPage.js";       // Đạt
import DashboardPage from "./pages/DashboardPage.js"; // Đạt
import ViewPage from "./pages/ViewPage.js";           // Bách
import StatsPage from "./pages/StatsPage.js";         // Bách
import NotFoundPage from "./pages/NotFoundPage.js";

// Mỗi trang một file trong js/pages/ – mỗi người chỉ sửa file của mình để tránh conflict.
const routes = [
  { path: "/", name: "home", component: HomePage,
    // Link/QR cũ dạng /?poll=12 vẫn mở đúng khảo sát
    beforeEnter: (to) => (/^\d+$/.test(to.query.poll || "") ? { name: "view", params: { id: to.query.poll } } : true) },
  // Đăng nhập là popup (components/AuthModal.js). Link cũ /login?next=... vẫn dùng được: mở popup ở trang chủ.
  { path: "/login", name: "login", redirect: (to) => { openAuthModal("login", typeof to.query.next === "string" && to.query.next.startsWith("/") ? to.query.next : null); return { name: "home", query: {} }; } },
  { path: "/new", name: "new", component: EditorPage, meta: { creator: true } },
  { path: "/edit/:id(\\d+)", name: "edit", component: EditorPage, meta: { creator: true }, props: true },
  { path: "/dashboard", name: "dashboard", component: DashboardPage, meta: { auth: true } },
  { path: "/s/:id(\\d+)", name: "view", component: ViewPage, props: true },
  { path: "/stats/:id(\\d+)", name: "stats", component: StatsPage, meta: { auth: true }, props: true },
  // Link cũ dạng /index.html?poll=12
  { path: "/index.html", redirect: (to) => ({ path: "/", query: to.query }) },
  { path: "/:pathMatch(.*)*", name: "notfound", component: NotFoundPage }
];

const router = VueRouter.createRouter({ history: VueRouter.createWebHistory("/"), routes });

router.beforeEach((to, from) => {
  // Trang cần đăng nhập: mở popup, đăng nhập xong mới chuyển tới trang đó (giống bản gốc).
  if ((to.meta.auth || to.meta.creator) && !isLoggedIn.value) {
    showToast("Vui lòng đăng nhập để tiếp tục!", true);
    openAuthModal("login", to.fullPath);
    return from.matched.length ? false : { name: "home" }; // mở thẳng URL thì đứng ở trang chủ
  }
  if (to.meta.creator && !isCreator.value) {
    showToast("Tài khoản Voter chỉ được bình chọn, không tạo khảo sát.", true);
    return from.matched.length ? false : { name: "home" };
  }
});

export default router;
