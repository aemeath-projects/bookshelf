import { createRouter, createWebHistory } from 'vue-router'

import HomeView from '@/views/HomeView.vue'
import NotFoundView from '@/views/NotFoundView.vue'
import ReaderView from '@/views/ReaderView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/read',
      name: 'local',
      component: ReaderView,
      props: { source: 'local' },
    },
    {
      /*
       * 分享页：远程日志只经平台公开 JSON API 读取。
       * 必须排在本地 `/read` 之后、通配 404 之前；`/read/log/:slug` 是独立静态前缀，
       * 不会与本地入口 `/read` 冲突。
       */
      path: '/read/log/:shareSlug',
      name: 'share',
      component: ReaderView,
      props: { source: 'api' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: NotFoundView,
    },
  ],
})

export default router
