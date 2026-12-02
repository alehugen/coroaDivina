import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useSessionStore } from '@/modules/identity'
import AppLayout from '../layouts/AppLayout.vue'

declare module 'vue-router' {
  interface RouteMeta {
    /** Só para visitantes (login, cadastro). Logado é redirecionado. */
    visitante?: boolean
    /** Acessível com ou sem sessão. */
    publica?: boolean
    /** Exige admin ou Orgã vigente (CDC/QM). */
    gestor?: boolean
    /** Exige acesso a alguma aba da Administração. */
    painel?: boolean
    /** Exige admin ou QM (definir grau dos sócios). */
    grau?: boolean
    /** Exige admin ou cargo na diretoria (enviar avisos). */
    avisa?: boolean
    /** Exige admin. */
    admin?: boolean
  }
}

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/escalas' },

  // --- visitantes
  {
    path: '/entrar',
    component: () => import('@/modules/identity/presentation/views/LoginView.vue'),
    meta: { visitante: true },
  },
  {
    path: '/cadastro',
    component: () => import('@/modules/identity/presentation/views/CadastroView.vue'),
    meta: { visitante: true },
  },
  {
    path: '/esqueci-senha',
    component: () => import('@/modules/identity/presentation/views/EsqueciSenhaView.vue'),
    meta: { visitante: true },
  },
  {
    path: '/redefinir-senha',
    component: () => import('@/modules/identity/presentation/views/RedefinirSenhaView.vue'),
    meta: { publica: true },
  },
  {
    path: '/acesso-indisponivel',
    component: () =>
      import('@/modules/identity/presentation/views/AcessoIndisponivelView.vue'),
  },

  {
    path: '/escalas/:id/imprimir',
    component: () => import('@/modules/schedules/presentation/views/EscalaImpressaoView.vue'),
    props: true,
  },

  {
    path: '/agenda/imprimir',
    component: () => import('@/modules/agenda/presentation/views/AgendaImpressaoView.vue'),
  },

  // --- app (sócio aprovado)
  {
    path: '/',
    component: AppLayout,
    children: [
      {
        path: 'escalas',
        component: () => import('@/modules/schedules/presentation/views/EscalasView.vue'),
      },
      {
        path: 'escalas/:id',
        component: () => import('@/modules/schedules/presentation/views/EscalaView.vue'),
        props: true,
      },
      {
        path: 'perfil',
        component: () => import('@/modules/identity/presentation/views/PerfilView.vue'),
      },
      {
        path: 'agenda',
        component: () => import('@/modules/agenda/presentation/views/AgendaView.vue'),
      },
      {
        path: 'notificacoes',
        component: () => import('@/modules/avisos/presentation/views/NotificacoesView.vue'),
      },
      {
        path: 'minhas-escalas',
        component: () => import('@/modules/schedules/presentation/views/MinhasEscalasView.vue'),
      },
      {
        path: 'admin',
        component: () => import('@/modules/members/presentation/views/AdminLayout.vue'),
        meta: { painel: true },
        children: [
          {
            path: '',
            redirect: () => {
              const s = useSessionStore()
              return s.gestor ? '/admin/escalas' : s.defineGrau ? '/admin/socios' : '/admin/avisos'
            },
          },
          {
            path: 'escalas',
            component: () =>
              import('@/modules/schedules/presentation/views/admin/EscalasAdminView.vue'),
            meta: { gestor: true },
          },
          {
            path: 'escalas/nova',
            component: () =>
              import('@/modules/schedules/presentation/views/admin/NovaEscalaView.vue'),
            meta: { gestor: true },
          },
          {
            path: 'escalas/:id',
            component: () =>
              import('@/modules/schedules/presentation/views/admin/EscalaEditorView.vue'),
            props: true,
            meta: { gestor: true },
          },
          {
            path: 'funcoes',
            component: () => import('@/modules/catalog/presentation/views/FuncoesView.vue'),
            meta: { gestor: true },
          },
          {
            path: 'socios',
            component: () => import('@/modules/members/presentation/views/SociosView.vue'),
            meta: { grau: true },
          },
          {
            path: 'orgas',
            component: () => import('@/modules/members/presentation/views/OrgasView.vue'),
            meta: { admin: true },
          },
          {
            path: 'avisos',
            component: () => import('@/modules/avisos/presentation/views/AvisosView.vue'),
            meta: { avisa: true },
          },
        ],
      },
    ],
  },

  { path: '/:pathMatch(.*)*', redirect: '/escalas' },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  const session = useSessionStore()
  await session.init()

  if (to.meta.publica) return true

  if (!session.logado) {
    return to.meta.visitante ? true : { path: '/entrar', query: { r: to.fullPath } }
  }

  if (!session.aprovado) {
    return to.path === '/acesso-indisponivel' ? true : '/acesso-indisponivel'
  }

  if (to.meta.visitante || to.path === '/acesso-indisponivel') return '/escalas'
  if (to.meta.admin && !session.admin) return '/escalas'
  if (to.meta.painel && !session.painel) return '/escalas'
  if (to.meta.gestor && !session.gestor) return '/admin'
  if (to.meta.grau && !session.defineGrau) return '/escalas'
  if (to.meta.avisa && !session.avisa) return '/escalas'
  return true
})
