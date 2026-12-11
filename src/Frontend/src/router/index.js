import { createRouter, createWebHistory } from "vue-router";
import { isLoggedIn, isCreator } from "../lib/auth";

// Moi trang mot file trong src/pages/ – moi nguoi chi sua file cua minh de tranh conflict.
const routes = [
  { path: "/", name: "home", component: () => import("../pages/HomePage.vue") },                                  // Tuong
  { path: "/new", name: "new", component: () => import("../pages/EditorPage.vue"), meta: { creator: true } },     // Dat
  { path: "/edit/:id(\\d+)", name: "edit", component: () => import("../pages/EditorPage.vue"), meta: { creator: true }, props: true }, // Dat
  { path: "/s/:id(\\d+)", name: "view", component: () => import("../pages/ViewPage.vue"), props: true },        // Bach
  { path: "/dashboard", name: "dashboard", component: () => import("../pages/DashboardPage.vue"), meta: { auth: true } }, // Dat
  { path: "/stats/:id(\\d+)", name: "stats", component: () => import("../pages/StatsPage.vue"), meta: { auth: true }, props: true }, // Bach
  { path: "/login", name: "login", component: () => import("../pages/LoginPage.vue") },                         // Tuong
  { path: "/:pathMatch(.*)*", name: "notfound", component: () => import("../pages/NotFoundPage.vue") }
];

const router = createRouter({ history: createWebHistory(import.meta.env.BASE_URL), routes });

// Chan trang can dang nhap / can quyen Creator
router.beforeEach((to) => {
  if ((to.meta.auth || to.meta.creator) && !isLoggedIn.value) return { name: "login", query: { next: to.fullPath } };
  if (to.meta.creator && !isCreator.value) return { name: "home" };
});

export default router;
