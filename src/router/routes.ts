import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  { path: '/', component: () => import('@/pages/IndexPage.vue') },

  // 없는 주소는 맵으로 보낸다. 항상 마지막에 둘 것
  { path: '/:catchAll(.*)*', redirect: '/' },
];

export default routes;
