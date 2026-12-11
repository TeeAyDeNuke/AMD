import { isLoggedIn, isCreator } from "./auth.js";
import HomePage from "./pages/HomePage.js";           // Tường
import LoginPage from "./pages/LoginPage.js";         // Tường
import EditorPage from "./pages/EditorPage.js";       // Đạt
import DashboardPage from "./pages/DashboardPage.js"; // Đạt
import ViewPage from "./pages/ViewPage.js";           // Bách
import StatsPage from "./pages/StatsPage.js";         // Bách
import NotFoundPage from "./pages/NotFoundPage.js";

// Mỗi trang một file trong js/pages/ – mỗi người chỉ sửa file của mình để tránh conflict.
const routes = [
  { path: "/", name: "home", component: HomePage },
  { path: "/login", name: "login", component: LoginPage },
  { path: "/new", name: "new", component: EditorPage, meta: { creator: true } },
  { path: "/edit/:id(\\d+)", name: "edit", component: EditorPage, meta: { creator: true }, props: true },
  { path: "/dashboard", name: "dashboard", component: DashboardPage, meta: { auth: true } },
  { path: "/s/:id(\\d+)", name: "view", component: ViewPage, props: true },
  { path: "/stats/:id(\\d+)", name: "stats", component: StatsPage, meta: { auth: true }, props: true },
  { path: "/:pathMatch(.*)*", name: "notfound", component: NotFoundPage }
];

const router = VueRouter.createRouter({ history: VueRouter.createWebHistory("/app/"), routes });

router.beforeEach((to) => {
  if ((to.meta.auth || to.meta.creator) && !isLoggedIn.value) return { name: "login", query: { next: to.fullPath } };
  if (to.meta.creator && !isCreator.value) return { name: "home" };
});

export default router;
